import type { Request, Response } from 'express';
import { getIronSession } from 'iron-session';
import { sessionOptions, SessionData } from './session.js';

/** Erro com status HTTP: a mensagem vai para o usuário; codigo diz à tela o que perguntar antes de repetir */
export class ErroHttp extends Error {
  constructor(public status: number, mensagem: string, public codigo?: string) {
    super(mensagem);
  }
}

export const falha = (mensagem: string, status = 400, codigo?: string): never => {
  throw new ErroHttp(status, mensagem, codigo);
};

/**
 * Handler com sessão obrigatória. O retorno vira JSON; ErroHttp vira { error } com o status dele.
 * FK impedindo exclusão sai como 409 com mensagem legível.
 */
export const rota =
  (fn: (req: Request, res: Response, s: SessionData) => Promise<unknown>) =>
  async (req: Request, res: Response) => {
    try {
      const s = await getIronSession<SessionData>(req, res, sessionOptions);
      if (!s.isLoggedIn) return void res.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
      const r = await fn(req, res, s);
      if (!res.headersSent) res.json(r ?? { success: true });
    } catch (e: any) {
      responderErro(res, e);
    }
  };

/** `detalhes` falso (páginas sem login): a mensagem do MySQL fica só no log */
export function responderErro(res: Response, e: any, detalhes = true) {
  if (res.headersSent) return;
  if (e instanceof ErroHttp) return void res.status(e.status).json({ error: e.message, codigo: e.codigo });
  if (e?.code === 'ER_ROW_IS_REFERENCED_2') return void res.status(409).json({ error: 'Registro em uso por outro cadastro: não pode ser excluído.' });
  console.error(e);
  res.status(500).json({ error: (detalhes && e?.message) || 'Erro interno do servidor.' });
}

