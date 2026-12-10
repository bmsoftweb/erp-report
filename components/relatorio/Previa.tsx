import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Database, Eye, FileDown, Loader2, Printer, RefreshCw, Search, SlidersHorizontal, TriangleAlert, X } from 'lucide-react';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { AvisoErro } from '@/components/AvisoErro';
import { DateField } from '@/components/DateField';
import { INPUT_CLASS, LABEL_CLASS } from '@/components/FormCrm';
import { BOTAO_AZUL, BOTAO_NEUTRO, Modal } from '@/components/Modal';
import { PreviewBand } from '@/components/relatorio/PreviewBand';
import { api, dataBr } from '@/lib/api';
import { paginar } from '@/lib/paginar';
import { formatBankingDecimal, formatBankingInteger, valoresIniciais, type ReportLayout, type ReportParameter } from '@/lib/relatorio';

interface Props {
  layout: ReportLayout;
  titulo: string;
  /** Rotas do relatório (/api/relatorios/5, /api/publico/abc…): recebem /executar e /pesquisa */
  rotas: string;
  /** Desenho ainda não gravado: vai junto em cada pedido */
  rascunho?: boolean;
  /** Sem ele (link público) não há como sair da tela */
  onFechar?: () => void;
}

interface Dados {
  dados: Record<string, any[]>;
  erros: { banda: string; erro: string; sql?: string }[];
  comSql: boolean;
}

const MM: Record<string, [number, number]> = { A3: [297, 420], A4: [210, 297], A5: [148, 210], Letter: [215.9, 279.4], Legal: [215.9, 355.6] };
const ZOOMS = [
  { modo: 'real', rotulo: '100%', dica: 'Tamanho real' },
  { modo: 'largura', rotulo: 'Largura', dica: 'Ajusta à largura da tela' },
  { modo: 'folha', rotulo: 'Folha', dica: 'Mostra a folha inteira' },
] as const;

