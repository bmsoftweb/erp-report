import React from 'react';
import { ChevronRight, Clock, Database, Image as ImageIcon, Trash2 } from 'lucide-react';
import { useCurrentTime } from '@/lib/useCurrentTime';
import { BAND_COLORS, type BandType, type ReportComponent, type Band } from '@/lib/relatorio';
import { cn } from '@/lib/utils';

const RESIZE_HANDLES = [
  { dir: 'nw', cursor: 'cursor-nw-resize', style: 'top-0 left-0 -translate-x-1/2 -translate-y-1/2' },
  { dir: 'n',  cursor: 'cursor-n-resize',  style: 'top-0 left-1/2 -translate-x-1/2 -translate-y-1/2' },
  { dir: 'ne', cursor: 'cursor-ne-resize', style: 'top-0 right-0 translate-x-1/2 -translate-y-1/2' },
  { dir: 'w',  cursor: 'cursor-w-resize',  style: 'top-1/2 left-0 -translate-x-1/2 -translate-y-1/2' },
  { dir: 'e',  cursor: 'cursor-e-resize',  style: 'top-1/2 right-0 translate-x-1/2 -translate-y-1/2' },
  { dir: 'sw', cursor: 'cursor-sw-resize', style: 'bottom-0 left-0 -translate-x-1/2 translate-y-1/2' },
  { dir: 's',  cursor: 'cursor-s-resize',  style: 'bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2' },
  { dir: 'se', cursor: 'cursor-se-resize', style: 'bottom-0 right-0 translate-x-1/2 translate-y-1/2' },
];

