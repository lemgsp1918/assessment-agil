// Desenvolvimento com API e banco em memória: npm run dev:servidor
// Os dados somem ao parar. Senha local: a de SENHA_COORDENACAO ou a padrão abaixo.
import { createServer } from 'vite';

process.env.VITE_COMPARTILHADO = 'sim';
const senha = process.env.SENHA_COORDENACAO ?? 'senha-local-de-teste';
const vite = await createServer({ server: { port: Number(process.env.PORT ?? 5180), strictPort: true }, appType: 'spa' });
const { tratar } = await vite.ssrLoadModule('/servidor/api.ts');
const { bancoLocal } = await vite.ssrLoadModule('/servidor/pglite.ts');
const banco = await bancoLocal();

const rota = async (req, res, seguir) => {
  if (!req.url.startsWith('/api/')) return seguir();
  const partes = [];
  for await (const p of req) partes.push(p);
  const r = await tratar(new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method, headers: req.headers, body: partes.length ? Buffer.concat(partes) : undefined,
  }), banco, { senha });
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(await r.text());
};
vite.middlewares.stack.unshift({ route: '', handle: rota });
await vite.listen();
vite.printUrls();
