import { createFixedLoop, RaceRoom } from '@duck-rivals/lib-game-core';
import type { ClientMsg, Cosmetics, InputMsg, Mode, Obstacle, Pickup, RaceResult, RosterEntry, ServerMsg } from '@duck-rivals/lib-game-core';
import { wsUrl } from './connectivity';
import { NetBuffer } from './netBuffer';

export type SessionKind = 'local' | 'ws';
export interface Session {
  kind: SessionKind;
  mode: Mode;
  pid: number;
  obstacles: Obstacle[];
  pickups: Pickup[];
  buf: NetBuffer;
  closed: boolean;
  send(m: InputMsg): void;
  /** Gửi lại việc "settle" – server/room bỏ qua vì đã SETTLED (minh hoạ idempotency). */
  retrySettle(): string[];
  close(): void;
}
export interface SettledInfo { result: RaceResult; roster: RosterEntry[]; kind: SessionKind; pid: number }
export class SessionError extends Error { constructor(public code: 'unreachable' | 'name_taken' | 'room_full') { super(code); } }

/** Standalone: cùng một RaceRoom của lib_game-core, chạy ngay trong trình duyệt. */
export function startLocalSession(mode: Mode, name: string, cfg: Cosmetics, onSettled: (i: SettledInfo) => void): Session {
  const buf = new NetBuffer();
  let pid = 0;
  const room = new RaceRoom({ mode, botFillDelay: 0.4, onSettled: (result, roster) => onSettled({ result, roster, kind: 'local', pid }) });
  pid = room.join(name, 'human', cfg)!;
  const loop = createFixedLoop(() => { buf.push(room.step()); if (room.done) setTimeout(() => loop.stop(), 600); });
  loop.start();
  const s: Session = {
    kind: 'local', mode, pid, obstacles: room.obstacles, pickups: room.pickups, buf, closed: false,
    send: (m) => room.input(pid, m),
    retrySettle: () => { room.settle(); return [`settle() bỏ qua — đã SETTLED (SETNX settled:${room.id} = 0)`]; },
    close: () => { s.closed = true; loop.stop(); },
  };
  return s;
}

/** Online: kết nối WebSocket tới server authoritative. */
export function startWsSession(mode: Mode, name: string, sid: string, cfg: Cosmetics, onSettled: (i: SettledInfo) => void): Promise<Session> {
  const url = wsUrl();
  return new Promise((resolve, reject) => {
    if (!url) return reject(new SessionError('unreachable'));
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch { return reject(new SessionError('unreachable')); }
    const buf = new NetBuffer();
    let session: Session | null = null;
    let settledSent = false;
    const fail = (c: SessionError['code']) => { clearTimeout(timer); try { ws.close(); } catch { /* */ } reject(new SessionError(c)); };
    const timer = setTimeout(() => { if (!session) fail('unreachable'); }, 4000);
    const send = (m: ClientMsg) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };
    ws.onopen = () => send({ t: 'hello', sid, name });
    ws.onerror = () => { if (!session) fail('unreachable'); };
    ws.onclose = () => { if (session) session.closed = true; else fail('unreachable'); };
    ws.onmessage = (ev) => {
      let m: ServerMsg;
      try { m = JSON.parse(String(ev.data)) as ServerMsg; } catch { return; }
      if (m.t === 'name_taken') return fail('name_taken');
      if (m.t === 'hello_ok') return send({ t: 'join', mode, cfg });
      if (m.t === 'error') return fail(m.msg === 'room_full' ? 'room_full' : 'unreachable');
      if (m.t === 'joined') {
        clearTimeout(timer);
        session = {
          kind: 'ws', mode, pid: m.pid, obstacles: m.obstacles, pickups: m.pickups, buf, closed: false,
          send: (i) => send({ t: 'input', m: i }),
          retrySettle: () => [`settle() bỏ qua — server đã SETTLED (idempotent)`],
          close: () => { session!.closed = true; ws.close(); },
        };
        return resolve(session);
      }
      if (m.t === 'snap') {
        buf.push(m.s);
        if (m.s.state === 'SETTLED' && m.s.result && !settledSent && session) {
          settledSent = true;
          onSettled({ result: m.s.result, roster: m.s.roster, kind: 'ws', pid: session.pid });
        }
      }
    };
  });
}
