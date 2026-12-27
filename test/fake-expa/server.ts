import { createServer } from 'node:http';
import { fakeExpa } from './expa.ts';

// `FAKE_EXPA_DOWN=1 pnpm demo` shows the app while EXPA is out.
const PORT = 4300;

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk);
  const answer = process.env.FAKE_EXPA_DOWN
    ? new Response('Down', { status: 503 })
    : await fakeExpa(
        new Request(`http://localhost:${PORT}${req.url}`, {
          method: req.method ?? 'GET',
          headers: req.headers as Record<string, string>,
          ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
        }),
      );
  res.writeHead(answer.status, Object.fromEntries(answer.headers));
  res.end(Buffer.from(await answer.arrayBuffer()));
}).listen(PORT, () => console.log(`Fake EXPA on http://localhost:${PORT}`));
