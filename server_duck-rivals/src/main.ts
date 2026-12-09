import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { validateName } from '@duck-rivals/lib-game-core';
import type { ClientMsg, Cosmetics, ServerMsg, SyncRequest, SyncResponse } from '@duck-rivals/lib-game-core';
import { RoomManager } from './rooms.js';
import { isValidMatch, MemoryStore } from './store.js';

const PORT = Number(process.env.PORT ?? 8787);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*';
const BOT_FILL_DELAY = Number(process.env.BOT_FILL_DELAY ?? 4);
const VERSION = '0.1.0';

const store = new MemoryStore();
const rooms = new RoomManager(store, BOT_FILL_DELAY);

function cors(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', CORS_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Max-Age', '600');
}
function json(res: ServerResponse, code: number, body: unknown) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
function readBody(req: IncomingMessage, limit = 64 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => { size += c.length; if (size > limit) { reject(new Error('too_large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const http = createServer(async (req, res) => {
  cors(res);
  const url = new URL(req.url ?? '/', 'http://x');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  try {
    if (req.method === 'GET' && url.pathname === '/ping') return json(res, 200, { ok: true, t: Date.now(), v: VERSION });
    if (req.method === 'GET' && url.pathname === '/leaderboard') return json(res, 200, store.leaderboard(20));
    if (req.method === 'POST' && url.pathname === '/sync') {
      const body = JSON.parse(await readBody(req)) as Partial<SyncRequest>;
      const v = validateName(String(body.name ?? ''));
      if (!v.ok || typeof body.sid !== 'string' || body.sid.length > 64 || !Array.isArray(body.matches) || body.matches.length > 200) return json(res, 400, { ok: false, error: 'bad_request' } satisfies SyncResponse);
      if (!store.claimName(v.name, body.sid)) return json(res, 409, { ok: false, error: 'name_taken' } satisfies SyncResponse);
      const valid = body.matches.filter(isValidMatch).filter((m) => m.name === v.name);
      const r = store.recordMatches(valid);
      return json(res, 200, { ok: true, ...r } satisfies SyncResponse);
    }
    json(res, 404, { error: 'not_found' });
  } catch { json(res, 400, { ok: false, error: 'bad_request' } satisfies SyncResponse); }
});

const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096 });
wss.on('connection', (ws: WebSocket) => {
  let sid = '', name = '', claimed = false, roomId = '', pid = 0;
  let tokens = 40, last = Date.now();
  const send = (m: ServerMsg) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); };
  ws.on('message', (raw) => {
    const now = Date.now(); tokens = Math.min(40, tokens + ((now - last) / 1000) * 30); last = now;
    if (--tokens < 0) return; // chống flood input
    let m: ClientMsg;
    try { m = JSON.parse(raw.toString()) as ClientMsg; } catch { return send({ t: 'error', msg: 'bad_json' }); }
    if (m.t === 'hello') {
      const v = validateName(String(m.name ?? ''));
      if (!v.ok || typeof m.sid !== 'string' || m.sid.length > 64) return send({ t: 'error', msg: 'bad_hello' });
      if (!store.claimName(v.name, m.sid)) return send({ t: 'name_taken' });
      sid = m.sid; name = v.name; claimed = true;
      return send({ t: 'hello_ok' });
    }
    if (!claimed) return send({ t: 'error', msg: 'hello_first' });
    if (m.t === 'join' && !roomId) {
      const cfg = m.cfg as Cosmetics;
      const r = rooms.join(m.mode === 'team' ? 'team' : 'solo', name, { char: cfg?.char ?? 'pilot', kart: cfg?.kart ?? 'yellow' }, send);
      if (!r) return send({ t: 'error', msg: 'room_full' });
      roomId = r.roomId; pid = r.pid;
    } else if (m.t === 'input' && roomId) rooms.input(roomId, pid, m.m);
  });
  ws.on('close', () => { if (roomId) rooms.leave(roomId, pid); void sid; });
});

http.listen(PORT, () => console.log(`[duck-rivals] server v${VERSION} · http+ws :${PORT} · CORS ${CORS_ORIGIN} · bot fill ${BOT_FILL_DELAY}s`));
const shutdown = () => { rooms.closeAll(); wss.close(); http.close(() => process.exit(0)); };
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
