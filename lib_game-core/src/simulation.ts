import { BOOST, BOT_NAMES, CHAR_IDS, DT, KART_IDS, LANES, MAX_PLAYERS, MAX_SPEED, BUFF, RANK_POINTS, SLIP, SLOW, TEAM_SIZE, TPS, TRACK_LENGTH } from './constants.js';
import { normalizeName } from './names.js';
import { RNG } from './rng.js';
import type { Cosmetics, GameEvent, InputMsg, Mode, Obstacle, ObstacleType, Pickup, RaceResult, RoomState, RosterEntry, Snapshot, TeamId } from './types.js';

const GRID = [1, 3, 0, 4, 2];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export type PlayerKind = 'human' | 'bot' | 'auto';
interface Player {
  id: number; name: string; kind: PlayerKind; cfg: Cosmetics; team?: TeamId;
  lane: number; x: number; s: number; speed: number; stun: number; slow: number; dash: number; react: number; laneCd: number;
  boost: number; boostMult: number; slip: number; pk: Set<number>; pi: number;
  finished: boolean; finishT: number; rank: number; oi: number; hit: Set<number>; think: number; skill: number; vmul: number;
}

export interface RoomOptions {
  mode: Mode;
  seed?: number;
  id?: string;
  /** Giây chờ trước khi bot bắt đầu vào phòng (server thật chờ người thật lâu hơn). */
  botFillDelay?: number;
  /** Gọi đúng 1 lần khi phòng đạt SETTLED – nơi host (server/client) lưu kết quả. */
  onSettled?: (result: RaceResult, roster: RosterEntry[]) => void;
}

/**
 * Phòng đua authoritative. Không biết gì về mạng, DOM hay timer:
 * host gọi step() mỗi tick (TPS lần/giây) và gửi Snapshot trả về cho client.
 */
export class RaceRoom {
  readonly id: string;
  readonly mode: Mode;
  state: RoomState = 'WAITING';
  tick = 0;
  t = 0;
  raceT = 0;
  cd = 3.6;
  result: RaceResult | null = null;
  settled = false;
  readonly obstacles: Obstacle[] = [];
  readonly pickups: Pickup[] = [];
  private players: Player[] = [];
  private events: GameEvent[] = [];
  private newLog: string[] = [];
  private rng: RNG;
  private bump: Record<string, number> = {};
  /** Đợt buff: open > 0 = đang mở (giây còn lại); next = giây tới đợt kế. Chỉ 1 vịt giành được mỗi đợt. */
  private buffOpen = 0; private buffNext: number = BUFF.first;
  private waitT = 0;
  private joinT = 0;
  private finT = 0;
  private pid = 0;
  private botFillDelay: number;
  private onSettled?: RoomOptions['onSettled'];

  constructor(opts: RoomOptions) {
    this.mode = opts.mode;
    this.rng = new RNG(opts.seed ?? Date.now());
    this.id = opts.id ?? 'r_' + Math.floor(this.rng.next() * 1e9).toString(36);
    this.botFillDelay = opts.botFillDelay ?? 0;
    this.onSettled = opts.onSettled;
    const types: ObstacleType[] = ['peel', 'husk', 'rock', 'crate', 'duckie'];
    let s = 450, id = 0;
    while (s < TRACK_LENGTH - 320) {
      const n = 1 + (this.rng.next() < 0.55 ? 1 : 0) + (this.rng.next() < 0.22 ? 1 : 0);
      const lanes = [0, 1, 2, 3, 4].sort(() => this.rng.next() - 0.5).slice(0, n);
      for (const lane of lanes) this.obstacles.push({ id: id++, s: s + this.rng.next() * 26, lane, type: types[(this.rng.next() * types.length) | 0]! });
      s += 125 + this.rng.next() * 115;
    }
    // Vật phẩm tăng tốc dùng RNG riêng (cùng seed → cùng vị trí) để không làm đổi cách rải chướng ngại.
    const prng = new RNG((opts.seed ?? Date.now()) ^ 0x9e3779b9);
    let ps = 300, pid = 0;
    while (ps < TRACK_LENGTH - 250) {
      const lane = (prng.next() * LANES) | 0, at = ps + prng.next() * 40;
      if (!this.obstacles.some((o) => o.lane === lane && Math.abs(o.s - at) < 50)) this.pickups.push({ id: pid++, s: at, lane, kind: prng.next() < 0.3 ? 'corn' : 'banana' });
      ps += 110 + prng.next() * 130;
    }
    this.log(`room ${this.id} tạo · mode=${this.mode} · obstacles=${this.obstacles.length} · pickups=${this.pickups.length} (seed theo phòng)`);
  }