/** Parâmetros, dados e páginas do relatório, com impressão e PDF. Ocupa a tela toda */
export function Previa({ layout, titulo, rotas, rascunho, onFechar }: Props) {
  const parametros = useMemo(() => layout.parameters ?? [], [layout.parameters]);
  const [valores, setValores] = useState<Record<string, string>>(() => valoresIniciais(parametros));
  const [confirmado, setConfirmado] = useState(!parametros.length);
  const [resultado, setResultado] = useState<Dados | null>(null);
  // O papel mostra os valores com que os dados foram buscados
  const [usados, setUsados] = useState(valores);
  const [ocupado, setOcupado] = useState('');
  const [aviso, setAviso] = useState('');
  const [verErros, setVerErros] = useState(false);
  const [pesquisando, setPesquisando] = useState<ReportParameter | null>(null);
  const [zoom, setZoom] = useState<(typeof ZOOMS)[number]['modo']>('largura');
  const [area, setArea] = useState({ w: 900, h: 600 });
  const areaRef = useRef<HTMLDivElement>(null);

  const corpo = useCallback((v: Record<string, string>) => ({ valores: v, ...(rascunho && { layout }) }), [layout, rascunho]);

  const executar = useCallback(async (v: Record<string, string>) => {
    setOcupado('Buscando os dados…');
    try {
      setResultado(await api<Dados>(`${rotas}/executar`, 'POST', corpo(v)));
      setUsados(v);
      setConfirmado(true);
    } catch (e: any) {
      setAviso(e.message);
    } finally {
      setOcupado('');
    }
  }, [rotas, corpo]);

  // Sem parâmetros, já abre com os dados
  useEffect(() => {
    if (!parametros.length) executar({});
  }, [parametros, executar]);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const medir = () => setArea({ w: Math.max(el.clientWidth - 64, 250), h: Math.max(el.clientHeight - 64, 300) });
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [confirmado]);

  const dados = useMemo(() => resultado?.dados ?? {}, [resultado]);
  const abas = useMemo(() => (resultado ? paginar(layout, dados) : []), [layout, dados, resultado]);
  const total = abas.reduce((n, a) => n + a.pages.length, 0);

  const gerarPdf = async () => {
    const paginas = [...(areaRef.current?.querySelectorAll<HTMLElement>('.report-page') ?? [])];
    if (!paginas.length) return;
    setOcupado('Gerando o PDF…');
    let pdf: jsPDF | null = null;
    try {
      for (const pagina of paginas) {
        const w = parseFloat(pagina.style.width);
        const h = parseFloat(pagina.style.height);
        // Cópia fora da tela, sem a escala do zoom
        const copia = pagina.cloneNode(true) as HTMLElement;
        Object.assign(copia.style, { position: 'fixed', left: '-9999px', top: '0', boxShadow: 'none' });
        document.body.appendChild(copia);
        try {
          const canvas = await html2canvas(copia, { scale: 2.5, useCORS: true, logging: false, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0 });
          const lado = w > h ? 'l' : 'p';
          if (pdf) pdf.addPage([w, h], lado);
          else pdf = new jsPDF({ orientation: lado, unit: 'pt', format: [w, h] });
          pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, w, h);
        } finally {
          copia.remove();
        }
      }
      pdf!.save(`${titulo || 'relatorio'}.pdf`);
    } catch (e: any) {
      console.error(e);
      setAviso(`Não foi possível gerar o PDF: ${e.message}`);
    } finally {
      setOcupado('');
    }
  };

  const [l, a] = MM[layout.paperSize ?? 'A4'] ?? MM.A4;
  const deitado = layout.orientation === 'landscape';
  const [larguraMm, alturaMm] = deitado ? [a, l] : [l, a];

  let numero = 0;
  return createPortal(
    <div className="previa-raiz fixed inset-0 z-40 flex flex-col bg-elegant-bg font-sans text-elegant-text">
      <style>{`
        @media print {
          @page { size: ${larguraMm}mm ${alturaMm}mm; margin: 0; }
          html, body { height: auto !important; overflow: visible !important; background: #fff !important; }
          body > *:not(.previa-raiz) { display: none !important; }
          .previa-raiz { position: static !important; display: block !important; background: #fff !important; }
          .previa-raiz > *:not(.previa-paginas) { display: none !important; }
          .previa-paginas { display: block !important; padding: 0 !important; overflow: visible !important; background: #fff !important; }
          .previa-folha { width: auto !important; height: ${alturaMm}mm !important; min-height: 0 !important; margin: 0 !important; overflow: hidden !important; break-after: page; break-inside: avoid; }
          .previa-folha:last-child { break-after: auto; }
          .previa-escala { position: static !important; transform: none !important; }
          .report-page { box-shadow: none !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      <header className="h-[var(--altura-topo)] shrink-0 px-4 flex items-center gap-2.5 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900">
        {onFechar && (
          <button type="button" onClick={onFechar} title="Voltar" className={`${BOTAO_NEUTRO} px-2.5`}>
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-bold text-stone-900 dark:text-white truncate">{titulo}</h1>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
            {!confirmado ? 'Informe os parâmetros' : resultado ? `${total} ${total === 1 ? 'página' : 'páginas'}` : 'Carregando…'}
          </p>
        </div>
        {confirmado && (
          <>
            <div className="hidden md:flex h-9 p-0.5 rounded-lg border border-stone-300 dark:border-stone-700">
              {ZOOMS.map((z) => (
                <button
                  key={z.modo}
                  type="button"
                  title={z.dica}
                  onClick={() => setZoom(z.modo)}
                  className={`px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors ${zoom === z.modo ? 'bg-blue-600 text-white' : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'}`}
                >
                  {z.rotulo}
                </button>
              ))}
            </div>
            {parametros.length > 0 && (
              <button type="button" onClick={() => setConfirmado(false)} title="Mudar os parâmetros" className={BOTAO_NEUTRO}>
                <SlidersHorizontal className="w-4 h-4" /> <span className="hidden lg:inline">Parâmetros</span>
              </button>
            )}
            <button type="button" onClick={() => executar(usados)} disabled={!!ocupado} title="Buscar os dados de novo" className={BOTAO_NEUTRO}>
              <RefreshCw className="w-4 h-4" /> <span className="hidden lg:inline">Atualizar</span>
            </button>
            <button type="button" onClick={() => window.print()} disabled={!!ocupado || !resultado} title="Abre a impressão do navegador" className={BOTAO_NEUTRO}>
              <Printer className="w-4 h-4" /> <span className="hidden lg:inline">Imprimir</span>
            </button>
            <button type="button" onClick={gerarPdf} disabled={!!ocupado || !resultado} title="Baixa o relatório em PDF" className={BOTAO_AZUL}>
              <FileDown className="w-4 h-4" /> <span className="hidden lg:inline">PDF</span>
            </button>
          </>
        )}
      </header>

      {confirmado && resultado && (resultado.erros.length > 0 || !resultado.comSql) && (
        <div className={`px-4 py-2 shrink-0 flex items-center gap-2.5 text-xs border-b ${resultado.erros.length ? 'bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300' : 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-300'}`}>
          {resultado.erros.length ? <TriangleAlert className="w-4 h-4 shrink-0" /> : <Database className="w-4 h-4 shrink-0" />}
          <span className="flex-1">
            {resultado.erros.length ? 'Parte do relatório não carregou: os dados abaixo estão incompletos.' : 'Demonstração: nenhuma banda tem consulta SQL. Os dados abaixo são fictícios.'}
          </span>
          {resultado.erros.length > 0 && (
            <button type="button" onClick={() => setVerErros(true)} className="font-semibold underline cursor-pointer">
              Ver {resultado.erros.length === 1 ? 'o erro' : `os ${resultado.erros.length} erros`}
            </button>
          )}
        </div>
      )}

      {confirmado ? (
        <div ref={areaRef} className="previa-paginas flex-1 min-h-0 overflow-auto p-8 flex flex-col items-center gap-8 bg-stone-200 dark:bg-stone-950">
          {abas.flatMap((aba) => {
            const detalhe = aba.pages[0]?.find((i) => i.band.type === 'Detail')?.band;
            const linhas = detalhe ? dados[detalhe.id] ?? [] : [];
            const escala = zoom === 'real' ? 1 : Math.min(2, Math.max(0.25, zoom === 'largura' ? area.w / aba.pageWidth : Math.min(area.w / aba.pageWidth, area.h / aba.pageHeight)));
            return aba.pages.map((bandas, i) => {
              const comum = { pageIndex: numero++, totalPages: total, parameterValues: usados, bandDataMap: dados, reportBands: aba.bands };
              return (
                <div key={`${aba.tabId}-${i}`} className="previa-folha relative overflow-hidden shrink-0" style={{ width: aba.pageWidth * escala, height: aba.pageHeight * escala }}>
                  <div className="previa-escala absolute top-0 left-0 origin-top-left" style={{ transform: `scale(${escala})`, width: aba.pageWidth, height: aba.pageHeight }}>
                    <div className="report-page bg-white text-black shadow-lg relative overflow-hidden" style={{ width: aba.pageWidth, height: aba.pageHeight, paddingTop: aba.margins.top || 0 }}>
                      {bandas.map((item, n) => (
                        <PreviewBand key={`${item.band.id}-${n}`} band={item.band} data={item.data} detailRows={item.detailRows ?? linhas} {...comum} />
                      ))}
                      {aba.pageFooterBand?.visible && (
                        <div className="absolute left-0 right-0" style={{ bottom: aba.margins.bottom || 0, height: aba.pageFooterBand.height }}>
                          <PreviewBand band={aba.pageFooterBand} data={linhas[0] ?? {}} detailRows={linhas} {...comum} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            });
          })}
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executar(valores);
            }}
            className="max-w-xl mx-auto p-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xs space-y-4"
          >
            {parametros.map((p, i) => (
              <div key={p.id} className="space-y-1.5">
                <label htmlFor={`par-${p.id}`} className={LABEL_CLASS}>{p.display || p.id}</label>
                <CampoParametro p={p} foco={parametros.findIndex((x) => !valores[x.id]) === i} valor={valores[p.id] ?? ''} onMuda={(v) => setValores((x) => ({ ...x, [p.id]: v }))} onPesquisar={() => setPesquisando(p)} />
              </div>
            ))}
            <div className="flex justify-end gap-2.5 pt-2">
              {onFechar && <button type="button" onClick={onFechar} className={BOTAO_NEUTRO}>Cancelar</button>}
              <button type="submit" disabled={!!ocupado} className={BOTAO_AZUL}>
                <Eye className="w-4 h-4" /> Visualizar
              </button>
            </div>
          </form>
        </div>
      )}

      {ocupado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40">
          <div role="status" className="px-6 py-4 rounded-2xl flex items-center gap-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl text-sm font-semibold">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" /> {ocupado}
          </div>
        </div>
      )}
      {aviso && <AvisoErro mensagem={aviso} onFechar={() => setAviso('')} />}
      {pesquisando && (
        <Pesquisa
          p={pesquisando}
          buscar={() => api(`${rotas}/pesquisa`, 'POST', { ...corpo(valores), parametro: pesquisando.id })}
          onEscolher={(v) => {
            setValores((x) => ({ ...x, [pesquisando.id]: v }));
            setPesquisando(null);
          }}
          onFechar={() => setPesquisando(null)}
        />
      )}
      {verErros && resultado && (
        <Modal titulo="Erros do relatório" icone={TriangleAlert} largura="max-w-3xl" onFechar={() => setVerErros(false)}>
          {resultado.erros.map((e, i) => (
            <div key={i} className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 space-y-2 text-xs">
              <p className="font-bold">{e.banda}</p>
              <p className="text-rose-700 dark:text-rose-300">{e.erro}</p>
              {e.sql && <pre className="p-2.5 rounded-lg bg-stone-100 dark:bg-stone-950 text-[11px] whitespace-pre-wrap max-h-40 overflow-auto">{e.sql}</pre>}
            </div>
          ))}
        </Modal>
      )}
    </div>,
    document.body,
  );
}

