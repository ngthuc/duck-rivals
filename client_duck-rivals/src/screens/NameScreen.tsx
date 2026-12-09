import { useEffect, useRef, useState } from 'react';
import { BOT_NAMES, NAME_MAX, normalizeName, validateName } from '@duck-rivals/lib-game-core';
import { useApp } from '../app/context';

const RESERVED = new Set(BOT_NAMES.map(normalizeName));
const SUGGEST = ['VịtChạyBàn', 'Quack Quack', 'MỏCam', 'VịtĐiên', 'CapDuck', 'LướtSóng'];
type St = { kind: 'idle' } | { kind: 'bad'; msg: string } | { kind: 'ok'; name: string };

/** Tên không trùng: kiểm tra định dạng + tên giữ chỗ ở client; server xác nhận cuối cùng khi vào phòng online / đồng bộ. */
export function NameScreen() {
  const { profile, updateProfile, go } = useApp();
  const [v, setV] = useState(profile.name ?? '');
  const [st, setSt] = useState<St>({ kind: 'idle' });
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => ref.current?.focus({ preventScroll: true }), 400); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!v.trim()) { setSt({ kind: 'idle' }); return; }
    const t = setTimeout(() => {
      const r = validateName(v);
      if (!r.ok) return setSt({ kind: 'bad', msg: r.reason === 'too_short' ? 'Tối thiểu 3 ký tự' : r.reason === 'too_long' ? `Tối đa ${NAME_MAX} ký tự` : 'Chỉ chữ, số, khoảng trắng, _ . -' });
      if (RESERVED.has(normalizeName(r.name))) return setSt({ kind: 'bad', msg: '❌ Tên đã có người dùng' });
      setSt({ kind: 'ok', name: r.name });
    }, 250);
    return () => clearTimeout(t);
  }, [v]);
  const submit = () => { if (st.kind !== 'ok') return; updateProfile({ name: st.name }); go('hub'); };
  return (
    <section className="scr framed">
      <div className="dots" />
      <div className="logo">🦆</div>
      <h1 className="t">Đặt tên vịt đua</h1>
      <p className="sub" style={{ marginTop: 6 }}>Mỗi vịt một cái tên riêng, không trùng với ai.</p>
      <div className="nmWrap">
        <input ref={ref} className={`nmIn ${st.kind === 'ok' ? 'ok' : st.kind === 'bad' ? 'bad' : ''}`} value={v} maxLength={NAME_MAX} placeholder="Nhập tên…" autoComplete="off" spellCheck={false}
          onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') submit(); }} />
        <span className="nmCnt">{v.length}/{NAME_MAX}</span>
      </div>
      <div className="nmSt" style={{ color: st.kind === 'ok' ? '#5af0a0' : '#ff8a98' }}>{st.kind === 'ok' ? '✅ Tên hợp lệ' : st.kind === 'bad' ? st.msg : ''}</div>
      <div className="sug">{SUGGEST.map((n) => <button key={n} onClick={() => setV(n)}>{n}</button>)}</div>
      <ul className="rules"><li>3–16 ký tự, không phân biệt hoa/thường và dấu</li><li>Thử gõ <b>Quackzilla</b> để xem lỗi trùng tên</li></ul>
      <div className="bottomBtns"><button className="btn" disabled={st.kind !== 'ok'} onClick={submit}>VÀO SẢNH</button></div>
    </section>
  );
}
