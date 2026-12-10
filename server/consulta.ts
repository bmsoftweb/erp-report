import mysql from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { abasDo, aliasDaBanda, bandaMae, generateSampleData, type Band, type ReportLayout, type ReportParameter } from '../lib/relatorio.js';
import { bancoAtual } from './banco.js';
import { masterPool } from './db.js';
import { falha } from './http.js';

/**
 * Consultas dos relatórios. O SQL é escrito por quem desenha (níveis super e admin) e roda no banco da sessão, numa transação somente
 * leitura. Quem usa o relatório só manda os valores dos parâmetros, que entram sempre escapados.
 * Teste: npx tsx server/consulta.test.ts
 */
export type Valores = Record<string, unknown>;
export interface Mae {
  banda: Band;
  linha: Record<string, unknown>;
}

// Mesma regra do SQL próprio das pesquisas (pesquisaCatalogo.ts do erp-vendas)
const COLUNAS_BLOQUEADAS = /senha|hash|token|secret|password|api_key/i;
const MAX_LINHAS = 20_000;
const MAX_SEGUNDOS = 30;

// Texto entre aspas | nome entre crases | comentários | [alias.campo] | par.campo | :empresa | aspas ou comentário sem fechar
const PARTES =
  /'(?:[^'\\]|\\[\s\S]|'')*'|"(?:[^"\\]|\\[\s\S]|"")*"|`[^`]*`|--(?=\s|$)[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|\[(\w+)\.(\w+)\]|\bpar\.(\w+)|:empresa\b|['"`]|\/\*/g;
