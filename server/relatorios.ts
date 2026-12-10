import { randomBytes } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { bandaMae, limparLayout, podeDesenhar, type Band, type ReportLayout } from '../lib/relatorio.js';
import { acharBanco, comBanco } from './banco.js';
import { consultar, executar, type Valores } from './consulta.js';
import { masterPool as pool } from './db.js';
import { empresaDa } from './empresa.js';
import { falha, responderErro, rota } from './http.js';
import type { SessionData } from './session.js';

/**
 * Relatórios da filial (rel_relatorios). Todos da filial listam e abrem; só os níveis super e admin desenham, porque o SQL
 * do relatório lê o banco inteiro do usuário, que pode ser de várias empresas. O SQL não sai do servidor para quem não desenha.
 */
const soQuemDesenha = (s: SessionData) => podeDesenhar(s.role) || falha('Só os níveis super e admin criam e alteram relatórios.', 403);

const objeto = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const valoresDe = (req: Request): Valores => objeto(objeto(req.body).valores);

function layoutDe(v: unknown): ReportLayout {
  const l = limparLayout(v) as ReportLayout;
  if (!l || typeof l !== 'object' || !Array.isArray(l.bands)) falha('Desenho do relatório inválido.');
  return l;
}

/** Desenho para quem só visualiza: sem SQL nenhum, mas com a ligação entre as bandas (a paginação usa) */
function paraVer(layout: ReportLayout): ReportLayout {
  const semSql = (bandas: Band[] = []) => bandas.map((b) => ({ ...b, sqlQuery: undefined, parentBandName: bandaMae(b, bandas)?.id }));
  return {
    ...layout,
    bands: semSql(layout.bands),
    tabs: layout.tabs?.map((t) => ({ ...t, bands: semSql(t.bands) })),
    parameters: layout.parameters?.map((p) => ({ ...p, sqlQuery: undefined })),
  };
}

interface Linha {
  id: number;
  empresa_id: number;
  codigo: string;
  descricao: string;
  layout: ReportLayout;
  link_publico: string | null;
}
const CAMPOS = 'id, empresa_id, codigo, descricao, layout, link_publico';
const montar = (l: any): Linha => ({ ...l, layout: JSON.parse(l.layout) });

async function doId(id: string, s: SessionData): Promise<Linha> {
  const [[l]]: any = await pool.query(`SELECT ${CAMPOS} FROM rel_relatorios WHERE id = ? AND empresa_id = ? AND ativo = 1`, [id, empresaDa(s)]);
  return l ? montar(l) : falha('Relatório não encontrado.', 404);
}

/** Busca de um parâmetro do tipo Pesquisa: roda o SQL gravado no relatório */
async function pesquisar(layout: ReportLayout, req: Request, empresa: number, detalhes: boolean) {
  const p = layout.parameters?.find((x) => x.id === req.body?.parametro);
  if (!p?.sqlQuery) return falha('Este parâmetro não tem consulta configurada.');
  try {
    const { colunas, linhas } = await consultar(p.sqlQuery, layout.parameters!, valoresDe(req), empresa);
    return { colunas, linhas };
  } catch (e) {
    if (detalhes) throw e;
    console.error(`Pesquisa do parâmetro "${p.id}":`, e);
    return falha('Não foi possível fazer a pesquisa.', 500);
  }
}

function dadosDe(body: unknown) {
  const b = objeto(body);
  const codigo = String(b.codigo ?? '').trim();
  const descricao = String(b.descricao ?? '').trim();
  if (!codigo) falha('Informe o código.');
  if (!descricao) falha('Informe a descrição.');
  if (codigo.length > 30) falha('Código: no máximo 30 caracteres.');
  if (descricao.length > 150) falha('Descrição: no máximo 150 caracteres.');
  return { codigo, descricao, layout: JSON.stringify(layoutDe(b.layout)) };
}

async function conferirCodigo(codigo: string, empresa: number, menos = 0) {
  const [r]: any = await pool.query('SELECT 1 FROM rel_relatorios WHERE empresa_id = ? AND codigo = ? AND ativo = 1 AND id <> ?', [empresa, codigo, menos]);
  if (r.length) falha(`Já existe um relatório com o código "${codigo}".`, 409);
}

