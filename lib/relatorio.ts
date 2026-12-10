/**
 * Modelo do relatório e contas puras (formatos, campos e fórmulas), usados pelas telas e pelo servidor.
 * Não importa nada do React nem do servidor.
 */

// --- Types ---

export type BandType = 
  | 'ReportTitle' 
  | 'PageHeader' 
  | 'GroupHeader' 
  | 'Detail' 
  | 'SubDetail' 
  | 'DetailFooter'
  | 'GroupFooter' 
  | 'PageFooter' 
  | 'ReportSummary' 
  | 'ColumnHeader' 
  | 'Overlay';

export interface ComponentProps {
  text?: string;
  field?: string;
  fontSize?: number;
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textDecoration?: 'none' | 'underline' | 'line-through';
  color?: string;
  backgroundColor?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
  valign?: 'top' | 'middle' | 'bottom';
  borderTop?: boolean;
  borderRight?: boolean;
  borderBottom?: boolean;
  borderLeft?: boolean;
  borderWidth?: number;
  borderColor?: string;
  padding?: { top: number; right: number; bottom: number; left: number };
  canGrow?: boolean;
  canShrink?: boolean;
  visible?: boolean;
  format?: string;
  src?: string;
  shape?: 'rectangle' | 'ellipse' | 'triangle';
  chartType?: 'bar' | 'line' | 'pie';
}

export interface ReportComponent {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  props: ComponentProps;
}

export interface Band {
  id: string;
  type: BandType;
  name: string;
  height: number;
  visible: boolean;
  groupField?: string;
  components: ReportComponent[];
  aliasName?: string;
  sqlQuery?: string;
  sqlColumns?: string[];
  sqlRows?: any[];
  parentBandName?: string;
  targetDetailBandId?: string;
}

export interface ReportParameter {
  id: string;
  display: string;
  type: 'Data' | 'NumeroDecimal' | 'NumeroInteiro' | 'Lista' | 'Pesquisa';
  format?: string;
  defaultValue?: string;
  listOptions?: string;
  sqlQuery?: string;
}

export interface TabDesign {
  id: string;
  name: string;
  pageWidth: number;
  pageHeight: number;
  margins: { top: number; right: number; bottom: number; left: number };
  bands: Band[];
  paperSize?: string;
  orientation?: string;
}

export interface ReportLayout {
  name: string;
  pageWidth: number;
  pageHeight: number;
  margins: { top: number; right: number; bottom: number; left: number };
  bands: Band[];
  paperSize?: string;
  orientation?: string;
  gridSize?: number;
  parameters?: ReportParameter[];
  activeTabId?: string;
  tabs?: TabDesign[];
}

// --- Constants ---

export const BAND_COLORS: Record<BandType, string> = {
  ReportTitle: '#5c4a8a',
  PageHeader: '#2d5a8a',
  GroupHeader: '#2d7a5a',
  Detail: '#3a3a5a',
  SubDetail: '#4a4a6a',
  DetailFooter: '#5a3a7a',
  GroupFooter: '#5a7a2d',
  PageFooter: '#8a5a2d',
  ReportSummary: '#8a2d5a',
  ColumnHeader: '#2d8a8a',
  Overlay: '#5a5a2d',
};

export const DEFAULT_GRID_SIZE = 8;
export const INITIAL_ZOOM = 1.0;

export const PAPER_SIZES = {
  A3: { w: 1123, h: 1587 },
  A4: { w: 794, h: 1123 }, // 210mm x 297mm at 96dpi
  A5: { w: 559, h: 794 },
  Letter: { w: 816, h: 1056 },
  Legal: { w: 816, h: 1344 },
};

// --- Mock Data Generator ---

/** Linhas de exemplo para banda sem SQL (só para ver o desenho) */
export const generateSampleData = (fields: string[]) =>
  Array.from({ length: 10 }, (_, i) => {
    const item: any = { id: i + 1 };
    for (const field of fields) {
      const f = field.toLowerCase();
      if (f.includes('nome')) item[field] = `Cliente Exemplo ${i + 1}`;
      else if (f.includes('valor') || f.includes('total')) item[field] = ((i + 1) * 123.45).toFixed(2);
      else if (f.includes('data')) item[field] = '01/01/2026';
      else if (f.includes('cidade')) item[field] = ['São Paulo', 'Rio de Janeiro', 'Curitiba', 'Belo Horizonte'][i % 4];
      else item[field] = `Dado ${i + 1}`;
    }
    return item;
  });

