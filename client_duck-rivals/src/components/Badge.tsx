import { connectivity } from '../net/connectivity';
import { useStore } from '../hooks/useStore';

/** Badge vàng (mất kết nối) / xanh lá (đã kết nối lại), tự biến mất sau 5s (logic ở connectivity.ts). */
export function Badge() {
  const { badge } = useStore(connectivity);
  if (!badge) return null;
  return badge.kind === 'lost'
    ? <div key={badge.id} className="badge lost">⚠️ Mất kết nối máy chủ</div>
    : <div key={badge.id} className="badge back">✅ Đã kết nối lại</div>;
}
