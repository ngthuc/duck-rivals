import { describe, expect, it } from 'vitest';
import { RaceRoom, normalizeName, validateName, RANK_POINTS, MAX_SPEED, SLIP, BOOST, BUFF } from './index.js';
import type { GameEvent, Snapshot } from './index.js';

function runToEnd(room: RaceRoom) {
  let n = 0;
  while (!room.done && n++ < 200000) room.step();
  return n;
}

describe('names', () => {
  it('chuẩn hoá: bỏ dấu, không phân biệt hoa thường, gộp khoảng trắng', () => {
    expect(normalizeName('  Vịt   Xiêm ')).toBe('vit xiem');
    expect(normalizeName('ĐỖ Vịt')).toBe('do vit');
  });
  it('validate độ dài và ký tự', () => {
    expect(validateName('ab').ok).toBe(false);
    expect(validateName('a'.repeat(17)).ok).toBe(false);
    expect(validateName('x<script>').ok).toBe(false);
    expect(validateName('Vịt Thử')).toEqual({ ok: true, name: 'Vịt Thử' });
  });
});

describe('RaceRoom (authoritative)', () => {
  it('chạy đủ vòng đời WAITING→…→SETTLED và gọi onSettled đúng 1 lần', () => {
    let calls = 0;
    const room = new RaceRoom({ mode: 'solo', seed: 7, onSettled: () => calls++ });
    const pid = room.join('Tester', 'auto', { char: 'pilot', kart: 'yellow' })!;
    expect(pid).toBe(1);
    const seen = new Set<string>();
    while (!room.done) seen.add(room.step().state);
    expect([...seen]).toEqual(['WAITING', 'COUNTDOWN', 'RUNNING', 'FINISHED', 'SETTLED']);
    expect(calls).toBe(1);
    expect(room.settle()).toBe(false); // retry bị bỏ qua
    expect(calls).toBe(1);
  });
  it('kết quả: 6 người, thứ hạng 1..6, điểm theo bảng, tên không trùng', () => {
    const room = new RaceRoom({ mode: 'solo', seed: 11 });
    room.join('Tester', 'auto', { char: 'robot', kart: 'blue' });
    runToEnd(room);
    const r = room.result!;
    expect(r.order.map((o) => o.rank)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(r.order.map((o) => o.pts)).toEqual([...RANK_POINTS]);
    expect(new Set(r.order.map((o) => normalizeName(o.name))).size).toBe(6);
  });
  it('cùng seed → cùng chướng ngại vật (tái lập được)', () => {
    const a = new RaceRoom({ mode: 'solo', seed: 5 }), b = new RaceRoom({ mode: 'solo', seed: 5 });
    expect(a.obstacles).toEqual(b.obstacles);
  });
  it('không cho vào phòng sau khi khóa danh sách', () => {
    const room = new RaceRoom({ mode: 'solo', seed: 3 });
    room.join('A', 'auto', { char: 'chef', kart: 'red' });
    while (room.state === 'WAITING') room.step();
    expect(room.join('Late', 'human', { char: 'chef', kart: 'red' })).toBeNull();
  });
  it('đấu đội: 3 người mỗi đội, có đội thắng', () => {
    const room = new RaceRoom({ mode: 'team', seed: 9 });
    room.join('Tester', 'auto', { char: 'wizard', kart: 'green' });
    runToEnd(room);
    const r = room.result!;
    expect(r.order.filter((o) => o.team === 'A')).toHaveLength(3);
    expect(r.order.filter((o) => o.team === 'B')).toHaveLength(3);
    expect(['A', 'B']).toContain(r.winner);
  });
  it('server không tin client: input lane ngoài khoảng bị chặn', () => {
    const room = new RaceRoom({ mode: 'solo', seed: 2 });
    const pid = room.join('Tester', 'human', { char: 'pilot', kart: 'yellow' })!;
    while (room.state !== 'RUNNING') room.step();
    for (let i = 0; i < 40; i++) { room.input(pid, { k: 'lane', d: 1 }); for (let k = 0; k < 3; k++) room.step(); }
    const me = room.step().players.find((p) => p.id === pid)!;
    expect(me.x).toBeLessThanOrEqual(4);
  });
});

function playAuto(seed: number) {
  const room = new RaceRoom({ mode: 'solo', seed });
  const pid = room.join('Tester', 'auto', { char: 'pilot', kart: 'yellow' })!;
  const evs: GameEvent[] = [], snaps: Snapshot[] = [];
  while (!room.done) { const sn = room.step(); evs.push(...sn.ev); snaps.push(sn); }
  return { room, pid, evs, snaps };
}

describe('vật phẩm & trơn trượt', () => {
  it('vật phẩm tái lập theo seed và không đè lên chướng ngại cùng làn', () => {
    const a = new RaceRoom({ mode: 'solo', seed: 21 }), b = new RaceRoom({ mode: 'solo', seed: 21 });
    expect(a.pickups.length).toBeGreaterThan(10);
    expect(a.pickups).toEqual(b.pickups);
    for (const k of a.pickups) expect(a.obstacles.some((o) => o.lane === k.lane && Math.abs(o.s - k.s) < 50)).toBe(false);
    expect(new Set(a.pickups.map((k) => k.kind))).toEqual(new Set(['banana', 'corn']));
  });
  it('ăn chuối/bắp → tăng tốc vượt tốc độ tối đa thường', () => {
    let boostedOver = false, pickups = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const { evs, snaps, pid } = playAuto(seed);
      pickups += evs.filter((e) => e.k === 'pickup' && e.id === pid).length;
      if (snaps.some((sn) => sn.players.some((p) => p.id === pid && p.bo === 1 && p.v > MAX_SPEED * 1.1))) boostedOver = true;
    }
    expect(pickups).toBeGreaterThan(0);
    expect(boostedOver).toBe(true);
    expect(BOOST.corn.mult).toBeGreaterThan(BOOST.banana.mult);
  });
  it('mỗi vật phẩm chỉ ăn được một lần mỗi người', () => {
    const { evs, pid } = playAuto(7);
    const ids = evs.filter((e) => e.k === 'pickup' && e.id === pid).map((e) => (e as Extract<GameEvent, { k: 'pickup' }>).item);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('dẫm vỏ chuối/râu bắp → trượt (sl>0), mất điều khiển rồi hồi phục', () => {
    let slips = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { evs, snaps, pid } = playAuto(seed);
      const hits = evs.filter((e) => e.k === 'hit' && e.id === pid && (e.type === 'peel' || e.type === 'husk'));
      slips += hits.length;
      if (hits.length) {
        const mine = snaps.map((sn) => sn.players.find((p) => p.id === pid)!);
        const i = mine.findIndex((p) => p.sl > 0);
        expect(i).toBeGreaterThan(-1);
        expect(mine[i]!.sl).toBeLessThanOrEqual(1);
        expect(mine.filter((p) => p.sl > 0).length).toBeLessThanOrEqual(Math.ceil(SLIP.secs * 25) * hits.length + 2);
      }
    }
    expect(slips).toBeGreaterThan(0);
  });
  it('đang trượt thì input đổi làn bị bỏ qua', () => {
    const room = new RaceRoom({ mode: 'solo', seed: 4 });
    const pid = room.join('Tester', 'human', { char: 'pilot', kart: 'yellow' })!;
    while (room.state !== 'RUNNING') room.step();
    // ép trạng thái trượt thông qua truy cập nội bộ (chỉ dùng trong test)
    const p = (room as unknown as { players: { id: number; slip: number; lane: number; laneCd: number }[] }).players.find((q) => q.id === pid)!;
    p.slip = SLIP.secs; const lane0 = p.lane;
    room.input(pid, { k: 'lane', d: 1 });
    expect(p.lane).toBe(lane0);
  });

  it('nút buff đội: mỗi đợt chỉ 1 vịt nhận, yêu cầu đến sau bị bỏ qua', () => {
    const room = new RaceRoom({ mode: 'team', seed: 5 });
    const a = room.join('Aaa', 'human', { char: 'pilot', kart: 'yellow' })!;
    const b = room.join('Bbb', 'human', { char: 'robot', kart: 'blue' })!;
    let last: Snapshot = room.step(), dashes: GameEvent[] = [];
    while (last.state !== 'RUNNING') last = room.step();
    expect(last.bf).toBe(0); // chưa mở
    // chờ tới khi đợt mở, rồi cả hai cùng bấm trong 1 tick
    let n = 0;
    while (last.bf <= 0 && n++ < 400) last = room.step();
    expect(last.bf).toBeGreaterThan(0);
    room.input(a, { k: 'dash' }); room.input(b, { k: 'dash' });
    last = room.step(); dashes = last.ev.filter((e) => e.k === 'dash');
    expect(dashes).toHaveLength(1);
    expect((dashes[0] as { id: number }).id).toBe(a);
    expect(last.bf).toBe(0); // đợt đóng
    room.input(b, { k: 'dash' });
    expect(room.step().ev.filter((e) => e.k === 'dash')).toHaveLength(0);
    expect(BUFF.secs).toBeGreaterThan(0);
  });
  it('đấu đơn: nút buff không có tác dụng', () => {
    const room = new RaceRoom({ mode: 'solo', seed: 5 });
    const a = room.join('Aaa', 'human', { char: 'pilot', kart: 'yellow' })!;
    let last = room.step(); while (last.state !== 'RUNNING') last = room.step();
    room.input(a, { k: 'dash' }); expect(room.step().ev.some((e) => e.k === 'dash')).toBe(false);
  });
});
