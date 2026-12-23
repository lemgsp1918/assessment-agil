import type { Config } from '@netlify/functions';
import { responder } from '../../servidor/netlify';

export default responder;

export const config: Config = {
  path: ['/api/estado', '/api/gravar', '/api/acesso', '/api/sair'],
  rateLimit: { windowLimit: 600, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