  get playerCount() { return this.players.length; }
  get humanCount() { return this.players.filter((p) => p.kind === 'human').length; }
  get isOpen() { return this.state === 'WAITING' && this.players.length < MAX_PLAYERS; }
  private log(m: string) { this.newLog.push(m); }

  join(name: string, kind: PlayerKind, cfg: Cosmetics): number | null {
    if (this.state !== 'WAITING' || this.players.length >= MAX_PLAYERS) { this.log(`REJECT join ${name} (state=${this.state})`); return null; }
    const i = this.players.length;
    const p: Player = {
      id: ++this.pid, name, kind, cfg, lane: i === 0 ? 2 : GRID[(i - 1) % 5]!, x: 0, s: i >= 5 ? -34 : 0, speed: 0, stun: 0, slow: 0, dash: 0, react: 0, laneCd: 0, boost: 0, boostMult: 1, slip: 0, pk: new Set(), pi: 0,
      finished: false, finishT: 0, rank: 0, oi: 0, hit: new Set(), think: 0,
      skill: kind === 'bot' ? 0.55 + this.rng.next() * 0.35 : 0.8, vmul: kind === 'bot' ? 0.92 + this.rng.next() * 0.08 : 1,
    };
    p.x = p.lane;
    if (this.mode === 'team') {
      const a = this.players.filter((q) => q.team === 'A').length, b = this.players.length - a;
      p.team = kind !== 'bot' ? (a <= b && a < TEAM_SIZE ? 'A' : b < TEAM_SIZE ? 'B' : 'A') : a < TEAM_SIZE && a < b ? 'A' : b < TEAM_SIZE ? 'B' : 'A';
    }
    this.players.push(p);
    this.waitT = 0;
    this.log(`JOIN ${name}${p.team ? ' → đội ' + p.team : ''} (${this.players.length}/${MAX_PLAYERS})`);
    return p.id;
  }

  /** Người chơi rời: ở WAITING thì nhường chỗ, đang đua thì chuyển sang autopilot. */
  leave(pid: number) {
    const p = this.players.find((q) => q.id === pid);
    if (!p) return;
    if (this.state === 'WAITING') { this.players = this.players.filter((q) => q !== p); this.log(`LEAVE ${p.name}`); }
    else { p.kind = 'auto'; this.log(`DISCONNECT ${p.name} → autopilot`); }
  }

  input(pid: number, m: InputMsg) {
    const p = this.players.find((q) => q.id === pid);
    if (!p) return;
    if (m.k === 'team' && this.state === 'WAITING' && this.mode === 'team') {
      if (this.players.filter((q) => q.team === m.t && q !== p).length < TEAM_SIZE) { p.team = m.t; this.log(`${p.name} đổi sang đội ${m.t}`); }
      else this.log(`DENY: đội ${m.t} đã đầy`);
      return;
    }
    if (this.state !== 'RUNNING' || p.finished) return;
    if (m.k === 'lane' && p.laneCd <= 0 && p.stun < 0.35 && p.slip <= 0 && (m.d === 1 || m.d === -1)) { p.lane = clamp(p.lane + m.d, 0, LANES - 1); p.laneCd = 0.09; }
    if (m.k === 'dash') this.dash(p);
  }