export function createRelatoriosRouter() {
  const r = Router();

  r.get('/relatorios', rota(async (_req, _res, s) => {
    const [l] = await pool.query(
      `SELECT r.id, r.codigo, r.descricao, r.link_publico, u.login AS usuario,
              DATE_FORMAT(r.atualizado_em, '%Y-%m-%d %H:%i') AS atualizado_em
         FROM rel_relatorios r LEFT JOIN sys_usuarios u ON u.id = r.usuario_id
        WHERE r.empresa_id = ? AND r.ativo = 1 ORDER BY r.descricao`,
      [empresaDa(s)],
    );
    return l;
  }));

  r.post('/relatorios', rota(async (req, _res, s) => {
    soQuemDesenha(s);
    const d = dadosDe(req.body);
    await conferirCodigo(d.codigo, empresaDa(s));
    const [x]: any = await pool.query('INSERT INTO rel_relatorios (empresa_id, codigo, descricao, layout, usuario_id) VALUES (?, ?, ?, ?, ?)', [
      empresaDa(s), d.codigo, d.descricao, d.layout, s.userId ?? null,
    ]);
    return { id: x.insertId };
  }));

  // Rascunho: o desenho como está na tela, ainda não gravado
  r.post('/relatorios/rascunho/executar', rota(async (req, _res, s) => {
    soQuemDesenha(s);
    return executar(layoutDe(req.body?.layout), valoresDe(req), empresaDa(s), true);
  }));
  r.post('/relatorios/rascunho/pesquisa', rota(async (req, _res, s) => {
    soQuemDesenha(s);
    return pesquisar(layoutDe(req.body?.layout), req, empresaDa(s), true);
  }));
  // Teste do SQL de uma banda; a filha usa a primeira linha do teste da mãe
  r.post('/relatorios/rascunho/consulta', rota(async (req, _res, s) => {
    soQuemDesenha(s);
    const { sql, mae, parametros } = objeto(req.body);
    return consultar(sql, Array.isArray(parametros) ? parametros : [], valoresDe(req), empresaDa(s), mae?.banda && mae?.linha ? mae : undefined);
  }));

  r.get('/relatorios/:id', rota(async (req, _res, s) => {
    const l = await doId(req.params.id, s);
    return podeDesenhar(s.role) ? l : { ...l, layout: paraVer(l.layout) };
  }));

  r.put('/relatorios/:id', rota(async (req, _res, s) => {
    soQuemDesenha(s);
    const { id } = await doId(req.params.id, s);
    const d = dadosDe(req.body);
    await conferirCodigo(d.codigo, empresaDa(s), id);
    await pool.query('UPDATE rel_relatorios SET codigo = ?, descricao = ?, layout = ?, usuario_id = ? WHERE id = ?', [d.codigo, d.descricao, d.layout, s.userId ?? null, id]);
    return { id };
  }));

  r.delete('/relatorios/:id', rota(async (req, _res, s) => {
    soQuemDesenha(s);
    const { id } = await doId(req.params.id, s);
    await pool.query('UPDATE rel_relatorios SET ativo = 0, link_publico = NULL, usuario_id = ? WHERE id = ?', [s.userId ?? null, id]);
  }));

  // Link público: quem tem o endereço abre o relatório sem login
  r.post('/relatorios/:id/link', rota(async (req, _res, s) => {
    soQuemDesenha(s);
    const l = await doId(req.params.id, s);
    const link = l.link_publico || randomBytes(16).toString('hex');
    if (!l.link_publico) await pool.query('UPDATE rel_relatorios SET link_publico = ? WHERE id = ?', [link, l.id]);
    return { link };
  }));
  r.delete('/relatorios/:id/link', rota(async (req, _res, s) => {
    soQuemDesenha(s);
    const { id } = await doId(req.params.id, s);
    await pool.query('UPDATE rel_relatorios SET link_publico = NULL WHERE id = ?', [id]);
  }));

  r.post('/relatorios/:id/executar', rota(async (req, _res, s) => {
    const l = await doId(req.params.id, s);
    return executar(l.layout, valoresDe(req), empresaDa(s), podeDesenhar(s.role));
  }));
  r.post('/relatorios/:id/pesquisa', rota(async (req, _res, s) => {
    const l = await doId(req.params.id, s);
    return pesquisar(l.layout, req, empresaDa(s), podeDesenhar(s.role));
  }));

  // --- Sem login: o código do link diz o banco, a filial e o relatório ---
  const publico = (fn: (req: Request, l: Linha) => Promise<unknown>) => async (req: Request, res: Response) => {
    try {
      const { link } = req.params;
      const sql = `SELECT ${CAMPOS} FROM rel_relatorios WHERE link_publico = ? AND ativo = 1`;
      const banco = /^[0-9a-f]{32}$/.test(link) ? await acharBanco(pool, sql, [link]) : undefined;
      if (!banco) return falha('Este link não existe ou foi desativado.', 404);
      res.json(
        await comBanco(banco, async () => {
          const [[l]]: any = await pool.query(sql, [link]);
          return l ? fn(req, montar(l)) : falha('Este link não existe ou foi desativado.', 404);
        }),
      );
    } catch (e) {
      responderErro(res, e, false);
    }
  };
  r.get('/publico/:link', publico(async (_req, l) => ({ descricao: l.descricao, layout: paraVer(l.layout) })));
  r.post('/publico/:link/executar', publico((req, l) => executar(l.layout, valoresDe(req), l.empresa_id, false)));
  r.post('/publico/:link/pesquisa', publico((req, l) => pesquisar(l.layout, req, l.empresa_id, false)));

  return r;
}
