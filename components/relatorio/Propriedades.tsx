import React, { useState } from 'react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, ChevronDown, ChevronRight, Database, FileJson, Italic, Maximize2, Plus, Ruler, Settings2, SlidersHorizontal, Square, Trash2, Type, Underline } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DateField } from '@/components/DateField';
import { NumberField } from '@/components/NumberField';
import { Toggle } from '@/components/Toggle';
import { dataBr } from '@/lib/api';
import { INPUT_CLASS } from '@/components/FormCrm';
import { BAND_COLORS, PAPER_SIZES, NOMES_BANDA, NOMES_COMPONENTE, formatBankingDecimal, formatBankingInteger, dataPadrao, DATAS_PADRAO, type ComponentProps, type ReportComponent, type Band, type ReportParameter, type ReportLayout } from '@/lib/relatorio';
import { cn } from '@/lib/utils';

const ROTULO = 'block mb-1 text-[11px] font-semibold text-stone-500 dark:text-stone-400';

export function ComponentProperties({ component, onChange, onDelete, sqlVariables = [] }: { 
  component: ReportComponent; 
  onChange: (updates: Partial<ReportComponent> | { props: Partial<ComponentProps> }) => void; 
  onDelete: () => void; 
  sqlVariables?: string[];
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-stone-700 dark:text-stone-200">{NOMES_COMPONENTE[component.type] ?? component.type}</h3>
        <button onClick={onDelete} className="p-1 hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 rounded transition-colors" title="Excluir">
          <Trash2 size={14} />
        </button>
      </div>

      <PropertySection title="Posição e tamanho" icon={Maximize2}>
        <div className="grid grid-cols-2 gap-2">
            <InputGroup label="X" type="number" value={Math.round(component.x)} onChange={(v: string) => onChange({ x: parseInt(v) })} />
            <InputGroup label="Y" type="number" value={Math.round(component.y)} onChange={(v: string) => onChange({ y: parseInt(v) })} />
            <InputGroup label="Largura" type="number" value={Math.round(component.width)} onChange={(v: string) => onChange({ width: parseInt(v) })} />
            <InputGroup label="Altura" type="number" value={Math.round(component.height)} onChange={(v: string) => onChange({ height: parseInt(v) })} />
        </div>
      </PropertySection>

      <PropertySection title="Texto" icon={Type}>
        {component.type === 'Label' ? (
          <TextAreaGroup label="Conteúdo" value={component.props.text || ''} onChange={(v: string) => onChange({ props: { text: v } })} />
        ) : (
          <div className="space-y-2">
            <InputGroup label="Campo" value={component.props.field || ''} onChange={(v: string) => onChange({ props: { field: v } })} />
            {component.type === 'DBNumber' && (
              <InputGroup 
                label="Formato" 
                value={component.props.format || ''} 
                onChange={(v: string) => onChange({ props: { format: v } })} 
                placeholder="ex: ###.##0,00"
              />
            )}
            {component.type === 'DBDate' && (
              <div className="text-[10px] text-stone-500 dark:text-stone-400 bg-stone-50 dark:bg-stone-950/40 p-2 rounded border border-stone-200 dark:border-stone-800">
                <span>Formato de data fixo: <strong className="text-purple-400">dd/mm/aaaa</strong></span>
              </div>
            )}
            {sqlVariables.length > 0 && (
              <div className="space-y-1">
                <label className="text-[9px] text-stone-500 dark:text-stone-400 block">Campos do banco</label>
                <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto bg-stone-50 dark:bg-stone-950/40 p-1.5 rounded border border-stone-200 dark:border-stone-800">
                  {sqlVariables.map(v => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => onChange({ props: { field: v } })}
                      className={cn(
                        "text-[9px] px-1.5 py-0.5 rounded transition-all font-mono",
                        component.props.field === v 
                          ? "bg-blue-600 text-white" 
                          : "bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-800"
                      )}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        <div className="flex gap-2">
          <InputGroup label="Tamanho" type="number" value={component.props.fontSize || 11} onChange={(v: string) => onChange({ props: { fontSize: parseInt(v) } })} />
          <div className="flex-1">
            <label className={ROTULO}>Cor</label>
            <input 
              type="color" 
              value={component.props.color || '#000000'} 
              onChange={e => onChange({ props: { color: e.target.value } })}
              className="w-full h-8 bg-transparent border-none"
            />
          </div>
        </div>
        <div className="flex gap-1 justify-between bg-stone-100 dark:bg-stone-800 p-1 rounded">
          <StyleButton icon={Bold} title="Negrito" active={component.props.fontWeight === 'bold'} onClick={() => onChange({ props: { fontWeight: component.props.fontWeight === 'bold' ? 'normal' : 'bold' } })} />
          <StyleButton icon={Italic} title="Itálico" active={component.props.fontStyle === 'italic'} onClick={() => onChange({ props: { fontStyle: component.props.fontStyle === 'italic' ? 'normal' : 'italic' } })} />
          <StyleButton icon={Underline} title="Sublinhado" active={component.props.textDecoration === 'underline'} onClick={() => onChange({ props: { textDecoration: component.props.textDecoration === 'underline' ? 'none' : 'underline' } })} />
        </div>
        <div className="flex gap-1 justify-between bg-stone-100 dark:bg-stone-800 p-1 rounded">
          <StyleButton icon={AlignLeft} title="À esquerda" active={component.props.align === 'left'} onClick={() => onChange({ props: { align: 'left' } })} />
          <StyleButton icon={AlignCenter} title="Ao centro" active={component.props.align === 'center'} onClick={() => onChange({ props: { align: 'center' } })} />
          <StyleButton icon={AlignRight} title="À direita" active={component.props.align === 'right'} onClick={() => onChange({ props: { align: 'right' } })} />
          <StyleButton icon={AlignJustify} title="Justificado" active={component.props.align === 'justify'} onClick={() => onChange({ props: { align: 'justify' } })} />
        </div>
        <div className="space-y-1">
          <label className={ROTULO}>Alinhamento vertical</label>
          <div className="flex gap-1 justify-between bg-stone-100 dark:bg-stone-800 p-1 rounded">
            <button 
              onClick={() => onChange({ props: { valign: 'top' } })}
              className={cn("flex-1 py-1 text-[10px] font-medium rounded transition-colors", component.props.valign === 'top' || !component.props.valign ? "bg-blue-600 text-white" : "hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-400")}
            >
              Topo
            </button>
            <button 
              onClick={() => onChange({ props: { valign: 'middle' } })}
              className={cn("flex-1 py-1 text-[10px] font-medium rounded transition-colors", component.props.valign === 'middle' ? "bg-blue-600 text-white" : "hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-400")}
            >
              Meio
            </button>
            <button 
              onClick={() => onChange({ props: { valign: 'bottom' } })}
              className={cn("flex-1 py-1 text-[10px] font-medium rounded transition-colors", component.props.valign === 'bottom' ? "bg-blue-600 text-white" : "hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-400")}
            >
              Baixo
            </button>
          </div>
        </div>
      </PropertySection>

      <PropertySection title="Aparência" icon={Square}>
        <div className="flex gap-4">
          <ToggleGroup label="Cresce" active={component.props.canGrow} onClick={() => onChange({ props: { canGrow: !component.props.canGrow } })} />
          <ToggleGroup label="Visível" active={component.props.visible} onClick={() => onChange({ props: { visible: !component.props.visible } })} />
        </div>
        <div className="space-y-2">
          <label className={ROTULO}>Bordas</label>
          <div className="grid grid-cols-4 gap-1">
            <BorderButton label="Cima" active={component.props.borderTop} onClick={() => onChange({ props: { borderTop: !component.props.borderTop } })} />
            <BorderButton label="Direita" active={component.props.borderRight} onClick={() => onChange({ props: { borderRight: !component.props.borderRight } })} />
            <BorderButton label="Baixo" active={component.props.borderBottom} onClick={() => onChange({ props: { borderBottom: !component.props.borderBottom } })} />
            <BorderButton label="Esq." active={component.props.borderLeft} onClick={() => onChange({ props: { borderLeft: !component.props.borderLeft } })} />
          </div>
        </div>
      </PropertySection>
    </div>
  );
}

export function BandProperties({ band, reportBands, onChange, onOpenSqlModal }: { 
  band: Band; 
  reportBands: Band[];
  onChange: (updates: Partial<Band>) => void; 
  onOpenSqlModal: () => void;
}) {
  return (
    <div className="space-y-6">
      <h3 className="text-sm font-bold text-stone-700 dark:text-stone-200">{NOMES_BANDA[band.type]}</h3>
      
      <PropertySection title="Geral" icon={Settings2}>
        <InputGroup label="Nome" value={band.name} onChange={(v: string) => onChange({ name: v })} />
        <InputGroup label="Identificador" value={band.aliasName || ''} onChange={(v: string) => onChange({ aliasName: v })} placeholder="ex: dados_cliente" />
        
        <div className="space-y-1 mt-2">
          <label className={ROTULO}>Banda mãe</label>
          <select
            value={band.parentBandName || ''}
            onChange={(e) => onChange({ parentBandName: e.target.value })}
            className={INPUT_CLASS}
          >
            <option value="">Nenhuma (independente)</option>
            {reportBands
              .filter(b => b.id !== band.id && (b.type === 'Detail' || b.type === 'SubDetail'))
              .map(b => {
                const value = b.aliasName || b.name;
                const label = b.aliasName ? `${b.name} (${b.aliasName})` : b.name;
                return (
                  <option key={b.id} value={value}>
                    {label}
                  </option>
                );
              })
            }
          </select>
        </div>

        {band.type === 'DetailFooter' && (
          <div className="space-y-1 mt-2">
            <label className={ROTULO}>Soma as linhas da banda</label>
            <select
              value={band.targetDetailBandId || ''}
              onChange={(e) => onChange({ targetDetailBandId: e.target.value })}
              className={INPUT_CLASS}
            >
              <option value="">Primeira banda de detalhe</option>
              {reportBands
                .filter(b => b.id !== band.id && (b.type === 'Detail' || b.type === 'SubDetail'))
                .map(b => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.aliasName ? `(${b.aliasName})` : ''}
                  </option>
                ))
              }
            </select>
          </div>
        )}

        <InputGroup label="Altura (px)" type="number" value={Math.round(band.height)} onChange={(v: string) => onChange({ height: parseInt(v) })} />
        <ToggleGroup label="Visível" active={band.visible} onClick={() => onChange({ visible: !band.visible })} />
      </PropertySection>

      <PropertySection title="Dados" icon={Database}>
        <div className="space-y-2">
          <p className="text-[10px] text-stone-500 dark:text-stone-400">
            Configure uma consulta SQL para gerar variáveis para esta banda.
          </p>
          <button
            onClick={onOpenSqlModal}
            className="w-full py-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 rounded text-xs font-bold transition-all flex items-center justify-center gap-2"
          >
            <Database size={12} /> SQL da banda
          </button>
          {band.sqlQuery && (
            <div className="mt-2 bg-stone-50 dark:bg-stone-950/40 p-2 rounded border border-stone-200 dark:border-stone-800">
              <span className="text-[9px] text-stone-500 dark:text-stone-400 block uppercase font-bold">SQL Configurado</span>
              <pre className="text-[10px] text-stone-700 dark:text-stone-200 font-mono truncate max-h-12 overflow-y-auto mt-1">
                {band.sqlQuery}
              </pre>
            </div>
          )}
          {band.sqlColumns && band.sqlColumns.length > 0 && (
            <div className="mt-2">
              <span className="text-[9px] text-stone-500 dark:text-stone-400 block uppercase font-bold mb-1">Campos Disponíveis</span>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                {band.sqlColumns.map(col => (
                  <span key={col} className="text-[9px] bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 px-1.5 py-0.5 rounded font-mono">
                    [{band.aliasName || 'banda'}.{col}]
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </PropertySection>

      {band.type.includes('Header') && (
        <PropertySection title="Comportamento" icon={Database}>
          <InputGroup label="Agrupar por" value={band.groupField || ''} onChange={(v: string) => onChange({ groupField: v })} />
        </PropertySection>
      )}
    </div>
  );
}

export function ReportParametersConfig({ report, onChange }: {
  report: ReportLayout;
  onChange: (updates: Partial<ReportLayout>) => void;
}) {
  const parameters = report.parameters || [];

  const addParameter = () => {
    const newParam: ReportParameter = {
      id: `param_${parameters.length + 1}`,
      display: `Parâmetro ${parameters.length + 1}`,
      type: 'Data',
      format: 'dd/mm/aaaa',
      defaultValue: '{{hoje}}'
    };
    onChange({ parameters: [...parameters, newParam] });
  };

  const updateParameter = (index: number, updates: Partial<ReportParameter>) => {
    const updated = [...parameters];
    updated[index] = { ...updated[index], ...updates };
    
    if (updates.type) {
      if (updates.type === 'Data') {
        updated[index].format = 'dd/mm/aaaa';
        updated[index].defaultValue = '{{hoje}}';
      } else if (updates.type === 'NumeroDecimal') {
        updated[index].format = '###.##0,00';
        updated[index].defaultValue = '123,45';
      } else if (updates.type === 'NumeroInteiro') {
        updated[index].format = '###.##0';
        updated[index].defaultValue = '1234';
      } else if (updates.type === 'Lista') {
        updated[index].format = '';
        updated[index].listOptions = 'A|Aberto;F|Fechado;X|Excluído';
        updated[index].defaultValue = 'A';
      } else if (updates.type === 'Pesquisa') {
        updated[index].format = '';
        updated[index].sqlQuery = 'SELECT id, nome FROM cad_pessoas WHERE grupo_id = (SELECT grupo_id FROM sys_empresas WHERE id = :empresa)';
        updated[index].defaultValue = '0';
      }
    }

    onChange({ parameters: updated });
  };

  const [excluindo, setExcluindo] = useState<number | null>(null);
  const removeParameter = (index: number) => {
    setExcluindo(null);
    const updated = parameters.filter((_, i) => i !== index);
    onChange({ parameters: updated });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-200">Parâmetros</h3>
        <button
          onClick={addParameter}
          className="flex items-center gap-1 px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold text-[11px] shadow transition-all cursor-pointer"
        >
          <Plus size={12} /> Adicionar
        </button>
      </div>

      {parameters.length === 0 ? (
        <div className="text-center py-8 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl bg-stone-50 dark:bg-stone-950/40 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">Nenhum parâmetro configurado.</p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-2 leading-relaxed">
            Parâmetros podem ser usados no SQL e nos campos de texto como <span className="font-mono text-blue-600 dark:text-blue-400">[par.nome]</span>.
          </p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[calc(100vh-180px)] overflow-y-auto pr-1">
          {parameters.map((param, index) => (
            <PropertySection 
              key={index} 
              title={`${param.display || param.id} (${param.id})`} 
              icon={SlidersHorizontal}
              defaultOpen={index === parameters.length - 1}
            >
              <div className="space-y-3 pt-2">
                <div>
                  <label className={ROTULO}>Identificador (sem espaços)</label>
                  <input
                    type="text"
                    value={param.id}
                    onChange={(e) => {
                      const cleanId = e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20);
                      updateParameter(index, { id: cleanId });
                    }}
                    placeholder="ex: data_inicial"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={ROTULO}>Nome na tela</label>
                  <input
                    type="text"
                    value={param.display}
                    onChange={(e) => updateParameter(index, { display: e.target.value })}
                    placeholder="ex: Data Inicial"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={ROTULO}>Tipo</label>
                  <select
                    value={param.type}
                    onChange={(e) => updateParameter(index, { type: e.target.value as any })}
                    className={INPUT_CLASS}
                  >
                    <option value="Data">Data</option>
                    <option value="NumeroDecimal">Número com Decimal</option>
                    <option value="NumeroInteiro">Número Inteiro</option>
                    <option value="Lista">Lista</option>
                    <option value="Pesquisa">Pesquisa (SQL)</option>
                  </select>
                </div>

                {param.type === 'Data' && (
                  <>
                    <div>
                      <label className={ROTULO}>Formato</label>
                      <input
                        type="text"
                        value={param.format || 'dd/mm/aaaa'}
                        disabled
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={ROTULO}>Valor padrão</label>
                      <select
                        value={(param.defaultValue || '') in DATAS_PADRAO ? param.defaultValue : 'custom'}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'custom') {
                            updateParameter(index, { defaultValue: dataPadrao('{{hoje}}') });
                          } else {
                            updateParameter(index, { defaultValue: val });
                          }
                        }}
                        className={INPUT_CLASS}
                      >
                        {Object.entries(DATAS_PADRAO).map(([v, nome]) => <option key={v} value={v}>{nome} ({dataPadrao(v)})</option>)}
                        <option value="custom">Data Personalizada</option>
                      </select>
                      {!((param.defaultValue || '') in DATAS_PADRAO) && (
                        <div className="mt-1.5">
                          <DateField value={(param.defaultValue ?? '').split('/').reverse().join('-')} onChange={(iso) => updateParameter(index, { defaultValue: dataBr(iso) })} />
                        </div>
                      )}
                    </div>
                  </>
                )}

                {param.type === 'NumeroDecimal' && (
                  <>
                    <div>
                      <label className={ROTULO}>Formato</label>
                      <input
                        type="text"
                        value={param.format || '###.##0,00'}
                        onChange={(e) => updateParameter(index, { format: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={ROTULO}>Valor padrão</label>
                      <input
                        type="text"
                        value={param.defaultValue}
                        onChange={(e) => updateParameter(index, { defaultValue: formatBankingDecimal(e.target.value) })}
                        onFocus={(e) => e.target.select()}
                        placeholder="ex: 123,45"
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                  </>
                )}

                {param.type === 'NumeroInteiro' && (
                  <>
                    <div>
                      <label className={ROTULO}>Formato</label>
                      <input
                        type="text"
                        value={param.format || '###.##0'}
                        disabled
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={ROTULO}>Valor padrão</label>
                      <input
                        type="text"
                        value={param.defaultValue}
                        onChange={(e) => updateParameter(index, { defaultValue: formatBankingInteger(e.target.value) })}
                        onFocus={(e) => e.target.select()}
                        placeholder="ex: 1234"
                        className={`${INPUT_CLASS} font-mono`}
                      />
                    </div>
                  </>
                )}

                {param.type === 'Lista' && (
                  <>
                    <div>
                      <label className={ROTULO}>Opções: valor|nome, separadas por ;</label>
                      <input
                        type="text"
                        value={param.listOptions || ''}
                        onChange={(e) => updateParameter(index, { listOptions: e.target.value })}
                        placeholder="ex: A|Aberto;F|Fechado;X|Excluído"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={ROTULO}>Valor padrão</label>
                      <input
                        type="text"
                        value={param.defaultValue}
                        onChange={(e) => updateParameter(index, { defaultValue: e.target.value })}
                        placeholder="ex: A"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </>
                )}

                {param.type === 'Pesquisa' && (
                  <>
                    <div>
                      <label className={ROTULO}>Consulta SQL</label>
                      <textarea
                        value={param.sqlQuery || ''}
                        onChange={(e) => updateParameter(index, { sqlQuery: e.target.value })}
                        placeholder="SELECT id, nome FROM cad_pessoas"
                        rows={3}
                        className={`${INPUT_CLASS} font-mono resize-none`}
                      />
                    </div>
                    <div>
                      <label className={ROTULO}>Valor padrão</label>
                      <input
                        type="text"
                        value={param.defaultValue}
                        onChange={(e) => updateParameter(index, { defaultValue: e.target.value })}
                        placeholder="ex: 0"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </>
                )}

                <div className="pt-1 flex justify-end">
                  <button
                    onClick={() => setExcluindo(index)}
                    className="flex items-center gap-1 text-[10px] text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition-colors font-medium cursor-pointer"
                  >
                    <Trash2 size={11} /> Excluir parâmetro
                  </button>
                </div>
              </div>
            </PropertySection>
          ))}
        </div>
      )}
      {excluindo !== null && (
        <ConfirmDialog
          titulo="Excluir parâmetro"
          mensagem={<>O parâmetro <b>{parameters[excluindo]?.display}</b> sai do relatório. Consultas que usam <code>[par.{parameters[excluindo]?.id}]</code> deixam de funcionar.</>}
          onConfirmar={() => removeParameter(excluindo)}
          onCancelar={() => setExcluindo(null)}
        />
      )}
    </div>
  );
}

export function ReportProperties({ report, onChange }: {
  report: ReportLayout;
  onChange: (updates: Partial<ReportLayout>) => void;
}) {
  return (
    <div className="space-y-6">
      <h3 className="text-sm font-bold text-stone-700 dark:text-stone-200">Relatório</h3>

      <PropertySection title="Geral" icon={Settings2}>
        <div className="space-y-3">
          <div>
            <label className={ROTULO}>Espaçamento do Grid</label>
            <select
              value={report.gridSize || 8}
              onChange={(e) => onChange({ gridSize: parseInt(e.target.value) || 8 })}
              className={INPUT_CLASS}
            >
              <option value="2">2px (Ultra Preciso)</option>
              <option value="4">4px (Muito Preciso)</option>
              <option value="8">8px (Padrão)</option>
              <option value="12">12px (Largo)</option>
              <option value="16">16px (Muito Largo)</option>
              <option value="20">20px (Extra Largo)</option>
              <option value="24">24px (Máximo)</option>
            </select>
          </div>
        </div>
      </PropertySection>

      <PropertySection title="Configuração de Página" icon={Maximize2}>
        <div className="space-y-3">
          <div>
            <label className={ROTULO}>Tamanho do Papel</label>
            <select
              value={report.paperSize || 'A4'}
              onChange={(e) => {
                const size = e.target.value;
                const orientation = report.orientation || 'portrait';
                const paper = PAPER_SIZES[size as keyof typeof PAPER_SIZES] || PAPER_SIZES.A4;
                const isLandscape = orientation === 'landscape';
                onChange({
                  paperSize: size,
                  pageWidth: isLandscape ? paper.h : paper.w,
                  pageHeight: isLandscape ? paper.w : paper.h,
                });
              }}
              className={INPUT_CLASS}
            >
              <option value="A3">A3 (297 x 420 mm)</option>
              <option value="A4">A4 (210 x 297 mm)</option>
              <option value="A5">A5 (148 x 210 mm)</option>
              <option value="Letter">Carta (Letter)</option>
              <option value="Legal">Ofício (Legal)</option>
            </select>
          </div>

          <div>
            <label className={ROTULO}>Orientação</label>
            <div className="flex gap-1 justify-between bg-stone-100 dark:bg-stone-800 p-1 rounded">
              <button
                onClick={() => {
                  const size = report.paperSize || 'A4';
                  const paper = PAPER_SIZES[size as keyof typeof PAPER_SIZES] || PAPER_SIZES.A4;
                  onChange({
                    orientation: 'portrait',
                    pageWidth: paper.w,
                    pageHeight: paper.h,
                  });
                }}
                className={cn(
                  "flex-1 py-1 text-[10px] font-medium rounded transition-colors",
                  (report.orientation || 'portrait') === 'portrait' ? "bg-blue-600 text-white" : "hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-400"
                )}
              >
                Retrato
              </button>
              <button
                onClick={() => {
                  const size = report.paperSize || 'A4';
                  const paper = PAPER_SIZES[size as keyof typeof PAPER_SIZES] || PAPER_SIZES.A4;
                  onChange({
                    orientation: 'landscape',
                    pageWidth: paper.h,
                    pageHeight: paper.w,
                  });
                }}
                className={cn(
                  "flex-1 py-1 text-[10px] font-medium rounded transition-colors",
                  report.orientation === 'landscape' ? "bg-blue-600 text-white" : "hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-400"
                )}
              >
                Paisagem
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <InputGroup 
              label="Largura (px)" 
              type="number" 
              value={Math.round(report.pageWidth)} 
              onChange={(v: string) => onChange({ pageWidth: parseInt(v) || 0 })} 
            />
            <InputGroup 
              label="Altura (px)" 
              type="number" 
              value={Math.round(report.pageHeight)} 
              onChange={(v: string) => onChange({ pageHeight: parseInt(v) || 0 })} 
            />
          </div>
        </div>
      </PropertySection>

      <PropertySection title="Margens (px)" icon={Ruler}>
        <div className="grid grid-cols-2 gap-2">
          <InputGroup 
            label="Superior" 
            type="number" 
            value={report.margins.top} 
            onChange={(v: string) => onChange({ margins: { ...report.margins, top: parseInt(v) || 0 } })} 
          />
          <InputGroup 
            label="Direita" 
            type="number" 
            value={report.margins.right} 
            onChange={(v: string) => onChange({ margins: { ...report.margins, right: parseInt(v) || 0 } })} 
          />
          <InputGroup 
            label="Inferior" 
            type="number" 
            value={report.margins.bottom} 
            onChange={(v: string) => onChange({ margins: { ...report.margins, bottom: parseInt(v) || 0 } })} 
          />
          <InputGroup 
            label="Esquerda" 
            type="number" 
            value={report.margins.left} 
            onChange={(v: string) => onChange({ margins: { ...report.margins, left: parseInt(v) || 0 } })} 
          />
        </div>
      </PropertySection>

    </div>
  );
}

function PropertySection({ title, icon: Icon, children, defaultOpen = true }: { title: string; icon: any; children: React.ReactNode; defaultOpen?: boolean }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <div className="space-y-3">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between text-[10px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-widest border-b border-stone-200 dark:border-stone-800 pb-1"
      >
        <div className="flex items-center gap-2">
          <Icon size={12} /> {title}
        </div>
        {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
      </button>
      {isOpen && <div className="space-y-3">{children}</div>}
    </div>
  );
}

function InputGroup({ label, value, onChange, type = 'text', placeholder }: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: 'text' | 'number';
  placeholder?: string;
}) {
  return (
    <label className="block flex-1 min-w-0">
      <span className={ROTULO}>{label}</span>
      {type === 'number' ? (
        <NumberField value={value} onChange={(v) => onChange(v || '0')} className={INPUT_CLASS} />
      ) : (
        <input type="text" value={value} onChange={(e) => onChange(e.target.value)} onFocus={(e) => e.target.select()} placeholder={placeholder} className={INPUT_CLASS} />
      )}
    </label>
  );
}

function TextAreaGroup({ label, value, onChange }: { 
  label: string; 
  value: string; 
  onChange: (v: string) => void; 
}) {
  return (
    <div>
      <label className={ROTULO}>{label}</label>
      <textarea 
        value={value} 
        onChange={e => onChange(e.target.value)}
        rows={3}
        className={`${INPUT_CLASS} resize-none`}
      />
    </div>
  );
}

function StyleButton({ icon: Icon, active, onClick, title }: any) {
  return (
    <button 
      type="button"
      title={title}
      onClick={onClick}
      className={cn("p-1.5 rounded transition-colors", active ? "bg-blue-600 text-white" : "hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-400")}
    >
      <Icon size={14} />
    </button>
  );
}

function BorderButton({ label, active, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn("h-7 border rounded text-[10px] font-bold transition-colors", active ? "bg-blue-600 border-blue-500 text-white" : "border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400 hover:border-stone-400")}
    >
      {label}
    </button>
  );
}

function ToggleGroup({ label, active, onClick }: { label: string; active?: boolean; onClick: () => void }) {
  return <Toggle size="sm" checked={!!active} onChange={onClick} label={label} />;
}

export function ReportTree({ report, onSelect, selectedId }: { 
  report: ReportLayout; 
  onSelect: (bid: string, cid?: string) => void; 
  selectedId: { bandId: string; componentId?: string } | null; 
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
        <FileJson size={12} /> {report.name}
      </div>
      <div className="pl-2 space-y-1">
        {report.bands.map((band: Band) => (
          <div key={band.id} className="space-y-1">
            <button 
              onClick={() => onSelect(band.id)}
              className={cn(
                "w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs text-left transition-colors",
                selectedId?.bandId === band.id && !selectedId.componentId ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300" : "text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-100"
              )}
            >
              <ChevronRight size={10} />
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: BAND_COLORS[band.type] }} />
              <span className="truncate">{band.name}</span>
            </button>
            <div className="pl-6 space-y-1">
              {band.components.map(comp => (
                <button 
                  key={comp.id}
                  onClick={() => onSelect(band.id, comp.id)}
                  className={cn(
                    "w-full flex items-center gap-2 px-2 py-1 rounded text-[10px] text-left transition-colors",
                    selectedId?.componentId === comp.id ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300" : "text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-100"
                  )}
                >
                  <Type size={10} />
                  <span className="truncate">{NOMES_COMPONENTE[comp.type] ?? comp.type}: {comp.props.text || comp.props.field || comp.id}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