const MARCADOR = /\[(\w+)\.(\w+)\]|\bpar\.(\w+)/gi;
const SEM_FECHAR = /^(['"`]|\/\*)$/;

/** Só um SELECT; devolve o SQL sem o ";" do fim */
export function validarSql(sql: unknown): string {
  const s = String(sql ?? '').trim().replace(/\s*;\s*$/, '');
  if (!s) falha('Informe o SQL.');
  if (s.length > 30_000) falha('SQL muito grande (máximo 30.000 caracteres).');
  // Fora de textos e comentários, para um ";" dentro de aspas não atrapalhar
  const semTextos = s.replace(PARTES, (m) => {
    if (SEM_FECHAR.test(m)) falha('Aspas ou comentário sem fechar no SQL.');
    if (/^\/\*[!+]/.test(m)) falha('Comentário executável (/*! ou /*+) não é permitido.');
    return /^['"]/.test(m) ? "''" : /^(--|#|\/\*)/.test(m) ? ' ' : m;
  });
  if (!/^[\s(]*(select|with)\b/i.test(semTextos)) falha('O SQL tem que começar com SELECT.');
  if (semTextos.includes(';')) falha('Só um comando: tire o ";".');
  if (/\binto\b/i.test(semTextos)) falha('INTO não é permitido.');
  if (/\bfor\s+(update|share)\b|\b(load_file|sleep|benchmark|get_lock)\s*\(/i.test(semTextos)) falha('O SQL usa um comando que não é permitido em relatório.');
  if (COLUNAS_BLOQUEADAS.test(semTextos)) falha('O SQL não pode usar colunas de senha, hash ou token.');
  return s;
}

/** Valor do parâmetro como número ou texto: "1.467,45" → 1467.45; inteiro → só os dígitos */
function valorParametro(p: ReportParameter, v: unknown): number | string {
  const texto = typeof v === 'string' || typeof v === 'number' ? String(v) : '';
  if (p.type !== 'NumeroDecimal' && p.type !== 'NumeroInteiro') return texto;
  return Number(texto.replace(/\D/g, '') || 0) / (p.type === 'NumeroDecimal' ? 100 : 1);
}

/** Campo da linha da banda mãe (ou das mães dela, que vêm juntas como "alias.campo"), sem diferenciar maiúsculas */
function valorDaMae({ banda, linha }: Mae, alias: string, campo: string): unknown {
  const achar = (chave: string) => Object.keys(linha).find((k) => k.toLowerCase() === chave.toLowerCase());
  const k = achar(`${alias}.${campo}`) ?? achar(`${aliasDaBanda(banda)}.${campo}`) ?? achar(campo);
  return k ? linha[k] : falha(`O campo [${alias}.${campo}] não existe na banda mãe.`);
}

/**
 * Troca os marcadores do SQL pelos valores, numa passada só (valor nunca é relido como marcador).
 * Entre aspas entra só o conteúdo escapado ('%[par.nome]%'); fora delas, número ou texto já com aspas.
 */
export function montarSql(sql: string, params: ReportParameter[], valores: Valores, empresa: number, mae?: Mae): string {
  const valor = (alias: string | undefined, campo: string): unknown => {
    if (!alias || alias.toLowerCase() === 'par') {
      const p = params.find((x) => x.id === campo) ?? params.find((x) => x.id.toLowerCase() === campo.toLowerCase());
      if (!p) return falha(`O parâmetro "${campo}" não está cadastrado no relatório.`);
      return valorParametro(p, Object.hasOwn(valores, p.id) ? valores[p.id] : p.defaultValue);
    }
    if (!mae) return falha(`O SQL usa [${alias}.${campo}], mas não há banda mãe com esse nome.`);
    return valorDaMae(mae, alias, campo);
  };
  return sql.replace(PARTES, (m, alias, campo, par) => {
    if (SEM_FECHAR.test(m)) falha('Aspas ou comentário sem fechar no SQL.');
    if (m === ':empresa') return String(Number(empresa));
    if (/^['"]/.test(m)) return m.replace(MARCADOR, (_x, a, c, p) => mysql.escape(String(valor(a, c ?? p) ?? '')).slice(1, -1));
    if (!campo && !par) return m;
    const v = valor(alias, campo ?? par);
    return v === null || v === undefined ? 'NULL' : mysql.escape(typeof v === 'number' ? v : String(v));
  });
}

/** Banco que o SQL cita fora o do usuário ("bmerp_000000.tabela"), ou undefined. Recebe o SQL já com os valores */
export function outroBanco(sql: string, bancos: string[], atual: string): string | undefined {
  const nomes = sql.replace(PARTES, (m) => (/^['"]/.test(m) ? "''" : /^(--|#|\/\*)/.test(m) ? ' ' : m.startsWith('`') ? m.slice(1, -1) : m)).toLowerCase();
  const citados = new Set([...nomes.matchAll(/([\w$-]+)\s*\./g)].map((x) => x[1]));
  return bancos.find((b) => b.toLowerCase() !== atual.toLowerCase() && citados.has(b.toLowerCase()));
}

type Ler = (sql: string) => ReturnType<typeof ler>;

/** Uma conexão em transação somente leitura para todas as consultas do relatório */
async function emLeitura<T>(fn: (ler: Ler) => Promise<T>): Promise<T> {
  const c = await masterPool.getConnection();
  try {
    await c.query(`SET SESSION max_execution_time = ${MAX_SEGUNDOS * 1000}`).catch(() => undefined); // MariaDB não tem
    await c.query('START TRANSACTION READ ONLY');
    // O usuário do MySQL enxerga todos os bancos; o relatório, só o de quem está logado
    const [lista]: any = await c.query('SHOW DATABASES');
    const bancos = lista.map((l: any) => String(Object.values(l)[0]));
    return await fn((sql) => {
      const outro = outroBanco(sql, bancos, bancoAtual());
      return outro ? falha(`O relatório só lê o banco do usuário: tire "${outro}." do SQL.`) : ler(c, sql);
    });
  } finally {
    await c.query('ROLLBACK').catch(() => undefined);
    await c.query('SET SESSION max_execution_time = DEFAULT').catch(() => undefined);
    c.release();
  }
}

async function ler(c: PoolConnection, sql: string): Promise<{ colunas: string[]; linhas: Record<string, unknown>[] }> {
  // Datas como texto: virariam Date em UTC no JSON, e o dia podia mudar
  const [linhas, campos]: any = await c.query({ sql, dateStrings: true } as any);
  if (linhas.length > MAX_LINHAS) falha(`A consulta trouxe mais de ${MAX_LINHAS.toLocaleString('pt-BR')} linhas: use parâmetros para filtrar.`);
  // SELECT * traz colunas de senha sem citá-las: saem do resultado
  const barradas: string[] = campos.filter((f: any) => COLUNAS_BLOQUEADAS.test(f.name) || COLUNAS_BLOQUEADAS.test(f.orgName ?? '')).map((f: any) => f.name);
  for (const l of linhas) for (const b of barradas) delete l[b];
  return { colunas: campos.map((f: any) => f.name).filter((n: string) => !barradas.includes(n)), linhas };
}

const mensagem = (e: any) =>
  e?.code === 'ER_QUERY_TIMEOUT' ? `A consulta passou de ${MAX_SEGUNDOS} segundos.` : String(e?.sqlMessage || e?.message || 'Falha na consulta.');

/** Consulta avulsa: teste do SQL no desenho e busca dos parâmetros do tipo Pesquisa */
export async function consultar(sql: unknown, params: ReportParameter[], valores: Valores, empresa: number, mae?: Mae) {
  const pronto = montarSql(validarSql(sql), params, valores, empresa, mae);
  try {
    return { ...(await emLeitura((lerSql) => lerSql(pronto))), sql: pronto };
  } catch (e: any) {
    return falha(mensagem(e), e?.status ?? 400);
  }
}

export interface Resultado {
  /** Linhas por banda; as de banda filha ficam em "<id da banda>_<_rowId da linha mãe>" */
  dados: Record<string, Record<string, unknown>[]>;
  erros: { banda: string; erro: string; sql?: string }[];
  /** Alguma banda tem SQL (senão, é só demonstração) */
  comSql: boolean;
}

/** Roda o SQL de todas as bandas, das mães para as filhas. `detalhes`: mostra o SQL e o erro do MySQL (só para quem desenha) */
export async function executar(report: ReportLayout, valores: Valores, empresa: number, detalhes: boolean): Promise<Resultado> {
  const params = report.parameters ?? [];
  const dados: Resultado['dados'] = {};
  const erros: Resultado['erros'] = [];
  let comSql = false;
  let total = 0;

  // Dados fictícios só na demonstração (relatório sem nenhuma consulta); senão, a banda sem SQL sai uma vez, com o texto fixo
  const demonstracao = !abasDo(report).some((a) => a.bands?.some((b) => b.sqlQuery?.trim()));
  const exemplo = (b: Band) =>
    !demonstracao ? [{}] : generateSampleData(b.components.filter((c) => /^DB(Text|Number|Date)$/.test(c.type)).map((c) => (c.props.field ?? '').replace(/[[\]]/g, '')).filter(Boolean));

  await emLeitura(async (lerSql) => {
    for (const aba of abasDo(report)) {
      const bandas = aba.bands ?? [];
      const chaves = new Map<string, string[]>(); // banda já rodada → chaves dela em `dados`

      const rodar = async (b: Band, mae?: Mae): Promise<boolean> => {
        const chave = mae ? `${b.id}_${mae.linha._rowId}` : b.id;
        chaves.set(b.id, [...(chaves.get(b.id) ?? []), chave]);
        let sql = b.sqlQuery ?? '';
        let linhas: Record<string, unknown>[] = [];
        let ok = true;
        if (sql.trim()) {
          comSql = true;
          try {
            sql = montarSql(validarSql(sql), params, valores, empresa, mae);
            const r = await lerSql(sql);
            total += r.linhas.length;
            if (total > MAX_LINHAS) falha(`O relatório passou de ${MAX_LINHAS.toLocaleString('pt-BR')} linhas: use parâmetros para filtrar.`);
            const alias = aliasDaBanda(b);
            linhas = r.linhas.map((l) => ({ ...l, ...Object.fromEntries(Object.entries(l).map(([k, v]) => [`${alias}.${k}`, v])) }));
          } catch (e: any) {
            // Consulta com erro fica sem linhas: dado inventado num relatório de verdade engana quem lê
            ok = false;
            if (!detalhes) console.error(`Relatório "${report.name}", banda "${b.name}":`, e);
            erros.push({
              banda: report.tabs && report.tabs.length > 1 ? `${aba.name} - ${b.name}` : b.name,
              erro: detalhes ? mensagem(e) : 'Não foi possível carregar os dados desta parte do relatório.',
              ...(detalhes && { sql }),
            });
          }
        } else linhas = exemplo(b);
        dados[chave] = linhas.map((l, i) => ({ ...mae?.linha, ...l, _rowId: `${chave}_${i}` }));
        return ok;
      };

      let faltam = [...bandas];
      while (faltam.length) {
        const b = faltam.find((x) => {
          const m = bandaMae(x, bandas);
          return !m || chaves.has(m.id);
        });
        if (!b) {
          erros.push({ banda: faltam.map((x) => x.name).join(', '), erro: 'As bandas dependem umas das outras em círculo.' });
          break;
        }
        faltam = faltam.filter((x) => x !== b);
        const mae = bandaMae(b, bandas);
        if (!mae) {
          await rodar(b);
          continue;
        }
        chaves.set(b.id, []);
        // ponytail: uma consulta por linha da mãe; juntar num IN (...) se relatório grande ficar lento
        // Errou numa linha, erraria em todas: para na primeira
        for (const linha of (chaves.get(mae.id) ?? []).flatMap((k) => dados[k])) if (!(await rodar(b, { banda: mae, linha }))) break;
      }
    }
  });
  return { dados, erros, comSql };
}