// --- Utils ---

export const generateId = (prefix: string) => `${prefix}_${Math.random().toString(36).substr(2, 9)}`;

export const formatNumber = (value: any, pattern: string): string => {
  if (value === null || value === undefined || value === "") return "";
  
  let strVal = String(value).trim();
  // Fórmula com texto junto ("[campo] un") já chega formatada
  if (typeof value !== 'number' && !/^-?[\d.,]+$/.test(strVal)) return String(value);
  
  if (strVal.includes('.') && strVal.includes(',')) {
    if (strVal.lastIndexOf(',') > strVal.lastIndexOf('.')) {
      strVal = strVal.replace(/\./g, '').replace(',', '.');
    } else {
      strVal = strVal.replace(/,/g, '');
    }
  } else if (strVal.includes(',')) {
    strVal = strVal.replace(',', '.');
  }
  
  let num = parseFloat(strVal);
  if (isNaN(num)) return String(value);

  if (!pattern) return num.toLocaleString('pt-BR');

  const lastDot = pattern.lastIndexOf('.');
  const lastComma = pattern.lastIndexOf(',');
  const lastSeparatorIdx = Math.max(lastDot, lastComma);
  
  let decimalPlaces = 0;
  // "###.##0" é inteiro: o ponto é de milhar
  if (lastSeparatorIdx !== -1 && !(lastComma === -1 && /\.##0$/.test(pattern))) {
    decimalPlaces = pattern.slice(lastSeparatorIdx + 1).length;
  }

  let isBrazilian = true;
  if (lastComma !== -1 && lastDot !== -1) {
    if (lastDot > lastComma) {
      isBrazilian = false;
    } else {
      isBrazilian = true;
    }
  }

  try {
    return num.toLocaleString(isBrazilian ? 'pt-BR' : 'en-US', {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
    });
  } catch (e) {
    return num.toLocaleString('pt-BR');
  }
};

export const formatBankingDecimal = (value: string): string => {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  const numValue = parseInt(digits, 10);
  if (isNaN(numValue)) return '';
  const decimalValue = numValue / 100;
  return decimalValue.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

export const formatBankingInteger = (value: string): string => {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  const numValue = parseInt(digits, 10);
  if (isNaN(numValue)) return '';
  return numValue.toLocaleString('pt-BR');
};

export const formatDate = (value: any): string => {
  if (value === null || value === undefined || value === "") return "";
  
  let dateObj: Date;
  if (value instanceof Date) {
    dateObj = value;
  } else {
    const dateStr = String(value);
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) {
      return dateStr;
    }
    const parsed = Date.parse(dateStr);
    if (isNaN(parsed)) {
      dateObj = new Date(dateStr);
    } else {
      dateObj = new Date(parsed);
    }
  }

  if (isNaN(dateObj.getTime())) {
    return String(value);
  }

  const hasTime = typeof value === 'string' && (value.includes('T') || value.includes(' '));
  if (hasTime || typeof value === 'number') {
    const localDay = String(dateObj.getDate()).padStart(2, '0');
    const localMonth = String(dateObj.getMonth() + 1).padStart(2, '0');
    const localYear = dateObj.getFullYear();
    return `${localDay}/${localMonth}/${localYear}`;
  }

  const day = String(dateObj.getUTCDate()).padStart(2, '0');
  const month = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const year = dateObj.getUTCFullYear();
  return `${day}/${month}/${year}`;
};

export const getFieldValue = (data: any, fieldExpr: string | undefined): string => {
  if (!data || !fieldExpr) return "";
  
  // Clean all brackets
  const clean = fieldExpr.replace(/[\[\]]/g, '').trim();
  if (!clean) return "";

  // 1. Direct match
  if (data[clean] !== undefined && data[clean] !== null) {
    return String(data[clean]);
  }

  // Case-insensitive direct match
  const keys = Object.keys(data);
  const lowerClean = clean.toLowerCase();
  const directKey = keys.find(k => k.toLowerCase() === lowerClean);
  if (directKey && data[directKey] !== undefined && data[directKey] !== null) {
    return String(data[directKey]);
  }

  // 2. Dot splitting (e.g. alias.field)
  if (clean.includes('.')) {
    const parts = clean.split('.');
    const fieldName = parts[parts.length - 1].toLowerCase();
    
    const matchKey = keys.find(k => {
      const lk = k.toLowerCase();
      return lk === fieldName || lk.endsWith('.' + fieldName);
    });
    if (matchKey && data[matchKey] !== undefined && data[matchKey] !== null) {
      return String(data[matchKey]);
    }
  }

  // 3. Fallback to just column name if there is a dot but prefix didn't match
  const parts = clean.split('.');
  const lastPart = parts[parts.length - 1].toLowerCase();
  const fallbackKey = keys.find(k => k.toLowerCase() === lastPart);
  if (fallbackKey && data[fallbackKey] !== undefined && data[fallbackKey] !== null) {
    return String(data[fallbackKey]);
  }

  return "";
};

export const evaluateAggregation = (expr: string | undefined, detailRows: any[], bandDataMap?: Record<string, any[]>, reportBands?: Band[]): any => {
  if (!expr) return 0;
  
  let normalized = expr.trim();
  if (normalized.startsWith('[') && normalized.endsWith(']')) {
    normalized = normalized.slice(1, -1).trim();
  }
  
  const match = normalized.match(/^(sum|avg)\((.*)\)$/i);
  if (!match) return null;
  
  const func = match[1].toLowerCase();
  let innerField = match[2].trim();
  
  if (innerField.startsWith('[') && innerField.endsWith(']')) {
    innerField = innerField.slice(1, -1).trim();
  }
  
  if (!innerField) return 0;
  
  let resolvedRows = detailRows;
  if (bandDataMap && reportBands) {
    const dotIdx = innerField.indexOf('.');
    if (dotIdx > -1) {
      const prefix = innerField.substring(0, dotIdx).toLowerCase().trim();
      const targetBand = reportBands.find(b => 
        b.name.toLowerCase() === prefix || 
        (b.aliasName && b.aliasName.toLowerCase() === prefix)
      );
      if (targetBand && bandDataMap[targetBand.id]) {
        resolvedRows = bandDataMap[targetBand.id];
      }
    }
  }
  
  const values = resolvedRows.map(row => {
    const val = getFieldValue(row, innerField);
    if (val === null || val === undefined || val === '') return 0;
    
    let cleanVal = String(val).trim();
    if (cleanVal.includes('.') && cleanVal.includes(',')) {
      if (cleanVal.lastIndexOf(',') > cleanVal.lastIndexOf('.')) {
        cleanVal = cleanVal.replace(/\./g, '').replace(',', '.');
      } else {
        cleanVal = cleanVal.replace(/,/g, '');
      }
    } else if (cleanVal.includes(',')) {
      cleanVal = cleanVal.replace(',', '.');
    }
    
    let num = parseFloat(cleanVal);
    if (isNaN(num)) {
      num = parseFloat(String(val));
    }
    return isNaN(num) ? 0 : num;
  });
  
  if (func === 'sum') {
    return values.reduce((acc, curr) => acc + curr, 0);
  } else if (func === 'avg') {
    if (values.length === 0) return 0;
    return values.reduce((acc, curr) => acc + curr, 0) / values.length;
  }
  
  return 0;
};

export const parseBrazilianNumber = (val: any): number | null => {
  if (val === undefined || val === null) return null;
  if (typeof val === 'number') return val;
  const str = String(val).trim();
  if (!str) return null;
  
  // If it has leading zeros and length > 1, and isn't "0" or starting with "0." or "0,", keep it as string!
  if (str.length > 1 && str.startsWith('0') && !str.startsWith('0.') && !str.startsWith('0,')) {
    return null;
  }
  
  // Check if it's a number with a comma
  // e.g. "123,45" or "1.234,56"
  const brNumberRegex = /^-?([0-9]{1,3}(\.[0-9]{3})*|[0-9]+)(,[0-9]+)?$/;
  if (brNumberRegex.test(str)) {
    const cleanStr = str.replace(/\./g, '').replace(',', '.');
    const num = parseFloat(cleanStr);
    if (!isNaN(num)) return num;
  }
  
  // If it's a standard JS float string (e.g. "123.45")
  const standardNumberRegex = /^-?[0-9]+(\.[0-9]+)?$/;
  if (standardNumberRegex.test(str)) {
    const num = parseFloat(str);
    if (!isNaN(num)) return num;
  }
  
  return null;
};

export const isDatabaseField = (field: string, data: any): boolean => {
  if (!data) return false;
  const clean = field.trim();
  if (!clean) return false;

  // Direct check
  if (data[clean] !== undefined && data[clean] !== null) return true;

  // Case insensitive
  const keys = Object.keys(data);
  const lowerClean = clean.toLowerCase();
  if (keys.some(k => k.toLowerCase() === lowerClean)) return true;

  // Dot notation (e.g., alias.field)
  if (clean.includes('.')) {
    const parts = clean.split('.');
    const fieldName = parts[parts.length - 1].toLowerCase();
    if (keys.some(k => {
      const lk = k.toLowerCase();
      return lk === fieldName || lk.endsWith('.' + fieldName);
    })) return true;
  }

  // Fallback to last part
  const parts = clean.split('.');
  const lastPart = parts[parts.length - 1].toLowerCase();
  if (keys.some(k => k.toLowerCase() === lastPart)) return true;

  return false;
};

export const runInContext = (code: string, context: Record<string, any>): any => {
  const helpers = {
    substring: (str: any, start: number, end?: number) => {
      if (str === undefined || str === null) return "";
      return String(str).substring(start, end);
    },
    left: (str: any, length: number) => {
      if (str === undefined || str === null) return "";
      return String(str).substring(0, length);
    },
    right: (str: any, length: number) => {
      if (str === undefined || str === null) return "";
      const s = String(str);
      return s.substring(s.length - length);
    },
    upper: (str: any) => {
      if (str === undefined || str === null) return "";
      return String(str).toUpperCase();
    },
    lower: (str: any) => {
      if (str === undefined || str === null) return "";
      return String(str).toLowerCase();
    },
    round: (num: any, decimals: number = 2) => {
      const n = parseFloat(num);
      if (isNaN(n)) return 0;
      return Number(n.toFixed(decimals));
    },
    abs: (num: any) => Math.abs(parseFloat(num) || 0),
  };

  const allContext: Record<string, any> = { ...helpers, ...context };
  const allKeys = Object.keys(allContext);
  const allValues = allKeys.map(k => allContext[k]);

  try {
    const fn = new Function(...allKeys, `return (${code});`);
    return fn(...allValues);
  } catch (err) {
    console.error("Error evaluating formula code:", code, err);
    return null;
  }
};

export const evaluateFormula = (
  expr: string | undefined, 
  data: any, 
  parameterValues: any = {}, 
  detailRows: any[] = [],
  bandDataMap?: Record<string, any[]>,
  reportBands?: Band[],
  compType?: string,
  formatPattern?: string
): any => {
  if (!expr) return "";
  
  // Check if the expression contains brackets at all
  if (!expr.includes('[') && !expr.includes(']')) {
    // It's a simple field path (or simple text)
    const combinedData = { ...data };
    if (parameterValues) {
      Object.keys(parameterValues).forEach(key => {
        combinedData[key] = parameterValues[key];
        combinedData[`par.${key}`] = parameterValues[key];
      });
    }
    if (isDatabaseField(expr, combinedData)) {
      return getFieldValue(combinedData, expr);
    }
    return expr;
  }
  
  // It contains brackets! We will evaluate it as a formula
  const combinedData = { ...data };
  if (parameterValues) {
    Object.keys(parameterValues).forEach(key => {
      combinedData[key] = parameterValues[key];
      combinedData[`par.${key}`] = parameterValues[key];
    });
  }
  
  let str = expr.trim();
  const context: Record<string, any> = {};
  let varCounter = 0;
  
  const isSimpleFieldPath = (s: string): boolean => {
    return /^[a-zA-Z0-9_\.]+$/.test(s.trim());
  };
  
  // 1. First, find and resolve all aggregations sum(...) or avg(...) so that their inner fields are evaluated over all detail rows
  const aggRegex = /(sum|avg)\(([^)]+)\)/i;
  let aggMatch = str.match(aggRegex);
  let aggIterations = 0;
  while (aggMatch && aggIterations < 20) {
    aggIterations++;
    const fullAgg = aggMatch[0];
    
    const aggVal = evaluateAggregation(fullAgg, detailRows, bandDataMap, reportBands);
    const resolvedVal = aggVal !== null ? aggVal : 0;
    
    const varName = `__formula_var_${varCounter++}`;
    context[varName] = resolvedVal;
    
    str = str.split(fullAgg).join(varName);
    aggMatch = str.match(aggRegex);
  }
  
  // 2. We keep finding the innermost brackets [ ... ] that do not contain other brackets
  const bracketRegex = /\[([^\[\]]+)\]/;
  let match = str.match(bracketRegex);
  let iterations = 0;
  
  while (match && iterations < 100) {
    iterations++;
    const fullMatch = match[0];
    const innerContent = match[1].trim();
    
    let resolvedValue: any = "";
    if (context[innerContent] !== undefined) {
      resolvedValue = context[innerContent];
    } else if (isSimpleFieldPath(innerContent) || isDatabaseField(innerContent, combinedData)) {
      const rawValue = getFieldValue(combinedData, innerContent);
      // Decimal do banco vem com ponto ("0.500"); só parâmetro digitado usa ponto como milhar ("1.234")
      const ehParametro = /^par\./i.test(innerContent) || innerContent in (parameterValues ?? {});
      const parsedNum = !ehParametro && /^-?\d+\.\d+$/.test(rawValue) ? parseFloat(rawValue) : parseBrazilianNumber(rawValue);
      resolvedValue = parsedNum !== null ? parsedNum : rawValue;
    } else {
      const evalResult = runInContext(innerContent, context);
      resolvedValue = evalResult !== null ? evalResult : "";
    }
    
    const varName = `__formula_var_${varCounter++}`;
    context[varName] = resolvedValue;
    
    str = str.replace(fullMatch, varName);
    match = str.match(bracketRegex);
  }
  
  // Now, all brackets have been resolved. Let's produce the final result:
  // 1. If the final string is exactly a single variable name, return its actual typed value
  const singleVarRegex = /^__formula_var_[0-9]+$/;
  if (singleVarRegex.test(str)) {
    return context[str];
  }
  
  // 2. Otherwise, replace all variable names in the template string with their string values
  const allVars = Object.keys(context);
  allVars.sort((a, b) => b.length - a.length);
  
  let finalStr = str;
  for (const vName of allVars) {
    let val = context[vName];
    if (compType === 'DBNumber' && val !== undefined && val !== null) {
      val = formatNumber(val, formatPattern || '');
    } else if (compType === 'DBDate' && val !== undefined && val !== null) {
      val = formatDate(val);
    }
    finalStr = finalStr.split(vName).join(val !== undefined && val !== null ? String(val) : "");
  }
  
  return finalStr;
};