const paraIso = (br: string) => (/^\d{2}\/\d{2}\/\d{4}$/.test(br) ? br.split('/').reverse().join('-') : '');

function CampoParametro({ p, valor, foco, onMuda, onPesquisar }: { p: ReportParameter; valor: string; foco: boolean; onMuda: (v: string) => void; onPesquisar: () => void }) {
  const id = `par-${p.id}`;
  const [autoFoco] = useState(foco); // só na abertura: não rouba o foco ao apagar um campo
  if (p.type === 'Data') return <DateField id={id} value={paraIso(valor)} onChange={(iso) => onMuda(dataBr(iso))} />;
  if (p.type === 'Lista')
    return (
      <select id={id} value={valor} onChange={(e) => onMuda(e.target.value)} className={INPUT_CLASS}>
        {(p.listOptions ?? '').split(';').filter(Boolean).map((o) => {
          const [chave, rotulo] = o.split('|');
          return <option key={chave} value={chave}>{rotulo || chave}</option>;
        })}
      </select>
    );
  const formatar = p.type === 'NumeroDecimal' ? formatBankingDecimal : p.type === 'NumeroInteiro' ? formatBankingInteger : (v: string) => v;
  const numero = p.type !== 'Pesquisa';
  return (
    <div className="flex gap-2">
      <input
        id={id}
        type="text"
        autoFocus={autoFoco}
        inputMode={numero ? 'numeric' : undefined}
        value={valor}
        onChange={(e) => onMuda(formatar(e.target.value))}
        onFocus={(e) => e.target.select()}
        placeholder={p.type === 'NumeroDecimal' ? '0,00' : numero ? '0' : undefined}
        className={`${INPUT_CLASS} ${numero ? 'font-mono text-right' : ''}`}
      />
      {p.type === 'Pesquisa' && (
        <button type="button" onClick={onPesquisar} title="Pesquisar" className={`${BOTAO_NEUTRO} px-2.5`}>
          <Search className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

/** Escolha do valor de um parâmetro do tipo Pesquisa: vale a primeira coluna da linha clicada */
function Pesquisa({ p, buscar, onEscolher, onFechar }: { p: ReportParameter; buscar: () => Promise<{ colunas: string[]; linhas: any[] }>; onEscolher: (v: string) => void; onFechar: () => void }) {
  const [r, setR] = useState<{ colunas: string[]; linhas: any[] } | null>(null);
  const [filtro, setFiltro] = useState('');
  const [erro, setErro] = useState('');
  const inicial = useRef(buscar);

  useEffect(() => {
    inicial.current().then(setR, (e) => {
      setR({ colunas: [], linhas: [] });
      setErro(e.message);
    });
  }, []);

  const termo = filtro.toLowerCase();
  const linhas = r?.linhas.filter((l) => Object.values(l).some((v) => String(v ?? '').toLowerCase().includes(termo))) ?? [];
  const mostradas = linhas.slice(0, 200);

  return (
    <Modal titulo={p.display || p.id} subtitulo="Clique na linha para escolher" icone={Search} largura="max-w-3xl" onFechar={onFechar}>
      <div className="relative">
        <input autoFocus type="text" value={filtro} onChange={(e) => setFiltro(e.target.value)} onFocus={(e) => e.target.select()} placeholder="Filtrar" className={`${INPUT_CLASS} pr-8`} />
        {filtro && (
          <button type="button" title="Limpar o filtro" onClick={() => setFiltro('')} className="absolute inset-y-0 right-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {!r ? (
        <p className="py-10 text-center text-xs text-stone-500">Pesquisando…</p>
      ) : !linhas.length ? (
        <p className="py-10 text-center text-xs text-stone-500">Nenhum registro encontrado.</p>
      ) : (
        <div className="max-h-[50vh] overflow-auto border border-stone-200 dark:border-stone-800 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
              <tr>{r.colunas.map((c) => <th key={c} className="px-3 py-2 font-semibold whitespace-nowrap">{c}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {mostradas.map((linha, i) => {
                const escolher = () => onEscolher(String(linha[r.colunas[0]] ?? ''));
                return (
                  <tr key={i} tabIndex={0} onClick={escolher} onKeyDown={(e) => e.key === 'Enter' && escolher()} className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40 focus:bg-blue-50 dark:focus:bg-blue-950/40 outline-none">
                    {r.colunas.map((c) => <td key={c} className={`px-3 py-2 max-w-[260px] truncate ${typeof linha[c] === 'number' ? 'text-right' : ''}`}>{String(linha[c] ?? '')}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {linhas.length > mostradas.length && <p className="text-[11px] text-stone-500">Mostrando {mostradas.length} de {linhas.length}: use o filtro para achar os demais.</p>}
      {erro && <AvisoErro mensagem={erro} onFechar={() => setErro('')} />}
    </Modal>
  );
}
