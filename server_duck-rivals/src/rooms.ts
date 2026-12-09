import { createFixedLoop, RaceRoom } from '@duck-rivals/lib-game-core';
import type { Cosmetics, InputMsg, Mode, ServerMsg, Snapshot } from '@duck-rivals/lib-game-core';
import type { Store } from './store.js';

type Send = (m: ServerMsg) => void;
interface Hosted { room: RaceRoom; clients: Map<number, Send>; stop: () => void }

/** Quản lý phòng: ghép người chơi vào phòng đang WAITING cùng mode, mỗi phòng một game loop riêng. */
export class RoomManager {
  private rooms = new Map<string, Hosted>();
  constructor(private store: Store, private botFillDelay = 4) {}

  get roomCount() { return this.rooms.size; }

  join(mode: Mode, name: string, cfg: Cosmetics, send: Send): { roomId: string; pid: number } | null {
    let h = [...this.rooms.values()].find((x) => x.room.mode === mode && x.room.isOpen);
    if (!h) h = this.create(mode);
    const pid = h.room.join(name, 'human', cfg);
    if (pid === null) return null;
    h.clients.set(pid, send);
    send({ t: 'joined', pid, obstacles: h.room.obstacles, pickups: h.room.pickups });
    return { roomId: h.room.id, pid };
  }

  input(roomId: string, pid: number, m: InputMsg) { this.rooms.get(roomId)?.room.input(pid, m); }

  leave(roomId: string, pid: number) {
    const h = this.rooms.get(roomId);
    if (!h) return;
    h.clients.delete(pid);
    h.room.leave(pid);
    if (h.room.humanCount === 0 && h.room.state === 'WAITING') this.close(roomId);
  }

  private create(mode: Mode): Hosted {
    const room = new RaceRoom({ mode, botFillDelay: this.botFillDelay, onSettled: (r) => this.store.recordRace(r) });
    const h: Hosted = { room, clients: new Map(), stop: () => {} };
    let doneTicks = 0;
    const loop = createFixedLoop(() => {
      const snap: Snapshot = room.step();
      const msg: ServerMsg = { t: 'snap', s: snap };
      for (const send of h.clients.values()) send(msg);
      if (room.done && ++doneTicks > 10) this.close(room.id); // chừa vài snapshot SETTLED cho client rồi dọn phòng
    });
    h.stop = () => loop.stop();
    this.rooms.set(room.id, h);
    loop.start();
    return h;
  }
  private close(id: string) { this.rooms.get(id)?.stop(); this.rooms.delete(id); }
  closeAll() { for (const id of [...this.rooms.keys()]) this.close(id); }
}
