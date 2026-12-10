import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlignCenter, AlignLeft, AlignStartVertical, ArrowLeft, BringToFront, CalendarDays, ChevronDown, ChevronRight, ChevronUp, Clipboard, Clock, Copy, Database, Download, Eye, Grid, Hash, Image as ImageIcon, Loader2, Maximize2, Minus, MousePointer2, NotebookPen, Pencil, Plus, Redo2, Ruler, Save, Scissors, SendToBack, Settings2, SlidersHorizontal, Square, Trash2, Type, Undo2, Upload, ZoomIn, ZoomOut } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { AvisoErro } from '@/components/AvisoErro';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { BOTAO_AZUL, BOTAO_NEUTRO, Modal } from '@/components/Modal';
import { RodapeSistema } from '@/components/RodapeSistema';
import { BandComponent } from '@/components/relatorio/BandComponent';
import { Previa } from '@/components/relatorio/Previa';
import { BandProperties, ComponentProperties, ReportParametersConfig, ReportProperties, ReportTree } from '@/components/relatorio/Propriedades';
import { SqlBanda } from '@/components/relatorio/SqlBanda';
import { api } from '@/lib/api';
import { useRouter } from '@/lib/nav';
import { INPUT_CLASS, LABEL_CLASS } from '@/components/FormCrm';
import { bandasNovas, DEFAULT_GRID_SIZE, INITIAL_ZOOM, NOMES_BANDA, NOMES_COMPONENTE, generateId, layoutNovo, limparLayout, podeDesenhar, abasDo, type BandType, type ComponentProps, type ReportComponent, type Band, type TabDesign, type ReportLayout } from '@/lib/relatorio';
import { cn } from '@/lib/utils';

interface Ids {
  id: number | null;
  codigo: string;
  descricao: string;
}
interface Inicial extends Ids {
  layout: ReportLayout;
}

/** O que conta como alteração: as abas (a aberta vem da raiz), os parâmetros e a grade. Não a aba em que se está */
const assinatura = (r: ReportLayout) => JSON.stringify(limparLayout([abasDo(r), r.parameters ?? [], r.gridSize ?? null]));

const chaveRascunho = (id: number | null) => `report_rascunho_${id ?? 'novo'}`;
function lerRascunho(id: number | null): ReportLayout | null {
  try {
    const v = JSON.parse(localStorage.getItem(chaveRascunho(id)) || 'null');
    return v ? layoutNovo(v) : null;
  } catch {
    return null;
  }
}
function apagarRascunho(id: number | null) {
  try {
    localStorage.removeItem(chaveRascunho(id));
  } catch {
    // sem storage não há rascunho
  }
}

/** Abre o relatório da rota (/desenhar/5 ou /desenhar/novo) */
export default function DesenharPage() {
  const { id } = useParams();
  const router = useRouter();
  const [inicial, setInicial] = useState<Inicial | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    (async () => {
      const u = await api('/api/user');
      if (!podeDesenhar(u.role)) throw new Error('Só os níveis super e admin desenham relatórios.');
      if (id === 'novo') return setInicial({ id: null, codigo: '', descricao: '', layout: layoutNovo() });
      const r = await api(`/api/relatorios/${id}`);
      setInicial({ id: r.id, codigo: r.codigo, descricao: r.descricao, layout: layoutNovo(r.layout) });
    })().catch((e) => setErro(e.message));
  }, [id]);

  if (inicial) return <Designer inicial={inicial} />;
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-3 bg-elegant-bg font-sans text-sm text-stone-500 dark:text-stone-400">
      {erro ? (
        <>
          <p>{erro}</p>
          <button type="button" onClick={() => router.push('/relatorios')} className="font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">Voltar aos relatórios</button>
        </>
      ) : (
        <Loader2 className="w-8 h-8 animate-spin" />
      )}
    </main>
  );
}

/** Código e descrição, pedidos na primeira gravação e ao clicar no nome do relatório */
function Identificacao({ inicial, onSalvar, onFechar }: { inicial: Ids; onSalvar: (codigo: string, descricao: string) => Promise<void>; onFechar: () => void }) {
  const [codigo, setCodigo] = useState(inicial.codigo);
  const [descricao, setDescricao] = useState(inicial.descricao);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro('');
    try {
      await onSalvar(codigo.trim(), descricao.trim());
    } catch (x: any) {
      setErro(x.message);
      setSalvando(false);
    }
  };
  return (
    <Modal
      titulo="Salvar relatório"
      icone={Save}
      onFechar={onFechar}
      rodape={
        <>
          <button type="button" onClick={onFechar} className={BOTAO_NEUTRO}>Cancelar</button>
          <button type="submit" form="form-identificacao" disabled={salvando} className={BOTAO_AZUL}>Salvar</button>
        </>
      }
    >
      <form id="form-identificacao" onSubmit={enviar} className="space-y-4">
        <label className="block space-y-1.5">
          <span className={LABEL_CLASS}>Código</span>
          <input type="text" required autoFocus maxLength={30} value={codigo} onChange={(e) => setCodigo(e.target.value)} onFocus={(e) => e.target.select()} className={INPUT_CLASS} />
        </label>
        <label className="block space-y-1.5">
          <span className={LABEL_CLASS}>Descrição</span>
          <input type="text" required maxLength={150} value={descricao} onChange={(e) => setDescricao(e.target.value)} onFocus={(e) => e.target.select()} className={INPUT_CLASS} />
        </label>
      </form>
      {erro && <AvisoErro mensagem={erro} onFechar={() => setErro('')} />}
    </Modal>
  );
}

