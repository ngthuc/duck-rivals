import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

/** Scale hiện tại của stage – dùng để quy đổi toạ độ kéo (drag) về pixel logic. */
export const stageScale = { k: 1 };

/** Stage logic cố định 402×874 (thiết kế mobile first) được co giãn vừa khít mọi màn hình. */
export function Stage({ children }: { children: ReactNode }) {
  const [k, setK] = useState(1);
  useEffect(() => {
    let lastW = 0, lastH = 0;
    const f = () => {
      const w = innerWidth, h = innerHeight;
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
      // Bàn phím ảo làm viewport thấp đi (cùng chiều rộng) → giữ nguyên tỉ lệ, không thu nhỏ giao diện.
      if (typing && w === lastW && h < lastH) return;
      lastW = w; lastH = h;
      const s = Math.min(w / 402, h / 874); stageScale.k = s; setK(s);
    };
    f(); addEventListener('resize', f); addEventListener('orientationchange', f);
    return () => { removeEventListener('resize', f); removeEventListener('orientationchange', f); };
  }, []);
  return <div className="viewport"><div className="stage" style={{ transform: `translate(-50%,-50%) scale(${k})` }}>{children}</div></div>;
}
