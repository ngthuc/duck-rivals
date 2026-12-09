import { describe, expect, it } from 'vitest';
import { RaceRoom, normalizeName, validateName, RANK_POINTS } from './index.js';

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
