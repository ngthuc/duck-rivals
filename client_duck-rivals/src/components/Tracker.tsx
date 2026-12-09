import type { RoomState } from '@duck-rivals/lib-game-core';
const STATES: RoomState[] = ['WAITING', 'COUNTDOWN', 'RUNNING', 'FINISHED', 'SETTLED'];
export function Tracker({ state, className = '' }: { state: RoomState; className?: string }) {
  const i = STATES.indexOf(state);
  return <div className={`trk ${className}`}>{STATES.map((s, j) => <i key={s} className={j < i ? 'done' : j === i ? 'act' : ''}>{s}</i>)}</div>;
}
