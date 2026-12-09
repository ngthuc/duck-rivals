import { useCallback, useEffect, useRef, useState } from 'react';
import type { Mode } from '@duck-rivals/lib-game-core';
import { AppCtx } from './app/context';
import type { AppApi, Screen } from './app/context';
import { Badge } from './components/Badge';
import { Stage } from './components/Stage';
import { connectivity, markLost, ping } from './net/connectivity';
import { SessionError, startLocalSession, startWsSession } from './net/session';
import type { Session, SettledInfo } from './net/session';
import { syncNow } from './net/sync';
import { db } from './storage/db';
import { loadProfile, saveMatch, saveProfile } from './storage/repo';
import type { Profile } from './storage/repo';
import { About, Board, Garage, Hub, Lobby, NameScreen, Race, Result, Settings, Splash } from './screens';

export function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<Screen>('splash');
  const [session, setSession] = useState<Session | null>(null);
  const [last, setLast] = useState<SettledInfo | null>(null);
  const [nameConflict, setNameConflict] = useState(false);
  const profRef = useRef<Profile | null>(null);
  const sessRef = useRef<Session | null>(null);

  // Khởi động: nạp hồ sơ từ IndexedDB và ping server (case 1/3 của ping).
  useEffect(() => {
    void loadProfile().then((p) => { profRef.current = p; setProfile(p); });
    void ping('startup');
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    const next = { ...profRef.current!, ...patch };
    profRef.current = next; setProfile(next); void saveProfile(next);
  }, []);

  const closeSession = useCallback(() => { sessRef.current?.close(); sessRef.current = null; setSession(null); }, []);

  const onSettled = useCallback(async (info: SettledInfo) => {
    setLast(info);
    const p = profRef.current!;
    await saveMatch(info.result, info.roster, info.pid, info.kind === 'ws' ? 'server' : 'local');
    // Ping case 2/3: đồng bộ dữ liệu sau mỗi trận.
    if (p.name) {
      const r = await syncNow(p.sid, p.name, 'sync');
      if (r.status === 'name_taken') setNameConflict(true);
    }
  }, []);

  const startMatch = useCallback(async (mode: Mode) => {
    const p = profRef.current!;
    if (!p.name) { setScreen('name'); return; }
    closeSession();
    let s: Session | null = null;
    if (connectivity.get().mode === 'online') {
      try { s = await startWsSession(mode, p.name, p.sid, p.cfg, onSettled); }
      catch (e) {
        if (e instanceof SessionError && e.code === 'name_taken') setNameConflict(true);
        else markLost('match');
      }
    }
    s ??= startLocalSession(mode, p.name, p.cfg, onSettled);
    sessRef.current = s; setSession(s); setScreen('lobby');
  }, [closeSession, onSettled]);

  const leaveMatch = useCallback(() => { closeSession(); setScreen('hub'); }, [closeSession]);

  const resetData = useCallback(async () => {
    closeSession(); await db.clearAll(); const p = await loadProfile(); profRef.current = p; setProfile(p); setLast(null); setNameConflict(false); setScreen('name');
  }, [closeSession]);

  if (!profile) return <Stage><div className="scr" /></Stage>;
  const api: AppApi = { screen, go: setScreen, profile, updateProfile, session, startMatch, leaveMatch, last, nameConflict, setNameConflict, resetData };
  return (
    <AppCtx.Provider value={api}>
      <Stage>
        {screen === 'splash' && <Splash />}
        {screen === 'name' && <NameScreen />}
        {screen === 'hub' && <Hub />}
        {screen === 'garage' && <Garage />}
        {screen === 'lobby' && <Lobby />}
        {screen === 'race' && <Race />}
        {screen === 'result' && <Result />}
        {screen === 'board' && <Board />}
        {screen === 'settings' && <Settings />}
        {screen === 'about' && <About />}
        <Badge />
      </Stage>
    </AppCtx.Provider>
  );
}
