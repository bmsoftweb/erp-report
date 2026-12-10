import React, { useEffect } from 'react';
import { X, type LucideIcon } from 'lucide-react';

export const BOTAO = 'inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';
export const BOTAO_AZUL = `${BOTAO} bg-blue-600 hover:bg-blue-700 text-white shadow-xs`;
export const BOTAO_NEUTRO = `${BOTAO} border border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800`;

interface ModalProps {
  titulo: string;
  subtitulo?: React.ReactNode;
  icone: LucideIcon;
  onFechar: () => void;
  /** Botões do pé */
  rodape?: React.ReactNode;
  /** Largura máxima (classe do Tailwind) */
  largura?: string;
  children: React.ReactNode;
}

/** Janela por cima da tela, com o mesmo visual do ConfirmDialog. Esc e o X fecham */
export const Modal: React.FC<ModalProps> = ({ titulo, subtitulo, icone: Icone, onFechar, rodape, largura = 'max-w-md', children }) => {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [onFechar]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-stone-950/70 backdrop-blur-xs" aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label={titulo} className={`relative w-full ${largura} max-h-[90vh] flex flex-col bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-2xl overflow-hidden`}>
        <header className="px-5 py-3.5 shrink-0 flex items-center gap-3 border-b border-stone-200 dark:border-stone-800">
          <div className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center border bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900">
            <Icone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">{titulo}</h3>
            {subtitulo && <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">{subtitulo}</div>}
          </div>
          <button type="button" onClick={onFechar} title="Fechar" className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">{children}</div>
        {rodape && <footer className="px-5 py-3 shrink-0 flex items-center justify-end gap-2.5 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/40">{rodape}</footer>}
      </div>
    </div>
  );
};
