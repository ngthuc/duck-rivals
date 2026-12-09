import type { CharId, KartId } from '@duck-rivals/lib-game-core';

export interface CharDef { name: string; em: string; hat: 'pilot' | 'robot' | 'wizard' | 'chef'; hc: string; hc2: string; ac: string; body: string; body2: string }
export interface KartDef { c: string; main: string; dark: string; seat: string; stripe: string }

export const CHARS: Record<CharId, CharDef> = {
  pilot: { name: 'Phi công Gió', em: '🧑‍✈️', hat: 'pilot', hc: '#8a5a34', hc2: '#5a3a20', ac: '#9fe3ff', body: '#8a5a34', body2: '#6e4626' },
  robot: { name: 'Robo-Quack', em: '🤖', hat: 'robot', hc: '#7d8aa3', hc2: '#566179', ac: '#35e6ff', body: '#46557a', body2: '#37456a' },
  wizard: { name: 'Phù thủy Vịt', em: '🧙', hat: 'wizard', hc: '#7a35c8', hc2: '#4b1f8c', ac: '#ffd24a', body: '#9a2f55', body2: '#7a2244' },
  chef: { name: 'Bếp trưởng Mỏ', em: '👨‍🍳', hat: 'chef', hc: '#ffffff', hc2: '#e6e6e6', ac: '#ddd', body: '#f4f4f4', body2: '#dcdcdc' },
};
export const KARTS: Record<KartId, KartDef> = {
  yellow: { c: '#f6b81c', main: '#f6b81c', dark: '#b9780b', seat: '#3c2a1a', stripe: '#fff3b0' },
  blue: { c: '#3b7bff', main: '#3b7bff', dark: '#1f4bb8', seat: '#1b2a55', stripe: '#bfe0ff' },
  red: { c: '#ef4056', main: '#ef4056', dark: '#a5182b', seat: '#3a1620', stripe: '#ffd0d6' },
  purple: { c: '#9a5cf2', main: '#9a5cf2', dark: '#5e2bb0', seat: '#2a1b4d', stripe: '#e3d1ff' },
  green: { c: '#2fc47a', main: '#2fc47a', dark: '#177a4b', seat: '#14352a', stripe: '#c8ffe6' },
};