/** Nome usado nos marcadores [alias.campo] */
export const nomeAlias = (nome: string) => nome.toLowerCase().replace(/[^a-z0-9_]/g, '_');
export const aliasDaBanda = (b: Band) => b.aliasName || nomeAlias(b.name);

const atende = (b: Band, alias: string) => b.aliasName === alias || b.name === alias || nomeAlias(b.name) === alias;

/** Banda mãe: a escolhida no desenho ou, sem ela, a primeira citada no SQL como [alias.campo] */
export function bandaMae(band: Band, bands: Band[]): Band | null {
  const nome = band.parentBandName?.trim();
  if (nome) {
    const mae = bands.find((b) => b.id !== band.id && (b.id === nome || atende(b, nome) || nomeAlias(b.name) === nomeAlias(nome)));
    if (mae) return mae;
  }
  for (const m of (band.sqlQuery ?? '').matchAll(/\[(\w+)\.\w+\]/g)) {
    const mae = bands.find((b) => b.id !== band.id && atende(b, m[1]));
    if (mae) return mae;
  }
  return null;
}

/** Abas do relatório. A aberta no desenho vale pelo que está na raiz (é onde o designer edita) */
export function abasDo(r: ReportLayout): TabDesign[] {
  const raiz = { pageWidth: r.pageWidth, pageHeight: r.pageHeight, margins: r.margins, bands: r.bands ?? [], paperSize: r.paperSize, orientation: r.orientation };
  if (!r.tabs?.length) return [{ id: 'tab-default', name: 'Aba 1', ...raiz }];
  return r.tabs.map((t) => (t.id === r.activeTabId ? { ...t, ...raiz } : t));
}

