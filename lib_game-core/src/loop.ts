import { TPS } from './constants.js';

/** Vòng lặp bước cố định (fixed timestep) – dùng chung cho server thật và server giả lập trong trình duyệt. */
export function createFixedLoop(step: () => void, tps = TPS) {
  const dtMs = 1000 / tps;
  let timer: ReturnType<typeof setInterval> | undefined;
  let steps = 0;
  return {
    start() {
      if (timer) return;
      let last = performance.now();
      let acc = 0;
      timer = setInterval(() => {
        const n = performance.now();
        acc = Math.min(acc + (n - last), 250);
        last = n;
        while (acc >= dtMs) { acc -= dtMs; step(); steps++; }
      }, 8);
    },
    stop() { if (timer) clearInterval(timer); timer = undefined; },
    get steps() { return steps; },
  };
}
