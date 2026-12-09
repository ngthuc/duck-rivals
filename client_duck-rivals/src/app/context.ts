import { createContext, useContext } from 'react';
import type { Mode } from '@duck-rivals/lib-game-core';
import type { Session, SettledInfo } from '../net/session';
import type { Profile } from '../storage/repo';

export type Screen = 'splash' | 'name' | 'hub' | 'garage' | 'lobby' | 'race' | 'result' | 'board' | 'settings' | 'about';

export interface AppApi {
  screen: Screen;
  go: (s: Screen) => void;
  profile: Profile;
  updateProfile: (p: Partial<Profile>) => void;
  session: Session | null;
  startMatch: (mode: Mode) => Promise<void>;
  leaveMatch: () => void;
  last: SettledInfo | null;
  /** Tên bị trùng khi lên server (phát hiện lúc vào phòng online hoặc lúc đồng bộ). */
  nameConflict: boolean;
  setNameConflict: (v: boolean) => void;
  resetData: () => Promise<void>;
}
export const AppCtx = createContext<AppApi>(null as unknown as AppApi);
export const useApp = () => useContext(AppCtx);