/** Tira o que não faz parte do desenho: conexão MySQL dos arquivos antigos e linhas de teste do SQL */
export function limparLayout<T>(v: T): T {
  if (Array.isArray(v)) return v.map(limparLayout) as T;
  if (!v || typeof v !== 'object') return v;
  return Object.fromEntries(
    Object.entries(v).filter(([k]) => !/^mysql/i.test(k) && k !== 'sqlRows').map(([k, x]) => [k, limparLayout(x)]),
  ) as T;
}

/** Níveis (sys_usuarios.nivel) que criam e alteram relatórios; os demais só listam e emitem */
export const podeDesenhar = (nivel?: string) => nivel === 'super' || nivel === 'admin';

export const NOMES_BANDA: Record<BandType, string> = {
  ReportTitle: 'Título do relatório',
  PageHeader: 'Cabeçalho de página',
  ColumnHeader: 'Cabeçalho de colunas',
  GroupHeader: 'Cabeçalho de grupo',
  Detail: 'Detalhe',
  SubDetail: 'Subdetalhe',
  DetailFooter: 'Rodapé do detalhe',
  GroupFooter: 'Rodapé de grupo',
  PageFooter: 'Rodapé de página',
  ReportSummary: 'Resumo do relatório',
  Overlay: 'Sobreposição',
};

