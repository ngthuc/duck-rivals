import { useEffect, useState } from 'react';
import { validateName } from '@duck-rivals/lib-game-core';
import { useApp } from '../app/context';
import { syncNow } from '../net/sync';
import { myTotals, unsyncedFor } from '../storage/repo';

export function Settings() {
  const { profile, updateProfile, go, nameConflict, setNameConflict, resetData } = useApp();
  const [pending, setPending] = useState(0);
  const [totals, setTotals] = useState({ pts: 0, races: 0 });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [name, setName] = useState(profile.name ?? '');
  const [confirm, setConfirm] = useState(false);
  const refresh = () => { if (profile.name) { void unsyncedFor(profile.name).then((r) => setPending(r.length)); void myTotals(profile.name).then(setTotals); } };
  useEffect(refresh, [profile.name]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ping case 3/3: đồng bộ thủ công.
  const sync = async () => {
    if (!profile.name || busy) return;
    setBusy(true); setMsg('Đang đồng bộ…');
    const r = await syncNow(profile.sid, profile.name, 'manual');
    setBusy(false); refresh();
    if (r.status === 'ok') { setNameConflict(false); setMsg(`✅ Đã đồng bộ ${r.accepted} trận`); }
    else if (r.status === 'nothing') setMsg('✅ Không có gì cần đồng bộ');
    else if (r.status === 'name_taken') { setNameConflict(true); setMsg('❌ Tên này đã có người dùng trên máy chủ. Hãy đổi tên rồi đồng bộ lại.'); }
    else setMsg('Không kết nối được máy chủ. Dữ liệu vẫn được lưu trên thiết bị.');
  };
  const rename = () => {
    const v = validateName(name); if (!v.ok) return setMsg('Tên không hợp lệ (3–16 ký tự, chữ/số/khoảng trắng/_ . -)');
    updateProfile({ name: v.name }); setNameConflict(false); setMsg('✅ Đã đổi tên');
  };
  return (
    <section className="scr framed">
      <div className="dots" />
      <button className="back" onClick={() => go('hub')}>‹</button>
      <h1 className="t" style={{ fontSize: 26 }}>Cài đặt</h1>
      <div className="scroll">
        <div className="card">
          <h3>Hồ sơ</h3>
          <div className="kv"><span>Tên</span><b>{profile.name}</b></div>
          <div className="kv"><span>Điểm · số trận</span><b>{totals.pts} · {totals.races}</b></div>
          <div style={{ marginTop: 10 }} className="row"><input className="txtIn" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /><button className="btn ghost" style={{ width: 'auto', padding: '8px 14px' }} onClick={rename}>Đổi tên</button></div>
          {nameConflict && <div className="msg" style={{ color: '#ff8a98' }}>Tên hiện tại đã có người dùng trên máy chủ.</div>}
        </div>
        <div className="card">
          <h3>Đồng bộ dữ liệu</h3>
          <div className="kv"><span>Trận chờ đồng bộ</span><b>{pending}</b></div>
          <button className="btn" style={{ marginTop: 10, fontSize: 17, padding: 10 }} disabled={busy} onClick={() => void sync()}>🔄 Đồng bộ ngay</button>
          <div className="msg">{msg}</div>
        </div>
        <div className="card">
          <h3>Khác</h3>
          <button className="btn ghost" onClick={() => go('about')}>ℹ️ Giới thiệu (About)</button>
          <button className="btn ghost" style={{ marginTop: 8, color: confirm ? '#ff8a98' : undefined }} onClick={() => { if (!confirm) { setConfirm(true); setTimeout(() => setConfirm(false), 4000); } else void resetData(); }}>{confirm ? '⚠️ Bấm lần nữa để xoá toàn bộ dữ liệu' : '🗑️ Xoá dữ liệu trên thiết bị'}</button>
        </div>
      </div>
    </section>
  );
}
