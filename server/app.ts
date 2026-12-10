import express from 'express';
import { createAuthRouter } from './auth.js';
import { bancoDaSessao } from './session.js';
import { conferirModulo } from './moduloLiberado.js';
import { createRelatoriosRouter } from './relatorios.js';

/**
 * App Express só com a API (/api/*). Usado pelo servidor local (server.ts), que põe o front-end por cima,
 * e pela função da Vercel (api/index.ts).
 */
export function createApp() {
  const app = express();
  app.use(express.json({ limit: '10mb' })); // imagens vão dentro do desenho

  app.use('/api', bancoDaSessao);
  app.use('/api', conferirModulo); // módulo liberado para a empresa e o usuário (BM-Master)
  app.use('/api', createAuthRouter());
  app.use('/api', createRelatoriosRouter());

  // API desconhecida: 404 em JSON em vez de cair no index.html
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada' }));
  return app;
}
