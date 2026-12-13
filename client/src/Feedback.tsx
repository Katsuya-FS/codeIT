import { useEffect, useRef, useState, type ReactNode } from "react";
import { Inbox, Layers, X } from "lucide-react";

export function Skeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return <div className="loading-shape" role="status"><span className="sr-only">{label}</span>
    {Array.from({ length: rows }, (_, i) => <i aria-hidden="true" key={i} />)}
  </div>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty-feedback"><Inbox size={21} aria-hidden="true" /><span>{children}</span></div>;
}

export function Checkpoints({ steps, label }: { steps: boolean[]; label: string }) {
  if (!steps.length) return null;
  return <div className="checkpoints">
    <small>{steps.filter(Boolean).length} of {steps.length} {label}</small>
    <div aria-hidden="true">{steps.map((done, index) => <i key={index} data-done={done} />)}</div>
  </div>;
}

export function ReviewSelection({ titles, clear }: { titles: string[]; clear: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  if (!titles.length) return null;
  return <><div className="selection-bar" role="toolbar" aria-label="Selected lessons">
    <span className="selected-stack" aria-hidden="true">{titles.slice(0, 3).map((title, index) =>
      <i key={index} title={title} style={{ transform: `translate(${index * 3}px, ${-index * 2}px)` }}><Layers size={13} /></i>
    )}</span><strong>{titles.length} selected</strong>
    <button onClick={() => dialog.current?.showModal()}>Review</button>
    <button aria-label="Clear selection" onClick={clear}><X size={16} /></button>
  </div><dialog className="review-dialog" ref={dialog} aria-label="Selected lessons">
    <h2>Selected lessons</h2><ol>{titles.map((title, i) => <li key={i}>{title}</li>)}</ol>
    <button className="button button-secondary" onClick={() => dialog.current?.close()}>Close</button>
  </dialog></>;
}

export function UnpublishDialog({ title, cancel, confirm }: {
  title: string; cancel: () => void; confirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [holding, setHolding] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { window.clearTimeout(timer.current); element?.close(); };
  }, []);
  function release() {
    window.clearTimeout(timer.current);
    setHolding(false);
  }
  return <dialog ref={dialog} className="review-dialog" onCancel={cancel} aria-labelledby="unpublish-title">
    <h2 id="unpublish-title">Unpublish {title}?</h2>
    <p>Students will lose access to this lesson. Their completion records will be kept.</p>
    <div className="confirm-actions">
      <button autoFocus className="button button-secondary" onClick={cancel}>Cancel</button>
      <button className="hold-action" data-holding={holding} onPointerDown={event => {
        if (event.button !== 0 || !event.isPrimary) return;
        release();
        setHolding(true);
        timer.current = window.setTimeout(confirm, 800);
      }} onPointerUp={release} onPointerLeave={release} onPointerCancel={release} onBlur={release}
        onClick={event => { if (event.detail === 0) confirm(); }}>Hold to unpublish</button>
    </div><button className="text-button" onClick={confirm}>Confirm without holding</button>
  </dialog>;
}
