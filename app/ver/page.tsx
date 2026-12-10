import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FileX2, Loader2 } from 'lucide-react';
import { Previa } from '@/components/relatorio/Previa';
import { api } from '@/lib/api';
import { useRouter } from '@/lib/nav';
import type { ReportLayout } from '@/lib/relatorio';

/** Relatório pronto para ver, imprimir e gerar PDF: logado (/ver/5) ou pelo link público (/publico/abc) */
export default function VerPage({ publico }: { publico?: boolean }) {
  const { id, link } = useParams();
  const router = useRouter();
  const rotas = publico ? `/api/publico/${link}` : `/api/relatorios/${id}`;
  const [r, setR] = useState<{ descricao: string; layout: ReportLayout } | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    api(rotas).then(setR, (e) => setErro(e.message));
  }, [rotas]);

  useEffect(() => {
    if (!r) return;
    const antes = document.title;
    document.title = r.descricao;
    return () => {
      document.title = antes;
    };
  }, [r]);

  if (r) return <Previa layout={r.layout} titulo={r.descricao} rotas={rotas} onFechar={publico ? undefined : () => router.push('/relatorios')} />;
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-3 bg-elegant-bg font-sans text-sm text-stone-500 dark:text-stone-400">
      {erro ? (
        <>
          <FileX2 className="w-10 h-10 text-stone-400" />
          <p>{erro}</p>
          {!publico && (
            <button type="button" onClick={() => router.push('/relatorios')} className="font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
              Voltar aos relatórios
            </button>
          )}
        </>
      ) : (
        <Loader2 className="w-8 h-8 animate-spin" />
      )}
    </main>
  );
}
