import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

/** Scale hiện tại của stage – dùng để quy đổi toạ độ kéo (drag) về pixel logic. */
export const stageScale = { k: 1 };

/** Stage logic cố định 402×874 (thiết kế mobile first) được co giãn vừa khít mọi màn hình. */
export function Stage({ children }: { children: ReactNode }) {
  const [k, setK] = useState(1);
  useEffect(() => {
    const f = () => {
      const vw = window.visualViewport?.width ?? innerWidth, vh = window.visualViewport?.height ?? innerHeight;
      const s = Math.min(vw / 402, vh / 874); stageScale.k = s; setK(s);
    };
    f(); addEventListener('resize', f); window.visualViewport?.addEventListener('resize', f);
    return () => { removeEventListener('resize', f); window.visualViewport?.removeEventListener('resize', f); };
  }, []);
  return <div className="viewport"><div className="stage" style={{ transform: `translate(-50%,-50%) scale(${k})` }}>{children}</div></div>;
}