  private dash(p: Player) {
    // Server phân xử: yêu cầu đến sớm nhất khi đợt đang mở thắng; đợt đóng ngay, những yêu cầu sau bị bỏ qua.
    if (this.mode !== 'team' || this.buffOpen <= 0 || p.finished) return;
    this.buffOpen = 0; this.buffNext = BUFF.every;
    p.dash = BUFF.secs; this.events.push({ k: 'dash', id: p.id, t: this.t });
  }
  private danger(p: Player, lane: number, look: number) { return this.obstacles.some((o) => o.lane === lane && o.s > p.s - 10 && o.s < p.s + look); }
  private ai(p: Player) {
    if (this.buffOpen > 0 && p.team !== undefined) { p.react -= DT; if (p.react <= 0 && this.rng.next() < 0.5 + p.skill * 0.4) this.dash(p); }
    p.think -= DT; if (p.think > 0) return; p.think = 0.1 + this.rng.next() * 0.12;
    const look = 75 + p.skill * 60;
    if (this.danger(p, p.lane, look) && this.rng.next() < p.skill) {
      const o = [p.lane - 1, p.lane + 1].filter((l) => l >= 0 && l < LANES && !this.danger(p, l, look + 30));
      if (o.length) p.lane = o[(this.rng.next() * o.length) | 0]!;
    } else if (this.pickups.some((k) => !p.pk.has(k.id) && k.s > p.s + 20 && k.s < p.s + look && Math.abs(k.lane - p.lane) === 1 && !this.danger(p, k.lane, look)) && this.rng.next() < p.skill * 0.7) {
      const k = this.pickups.find((q) => !p.pk.has(q.id) && q.s > p.s + 20 && q.s < p.s + look && Math.abs(q.lane - p.lane) === 1 && !this.danger(p, q.lane, look))!;
      p.lane = k.lane;
    } else if (this.mode === 'team') {
      const v = this.players.find((q) => q.team !== p.team && !q.finished && q.s > p.s && q.s < p.s + 110 && Math.abs(q.x - p.x) < 1.6);
      if (v && this.rng.next() < 0.6) {
        const l = clamp(Math.round(v.x), 0, 4); if (!this.danger(p, l, look)) p.lane = l;
      }
    }
  }

  /** Tiến 1 tick và trả snapshot để phát cho client. */
  step(): Snapshot {
    this.tick++; this.t = this.tick * 1000 * DT;
    if (this.state === 'WAITING') this.stepWaiting();
    else if (this.state === 'COUNTDOWN') { this.cd -= DT; if (this.cd <= 0) { this.state = 'RUNNING'; this.raceT = 0; this.log(`GO! game loop ${TPS} TPS bắt đầu`); } }
    else if (this.state === 'RUNNING') this.run();
    else if (this.state === 'FINISHED') { this.finT += DT; if (this.finT > 1.3) this.settle(); }
    return this.snapshot();
  }
  get done() { return this.state === 'SETTLED'; }

  private stepWaiting() {
    this.waitT += DT; this.joinT += DT;
    if (this.players.length < MAX_PLAYERS && this.waitT > this.botFillDelay && this.joinT > 0.65) {
      this.joinT = 0;
      const taken = new Set(this.players.map((p) => normalizeName(p.name)));
      const pool = BOT_NAMES.filter((n) => !taken.has(normalizeName(n)));
      const nm = pool[(this.rng.next() * pool.length) | 0]!;
      const waitSave = this.waitT;
      this.join(nm, 'bot', { char: CHAR_IDS[(this.rng.next() * CHAR_IDS.length) | 0]!, kart: KART_IDS[(this.rng.next() * KART_IDS.length) | 0]! });
      this.waitT = waitSave;
    } else if (this.players.length === MAX_PLAYERS && this.joinT > 1.1) {
      this.state = 'COUNTDOWN'; this.cd = 3.6; this.log('LOCK roster → COUNTDOWN');
    }
  }

