import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export function SwipeRow({ to, name, children, onDismiss }: {
  to?: string; name: string; children: ReactNode; onDismiss?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; time: number } | null>(null);
  const swiped = useRef(false);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (!row.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [open]);
  if (!to) return <>{children}</>;
  function reset() {
    start.current = null;
    row.current?.removeAttribute("data-dragging");
    row.current?.style.removeProperty("--offset");
  }
  return <div className="swipe-row" ref={row} data-open={open}
    onTouchStart={event => {
      const touch = event.touches[0];
      swiped.current = false;
      if (event.touches.length !== 1 || touch.clientX < 24 || touch.clientX > innerWidth - 24) return reset();
      start.current = { x: touch.clientX, y: touch.clientY, time: event.timeStamp };
    }}
    onTouchMove={event => {
      if (!start.current) return;
      const dx = event.touches[0].clientX - start.current.x;
      const dy = event.touches[0].clientY - start.current.y;
      if (Math.abs(dy) > Math.abs(dx)) return reset();
      if (Math.abs(dx) < 12) return;
      event.currentTarget.dataset.dragging = "true";
      const distance = Math.max(0, Math.min(88, (open ? 88 : 0) - dx));
      event.currentTarget.style.setProperty("--offset", distance + "px");
    }}
    onTouchCancel={reset}
    onTouchEnd={event => {
      if (!start.current) return;
      const dx = event.changedTouches[0].clientX - start.current.x;
      const dy = event.changedTouches[0].clientY - start.current.y;
      const speed = Math.abs(dx) / Math.max(1, event.timeStamp - start.current.time);
      if ((Math.abs(dx) >= 48 || (Math.abs(dx) >= 20 && speed > .55)) && Math.abs(dx) > 2 * Math.abs(dy)) {
        swiped.current = true;
        setOpen(dx < 0);
      }
      reset();
    }}
    onClickCapture={event => {
      if (swiped.current && event.detail > 0) { event.preventDefault(); event.stopPropagation(); swiped.current = false; }
    }} onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
    {onDismiss ? <button className="swipe-action" aria-hidden={!open} tabIndex={open ? 0 : -1} onClick={onDismiss}>Dismiss</button> :
      <Link className="swipe-action" aria-hidden={!open} tabIndex={open ? 0 : -1} aria-label={"Open " + name} to={to}>Open <ArrowRight size={16} /></Link>}
    <div className="swipe-content">{children}</div>
  </div>;
}
