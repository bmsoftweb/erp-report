import { useCallback, useEffect, useState } from 'react';
import { Eye, Link2, Pencil, Trash2 } from 'lucide-react';
import { AvisoErro } from '@/components/AvisoErro';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useRefreshDaTela } from '@/components/LayoutApp';
import { LinkPublico } from '@/components/LinkPublico';
import { ListaCrm } from '@/components/ListaCrm';
import { BotaoAcao, Vazio } from '@/components/MenuAcoes';
import { podeDesenhar as nivelDesenha } from '@/lib/relatorio';
import { api } from '@/lib/api';
import { useRouter } from '@/lib/nav';

interface Relatorio {
  id: number;
  codigo: string;
  descricao: string;
  link_publico: string | null;
  usuario: string | null;
  atualizado_em: string;
}

/** Relatórios da filial. Desenhar, compartilhar e excluir é dos níveis super e admin */
export default function RelatoriosPage() {
  const router = useRouter();
  const [linhas, setLinhas] = useState<Relatorio[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [podeDesenhar, setPodeDesenhar] = useState(false);
  const [excluindo, setExcluindo] = useState<Relatorio | null>(null);
  const [link, setLink] = useState<Relatorio | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setLinhas(await api('/api/relatorios'));
    } catch (e: any) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar();
    api('/api/user').then((u) => setPodeDesenhar(nivelDesenha(u.role))).catch(() => {});
  }, [carregar]);
  useRefreshDaTela(carregar);

  const ver = (r: Relatorio) => router.push(`/ver/${r.id}`);

  return (
    <>
      <ListaCrm<Relatorio>
        id="relatorios"
        linhas={linhas}
        chave={(r) => r.id}
        carregando={carregando}
        vazio="Nenhum relatório nesta filial."
        onEditar={ver}
        onNovo={podeDesenhar ? () => router.push('/desenhar/novo') : undefined}
        colunas={[
          { key: 'codigo', label: 'Código', largura: 120 },
          { key: 'descricao', label: 'Descrição', largura: 420 },
          { key: 'link_publico', label: 'Link público', alinhar: 'centro', largura: 110, render: (r) => (r.link_publico ? 'Sim' : 'Não') },
          { key: 'usuario', label: 'Alterado por', largura: 140 },
          { key: 'atualizado_em', label: 'Alterado em', alinhar: 'centro', largura: 140, render: (r) => r.atualizado_em.replace(/^(\d+)-(\d+)-(\d+)/, '$3/$2/$1') },
        ]}
        acoes={(r) => (
          <>
            <BotaoAcao icone={Eye} titulo="Visualizar" descricao="Abre o relatório para ver, imprimir ou gerar PDF" onClick={() => ver(r)} />
            {podeDesenhar ? (
              <>
                <BotaoAcao icone={Link2} titulo="Link público" rotulo="Link" descricao="Endereço que abre o relatório sem login" onClick={() => setLink(r)} />
                <BotaoAcao icone={Pencil} titulo="Editar" descricao="Abre o desenho do relatório" onClick={() => router.push(`/desenhar/${r.id}`)} />
                <BotaoAcao icone={Trash2} titulo="Excluir" descricao="Tira o relatório da lista e desativa o link público" tom="perigo" onClick={() => setExcluindo(r)} />
              </>
            ) : (
              <>
                <Vazio icone={Link2} titulo="Link público" rotulo="Link" />
                <Vazio icone={Pencil} titulo="Editar" />
                <Vazio icone={Trash2} titulo="Excluir" />
              </>
            )}
          </>
        )}
      />
      {erro && <AvisoErro mensagem={erro} onFechar={() => setErro('')} />}
      {link && <LinkPublico id={link.id} descricao={link.descricao} link={link.link_publico} onMudou={carregar} onFechar={() => setLink(null)} />}
      {excluindo && (
        <ConfirmDialog
          titulo="Excluir relatório"
          mensagem={
            <>
              O relatório <b>{excluindo.descricao}</b> sai da lista{excluindo.link_publico ? ' e o link público para de funcionar' : ''}.
            </>
          }
          onConfirmar={async () => {
            await api(`/api/relatorios/${excluindo.id}`, 'DELETE');
            setExcluindo(null);
            await carregar();
          }}
          onCancelar={() => setExcluindo(null)}
        />
      )}
    </>
  );
}