export const NOMES_COMPONENTE: Record<string, string> = {
  Label: 'Texto',
  DBText: 'Campo texto',
  Memo: 'Texto longo',
  DBNumber: 'Campo número',
  DBDate: 'Campo data',
  PageNumber: 'Número da página',
  HoraImpressao: 'Hora da impressão',
  Rectangle: 'Retângulo',
  Line: 'Linha',
  Image: 'Imagem',
};

/** Bandas de um desenho novo; o prefixo separa as de cada aba */
export const bandasNovas = (prefixo: string, alias: string): Band[] => [
  { id: `${prefixo}1`, type: 'ReportTitle', name: NOMES_BANDA.ReportTitle, height: 100, visible: true, components: [] },
  { id: `${prefixo}2`, type: 'PageHeader', name: NOMES_BANDA.PageHeader, height: 60, visible: true, components: [] },
  { id: `${prefixo}3`, type: 'Detail', name: NOMES_BANDA.Detail, aliasName: alias, height: 80, visible: true, components: [] },
  { id: `${prefixo}4`, type: 'PageFooter', name: NOMES_BANDA.PageFooter, height: 40, visible: true, components: [] },
];

/** Completa o que faltar (arquivo antigo sem abas ou sem papel) e devolve um desenho que o designer abre */
export function layoutNovo(base: Partial<ReportLayout> = {}): ReportLayout {
  const primeira = base.tabs?.find((t) => t.id === base.activeTabId) ?? base.tabs?.[0];
  const pagina = {
    pageWidth: base.pageWidth || primeira?.pageWidth || PAPER_SIZES.A4.w,
    pageHeight: base.pageHeight || primeira?.pageHeight || PAPER_SIZES.A4.h,
    margins: base.margins ?? primeira?.margins ?? { top: 40, right: 40, bottom: 40, left: 40 },
    bands: base.bands ?? primeira?.bands ?? bandasNovas('b', 'dados'),
    paperSize: base.paperSize ?? primeira?.paperSize ?? 'A4',
    orientation: base.orientation ?? primeira?.orientation ?? 'portrait',
  };
  const activeTabId = primeira?.id ?? 'tab-default';
  return { ...base, name: base.name ?? 'Novo relatório', ...pagina, activeTabId, tabs: base.tabs?.length ? base.tabs : [{ id: activeTabId, name: 'Aba 1', ...pagina }] };
}