/** Uma banda no papel do desenho */
export function BandComponent({ band, zoom, gridSize, selectedId, snappingLines, showGrid, onSelect, onDrop, onComponentMouseDown, onComponentResizeMouseDown, onResize, onDelete, onMoveUp, onMoveDown, onOpenSqlModal, onComponentContextMenu, onBandContextMenu }: { 
  band: Band; 
  zoom: number; 
  gridSize: number;
  selectedId: { bandId: string; componentId?: string } | null; 
  snappingLines: { bandId: string; x?: number[]; y?: number[] } | null;
  showGrid: boolean;
  onSelect: (cid: string | null) => void; 
  onDrop: (e: React.DragEvent) => void; 
  onComponentMouseDown: (e: React.MouseEvent, cid: string) => void; 
  onComponentResizeMouseDown: (e: React.MouseEvent, cid: string, dir: string) => void;
  onResize: (h: number) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onOpenSqlModal: () => void;
  onComponentContextMenu: (e: React.MouseEvent, comp: ReportComponent) => void;
  onBandContextMenu: (e: React.MouseEvent) => void;
}) {
  const isSelected = selectedId?.bandId === band.id && !selectedId.componentId;
  const isBandActive = selectedId?.bandId === band.id;
  const color = BAND_COLORS[band.type as BandType];
  const currentTime = useCurrentTime();

  return (
    <div className="relative group">
      {/* Band Header (Handle) */}
      <div 
        className="absolute -left-[120px] w-[120px] flex items-center gap-2 pr-2 h-full z-20 pointer-events-none"
        style={{ top: 0 }}
      >
        <div 
          className={cn(
            "w-full px-2 py-1 flex items-center justify-between rounded-l text-[10px] font-bold text-white shadow-lg pointer-events-auto cursor-pointer",
            isSelected ? "brightness-125 scale-105" : ""
          )}
          style={{ backgroundColor: color }}
          onClick={(e) => { e.stopPropagation(); onSelect(null); }}
        >
          <span className="truncate" title={band.name}>{band.name}</span>
          <div className="hidden group-hover:flex items-center gap-1">
            <button type="button" onClick={(e) => { e.stopPropagation(); onOpenSqlModal(); }} title="SQL da banda" className="hover:text-blue-200"><Database size={10} /></button>
            <button type="button" onClick={(e) => { e.stopPropagation(); onMoveUp(); }} title="Subir"><ChevronRight size={10} className="-rotate-90" /></button>
            <button type="button" onClick={(e) => { e.stopPropagation(); onMoveDown(); }} title="Descer"><ChevronRight size={10} className="rotate-90" /></button>
            <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(); }} title="Excluir" className="hover:text-red-300"><Trash2 size={10} /></button>
          </div>
        </div>
      </div>

      {/* Band Indicator Line */}
      <div 
        className="absolute -left-1 w-1 h-full z-20"
        style={{ backgroundColor: color }}
      />

      {/* Band Body */}
      <div 
        id={`band-body-${band.id}`}
        className={cn(
          "relative transition-all",
          isBandActive ? "ring-2 ring-blue-500 ring-inset bg-blue-50/20 z-20" : "bg-slate-50/[0.01] hover:bg-slate-50/5 z-10"
        )}
        style={{ 
          height: band.height * zoom,
          borderColor: isBandActive ? '#3b82f6' : `${color}60`,
          borderWidth: 1,
          borderStyle: isBandActive ? 'solid' : 'dashed',
          backgroundImage: showGrid ? `linear-gradient(to right, rgba(0, 0, 0, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 0, 0, 0.04) 1px, transparent 1px)` : 'none',
          backgroundSize: `${gridSize * zoom}px ${gridSize * zoom}px`
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            e.stopPropagation();
            onSelect(null);
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        onContextMenu={(e) => {
          e.preventDefault();
          onBandContextMenu(e);
        }}
      >
        {/* Snapping Guides */}
        {snappingLines && (
          <>
            {snappingLines.x?.map((x, idx) => (
              <div 
                key={`snapping-x-${idx}`}
                className="absolute top-0 bottom-0 border-l border-dashed border-rose-500 pointer-events-none z-50"
                style={{ left: x * zoom }}
              />
            ))}
            {snappingLines.bandId === band.id && snappingLines.y?.map((y, idx) => (
              <div 
                key={`snapping-y-${idx}`}
                className="absolute left-0 right-0 border-t border-dashed border-rose-500 pointer-events-none z-50"
                style={{ top: y * zoom }}
              />
            ))}
          </>
        )}

        {/* Components inside band */}
        {band.components.map((comp: ReportComponent, idx: number) => (
          <div 
            key={comp.id}
            className={cn(
              "absolute border cursor-move group/comp",
              selectedId?.componentId === comp.id ? "border-blue-500 ring-1 ring-blue-500 bg-blue-50/10" : "border-gray-200 hover:border-blue-300"
            )}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(comp.id);
            }}
            style={{ 
              zIndex: idx,
              left: comp.x * zoom, 
              top: comp.y * zoom, 
              width: comp.width * zoom, 
              height: comp.height * zoom,
              fontSize: (comp.props.fontSize || 10) * zoom,
              color: comp.props.color,
              fontWeight: comp.props.fontWeight,
              fontStyle: comp.props.fontStyle,
              textDecoration: comp.props.textDecoration,
              textAlign: comp.props.align as any,
              backgroundColor: comp.props.backgroundColor || 'transparent',
              padding: comp.props.padding ? `${comp.props.padding.top * zoom}px ${comp.props.padding.right * zoom}px ${comp.props.padding.bottom * zoom}px ${comp.props.padding.left * zoom}px` : 0,
              borderTopWidth: comp.props.borderTop ? (comp.props.borderWidth || 1) * zoom : 0,
              borderRightWidth: comp.props.borderRight ? (comp.props.borderWidth || 1) * zoom : 0,
              borderBottomWidth: comp.props.borderBottom ? (comp.props.borderWidth || 1) * zoom : 0,
              borderLeftWidth: comp.props.borderLeft ? (comp.props.borderWidth || 1) * zoom : 0,
              borderColor: comp.props.borderColor || '#000',
              borderStyle: (comp.props.borderTop || comp.props.borderRight || comp.props.borderBottom || comp.props.borderLeft) ? 'solid' : undefined,
              display: comp.type !== 'Line' ? 'flex' : undefined,
              flexDirection: comp.type !== 'Line' ? 'column' : undefined,
              justifyContent: comp.type !== 'Line' ? (comp.props.valign === 'middle' ? 'center' : comp.props.valign === 'bottom' ? 'flex-end' : 'flex-start') : undefined,
              alignItems: comp.type !== 'Line' ? (comp.props.align === 'center' ? 'center' : comp.props.align === 'right' ? 'flex-end' : comp.props.align === 'justify' ? 'stretch' : 'flex-start') : undefined,
            }}
            onMouseDown={(e) => onComponentMouseDown(e, comp.id)}
            onContextMenu={(e) => onComponentContextMenu(e, comp)}
          >
            {comp.type === 'Label' && comp.props.text}
            {comp.type === 'Memo' && (
              <span className={cn(
                "text-gray-700 bg-gray-50 px-1 rounded truncate block w-full h-full flex flex-col",
                comp.props.valign === 'middle' ? "justify-center" : comp.props.valign === 'bottom' ? "justify-end" : "justify-start",
                comp.props.align === 'center' ? "items-center text-center" : comp.props.align === 'right' ? "items-end text-right" : "items-start text-left"
              )}>
                {comp.props.text || 'Memo'}
              </span>
            )}
            {comp.type === 'DBText' && (
              <span className={cn(
                "text-blue-700 bg-blue-50 px-1 rounded truncate block w-full h-full flex flex-col",
                comp.props.valign === 'middle' ? "justify-center" : comp.props.valign === 'bottom' ? "justify-end" : "justify-start",
                comp.props.align === 'center' ? "items-center text-center" : comp.props.align === 'right' ? "items-end text-right" : "items-start text-left"
              )}>
                {comp.props.field || '[CAMPO]'}
              </span>
            )}
            {comp.type === 'DBNumber' && (
              <span className={cn(
                "text-emerald-700 bg-emerald-50 px-1 rounded truncate block w-full h-full flex flex-col",
                comp.props.valign === 'middle' ? "justify-center" : comp.props.valign === 'bottom' ? "justify-end" : "justify-start",
                comp.props.align === 'center' ? "items-center text-center" : comp.props.align === 'right' ? "items-end text-right" : "items-start text-left"
              )}>
                {comp.props.field || '[NÚMERO]'}
              </span>
            )}
            {comp.type === 'DBDate' && (
              <span className={cn(
                "text-purple-700 bg-purple-50 px-1 rounded truncate block w-full h-full flex flex-col",
                comp.props.valign === 'middle' ? "justify-center" : comp.props.valign === 'bottom' ? "justify-end" : "justify-start",
                comp.props.align === 'center' ? "items-center text-center" : comp.props.align === 'right' ? "items-end text-right" : "items-start text-left"
              )}>
                {comp.props.field || '[DATA]'}
              </span>
            )}
            {comp.type === 'PageNumber' && (
              <span className={cn(
                "text-gray-700 bg-gray-100 px-1 rounded truncate block w-full h-full flex flex-col",
                comp.props.valign === 'middle' ? "justify-center" : comp.props.valign === 'bottom' ? "justify-end" : "justify-start",
                comp.props.align === 'center' ? "items-center text-center" : comp.props.align === 'right' ? "items-end text-right" : "items-start text-left"
              )}>
                Página 1 de 1
              </span>
            )}
            {comp.type === 'HoraImpressao' && (
              <span className={cn(
                "text-amber-700 bg-amber-50 px-1 rounded truncate block w-full h-full flex flex-col justify-center",
                comp.props.valign === 'middle' ? "justify-center" : comp.props.valign === 'bottom' ? "justify-end" : "justify-start",
                comp.props.align === 'center' ? "items-center text-center" : comp.props.align === 'right' ? "items-end text-right" : "items-start text-left"
              )}>
                <span className="flex items-center gap-1 w-full justify-center">
                  <Clock size={10} className="inline shrink-0" />
                  {currentTime}
                </span>
              </span>
            )}
            {comp.type === 'Line' && <div className="w-full h-[1px] bg-black absolute top-1/2" />}
            {comp.type === 'Image' && <ImageIcon className="text-gray-300 m-auto" size={16} />}
            
            {/* Resize Handles (8 Handles) */}
            {selectedId?.componentId === comp.id && RESIZE_HANDLES.map(handle => (
              <div 
                key={handle.dir}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onComponentResizeMouseDown(e, comp.id, handle.dir);
                }}
                className={cn(
                  "absolute w-2 h-2 bg-white border border-blue-500 z-50 rounded-sm shadow-sm",
                  handle.cursor,
                  handle.style
                )}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Resize handle for Band */}
      <div 
        className="h-1 cursor-ns-resize hover:bg-blue-400/50 bg-transparent absolute bottom-0 left-0 right-0 z-10" 
        onMouseDown={(e) => {
          e.stopPropagation();
          const startY = e.clientY;
          const startHeight = band.height;
          const onMouseMove = (moveEvent: MouseEvent) => {
            const dy = (moveEvent.clientY - startY) / zoom;
            let targetHeight = startHeight + dy;
            if (showGrid) {
              targetHeight = Math.round(targetHeight / gridSize) * gridSize;
            }
            onResize(Math.max(20, targetHeight));
          };
          const onMouseUp = () => {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
          };
          document.addEventListener('mousemove', onMouseMove);
          document.addEventListener('mouseup', onMouseUp);
        }}
      />
    </div>
  );
}
