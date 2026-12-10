import { useState } from 'react';
import { Copy, ExternalLink, Link2 } from 'lucide-react';
import { AvisoErro } from '@/components/AvisoErro';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { INPUT_CLASS, LABEL_CLASS } from '@/components/FormCrm';
import { BOTAO_AZUL, BOTAO_NEUTRO, Modal } from '@/components/Modal';
import { Toggle } from '@/components/Toggle';
import { api } from '@/lib/api';

interface Props {
  id: number;
  descricao: string;
  link: string | null;
  onMudou: () => void;
  onFechar: () => void;
}

/** Liga, copia e desliga o endereço que abre o relatório sem login */
export function LinkPublico({ id, descricao, link: inicial, onMudou, onFechar }: Props) {
  const [link, setLink] = useState(inicial);
  const [aviso, setAviso] = useState<{ texto: string; tom: 'erro' | 'sucesso' } | null>(null);
  const [desativando, setDesativando] = useState(false);
  const url = link ? `${window.location.origin}/publico/${link}` : '';

  const ativar = async () => {
    try {
      setLink((await api<{ link: string }>(`/api/relatorios/${id}/link`, 'POST')).link);
      onMudou();
    } catch (e: any) {
      setAviso({ texto: e.message, tom: 'erro' });
    }
  };

  const copiar = () =>
    navigator.clipboard.writeText(url).then(
      () => setAviso({ texto: 'Link copiado.', tom: 'sucesso' }),
      () => setAviso({ texto: 'O navegador não deixou copiar. Selecione o endereço e copie.', tom: 'erro' }),
    );

  return (
    <>
      <Modal titulo="Link público" subtitulo={descricao} icone={Link2} onFechar={onFechar} largura="max-w-lg">
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Com o link ligado, qualquer pessoa que tenha o endereço vê os dados deste relatório, sem login. Desligar invalida o endereço; ligar de novo gera outro.
        </p>
        <Toggle checked={!!link} onChange={(v) => (v ? ativar() : setDesativando(true))} label={link ? 'Link ligado' : 'Link desligado'} />
        {link && (
          <div className="space-y-1.5">
            <label htmlFor="link-publico" className={LABEL_CLASS}>Endereço</label>
            <input id="link-publico" readOnly value={url} onFocus={(e) => e.target.select()} className={INPUT_CLASS} />
            <div className="flex justify-end gap-2.5 pt-2">
              <a href={url} target="_blank" rel="noreferrer" className={BOTAO_NEUTRO}>
                <ExternalLink className="w-4 h-4" /> Abrir
              </a>
              <button type="button" onClick={copiar} className={BOTAO_AZUL}>
                <Copy className="w-4 h-4" /> Copiar
              </button>
            </div>
          </div>
        )}
      </Modal>
      {aviso && <AvisoErro mensagem={aviso.texto} tom={aviso.tom} onFechar={() => setAviso(null)} />}
      {desativando && (
        <ConfirmDialog
          titulo="Desligar o link público"
          mensagem="Quem já recebeu o endereço deixa de abrir o relatório."
          confirmar="Desligar"
          onConfirmar={async () => {
            await api(`/api/relatorios/${id}/link`, 'DELETE');
            setLink(null);
            setDesativando(false);
            onMudou();
          }}
          onCancelar={() => setDesativando(false)}
        />
      )}
    </>
  );
}
