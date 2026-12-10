import type { SessionData } from './session.js';

/**
 * Empresa/filial da sessão (sys_empresas.id): localizações e movimentações (o saldo é de cada filial).
 * A 0 é a de demonstração: por isso ?? e não ||
 */
export const empresaDa = (s: SessionData): number => Number(s.empresaId ?? 1);

