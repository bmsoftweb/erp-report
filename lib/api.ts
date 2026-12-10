/** fetch da API: devolve o JSON ou lança Error com a mensagem do servidor; sessão expirada volta ao login */
export async function api<T = any>(url: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: metodo,
    headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (r.status === 401) {
    window.location.href = '/';
    throw new Error('Sessão expirada.');
  }
  const dados = await r.json().catch(() => ({}));
  // codigo: o servidor pede uma confirmação (ex.: liberacao, saldo_negativo) antes de repetir
  if (!r.ok) throw Object.assign(new Error(dados.error || `Erro ${r.status}`), { codigo: dados.codigo as string | undefined });
  return dados;
}

/** 'aaaa-mm-dd' → 'dd/mm/aaaa' */
export const dataBr = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');

/** Hoje no relógio local, em 'aaaa-mm-dd' (nunca toISOString, que é UTC) */
export function hojeIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