  private run() {
    this.raceT += DT;
    if (this.mode === 'team') {
      if (this.buffOpen > 0) { this.buffOpen -= DT; if (this.buffOpen <= 0) this.buffNext = BUFF.every; }
      else if ((this.buffNext -= DT) <= 0) {
        this.buffOpen = BUFF.window;
        for (const q of this.players) if (q.kind !== 'human') q.react = BUFF.botReactMin + this.rng.next() * (BUFF.botReactMax - BUFF.botReactMin);
      }
    }
    const fin: Player[] = [];
    for (const p of this.players) {
      p.dash -= DT; p.slow -= DT; p.laneCd -= DT; p.boost -= DT; p.slip -= DT;
      if (p.finished) { p.speed = Math.max(0, p.speed - 90 * DT); p.s += p.speed * DT; continue; }
      if (p.kind !== 'human') this.ai(p);
      p.x += clamp(p.lane - p.x, -7 * DT, 7 * DT);
      const boosting = p.boost > 0;
      let vmax = MAX_SPEED * p.vmul * Math.min(1.7, (p.dash > 0 ? BUFF.mult : 1) * (boosting ? p.boostMult : 1));
      if (p.stun > 0) { p.stun -= DT; vmax *= 0.55; }
      if (p.slip > 0) vmax *= SLIP.vmaxMul;
      if (p.slow > 0) vmax *= SLOW.mul;
      p.speed += clamp(vmax - p.speed, -420 * DT, (p.dash > 0 || boosting ? 330 : 150) * DT);
      p.s += p.speed * DT;
      while (p.oi < this.obstacles.length && this.obstacles[p.oi]!.s < p.s - 40) p.oi++;
      for (let i = p.oi; i < this.obstacles.length && this.obstacles[i]!.s < p.s + 20; i++) {
        const o = this.obstacles[i]!;
        if (!p.hit.has(o.id) && Math.abs(o.s - p.s) < 17 && Math.abs(o.lane - p.x) < 0.62) {
          p.hit.add(o.id);
          if (o.type === 'peel' || o.type === 'husk') {
            // Trơn: xoay 3 vòng, trượt sang làn bên cạnh, mất điều khiển trong lúc xoay.
            p.speed *= SLIP.speedKeep; p.slip = SLIP.secs;
            p.lane = clamp(p.lane + (p.lane <= 0 ? 1 : p.lane >= LANES - 1 ? -1 : this.rng.next() < 0.5 ? -1 : 1), 0, LANES - 1);
          } else { p.speed *= SLOW.speedKeep; p.stun = 0.45; p.slow = SLOW.secs; }
          this.events.push({ k: 'hit', id: p.id, type: o.type, s: p.s, x: p.x, t: this.t });
        }
      }
      while (p.pi < this.pickups.length && this.pickups[p.pi]!.s < p.s - 40) p.pi++;
      for (let i = p.pi; i < this.pickups.length && this.pickups[i]!.s < p.s + 20; i++) {
        const k = this.pickups[i]!;
        if (!p.pk.has(k.id) && Math.abs(k.s - p.s) < 17 && Math.abs(k.lane - p.x) < 0.62) {
          p.pk.add(k.id);
          const b = BOOST[k.kind];
          p.boostMult = p.boost > 0 ? Math.max(p.boostMult, b.mult) : b.mult;
          p.boost = Math.max(p.boost, b.secs);
          this.events.push({ k: 'pickup', id: p.id, item: k.id, kind: k.kind, s: p.s, x: p.x, t: this.t });
        }
      }
      if (p.s >= TRACK_LENGTH) { p.finished = true; p.finishT = this.raceT - (p.s - TRACK_LENGTH) / Math.max(30, p.speed); fin.push(p); }
    }
    let ranked = this.players.filter((q) => q.finished && q.rank).length;
    fin.sort((a, b) => a.finishT - b.finishT).forEach((p) => { p.rank = ++ranked; this.events.push({ k: 'finish', id: p.id, rank: p.rank, t: this.t }); });

    const L = this.players;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i]!, b = L[j]!;
      if (a.finished || b.finished) continue;
      if (this.mode === 'team' && a.team === b.team) continue;
      if (Math.abs(a.s - b.s) < 27 && Math.abs(a.x - b.x) < 0.8) {
        const key = a.id + '-' + b.id;
        if ((this.bump[key] ?? 0) > this.t) continue;
        this.bump[key] = this.t + 900;
        const at = a.s < b.s || (a.s === b.s && a.speed > b.speed) ? a : b, vi = at === a ? b : a;
        if (this.mode === 'team') {
          if (at.dash > 0) { vi.speed *= 0.45; vi.stun = 0.8; } else { vi.speed *= 0.75; vi.stun = 0.25; }
          at.speed *= 0.9;
        } else { vi.speed *= 0.88; at.speed *= 0.92; }
        vi.lane = clamp(vi.lane + (vi.x >= at.x ? 1 : -1), 0, LANES - 1);
        this.events.push({ k: 'bump', a: at.id, v: vi.id, s: vi.s, x: vi.x, strong: at.dash > 0, t: this.t });
      }
    }
    const humans = this.players.filter((p) => p.kind === 'human');
    const humansDone = humans.length > 0 && humans.every((p) => p.finished);
    const lastHumanFin = Math.max(0, ...humans.filter((p) => p.finished).map((p) => p.finishT));
    if (this.players.every((p) => p.finished) || (humansDone && this.raceT - lastHumanFin > 6)
      || (humans.length === 0 && this.players.filter((p) => p.finished).length >= 5) || this.raceT > 80) this.finishRace();
  }

  private finishRace() {
    const est = (p: Player) => (p.finished ? p.finishT : this.raceT + (TRACK_LENGTH - p.s) / Math.max(70, p.speed) + 0.4);
    const ord = [...this.players].sort((a, b) => est(a) - est(b));
    const order = ord.map((p, i) => ({ id: p.id, name: p.name, rank: i + 1, time: +est(p).toFixed(2), pts: RANK_POINTS[i] ?? 1, dnf: !p.finished, team: p.team, bot: p.kind === 'bot' }));
    const result: RaceResult = { raceId: this.id, mode: this.mode, order, hash: Math.floor(this.rng.next() * 0xffffffff).toString(16).padStart(8, '0') };
    if (this.mode === 'team') {
      const t: Record<TeamId, number> = { A: 0, B: 0 };
      order.forEach((r) => { t[r.team!] += r.pts; });
      result.teams = t; result.winner = t.A === t.B ? order[0]!.team! : t.A > t.B ? 'A' : 'B';
    }
    this.result = result; this.state = 'FINISHED'; this.finT = 0;
    this.players.forEach((p) => { p.rank = order.find((r) => r.id === p.id)!.rank; });
    this.log(`FINISHED · kết quả bị khóa (hash ${result.hash})`);
  }

  /** Idempotent: chỉ lần gọi đầu tiên có hiệu lực; retry/lỗi mạng không ghi trùng. */
  settle(): boolean {
    if (this.settled || !this.result) { this.log(`settle() bỏ qua — đã SETTLED (SETNX settled:${this.id} = 0)`); return false; }
    this.settled = true; this.state = 'SETTLED';
    this.log(`SETNX settled:${this.id} → 1`);
    this.onSettled?.(this.result, this.roster());
    return true;
  }

  roster(): RosterEntry[] { return this.players.map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.kind === 'bot', cfg: p.cfg })); }

  private snapshot(): Snapshot {
    const sn: Snapshot = {
      tick: this.tick, t: this.t, state: this.state, cd: Math.max(0, this.cd), rt: this.raceT, mode: this.mode,
      players: this.players.map((p) => ({ id: p.id, s: +p.s.toFixed(2), x: +p.x.toFixed(3), v: Math.round(p.speed), st: p.stun > 0 ? 1 : 0, fin: p.finished ? 1 : 0, dash: p.dash > 0 ? 1 : 0, rank: p.rank, bo: p.boost > 0 ? 1 : 0, sl: p.slip > 0 ? +(p.slip / SLIP.secs).toFixed(3) : 0 })),
      bf: +Math.max(0, this.buffOpen).toFixed(2), bn: +Math.max(0, this.buffNext).toFixed(1), roster: this.roster(), ev: this.events, log: this.newLog, result: this.result,
    };
    this.events = []; this.newLog = [];
    return sn;
  }
}
