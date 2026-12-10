import { useState } from 'react';
import { Copy, Database, Loader2, Play, Plus } from 'lucide-react';
import { AvisoErro } from '@/components/AvisoErro';
import { HINT_CLASS, INPUT_CLASS, LABEL_CLASS } from '@/components/FormCrm';
import { BOTAO_AZUL, BOTAO_NEUTRO, Modal } from '@/components/Modal';
import { api } from '@/lib/api';
import { bandaMae, nomeAlias, valoresIniciais, type Band, type ReportLayout, type ReportParameter } from '@/lib/relatorio';

interface Props {
  band: Band;
  report: ReportLayout;
  onClose: () => void;
  onSave: (sqlQuery: string, sqlColumns: string[], aliasName: string, sqlRows: any[]) => void;
  onAddParameter: (param: ReportParameter) => void;
}

/** SQL da banda: escreve, testa no banco do ERP e guarda as colunas, que viram os marcadores [alias.campo] */
export function SqlBanda({ band, report, onClose, onSave, onAddParameter }: Props) {
  const [sql, setSql] = useState(band.sqlQuery ?? '');
  const [alias, setAlias] = useState(band.aliasName || nomeAlias(band.name));
  const [colunas, setColunas] = useState(band.sqlColumns ?? []);
  const [linhas, setLinhas] = useState<any[]>(band.sqlRows ?? []);
  const [testando, setTestando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; tom: 'erro' | 'alerta' | 'sucesso' } | null>(null);

  const params = report.parameters ?? [];
  const faltando = [...new Set([...sql.matchAll(/\[par\.(\w+)\]/gi)].map((m) => m[1]))].filter((id) => !params.some((p) => p.id.toLowerCase() === id.toLowerCase()));
  const mae = bandaMae({ ...band, sqlQuery: sql }, report.bands);
  // A filha é testada com a primeira linha do teste da mãe
  const linhaMae = mae?.sqlRows?.[0];
  const semLinhaMae = !!mae && !linhaMae && /\[(?!par\.)\w+\.\w+\]/i.test(sql);

  const testar = async () => {
    setTestando(true);
    setAviso(null);
    try {
      const r = await api<{ colunas: string[]; linhas: any[] }>('/api/relatorios/rascunho/consulta', 'POST', {
        sql,
        parametros: params,
        valores: valoresIniciais(params),
        mae: mae && linhaMae ? { banda: { ...mae, sqlRows: undefined }, linha: linhaMae } : undefined,
      });
      setColunas(r.colunas);
      // Bastam algumas linhas para conferir e para testar as bandas filhas
      setLinhas(r.linhas.slice(0, 5));
      setAviso({ texto: r.linhas.length ? `Consulta certa: ${r.linhas.length.toLocaleString('pt-BR')} linha(s).` : 'Consulta certa, mas sem nenhuma linha.', tom: r.linhas.length ? 'sucesso' : 'alerta' });
    } catch (e: any) {
      setAviso({ texto: e.message, tom: 'erro' });
    } finally {
      setTestando(false);
    }
  };

  const copiar = (texto: string) =>
    navigator.clipboard.writeText(texto).then(
      () => setAviso({ texto: `${texto} copiado.`, tom: 'sucesso' }),
      () => setAviso({ texto: 'O navegador não deixou copiar.', tom: 'erro' }),
    );

  return (
    <Modal
      titulo="SQL da banda"
      subtitulo={band.name}
      icone={Database}
      largura="max-w-3xl"
      onFechar={onClose}
      rodape={
        <>
          <button type="button" onClick={onClose} className={BOTAO_NEUTRO}>Cancelar</button>
          <button type="button" onClick={() => onSave(sql, sql.trim() ? colunas : [], alias, sql.trim() ? linhas : [])} className={BOTAO_AZUL}>Aplicar</button>
        </>
      }
    >
      <div className="space-y-1.5">
        <label htmlFor="sql-alias" className={LABEL_CLASS}>Identificador</label>
        <div className="flex items-center gap-2.5">
          <input id="sql-alias" type="text" value={alias} onChange={(e) => setAlias(e.target.value.replace(/\W/g, ''))} onFocus={(e) => e.target.select()} placeholder="ex.: pedidos" className={`${INPUT_CLASS} font-mono`} />
          <button type="button" onClick={testar} disabled={testando || !sql.trim() || faltando.length > 0 || semLinhaMae} className={BOTAO_AZUL}>
            {testando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} Testar
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sql-texto" className={LABEL_CLASS}>Consulta</label>
        <textarea
          id="sql-texto"
          autoFocus
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          spellCheck={false}
          rows={9}
          placeholder={'SELECT id, nome\n  FROM cad_pessoas\n WHERE grupo_id = (SELECT grupo_id FROM sys_empresas WHERE id = :empresa)'}
          className={`${INPUT_CLASS} font-mono resize-y`}
        />
        <p className={HINT_CLASS}>
          Só SELECT, no banco do ERP. <code>:empresa</code> é a filial do usuário: use em toda consulta para não misturar empresas. <code>[par.id]</code> é um parâmetro e{' '}
          <code>[banda.campo]</code>, um campo da banda mãe. Os parâmetros de data chegam como texto: <code>STR_TO_DATE([par.inicio], '%d/%m/%Y')</code>.
        </p>
      </div>

      {sql.trim() && !/:empresa\b/.test(sql) && !mae && (
        <p className="p-2.5 rounded-lg border text-xs bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300">
          Esta consulta não usa <code>:empresa</code>: pode trazer dados de outras filiais.
        </p>
      )}
      {semLinhaMae && (
        <p className="p-2.5 rounded-lg border text-xs bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300">
          Para testar, abra antes o SQL da banda mãe ({mae.name}), clique em Testar e em Aplicar: o teste desta usa a primeira linha dela.
        </p>
      )}
      {faltando.map((id) => (
        <div key={id} className="p-2.5 rounded-lg border flex items-center justify-between gap-2.5 text-xs bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300">
          <span>O parâmetro <b>{id}</b> não está cadastrado no relatório.</span>
          <button type="button" onClick={() => onAddParameter({ id, display: id, type: 'NumeroInteiro', defaultValue: '0' })} className={BOTAO_NEUTRO}>
            <Plus className="w-4 h-4" /> Criar parâmetro
          </button>
        </div>
      ))}

      {colunas.length > 0 && (
        <div className="space-y-1.5">
          <span className={LABEL_CLASS}>Campos (clique para copiar)</span>
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
            {colunas.map((c) => (
              <button key={c} type="button" onClick={() => copiar(`[${alias}.${c}]`)} className="px-2 py-1 rounded-md flex items-center gap-1.5 text-[11px] font-mono border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer">
                <Copy className="w-3 h-3" /> {alias}.{c}
              </button>
            ))}
          </div>
        </div>
      )}
      {linhas.length > 0 && (
        <div className="overflow-x-auto border border-stone-200 dark:border-stone-800 rounded-xl">
          <table className="w-full text-[11px] text-left">
            <thead className="bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
              <tr>{colunas.map((c) => <th key={c} className="px-2.5 py-2 font-semibold whitespace-nowrap">{c}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {linhas.map((l, i) => (
                <tr key={i}>{colunas.map((c) => <td key={c} className={`px-2.5 py-1.5 max-w-[180px] truncate ${typeof l[c] === 'number' ? 'text-right' : ''}`}>{String(l[c] ?? '')}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {aviso && <AvisoErro mensagem={aviso.texto} tom={aviso.tom} onFechar={() => setAviso(null)} />}
    </Modal>
  );
}