/** Desenho do relatório. Só os níveis super e admin chegam aqui; o servidor confere de novo em cada rota */
function Designer({ inicial }: { inicial: Inicial }) {
  const router = useRouter();
  const [report, _setReport] = useState<ReportLayout>(inicial.layout);
  const [ids, setIds] = useState<Ids>({ id: inicial.id, codigo: inicial.codigo, descricao: inicial.descricao });
  const salvo = useRef(assinatura(inicial.layout));
  const [salvando, setSalvando] = useState(false);
  const [identificando, setIdentificando] = useState(false);
  const [rascunho, setRascunho] = useState(() => lerRascunho(inicial.id));
  const [descartando, setDescartando] = useState<(() => void) | null>(null);
  const [excluindoComp, setExcluindoComp] = useState(false);
  const [abaExcluindo, setAbaExcluindo] = useState<TabDesign | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; tom: 'erro' | 'sucesso' } | null>(null);
  const avisar = (texto: string, tom: 'erro' | 'sucesso' = 'sucesso') => setAviso({ texto, tom });

  // A raiz do desenho é a aba aberta: trocar de aba carrega a outra na raiz; editar devolve a raiz para a aba
  const syncReportTabs = useCallback((prev: ReportLayout, next: ReportLayout): ReportLayout => {
    const tabs = [...(next.tabs ?? [])];
    const activeId = next.activeTabId;
    const prevActiveId = prev.activeTabId;
    
    if (prevActiveId && prevActiveId !== activeId) {
      // 1. Tab changed! Load the target tab's properties from 'tabs' array into the root of 'next'
      const newActiveTab = tabs.find(t => t.id === activeId);
      if (newActiveTab) {
        return {
          ...next,
          activeTabId: activeId,
          tabs,
          pageWidth: newActiveTab.pageWidth,
          pageHeight: newActiveTab.pageHeight,
          margins: newActiveTab.margins,
          bands: newActiveTab.bands,
          paperSize: newActiveTab.paperSize,
          orientation: newActiveTab.orientation,
        };
      }
    } else {
      // 2. Tab did NOT change (editing). Save root modifications into the active tab in 'tabs'.
      const activeIndex = tabs.findIndex(t => t.id === activeId);
      if (activeIndex !== -1) {
        tabs[activeIndex] = {
          ...tabs[activeIndex],
          pageWidth: next.pageWidth,
          pageHeight: next.pageHeight,
          margins: next.margins,
          bands: next.bands,
          paperSize: next.paperSize,
          orientation: next.orientation,
        };
      }
    }
    
    return {
      ...next,
      activeTabId: activeId,
      tabs
    };
  }, []);

  const setReport = useCallback((val: ReportLayout | ((prev: ReportLayout) => ReportLayout)) => {
    _setReport(prev => {
      const next = typeof val === 'function' ? val(prev) : val;
      return syncReportTabs(prev, next);
    });
  }, [syncReportTabs]);

  const setReportRef = useRef(setReport);
  useEffect(() => {
    setReportRef.current = setReport;
  }, [setReport]);

  const reportRef = useRef(report);
  reportRef.current = report;

  const currentGridSize = report.gridSize || DEFAULT_GRID_SIZE;

  const [selectedId, setSelectedId] = useState<{ bandId: string; componentId?: string } | null>(null);
  const [snappingLines, setSnappingLines] = useState<{ bandId: string; x?: number[]; y?: number[] } | null>(null);
  const [zoom, setZoom] = useState(INITIAL_ZOOM);
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [showRulers, setShowRulers] = useState(true);
  const [history, setHistory] = useState<ReportLayout[]>(() => [structuredClone(inicial.layout)]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const historyIndexRef = useRef(0);
  useEffect(() => {
    historyIndexRef.current = historyIndex;
  }, [historyIndex]);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'palette' | 'tree'>('palette');
  const [showReportProps, setShowReportProps] = useState(false);
  const [showReportParams, setShowReportParams] = useState(false);
  const [sqlModalBandId, setSqlModalBandId] = useState<string | null>(null);
  const [bandToDeleteId, setBandToDeleteId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    bandId: string;
    component?: ReportComponent;
  } | null>(null);
  const [copiedComponent, setCopiedComponent] = useState<ReportComponent | null>(null);

  const [rulerOffsets, setRulerOffsets] = useState({ paperLeft: 0, paperTop: 0 });

  const updateRulerOffsets = useCallback(() => {
    const paperEl = document.getElementById('report-paper');
    const rulerHEl = document.getElementById('ruler-horizontal');
    const rulerVEl = document.getElementById('ruler-vertical');
    if (paperEl && rulerHEl && rulerVEl) {
      const paperRect = paperEl.getBoundingClientRect();
      const rulerHRect = rulerHEl.getBoundingClientRect();
      const rulerVRect = rulerVEl.getBoundingClientRect();
      setRulerOffsets({
        paperLeft: paperRect.left - rulerHRect.left,
        paperTop: paperRect.top - rulerVRect.top,
      });
    }
  }, []);

  useEffect(() => {
    const handleGlobalClick = () => {
      setContextMenu(null);
    };
    document.addEventListener('click', handleGlobalClick);
    return () => {
      document.removeEventListener('click', handleGlobalClick);
    };
  }, []);

  useEffect(() => {
    if (selectedId) {
      setShowReportProps(false);
    }
  }, [selectedId]);

  const sqlVariables: string[] = [];
  report.bands.forEach(b => {
    const alias = b.aliasName || b.name;
    if (b.sqlColumns && b.sqlColumns.length > 0) {
      b.sqlColumns.forEach(col => {
        sqlVariables.push(`[${alias}.${col}]`);
      });
    }
  });

  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const handleUpdate = () => {
      updateRulerOffsets();
    };

    canvas.addEventListener('scroll', handleUpdate);
    window.addEventListener('resize', handleUpdate);
    
    const observer = new MutationObserver(handleUpdate);
    observer.observe(canvas, { childList: true, subtree: true, attributes: true });

    // Initial call
    handleUpdate();

    // Small interval to make sure we correct any lazy/slow layout shifts
    const interval = setInterval(handleUpdate, 500);

    return () => {
      canvas.removeEventListener('scroll', handleUpdate);
      window.removeEventListener('resize', handleUpdate);
      observer.disconnect();
      clearInterval(interval);
    };
  }, [updateRulerOffsets, zoom, report]);

  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingTabName, setEditingTabName] = useState<string>('');

  // --- Stable Refs for Callback Hooks ---
  const saveToHistoryRef = useRef<(currentReport: ReportLayout) => void>(() => {});

  // --- History Management ---

  const saveToHistory = useCallback((layout: ReportLayout) => {
    const currentReport = { ...layout, tabs: abasDo(layout) };
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndexRef.current + 1);
      newHistory.push(JSON.parse(JSON.stringify(currentReport)));
      if (newHistory.length > 50) newHistory.shift();
      return newHistory;
    });
    setHistoryIndex(prev => Math.min(prev + 1, 49));
  }, []);

  useEffect(() => {
    saveToHistoryRef.current = saveToHistory;
  }, [saveToHistory]);

  // --- Tab Management ---

  const switchTab = useCallback((targetTabId: string) => {
    setReportRef.current(prev => {
      if (!prev.tabs || prev.tabs.length === 0) return prev;
      const targetTab = prev.tabs.find(t => t.id === targetTabId);
      if (!targetTab) return prev;
      
      return {
        ...prev,
        activeTabId: targetTabId,
      };
    });
    setSelectedId(null);
  }, []);

  const addTab = useCallback(() => {
    setReportRef.current(prev => {
      const currentTabs = prev.tabs || [];
      const newTabId = `tab-${Date.now()}`;
      const newTabName = `Aba ${currentTabs.length + 1}`;
      
      const defaultBands = bandasNovas(`b-${newTabId}-`, `dados_${currentTabs.length + 1}`);

      const newTab: TabDesign = {
        id: newTabId,
        name: newTabName,
        pageWidth: prev.pageWidth || 794,
        pageHeight: prev.pageHeight || 1123,
        margins: prev.margins ? { ...prev.margins } : { top: 40, right: 40, bottom: 40, left: 40 },
        bands: defaultBands,
        paperSize: prev.paperSize || 'A4',
        orientation: prev.orientation || 'portrait'
      };

      const updatedReport = {
        ...prev,
        activeTabId: newTabId,
        tabs: [...currentTabs, newTab],
      };
      
      setTimeout(() => saveToHistoryRef.current(updatedReport), 0);
      return updatedReport;
    });
    setSelectedId(null);
  }, []);

  const deleteTab = useCallback((tabId: string) => {
    setReportRef.current(prev => {
      const currentTabs = prev.tabs || [];
      if (currentTabs.length <= 1) return prev;

      const filteredTabs = currentTabs.filter(t => t.id !== tabId);
      let newActiveId = prev.activeTabId;
      if (newActiveId === tabId) {
        newActiveId = filteredTabs[0].id;
      }

      const updatedReport = {
        ...prev,
        activeTabId: newActiveId,
        tabs: filteredTabs,
      };

      setTimeout(() => saveToHistoryRef.current(updatedReport), 0);
      return updatedReport;
    });
    setSelectedId(null);
  }, []);

  const renameTab = useCallback((tabId: string, newName: string) => {
    setReportRef.current(prev => {
      const currentTabs = prev.tabs || [];
      const updatedTabs = currentTabs.map(t => {
        if (t.id === tabId) {
          return { ...t, name: newName };
        }
        return t;
      });

      const updatedReport = {
        ...prev,
        tabs: updatedTabs,
      };

      setTimeout(() => saveToHistoryRef.current(updatedReport), 0);
      return updatedReport;
    });
  }, []);

  const moveTab = useCallback((tabId: string, direction: 'left' | 'right') => {
    setReportRef.current(prev => {
      const currentTabs = prev.tabs || [];
      const idx = currentTabs.findIndex(t => t.id === tabId);
      if (idx === -1) return prev;

      const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= currentTabs.length) return prev;

      const updatedTabs = [...currentTabs];
      const temp = updatedTabs[idx];
      updatedTabs[idx] = updatedTabs[targetIdx];
      updatedTabs[targetIdx] = temp;

      const updatedReport = {
        ...prev,
        tabs: updatedTabs,
      };

      setTimeout(() => saveToHistoryRef.current(updatedReport), 0);
      return updatedReport;
    });
  }, []);

  const dragInfo = useRef<{ bandId: string; componentId: string; startX: number; startY: number; initialX: number; initialY: number } | null>(null);

  const undo = () => {
    if (historyIndex > 0) {
      const prevReport = history[historyIndex - 1];
      _setReport(structuredClone(prevReport));
      setHistoryIndex(historyIndex - 1);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const nextReport = history[historyIndex + 1];
      _setReport(structuredClone(nextReport));
      setHistoryIndex(historyIndex + 1);
    }
  };

  // --- Actions ---

  const addComponent = (bandId: string, type: string, x: number, y: number) => {
    const id = generateId('comp');
    const isSingleLine = ['Label', 'DBText', 'DBNumber', 'DBDate', 'PageNumber', 'HoraImpressao'].includes(type);
    
    const newComponent: ReportComponent = {
      id,
      type,
      x: snapToGrid ? Math.round(x / currentGridSize) * currentGridSize : x,
      y: snapToGrid ? Math.round(y / currentGridSize) * currentGridSize : y,
      width: 150,
      height: 24,
      props: {
        text: type === 'Label' ? 'Novo texto' : undefined,
        field: type === 'DBText' ? '[CAMPO]' : type === 'DBNumber' ? '[NÚMERO]' : type === 'DBDate' ? '[DATA]' : undefined,
        fontSize: 11,
        color: '#000000',
        align: isSingleLine ? 'center' : 'left',
        valign: isSingleLine ? 'middle' : 'top',
        visible: true,
      }
    };

    const newReport = { ...report };
    const band = newReport.bands.find(b => b.id === bandId);
    if (band) {
      band.components.push(newComponent);
      setReport(newReport);
      saveToHistory(newReport);
      setSelectedId({ bandId, componentId: newComponent.id });
    }
  };

  const updateComponent = (bandId: string, compId: string, updates: Partial<ReportComponent> | { props: Partial<ComponentProps> }) => {
    const newReport = JSON.parse(JSON.stringify(report));
    const band = newReport.bands.find((b: Band) => b.id === bandId);
    if (band) {
      const comp = band.components.find((c: ReportComponent) => c.id === compId);
      if (comp) {
        if ('props' in updates && updates.props) {
          comp.props = { ...comp.props, ...updates.props };
        } else {
          Object.assign(comp, updates);
        }
        setReport(newReport);
      }
    }
  };

  const addBand = (type: BandType) => {
    const id = generateId('band');
    const newBand: Band = {
      id,
      type,
      name: `${NOMES_BANDA[type]} ${report.bands.filter(b => b.type === type).length + 1}`,
      height: 60,
      visible: true,
      components: []
    };
    const newReport = { ...report, bands: [...report.bands, newBand] };
    setReport(newReport);
    saveToHistory(newReport);
  };

  const deleteBand = (bandId: string) => {
    setBandToDeleteId(bandId);
  };

  const confirmDeleteBand = (bandId: string) => {
    const newReport = { ...report, bands: report.bands.filter(b => b.id !== bandId) };
    setReport(newReport);
    saveToHistory(newReport);
    if (selectedId?.bandId === bandId) setSelectedId(null);
    setBandToDeleteId(null);
  };

  const moveBand = (bandId: string, direction: 'up' | 'down') => {
    const index = report.bands.findIndex(b => b.id === bandId);
    if (index === -1) return;
    const newBands = [...report.bands];
    if (direction === 'up' && index > 0) {
      [newBands[index], newBands[index - 1]] = [newBands[index - 1], newBands[index]];
    } else if (direction === 'down' && index < newBands.length - 1) {
      [newBands[index], newBands[index + 1]] = [newBands[index + 1], newBands[index]];
    } else {
      return;
    }
    const newReport = { ...report, bands: newBands };
    setReport(newReport);
    saveToHistory(newReport);
  };

  // --- Drag & Drop Handlers ---

  const deleteSelection = () => {
    if (selectedId && selectedId.componentId) {
      const newReport = JSON.parse(JSON.stringify(report));
      const band = newReport.bands.find((b: Band) => b.id === selectedId.bandId);
      if (band) {
        band.components = band.components.filter((c: ReportComponent) => c.id !== selectedId.componentId);
        setReport(newReport);
        saveToHistory(newReport);
        setSelectedId(null);
      }
    }
  };

  const alignLeft = () => {
    if (!selectedId || !selectedId.componentId) return;
    const newReport = JSON.parse(JSON.stringify(report));
    const band = newReport.bands.find((b: Band) => b.id === selectedId.bandId);
    if (band) {
      const comp = band.components.find((c: ReportComponent) => c.id === selectedId.componentId);
      if (comp) {
        comp.x = 0;
        setReport(newReport);
        saveToHistory(newReport);
      }
    }
  };

  const centerHorizontally = () => {
    if (!selectedId || !selectedId.componentId) return;
    const newReport = JSON.parse(JSON.stringify(report));
    const band = newReport.bands.find((b: Band) => b.id === selectedId.bandId);
    if (band) {
      const comp = band.components.find((c: ReportComponent) => c.id === selectedId.componentId);
      if (comp) {
        comp.x = Math.max(0, Math.round((newReport.pageWidth - comp.width) / 2));
        setReport(newReport);
        saveToHistory(newReport);
      }
    }
  };

  const alignTop = () => {
    if (!selectedId || !selectedId.componentId) return;
    const newReport = JSON.parse(JSON.stringify(report));
    const band = newReport.bands.find((b: Band) => b.id === selectedId.bandId);
    if (band) {
      const comp = band.components.find((c: ReportComponent) => c.id === selectedId.componentId);
      if (comp) {
        comp.y = 0;
        setReport(newReport);
        saveToHistory(newReport);
      }
    }
  };

  const bringToFront = () => {
    if (!selectedId || !selectedId.componentId) return;
    const newReport = JSON.parse(JSON.stringify(report));
    const band = newReport.bands.find((b: Band) => b.id === selectedId.bandId);
    if (band) {
      const index = band.components.findIndex((c: ReportComponent) => c.id === selectedId.componentId);
      if (index !== -1) {
        const [comp] = band.components.splice(index, 1);
        band.components.push(comp);
        setReport(newReport);
        saveToHistory(newReport);
      }
    }
  };

  const sendToBack = () => {
    if (!selectedId || !selectedId.componentId) return;
    const newReport = JSON.parse(JSON.stringify(report));
    const band = newReport.bands.find((b: Band) => b.id === selectedId.bandId);
    if (band) {
      const index = band.components.findIndex((c: ReportComponent) => c.id === selectedId.componentId);
      if (index !== -1) {
        const [comp] = band.components.splice(index, 1);
        band.components.unshift(comp);
        setReport(newReport);
        saveToHistory(newReport);
      }
    }
  };

  const handleDragStart = (e: React.DragEvent, type: string) => {
    e.dataTransfer.setData('componentType', type);
  };

  const handleDropOnBand = (e: React.DragEvent, bandId: string) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('componentType');
    if (!type) return;

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;
    
    addComponent(bandId, type, x, y);
  };

  const handleComponentMouseDown = (e: React.MouseEvent, bandId: string, compId: string) => {
    e.stopPropagation();
    const band = report.bands.find(b => b.id === bandId);
    const comp = band?.components.find(c => c.id === compId);
    if (comp) {
      dragInfo.current = {
        bandId,
        componentId: compId,
        startX: e.clientX,
        startY: e.clientY,
        initialX: comp.x,
        initialY: comp.y
      };
      setSelectedId({ bandId, componentId: compId });
      
      const onMouseMove = (moveEvent: MouseEvent) => {
        if (!dragInfo.current) return;
        const dx = (moveEvent.clientX - dragInfo.current.startX) / zoom;
        const dy = (moveEvent.clientY - dragInfo.current.startY) / zoom;
        
        let newX = dragInfo.current.initialX + dx;
        let newY = dragInfo.current.initialY + dy;
        
        let hasSnappedX = false;
        let hasSnappedY = false;
        const snapLinesX: number[] = [];
        const snapLinesY: number[] = [];

        if (!moveEvent.altKey && band) {
          const otherComps = band.components.filter((c: ReportComponent) => c.id !== compId);
          
          const allOtherComps: ReportComponent[] = [];
          report.bands.forEach((b: Band) => {
            b.components.forEach((c: ReportComponent) => {
              if (c.id !== compId) {
                allOtherComps.push(c);
              }
            });
          });

          const snapThreshold = 5;

          // Check X alignment (vertical guides) across ALL bands
          for (const other of allOtherComps) {
            const targets = [
              { val: other.x, guide: other.x },
              { val: other.x + other.width, guide: other.x + other.width },
              { val: other.x + other.width / 2 - comp.width / 2, guide: other.x + other.width / 2 },
              { val: other.x - comp.width, guide: other.x },
              { val: other.x + other.width - comp.width, guide: other.x + other.width }
            ];

            for (const target of targets) {
              if (Math.abs(newX - target.val) < snapThreshold) {
                newX = target.val;
                hasSnappedX = true;
                if (!snapLinesX.includes(target.guide)) {
                  snapLinesX.push(target.guide);
                }
                break;
              }
            }
            if (hasSnappedX) break;
          }

          // Check Y alignment (horizontal guides) only in current band
          for (const other of otherComps) {
            const targets = [
              { val: other.y, guide: other.y },
              { val: other.y + other.height, guide: other.y + other.height },
              { val: other.y + other.height / 2 - comp.height / 2, guide: other.y + other.height / 2 },
              { val: other.y - comp.height, guide: other.y },
              { val: other.y + other.height - comp.height, guide: other.y + other.height }
            ];

            for (const target of targets) {
              if (Math.abs(newY - target.val) < snapThreshold) {
                newY = target.val;
                hasSnappedY = true;
                if (!snapLinesY.includes(target.guide)) {
                  snapLinesY.push(target.guide);
                }
                break;
              }
            }
            if (hasSnappedY) break;
          }
        }

        if (snapToGrid && !moveEvent.altKey) {
          if (!hasSnappedX) {
            newX = Math.round(newX / currentGridSize) * currentGridSize;
          }
          if (!hasSnappedY) {
            newY = Math.round(newY / currentGridSize) * currentGridSize;
          }
        }

        if (snapLinesX.length > 0 || snapLinesY.length > 0) {
          setSnappingLines({
            bandId,
            x: snapLinesX,
            y: snapLinesY
          });
        } else {
          setSnappingLines(null);
        }
        
        updateComponent(dragInfo.current.bandId, dragInfo.current.componentId, { x: newX, y: newY });
      };
      
      const onMouseUp = () => {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        setSnappingLines(null);
        if (dragInfo.current) {
          saveToHistory(reportRef.current);
          dragInfo.current = null;
        }
      };
      
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    }
  };

  const handleComponentContextMenu = (e: React.MouseEvent, bandId: string, comp: ReportComponent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId({ bandId, componentId: comp.id });
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      bandId,
      component: comp,
    });
  };

  const handleBandContextMenu = (e: React.MouseEvent, bandId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId({ bandId });
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      bandId,
    });
  };

  const copyComponent = (comp: ReportComponent) => {
    setCopiedComponent(JSON.parse(JSON.stringify(comp)));
    setContextMenu(null);
  };

  const cutComponent = (bandId: string, comp: ReportComponent) => {
    setCopiedComponent(JSON.parse(JSON.stringify(comp)));
    const newReport = JSON.parse(JSON.stringify(report));
    const band = newReport.bands.find((b: Band) => b.id === bandId);
    if (band) {
      band.components = band.components.filter((c: ReportComponent) => c.id !== comp.id);
      setReport(newReport);
      saveToHistory(newReport);
      setSelectedId({ bandId });
    }
    setContextMenu(null);
  };

  const pasteComponent = (bandId: string, clientX?: number, clientY?: number) => {
    if (!copiedComponent) return;
    const newReport = JSON.parse(JSON.stringify(report));
    const band = newReport.bands.find((b: Band) => b.id === bandId);
    if (band) {
      const newComp: ReportComponent = JSON.parse(JSON.stringify(copiedComponent));
      newComp.id = generateId('comp');
      
      if (clientX !== undefined && clientY !== undefined) {
        const bandEl = document.getElementById(`band-body-${bandId}`);
        if (bandEl) {
          const rect = bandEl.getBoundingClientRect();
          const relativeX = (clientX - rect.left) / zoom;
          const relativeY = (clientY - rect.top) / zoom;
          
          newComp.x = Math.max(0, Math.round(relativeX));
          newComp.y = Math.max(0, Math.round(relativeY));
        } else {
          newComp.x += 15;
          newComp.y += 15;
        }
      } else {
        newComp.x += 15;
        newComp.y += 15;
      }
      
      band.components.push(newComp);
      setReport(newReport);
      saveToHistory(newReport);
      setSelectedId({ bandId, componentId: newComp.id });
    }
    setContextMenu(null);
  };

  const handleMarginDragH = (e: React.MouseEvent, type: 'left' | 'right') => {
    e.preventDefault();
    e.stopPropagation();
    
    const startX = e.clientX;
    const initialMargin = type === 'left' ? report.margins.left : report.margins.right;
    
    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = (moveEvent.clientX - startX) / zoom;
      let newMargin = type === 'left' 
        ? Math.round(initialMargin + deltaX)
        : Math.round(initialMargin - deltaX);
        
      newMargin = Math.max(0, newMargin);
      if (type === 'left') {
        const maxLeft = report.pageWidth - report.margins.right - 50;
        newMargin = Math.min(newMargin, maxLeft);
      } else {
        const maxRight = report.pageWidth - report.margins.left - 50;
        newMargin = Math.min(newMargin, maxRight);
      }
      
      setReport(prev => ({
        ...prev,
        margins: {
          ...prev.margins,
          [type]: newMargin
        }
      }));
    };
    
    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      setReport(prev => {
        saveToHistory(prev);
        return prev;
      });
    };
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const handleMarginDragV = (e: React.MouseEvent, type: 'top' | 'bottom') => {
    e.preventDefault();
    e.stopPropagation();
    
    const startY = e.clientY;
    const initialMargin = type === 'top' ? report.margins.top : report.margins.bottom;
    
    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = (moveEvent.clientY - startY) / zoom;
      let newMargin = type === 'top'
        ? Math.round(initialMargin + deltaY)
        : Math.round(initialMargin - deltaY);
        
      newMargin = Math.max(0, newMargin);
      if (type === 'top') {
        const maxTop = report.pageHeight - report.margins.bottom - 50;
        newMargin = Math.min(newMargin, maxTop);
      } else {
        const maxBottom = report.pageHeight - report.margins.top - 50;
        newMargin = Math.min(newMargin, maxBottom);
      }
      
      setReport(prev => ({
        ...prev,
        margins: {
          ...prev.margins,
          [type]: newMargin
        }
      }));
    };
    
    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      setReport(prev => {
        saveToHistory(prev);
        return prev;
      });
    };
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const handleComponentResizeMouseDown = (
    e: React.MouseEvent, 
    bandId: string, 
    compId: string, 
    direction: string
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const band = report.bands.find(b => b.id === bandId);
    const comp = band?.components.find(c => c.id === compId);
    if (comp) {
      const startX = e.clientX;
      const startY = e.clientY;
      const initialX = comp.x;
      const initialY = comp.y;
      const initialW = comp.width;
      const initialH = comp.height;
      const aspectRatio = initialW / initialH;

      const onMouseMove = (moveEvent: MouseEvent) => {
        let dx = (moveEvent.clientX - startX) / zoom;
        let dy = (moveEvent.clientY - startY) / zoom;

        let newX = initialX;
        let newY = initialY;
        let newW = initialW;
        let newH = initialH;

        const isCorner = ['nw', 'ne', 'se', 'sw'].includes(direction);
        const keepRatio = moveEvent.shiftKey && isCorner;

        // Snapping helper for grid (if no alignment guides snap)
        const snapGrid = (val: number) => {
          if (snapToGrid && !moveEvent.altKey) {
            return Math.round(val / currentGridSize) * currentGridSize;
          }
          return val;
        };

        let hasSnappedX = false;
        let hasSnappedY = false;
        const snapLinesX: number[] = [];
        const snapLinesY: number[] = [];
        const snapThreshold = 5;

        // X Snapping (Vertical Guides)
        if (!moveEvent.altKey && (direction.includes('e') || direction.includes('w'))) {
          const allOtherComps: ReportComponent[] = [];
          report.bands.forEach((b: Band) => {
            b.components.forEach((c: ReportComponent) => {
              if (c.id !== compId) {
                allOtherComps.push(c);
              }
            });
          });

          if (direction.includes('e')) {
            const proposedRight = initialX + initialW + dx;
            for (const other of allOtherComps) {
              const targets = [
                { val: other.x, guide: other.x },
                { val: other.x + other.width, guide: other.x + other.width },
                { val: other.x + other.width / 2, guide: other.x + other.width / 2 }
              ];
              for (const target of targets) {
                if (Math.abs(proposedRight - target.val) < snapThreshold) {
                  newW = target.val - initialX;
                  hasSnappedX = true;
                  if (!snapLinesX.includes(target.guide)) {
                    snapLinesX.push(target.guide);
                  }
                  break;
                }
              }
              if (hasSnappedX) break;
            }
          } else if (direction.includes('w')) {
            const proposedLeft = initialX + dx;
            for (const other of allOtherComps) {
              const targets = [
                { val: other.x, guide: other.x },
                { val: other.x + other.width, guide: other.x + other.width },
                { val: other.x + other.width / 2, guide: other.x + other.width / 2 }
              ];
              for (const target of targets) {
                if (Math.abs(proposedLeft - target.val) < snapThreshold) {
                  newX = target.val;
                  newW = initialW - (newX - initialX);
                  hasSnappedX = true;
                  if (!snapLinesX.includes(target.guide)) {
                    snapLinesX.push(target.guide);
                  }
                  break;
                }
              }
              if (hasSnappedX) break;
            }
          }
        }

        // Y Snapping (Horizontal Guides) - current band only
        if (!moveEvent.altKey && band && (direction.includes('s') || direction.includes('n'))) {
          const otherComps = band.components.filter((c: ReportComponent) => c.id !== compId);

          if (direction.includes('s')) {
            const proposedBottom = initialY + initialH + dy;
            for (const other of otherComps) {
              const targets = [
                { val: other.y, guide: other.y },
                { val: other.y + other.height, guide: other.y + other.height },
                { val: other.y + other.height / 2, guide: other.y + other.height / 2 }
              ];
              for (const target of targets) {
                if (Math.abs(proposedBottom - target.val) < snapThreshold) {
                  newH = target.val - initialY;
                  hasSnappedY = true;
                  if (!snapLinesY.includes(target.guide)) {
                    snapLinesY.push(target.guide);
                  }
                  break;
                }
              }
              if (hasSnappedY) break;
            }
          } else if (direction.includes('n')) {
            const proposedTop = initialY + dy;
            for (const other of otherComps) {
              const targets = [
                { val: other.y, guide: other.y },
                { val: other.y + other.height, guide: other.y + other.height },
                { val: other.y + other.height / 2, guide: other.y + other.height / 2 }
              ];
              for (const target of targets) {
                if (Math.abs(proposedTop - target.val) < snapThreshold) {
                  newY = target.val;
                  newH = initialH - (newY - initialY);
                  hasSnappedY = true;
                  if (!snapLinesY.includes(target.guide)) {
                    snapLinesY.push(target.guide);
                  }
                  break;
                }
              }
              if (hasSnappedY) break;
            }
          }
        }

        // Fallbacks to standard grid snapping if no alignment guide snapped
        if (direction.includes('e') && !hasSnappedX) {
          newW = snapGrid(initialW + dx);
        }
        if (direction.includes('s') && !hasSnappedY) {
          newH = snapGrid(initialH + dy);
        }
        if (direction.includes('w') && !hasSnappedX) {
          const proposedX = snapGrid(initialX + dx);
          const proposedW = initialW - (proposedX - initialX);
          if (proposedW >= 8) {
            newX = proposedX;
            newW = proposedW;
          }
        }
        if (direction.includes('n') && !hasSnappedY) {
          const proposedY = snapGrid(initialY + dy);
          const proposedH = initialH - (proposedY - initialY);
          if (proposedH >= 8) {
            newY = proposedY;
            newH = proposedH;
          }
        }

        if (newW < 8) newW = 8;
        if (newH < 8) newH = 8;

        // Shift key aspect ratio preservation for corners
        if (keepRatio) {
          if (direction === 'se') {
            newH = newW / aspectRatio;
          } else if (direction === 'sw') {
            newH = newW / aspectRatio;
          } else if (direction === 'ne') {
            newH = newW / aspectRatio;
            newY = initialY - (newH - initialH);
          } else if (direction === 'nw') {
            newH = newW / aspectRatio;
            newY = initialY - (newH - initialH);
          }
        }

        if (snapLinesX.length > 0 || snapLinesY.length > 0) {
          setSnappingLines({
            bandId,
            x: snapLinesX,
            y: snapLinesY
          });
        } else {
          setSnappingLines(null);
        }

        updateComponent(bandId, compId, { x: newX, y: newY, width: newW, height: newH });
      };

      const onMouseUp = () => {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        setSnappingLines(null);
        saveToHistory(reportRef.current);
      };

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    }
  };

  // --- Persistence ---

  const salvar = async (codigo: string, descricao: string) => {
    const layout = limparLayout({ ...report, name: descricao });
    const r = await api<{ id: number }>(ids.id ? `/api/relatorios/${ids.id}` : '/api/relatorios', ids.id ? 'PUT' : 'POST', { codigo, descricao, layout });
    apagarRascunho(ids.id);
    salvo.current = assinatura(report);
    setIds({ id: r.id, codigo, descricao });
    setReport((prev) => ({ ...prev, name: descricao }));
    setIdentificando(false);
    // Só troca o endereço: refazer a rota perderia o desfazer
    window.history.replaceState(null, '', `/desenhar/${r.id}`);
    avisar('Relatório salvo.');
  };
  const clicarSalvar = async () => {
    if (!ids.id) return setIdentificando(true);
    setSalvando(true);
    await salvar(ids.codigo, ids.descricao).catch((e) => avisar(e.message, 'erro'));
    setSalvando(false);
  };

  const salvarRascunho = () => {
    try {
      localStorage.setItem(chaveRascunho(ids.id), JSON.stringify(limparLayout(report)));
      avisar('Rascunho guardado neste navegador.');
    } catch {
      avisar('O navegador não deixou guardar o rascunho.', 'erro');
    }
  };

  const exportar = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(limparLayout(report), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ids.codigo || report.name || 'relatorio'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importar = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async () => {
      const arquivo = input.files?.[0];
      if (!arquivo) return;
      try {
        const lido = limparLayout(JSON.parse(await arquivo.text()));
        if (!Array.isArray(lido?.bands) && !Array.isArray(lido?.tabs?.[0]?.bands)) throw new Error('o arquivo não é de um relatório.');
        abrirLayout(layoutNovo(lido));
        avisar('Relatório importado. Salve para gravar.');
      } catch (e: any) {
        avisar(`Não foi possível importar: ${e.message}`, 'erro');
      }
    };
    input.click();
  };

  /** Troca o desenho inteiro (importar, recuperar rascunho); dá para desfazer */
  const abrirLayout = (layout: ReportLayout) => {
    _setReport(layout);
    saveToHistory(layout);
    setSelectedId(null);
  };

  const novo = () => {
    const layout = layoutNovo();
    _setReport(layout);
    setHistory([structuredClone(layout)]);
    setHistoryIndex(0);
    setSelectedId(null);
    setIds({ id: null, codigo: '', descricao: '' });
    salvo.current = assinatura(layout);
    window.history.replaceState(null, '', '/desenhar/novo');
  };

  // Sair com alterações não gravadas pergunta antes
  const alterado = () => assinatura(reportRef.current) !== salvo.current;
  const seSalvo = (acao: () => void) => (alterado() ? setDescartando(() => acao) : acao());
  useEffect(() => {
    const aoSair = (e: BeforeUnloadEvent) => {
      if (assinatura(reportRef.current) !== salvo.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', aoSair);
    return () => window.removeEventListener('beforeunload', aoSair);
  }, []);

  const bandaSql = report.bands.find((b) => b.id === sqlModalBandId);
  const bandaExcluindo = report.bands.find((b) => b.id === bandToDeleteId);

  // --- Renderers ---

  const renderRulerH = () => {
    const leftPos = rulerOffsets.paperLeft + report.margins.left * zoom;
    const rightPos = rulerOffsets.paperLeft + (report.pageWidth - report.margins.right) * zoom;
    
    return (
      <div id="ruler-horizontal" className="relative h-6 bg-white dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 sticky top-0 z-20 flex items-end select-none">
        <div className="h-full border-r border-stone-200 dark:border-stone-800 shrink-0 bg-white dark:bg-stone-900 z-10" style={{ width: rulerOffsets.paperLeft }} />
        <div className="flex-none flex items-end">
          {Array.from({ length: 20 }).map((_, i) => (
            <div key={i} className="flex-none border-l border-stone-200 dark:border-stone-800 h-3 text-[11px] text-stone-500 dark:text-stone-400 pl-1" style={{ width: 50 * zoom }}>
              {i * 50}
            </div>
          ))}
        </div>
        
        {/* Margin Markers */}
        <div 
          className="absolute top-0 bottom-0 w-3 -ml-1.5 cursor-ew-resize flex flex-col items-center justify-between z-30 group"
          style={{ left: leftPos }}
          onMouseDown={(e) => handleMarginDragH(e, 'left')}
          title={`Margem Esquerda: ${report.margins.left}px (Arraste para ajustar)`}
        >
          <div className="w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-l-transparent border-r-transparent border-t-blue-500 group-hover:border-t-blue-400" />
          <div className="w-[2px] h-3 bg-blue-500/60 group-hover:bg-blue-400 group-active:bg-blue-300" />
        </div>
        
        <div 
          className="absolute top-0 bottom-0 w-3 -ml-1.5 cursor-ew-resize flex flex-col items-center justify-between z-30 group"
          style={{ left: rightPos }}
          onMouseDown={(e) => handleMarginDragH(e, 'right')}
          title={`Margem Direita: ${report.margins.right}px (Arraste para ajustar)`}
        >
          <div className="w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-t-blue-500 border-l-transparent border-r-transparent group-hover:border-t-blue-400" />
          <div className="w-[2px] h-3 bg-blue-500/60 group-hover:bg-blue-400 group-active:bg-blue-300" />
        </div>
      </div>
    );
  };

  const renderRulerV = () => {
    const topPos = rulerOffsets.paperTop + report.margins.top * zoom;
    const bottomPos = rulerOffsets.paperTop + (report.pageHeight - report.margins.bottom) * zoom;
    
    return (
      <div id="ruler-vertical" className="relative w-6 bg-white dark:bg-stone-900 border-r border-stone-200 dark:border-stone-800 sticky left-0 z-20 flex flex-col select-none shrink-0">
        <div className="w-full shrink-0 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 z-10" style={{ height: rulerOffsets.paperTop }} />
        <div className="flex-none flex flex-col">
          {Array.from({ length: 30 }).map((_, i) => (
            <div key={i} className="flex-none border-t border-stone-200 dark:border-stone-800 w-3 text-[11px] text-stone-500 dark:text-stone-400 pt-1 flex items-start justify-center" style={{ height: 50 * zoom, writingMode: 'vertical-rl' }}>
              {i * 50}
            </div>
          ))}
        </div>
        
        {/* Margin Markers */}
        <div 
          className="absolute left-0 right-0 h-3 -mt-1.5 cursor-ns-resize flex items-center justify-between z-30 group"
          style={{ top: topPos }}
          onMouseDown={(e) => handleMarginDragV(e, 'top')}
          title={`Margem Superior: ${report.margins.top}px (Arraste para ajustar)`}
        >
          <div className="w-0 h-0 border-t-[5px] border-b-[5px] border-l-[6px] border-t-transparent border-b-transparent border-l-blue-500 group-hover:border-l-blue-400" />
          <div className="h-[2px] w-3 bg-blue-500/60 group-hover:bg-blue-400 group-active:bg-blue-300" />
        </div>
        
        <div 
          className="absolute left-0 right-0 h-3 -mt-1.5 cursor-ns-resize flex items-center justify-between z-30 group"
          style={{ top: bottomPos }}
          onMouseDown={(e) => handleMarginDragV(e, 'bottom')}
          title={`Margem Inferior: ${report.margins.bottom}px (Arraste para ajustar)`}
        >
          <div className="w-0 h-0 border-t-[5px] border-b-[5px] border-l-[6px] border-t-transparent border-b-transparent border-l-blue-500 group-hover:border-l-blue-400" />
          <div className="h-[2px] w-3 bg-blue-500/60 group-hover:bg-blue-400 group-active:bg-blue-300" />
        </div>
      </div>
    );
  };

  const selectedComponent = selectedId?.componentId 
    ? report.bands.find(b => b.id === selectedId.bandId)?.components.find(c => c.id === selectedId.componentId)
    : null;
  return (
    <div className="flex flex-col h-screen bg-elegant-bg text-elegant-text overflow-hidden font-sans">
      {/* Barra de ferramentas */}
      <header className="h-[var(--altura-topo)] border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center px-3 gap-3 shrink-0 z-30">
        <button type="button" onClick={() => seSalvo(() => router.push('/relatorios'))} title="Voltar aos relatórios" className={`${BOTAO_NEUTRO} px-2.5`}>
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => setIdentificando(true)} title="Mudar o código e a descrição" className="min-w-0 max-w-64 text-left cursor-pointer group">
          <span className="block text-sm font-bold text-stone-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">{ids.descricao || 'Novo relatório'}</span>
          <span className="block text-[11px] text-stone-500 dark:text-stone-400 truncate">{ids.codigo || 'Ainda não salvo'}</span>
        </button>
        <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto">
          <div className="flex items-center gap-1 border-r border-stone-200 dark:border-stone-800 pr-2">
            <ToolbarButton icon={Plus} title="Novo" onClick={() => seSalvo(novo)} />
            <ToolbarButton icon={NotebookPen} title="Guardar rascunho neste navegador" onClick={salvarRascunho} />
            <ToolbarButton icon={Download} title="Exportar para arquivo" onClick={exportar} />
            <ToolbarButton icon={Upload} title="Importar de arquivo" onClick={importar} />
          </div>
          <div className="flex items-center gap-1 border-r border-stone-200 dark:border-stone-800 pr-2">
            <ToolbarButton icon={Undo2} title="Desfazer" onClick={undo} disabled={historyIndex <= 0} />
            <ToolbarButton icon={Redo2} title="Refazer" onClick={redo} disabled={historyIndex >= history.length - 1} />
          </div>
          <div className="flex items-center gap-1 border-r border-stone-200 dark:border-stone-800 pr-2">
            <ToolbarButton 
              icon={AlignLeft} 
              title="Alinhar à esquerda" 
              onClick={alignLeft} 
              disabled={!selectedId || !selectedId.componentId} 
            />
            <ToolbarButton 
              icon={AlignCenter} 
              title="Centralizar na página" 
              onClick={centerHorizontally} 
              disabled={!selectedId || !selectedId.componentId} 
            />
            <ToolbarButton 
              icon={AlignStartVertical} 
              title="Alinhar ao topo" 
              onClick={alignTop} 
              disabled={!selectedId || !selectedId.componentId} 
            />
            <ToolbarButton 
              icon={BringToFront} 
              title="Trazer para a frente" 
              onClick={bringToFront} 
              disabled={!selectedId || !selectedId.componentId} 
            />
            <ToolbarButton 
              icon={SendToBack} 
              title="Enviar para trás" 
              onClick={sendToBack} 
              disabled={!selectedId || !selectedId.componentId} 
            />
          </div>
          <div className="flex items-center gap-1 border-r border-stone-200 dark:border-stone-800 pr-2">
            <ToolbarButton icon={ZoomOut} title="Diminuir o zoom" onClick={() => setZoom(z => Math.max(0.5, z - 0.1))} />
            <span className="text-[11px] min-w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
            <ToolbarButton icon={ZoomIn} title="Aumentar o zoom" onClick={() => setZoom(z => Math.min(2, z + 0.1))} />
          </div>
          <div className="flex items-center gap-1">
            <ToolbarToggle icon={Grid} active={showGrid} onClick={() => setShowGrid(!showGrid)} title="Grade" />
            <ToolbarToggle icon={Ruler} active={showRulers} onClick={() => setShowRulers(!showRulers)} title="Réguas" />
            <ToolbarToggle icon={MousePointer2} active={snapToGrid} onClick={() => setSnapToGrid(!snapToGrid)} title="Encaixar na grade" />
            <ToolbarToggle 
              icon={Settings2} 
              active={showReportProps} 
              onClick={() => {
                const nextVal = !showReportProps;
                setShowReportProps(nextVal);
                if (nextVal) {
                  setShowReportParams(false);
                  setSelectedId(null);
                }
              }} 
              title="Propriedades do relatório" 
            />
            <ToolbarToggle 
              icon={SlidersHorizontal} 
              active={showReportParams} 
              onClick={() => {
                const nextVal = !showReportParams;
                setShowReportParams(nextVal);
                if (nextVal) {
                  setShowReportProps(false);
                  setSelectedId(null);
                }
              }} 
              title="Parâmetros do relatório" 
            />
          </div>
        </div>
        <button type="button" onClick={() => setIsPreviewOpen(true)} title="Ver com os dados do banco" className={BOTAO_NEUTRO}>
          <Eye className="w-4 h-4" /> Visualizar
        </button>
        <button type="button" onClick={clicarSalvar} disabled={salvando} className={BOTAO_AZUL}>
          <Save className="w-4 h-4" /> Salvar
        </button>
      </header>

      <main className="flex flex-1 overflow-hidden">
        <aside className="w-64 border-r border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex flex-col shrink-0">
          <div className="flex border-b border-stone-200 dark:border-stone-800 text-[11px] uppercase font-bold tracking-widest">
            <button
              onClick={() => setActiveTab('palette')}
              className={cn("flex-1 py-3 transition-colors", activeTab === 'palette' ? "bg-stone-100 dark:bg-stone-800 text-blue-600 dark:text-blue-400 border-b-2 border-blue-500" : "text-stone-500 dark:text-stone-400")}
            >
              Componentes
            </button>
            <button
              onClick={() => setActiveTab('tree')}
              className={cn("flex-1 py-3 transition-colors", activeTab === 'tree' ? "bg-stone-100 dark:bg-stone-800 text-blue-600 dark:text-blue-400 border-b-2 border-blue-500" : "text-stone-500 dark:text-stone-400")}
            >
              Árvore
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-3">
            {activeTab === 'palette' ? (
              <div className="space-y-4">
                <PaletteCategory title="Texto" icon={Type}>
                  <PaletteItem icon={Type} label={NOMES_COMPONENTE.Label} type="Label" onDragStart={handleDragStart} />
                  <PaletteItem icon={Database} label={NOMES_COMPONENTE.DBText} type="DBText" onDragStart={handleDragStart} />
                  <PaletteItem icon={AlignLeft} label={NOMES_COMPONENTE.Memo} type="Memo" onDragStart={handleDragStart} />
                </PaletteCategory>
                <PaletteCategory title="Dados" icon={Database}>
                  <PaletteItem icon={Hash} label={NOMES_COMPONENTE.DBNumber} type="DBNumber" onDragStart={handleDragStart} />
                  <PaletteItem icon={CalendarDays} label={NOMES_COMPONENTE.DBDate} type="DBDate" onDragStart={handleDragStart} />
                  <PaletteItem icon={Maximize2} label={NOMES_COMPONENTE.PageNumber} type="PageNumber" onDragStart={handleDragStart} />
                  <PaletteItem icon={Clock} label={NOMES_COMPONENTE.HoraImpressao} type="HoraImpressao" onDragStart={handleDragStart} />
                </PaletteCategory>
                <PaletteCategory title="Formas" icon={Square}>
                  <PaletteItem icon={Square} label={NOMES_COMPONENTE.Rectangle} type="Rectangle" onDragStart={handleDragStart} />
                  <PaletteItem icon={Minus} label={NOMES_COMPONENTE.Line} type="Line" onDragStart={handleDragStart} />
                  <PaletteItem icon={ImageIcon} label={NOMES_COMPONENTE.Image} type="Image" onDragStart={handleDragStart} />
                </PaletteCategory>

                <PaletteCategory title="Bandas" icon={Plus}>
                  <div className="grid grid-cols-1 gap-1">
                    {(['ReportTitle', 'PageHeader', 'ColumnHeader', 'GroupHeader', 'Detail', 'DetailFooter', 'GroupFooter', 'PageFooter', 'ReportSummary'] as BandType[]).map(type => (
                      <button
                        key={type}
                        onClick={() => addBand(type)}
                        className="flex items-center gap-2 px-2 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-blue-600 hover:text-white text-[11px] rounded-md transition-colors cursor-pointer"
                      >
                        <Plus size={12} /> {NOMES_BANDA[type]}
                      </button>
                    ))}
                  </div>
                </PaletteCategory>
              </div>
            ) : (
              <ReportTree report={report} onSelect={(bid: string, cid?: string) => setSelectedId({ bandId: bid, componentId: cid })} selectedId={selectedId} />
            )}
          </div>
        </aside>

        {/* Center: Design Area */}
        <div className="flex-1 flex flex-col overflow-hidden bg-stone-200 dark:bg-stone-950">
          {/* TABS CONTROL BAR */}
          <div className="h-11 bg-stone-50 dark:bg-stone-950/40 border-b border-stone-200 dark:border-stone-800 flex items-center px-3 gap-2 justify-between select-none shrink-0">
            <div className="flex items-center gap-2 overflow-x-auto flex-1 py-1">
              <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mr-2 shrink-0">
                Abas
              </span>
              
              {report.tabs?.map((t: TabDesign, idx: number) => {
                const isActive = t.id === report.activeTabId;
                const isEditing = t.id === editingTabId;
                
                return (
                  <div 
                    key={t.id}
                    className={cn(
                      "group flex items-center gap-1.5 px-3 py-1 rounded text-xs transition-all relative",
                      isActive 
                        ? "bg-white dark:bg-stone-900 text-blue-700 dark:text-blue-300 border border-blue-500/40 shadow-xs" 
                        : "bg-stone-50 dark:bg-stone-950/40 text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 border border-transparent"
                    )}
                  >
                    {isEditing ? (
                      <input
                        type="text"
                        autoFocus
                        onFocus={(e) => e.target.select()}
                        value={editingTabName}
                        onChange={(e) => setEditingTabName(e.target.value)}
                        onBlur={() => {
                          if (editingTabName.trim()) {
                            renameTab(t.id, editingTabName.trim());
                          }
                          setEditingTabId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (editingTabName.trim()) {
                              renameTab(t.id, editingTabName.trim());
                            }
                            setEditingTabId(null);
                          } else if (e.key === 'Escape') {
                            setEditingTabId(null);
                          }
                        }}
                        className="px-1.5 py-0.5 text-xs w-28 bg-blue-500/5 dark:bg-[#2b2e38]"
                      />
                    ) : (
                      <span 
                        onDoubleClick={() => {
                          setEditingTabId(t.id);
                          setEditingTabName(t.name);
                        }}
                        className="cursor-pointer font-medium select-none"
                        title="Duplo clique para renomear"
                      >
                        {t.name}
                      </span>
                    )}

                    {!isEditing && (
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity ml-1 shrink-0">
                        {/* Rename button */}
                        <button
                          onClick={() => {
                            setEditingTabId(t.id);
                            setEditingTabName(t.name);
                          }}
                          className="p-0.5 hover:bg-stone-100 dark:hover:bg-stone-800 rounded text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 cursor-pointer"
                          title="Renomear aba"
                        >
                          <Pencil size={11} />
                        </button>

                        {/* Reorder Left */}
                        {idx > 0 && (
                          <button
                            onClick={() => moveTab(t.id, 'left')}
                            className="p-0.5 hover:bg-stone-100 dark:hover:bg-stone-800 rounded text-stone-500 dark:text-stone-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                            title="Mover para esquerda"
                          >
                            <ChevronUp className="-rotate-90" size={11} />
                          </button>
                        )}

                        {/* Reorder Right */}
                        {idx < (report.tabs?.length || 0) - 1 && (
                          <button
                            onClick={() => moveTab(t.id, 'right')}
                            className="p-0.5 hover:bg-stone-100 dark:hover:bg-stone-800 rounded text-stone-500 dark:text-stone-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                            title="Mover para direita"
                          >
                            <ChevronUp className="rotate-90" size={11} />
                          </button>
                        )}

                        {/* Delete tab */}
                        {(report.tabs?.length || 0) > 1 && (
                          <button
                            onClick={() => setAbaExcluindo(t)}
                            className="p-0.5 hover:bg-rose-500/15 rounded text-stone-500 dark:text-stone-400 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer"
                            title="Excluir aba"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Active tab trigger/indicator overlay */}
                    {!isActive && !isEditing && (
                      <div 
                        className="absolute inset-y-0 left-0 right-10 cursor-pointer"
                        onClick={() => switchTab(t.id)}
                      />
                    )}
                  </div>
                );
              })}

              {/* Add Tab Button */}
              <button
                onClick={addTab}
                className="flex items-center gap-1 px-2.5 py-1 rounded text-xs bg-white dark:bg-stone-900 hover:bg-blue-600 text-stone-700 dark:text-stone-200 hover:text-white border border-stone-200 dark:border-stone-800 hover:border-blue-500 transition-all cursor-pointer shadow-sm shrink-0"
                title="Outra página, com desenho próprio"
              >
                <Plus size={13} />
                <span>Nova aba</span>
              </button>
            </div>
          </div>

          <section className="flex-1 overflow-auto bg-stone-200 dark:bg-stone-950 relative scroll-smooth" ref={canvasRef}>
            {showRulers && renderRulerH()}
            <div className="flex">
              {showRulers && renderRulerV()}
              <div 
                className="relative py-10 pr-10 pl-[132px] flex-1 min-h-full"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setSelectedId(null);
                  }
                }}
              >
                {/* Paper Background */}
                <div 
                  id="report-paper"
                  className="bg-white text-black shadow-2xl relative mx-auto select-none"
                  style={{ 
                    width: report.pageWidth * zoom, 
                    minHeight: report.pageHeight * zoom,
                  }}
                >
                  {/* Margins */}
                  <div 
                    className="absolute inset-0 border border-dashed border-blue-100 pointer-events-none"
                    style={{ 
                      top: report.margins.top * zoom,
                      right: report.margins.right * zoom,
                      bottom: report.margins.bottom * zoom,
                      left: report.margins.left * zoom,
                    }}
                  />

                  {/* Bands */}
                  <div className="relative z-10">
                    {report.bands.map(band => (
                      <BandComponent 
                        key={band.id}
                        band={band}
                        zoom={zoom}
                        gridSize={currentGridSize}
                        selectedId={selectedId}
                        snappingLines={snappingLines}
                        showGrid={showGrid}
                        onSelect={(compId) => setSelectedId({ bandId: band.id, componentId: compId ?? undefined })}
                        onDrop={(e) => handleDropOnBand(e, band.id)}
                        onComponentMouseDown={(e, cid) => handleComponentMouseDown(e, band.id, cid)}
                        onComponentResizeMouseDown={(e, cid, dir) => handleComponentResizeMouseDown(e, band.id, cid, dir)}
                        onComponentContextMenu={(e, comp) => handleComponentContextMenu(e, band.id, comp)}
                        onBandContextMenu={(e) => handleBandContextMenu(e, band.id)}
                        onDelete={() => deleteBand(band.id)}
                        onMoveUp={() => moveBand(band.id, 'up')}
                        onMoveDown={() => moveBand(band.id, 'down')}
                        onOpenSqlModal={() => setSqlModalBandId(band.id)}
                        onResize={(h) => {
                          const newReport = { ...report };
                          const b = newReport.bands.find(item => item.id === band.id);
                          if (b) b.height = h;
                          setReport(newReport);
                          saveToHistory(newReport);
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        <aside className="w-72 border-l border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shrink-0 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-blue-600 dark:text-blue-400">Propriedades</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const nextVal = !showReportProps;
                  setShowReportProps(nextVal);
                  if (nextVal) {
                    setShowReportParams(false);
                    setSelectedId(null);
                  }
                }}
                className={cn(
                  "p-1 rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors",
                  showReportProps ? "text-blue-600 dark:text-blue-400 bg-stone-200 dark:bg-stone-700" : "text-stone-500 dark:text-stone-400"
                )}
                title="Propriedades do relatório"
              >
                <Settings2 size={14} />
              </button>
              <button
                onClick={() => {
                  const nextVal = !showReportParams;
                  setShowReportParams(nextVal);
                  if (nextVal) {
                    setShowReportProps(false);
                    setSelectedId(null);
                  }
                }}
                className={cn(
                  "p-1 rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors",
                  showReportParams ? "text-blue-600 dark:text-blue-400 bg-stone-200 dark:bg-stone-700" : "text-stone-500 dark:text-stone-400"
                )}
                title="Parâmetros do relatório"
              >
                <SlidersHorizontal size={14} />
              </button>
              <span className="text-[11px] bg-blue-600 px-1.5 py-0.5 rounded text-white font-mono">
                {showReportParams ? 'Parâmetros' : showReportProps ? 'Relatório' : selectedComponent ? NOMES_COMPONENTE[selectedComponent.type] : selectedId ? 'Banda' : 'Nada selecionado'}
              </span>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {showReportParams ? (
              <ReportParametersConfig 
                report={report} 
                onChange={(updates) => {
                  const newReport = { ...report, ...updates };
                  setReport(newReport);
                  saveToHistory(newReport);
                }} 
              />
            ) : showReportProps ? (
              <ReportProperties 
                report={report} 
                onChange={(updates) => {
                  const newReport = { ...report, ...updates };
                  setReport(newReport);
                  saveToHistory(newReport);
                }} 
              />
            ) : selectedComponent ? (
              <ComponentProperties 
                component={selectedComponent} 
                onChange={(updates) => updateComponent(selectedId!.bandId, selectedId!.componentId!, updates)} 
                onDelete={() => setExcluindoComp(true)}
                sqlVariables={sqlVariables}
              />
            ) : selectedId ? (
              <BandProperties 
                band={report.bands.find(b => b.id === selectedId.bandId)!} 
                reportBands={report.bands}
                onChange={(updates) => {
                  const newReport = { ...report };
                  const b = newReport.bands.find(item => item.id === selectedId.bandId);
                  if (b) Object.assign(b, updates);
                  setReport(newReport);
                }}
                onOpenSqlModal={() => setSqlModalBandId(selectedId.bandId)}
              />
            ) : (
              <div className="space-y-6">
                <div className="text-center py-6 opacity-40">
                  <MousePointer2 className="mx-auto mb-2" size={32} />
                  <p className="text-xs">Selecione um item para ver as propriedades</p>
                </div>
                <div className="border-t border-stone-200 dark:border-stone-800 pt-6">
                  <button
                    onClick={() => {
                      setShowReportProps(true);
                      setSelectedId(null);
                    }}
                    className="w-full py-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-blue-600 dark:text-blue-400 border border-blue-500/30 rounded text-xs font-bold transition-all flex items-center justify-center gap-2"
                  >
                    <Settings2 size={14} /> Propriedades do relatório
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </main>

      <RodapeSistema />

      {isPreviewOpen && <Previa layout={limparLayout(report)} titulo={ids.descricao || report.name} rotas="/api/relatorios/rascunho" rascunho onFechar={() => setIsPreviewOpen(false)} />}

      {bandaSql && (
        <SqlBanda
          band={bandaSql}
          report={report}
          onClose={() => setSqlModalBandId(null)}
          onSave={(sqlQuery, sqlColumns, aliasName, sqlRows) => {
            const newReport = { ...report, bands: report.bands.map((b) => (b.id === bandaSql.id ? { ...b, sqlQuery, sqlColumns, aliasName, sqlRows } : b)) };
            setReport(newReport);
            saveToHistory(newReport);
            setSqlModalBandId(null);
          }}
          onAddParameter={(param) => {
            const newReport = { ...report, parameters: [...(report.parameters ?? []), param] };
            setReport(newReport);
            saveToHistory(newReport);
            avisar(`Parâmetro "${param.id}" criado. Confira o tipo em Parâmetros.`);
          }}
        />
      )}

      {identificando && <Identificacao inicial={ids} onSalvar={salvar} onFechar={() => setIdentificando(false)} />}
      {aviso && <AvisoErro mensagem={aviso.texto} tom={aviso.tom} onFechar={() => setAviso(null)} />}

      {bandaExcluindo && (
        <ConfirmDialog
          titulo="Excluir banda"
          mensagem={<>A banda <b>{bandaExcluindo.name}</b> sai do desenho com os seus {bandaExcluindo.components.length} componentes.</>}
          onConfirmar={() => confirmDeleteBand(bandaExcluindo.id)}
          onCancelar={() => setBandToDeleteId(null)}
        />
      )}
      {excluindoComp && (
        <ConfirmDialog
          titulo="Excluir componente"
          mensagem="O componente selecionado sai do desenho."
          onConfirmar={() => {
            deleteSelection();
            setExcluindoComp(false);
          }}
          onCancelar={() => setExcluindoComp(false)}
        />
      )}
      {abaExcluindo && (
        <ConfirmDialog
          titulo="Excluir aba"
          mensagem={<>A aba <b>{abaExcluindo.name}</b> sai do relatório com todas as suas bandas.</>}
          onConfirmar={() => {
            deleteTab(abaExcluindo.id);
            setAbaExcluindo(null);
          }}
          onCancelar={() => setAbaExcluindo(null)}
        />
      )}
      {descartando && (
        <ConfirmDialog
          titulo="Sair sem salvar?"
          mensagem="As alterações feitas desde a última gravação serão perdidas."
          confirmar="Sair sem salvar"
          desistir="Continuar editando"
          onConfirmar={() => {
            const acao = descartando;
            setDescartando(null);
            acao();
          }}
          onCancelar={() => setDescartando(null)}
        />
      )}
      {rascunho && (
        <ConfirmDialog
          titulo="Recuperar o rascunho?"
          mensagem="Há um rascunho deste relatório guardado neste navegador. Descartar apaga o rascunho e abre o que está gravado."
          confirmar="Recuperar"
          desistir="Descartar"
          tom="normal"
          onConfirmar={() => {
            abrirLayout(rascunho);
            setRascunho(null);
          }}
          onCancelar={() => {
            apagarRascunho(ids.id);
            setRascunho(null);
          }}
        />
      )}

      {/* Context Menu for Components & Bands */}
      {contextMenu && (
        <div 
          className="fixed z-[100] bg-stone-50 dark:bg-stone-950/40 border border-stone-200 dark:border-stone-800 rounded-lg shadow-2xl py-1 w-56 text-xs text-stone-700 dark:text-stone-200"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.component ? (
            <>
              <div className="px-3 py-1 text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider border-b border-stone-200 dark:border-stone-800 mb-1">
                {NOMES_COMPONENTE[contextMenu.component.type] ?? contextMenu.component.type}
              </div>
              
              <button
                onClick={() => copyComponent(contextMenu.component!)}
                className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2"
              >
                <Copy size={13} className="text-stone-500 dark:text-stone-400" />
                <span>Copiar</span>
              </button>

              <button
                onClick={() => cutComponent(contextMenu.bandId, contextMenu.component!)}
                className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2"
              >
                <Scissors size={13} className="text-stone-500 dark:text-stone-400" />
                <span>Recortar</span>
              </button>
              
              <button
                onClick={() => pasteComponent(contextMenu.bandId, contextMenu.x, contextMenu.y)}
                disabled={!copiedComponent}
                className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-stone-800 dark:hover:text-stone-100"
              >
                <Clipboard size={13} className="text-stone-500 dark:text-stone-400" />
                <span>Colar</span>
              </button>

              <div className="h-[1px] bg-stone-200 dark:bg-stone-700 my-1" />

              <button
                onClick={() => { bringToFront(); setContextMenu(null); }}
                className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2"
              >
                <BringToFront size={13} className="text-stone-500 dark:text-stone-400" />
                <span>Trazer para Frente</span>
              </button>

              <button
                onClick={() => { sendToBack(); setContextMenu(null); }}
                className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2"
              >
                <SendToBack size={13} className="text-stone-500 dark:text-stone-400" />
                <span>Enviar para Trás</span>
              </button>

              <div className="h-[1px] bg-stone-200 dark:bg-stone-700 my-1" />

              <div className="px-3 py-1 text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-1">
                Alinhamento
              </div>

              <button
                onClick={() => { alignLeft(); setContextMenu(null); }}
                className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2"
              >
                <AlignLeft size={13} className="text-stone-500 dark:text-stone-400" />
                <span>Alinhar à Esquerda</span>
              </button>

              <button
                onClick={() => { centerHorizontally(); setContextMenu(null); }}
                className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2"
              >
                <AlignCenter size={13} className="text-stone-500 dark:text-stone-400" />
                <span>Centralizar Horizontalmente</span>
              </button>

              <button
                onClick={() => { alignTop(); setContextMenu(null); }}
                className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2"
              >
                <AlignStartVertical size={13} className="text-stone-500 dark:text-stone-400" />
                <span>Alinhar ao Topo</span>
              </button>
            </>
          ) : (
            <>
              <div className="px-3 py-1 text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider border-b border-stone-200 dark:border-stone-800 mb-1">
                Banda: {report.bands.find(b => b.id === contextMenu.bandId)?.name || 'Geral'}
              </div>

              <button
                onClick={() => pasteComponent(contextMenu.bandId, contextMenu.x, contextMenu.y)}
                disabled={!copiedComponent}
                className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-stone-800 dark:hover:text-stone-100"
              >
                <Clipboard size={13} className="text-stone-500 dark:text-stone-400" />
                <span>Colar</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ToolbarButton({ icon: Icon, title, onClick, disabled }: { icon: any; title: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "p-1.5 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-800 dark:hover:text-stone-100 rounded-lg text-stone-500 dark:text-stone-400 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
      )}
      title={title}
    >
      <Icon size={16} />
    </button>
  );
}

function ToolbarToggle({ icon: Icon, active, onClick, title }: { icon: any; active: boolean; onClick: () => void; title: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "p-1.5 rounded-lg transition-colors cursor-pointer",
        active ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" : "hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 dark:text-stone-400"
      )}
      title={title}
    >
      <Icon size={16} />
    </button>
  );
}

function PaletteCategory({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <div className="space-y-1">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-widest py-1"
      >
        <div className="flex items-center gap-2">
          <Icon size={12} /> {title}
        </div>
        {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
      </button>
      {isOpen && <div className="grid grid-cols-1 gap-1">{children}</div>}
    </div>
  );
}

function PaletteItem({ icon: Icon, label, type, onDragStart }: { icon: any; label: string; type: string; onDragStart: (e: any, t: string) => void }) {
  return (
    <div 
      draggable
      onDragStart={(e) => onDragStart(e, type)}
      className="bg-stone-50 dark:bg-stone-950/40 border border-stone-200 dark:border-stone-800 p-2 text-[11px] rounded hover:border-blue-500 cursor-grab active:cursor-grabbing flex items-center space-x-2 transition-all group"
    >
      <Icon size={14} className="text-blue-600 dark:text-blue-400 opacity-60 group-hover:opacity-100" />
      <span className="opacity-80 group-hover:opacity-100">{label}</span>
    </div>
  );
}