/** Valor padrão dos parâmetros de data, calculado no dia em que o relatório é aberto */
export const DATAS_PADRAO: Record<string, string> = {
  '{{hoje}}': 'Hoje',
  '{{inicio_mes}}': 'Início do mês',
  '{{fim_mes}}': 'Fim do mês',
  '{{inicio_ano}}': 'Início do ano',
  '{{fim_ano}}': 'Fim do ano',
  '{{inicio_mes_passado}}': 'Início do mês passado',
  '{{fim_mes_passado}}': 'Fim do mês passado',
};
export function dataPadrao(v: string, hoje = new Date()): string {
  const [a, m] = [hoje.getFullYear(), hoje.getMonth()];
  const datas: Record<string, Date> = {
    '{{hoje}}': hoje,
    '{{inicio_mes}}': new Date(a, m, 1),
    '{{fim_mes}}': new Date(a, m + 1, 0),
    '{{inicio_ano}}': new Date(a, 0, 1),
    '{{fim_ano}}': new Date(a, 11, 31),
    '{{inicio_mes_passado}}': new Date(a, m - 1, 1),
    '{{fim_mes_passado}}': new Date(a, m, 0),
  };
  const d = datas[v.trim()];
  return d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : v;
}

/** Valores com que o relatório abre */
export const valoresIniciais = (params: ReportParameter[]): Record<string, string> =>
  Object.fromEntries(
    params.map((p) => {
      const v = p.defaultValue ?? '';
      return [p.id, p.type === 'Data' ? dataPadrao(v || '{{hoje}}') : p.type === 'NumeroDecimal' ? formatBankingDecimal(v) : p.type === 'NumeroInteiro' ? formatBankingInteger(v) : v];
    }),
  );
