import type { Config } from '@netlify/functions';
import { responder } from '../../servidor/netlify';

export default responder;

// Limite baixo: é aqui que alguém tentaria adivinhar a senha.
export const config: Config = {
  path: '/api/entrar',
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
