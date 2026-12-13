import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export function SwipeRow({ to, name, children }: { to?: string; name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  if (!to) return <>{children}</>;
  return <div className="swipe-row" data-open={open}
    onTouchStart={event => {
      const touch = event.touches[0];
      start.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
      swiped.current = false;
    }}
    onTouchCancel={() => { start.current = null; }}
    onTouchEnd={event => {
      if (!start.current || !event.changedTouches.length) return;
      const dx = event.changedTouches[0].clientX - start.current.x;
      const dy = event.changedTouches[0].clientY - start.current.y;
      start.current = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) {
        if (event.cancelable) event.preventDefault();
        swiped.current = true;
        setOpen(dx < 0);
      }
    }} onClickCapture={event => {
      if (swiped.current && event.detail > 0) { event.preventDefault(); swiped.current = false; }
    }} onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
    {open && <Link className="swipe-action" aria-label={"Open " + name} to={to}>Open <ArrowRight size={16} /></Link>}
    <div className="swipe-content">{children}</div>
  </div>;
}
