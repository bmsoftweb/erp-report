import React from 'react';
import { useCurrentTime } from '@/lib/useCurrentTime';
import { formatNumber, formatDate, evaluateFormula, type Band } from '@/lib/relatorio';

/** Uma banda no papel, com os dados da linha */
export function PreviewBand({ 
  band, 
  data, 
  detailRows = [], 
  pageIndex = 0, 
  totalPages = 1, 
  parameterValues = {},
  bandDataMap,
  reportBands
}: { 
  band: Band; 
  data: any; 
  detailRows?: any[]; 
  pageIndex?: number; 
  totalPages?: number; 
  parameterValues?: any;
  bandDataMap?: Record<string, any[]>;
  reportBands?: Band[];
}) {
  const currentTime = useCurrentTime();
  if (!band.visible) return null;
  return (
    <div 
      className="relative border-b border-transparent" 
      style={{ height: band.height }}
    >
      {band.components.filter((c) => c.props.visible !== false).map(comp => (
        <div 
          key={comp.id}
          className="absolute"
          style={{ 
            left: comp.x, 
            top: comp.y, 
            width: comp.width, 
            height: comp.height,
            backgroundColor: comp.props.backgroundColor || 'transparent',
            overflow: 'hidden',
          }}
        >
          {comp.type === 'Line' ? (
            <div className="w-full h-[1px] bg-black absolute top-1/2" />
          ) : (() => {
            const fontSize = comp.props.fontSize || 10;
            const compText = (() => {
              if (comp.type === 'Label') return comp.props.text;
              if (comp.type === 'Memo') return comp.props.text;
              if (comp.type === 'DBText') {
                const val = evaluateFormula(comp.props.field, data, parameterValues, detailRows, bandDataMap, reportBands, comp.type, comp.props.format);
                return val !== undefined && val !== null ? String(val) : '';
              }
              if (comp.type === 'DBNumber') {
                const val = evaluateFormula(comp.props.field, data, parameterValues, detailRows, bandDataMap, reportBands, comp.type, comp.props.format);
                return formatNumber(val, comp.props.format || '') || '0,00';
              }
              if (comp.type === 'DBDate') {
                const val = evaluateFormula(comp.props.field, data, parameterValues, detailRows, bandDataMap, reportBands, comp.type, comp.props.format);
                return formatDate(val);
              }
              if (comp.type === 'PageNumber') return `Página ${pageIndex + 1} de ${totalPages}`;
              if (comp.type === 'HoraImpressao') return currentTime;
              return '';
            })();

            return (
                <div
                  className="w-full h-full flex flex-col"
                  style={{
                    justifyContent: comp.props.valign === 'middle' ? 'center' : comp.props.valign === 'bottom' ? 'flex-end' : 'flex-start',
                    alignItems: comp.props.align === 'center' ? 'center' : comp.props.align === 'right' ? 'flex-end' : comp.props.align === 'justify' ? 'stretch' : 'flex-start',
                    fontSize: fontSize,
                    color: comp.props.color,
                    fontWeight: comp.props.fontWeight,
                    fontStyle: comp.props.fontStyle,
                    textDecoration: comp.props.textDecoration,
                    textAlign: comp.props.align as any,
                    padding: comp.props.padding ? `${comp.props.padding.top}px ${comp.props.padding.right}px ${comp.props.padding.bottom}px ${comp.props.padding.left}px` : 0,
                    overflow: 'hidden',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      whiteSpace: comp.type === 'Memo' ? 'pre-wrap' : 'nowrap',
                      lineHeight: '1.2',
                      overflow: 'hidden',
                      width: comp.type === 'Memo' ? '100%' : 'auto',
                    }}
                  >
                    {compText}
                  </span>
                </div>
            );
          })()}

          {/* Absolute border line elements to avoid standard CSS border layout rounding or shift issues in html2canvas */}
          {comp.type !== 'Line' && comp.props.borderTop && (
            <div 
              className="absolute top-0 left-0 right-0 pointer-events-none" 
              style={{ 
                height: `${comp.props.borderWidth || 1}px`, 
                backgroundColor: comp.props.borderColor || '#000000',
                zIndex: 50
              }} 
            />
          )}
          {comp.type !== 'Line' && comp.props.borderBottom && (
            <div 
              className="absolute bottom-0 left-0 right-0 pointer-events-none" 
              style={{ 
                height: `${comp.props.borderWidth || 1}px`, 
                backgroundColor: comp.props.borderColor || '#000000',
                zIndex: 50
              }} 
            />
          )}
          {comp.type !== 'Line' && comp.props.borderLeft && (
            <div 
              className="absolute left-0 top-0 bottom-0 pointer-events-none" 
              style={{ 
                width: `${comp.props.borderWidth || 1}px`, 
                backgroundColor: comp.props.borderColor || '#000000',
                zIndex: 50
              }} 
            />
          )}
          {comp.type !== 'Line' && comp.props.borderRight && (
            <div 
              className="absolute right-0 top-0 bottom-0 pointer-events-none" 
              style={{ 
                width: `${comp.props.borderWidth || 1}px`, 
                backgroundColor: comp.props.borderColor || '#000000',
                zIndex: 50
              }} 
            />
          )}
        </div>
      ))}
    </div>
  );
}
