import { useEffect, useRef, useState } from "react";

type Props = { title: string; detail: string; action: string; confirm: () => Promise<void>; close: () => void };

export function ConfirmDialog({ title, detail, action, confirm, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const locked = useRef(false);
  const [status, setStatus] = useState<"idle" | "holding" | "busy">("idle");
  const [error, setError] = useState("");
  function cancelHold() {
    window.clearTimeout(timer.current);
    if (!locked.current) setStatus("idle");
  }
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    window.addEventListener("blur", cancelHold);
    document.addEventListener("visibilitychange", cancelHold);
    return () => {
      window.removeEventListener("blur", cancelHold);
      document.removeEventListener("visibilitychange", cancelHold);
      window.clearTimeout(timer.current);
      element?.close();
    };
  }, []);
  async function submit() {
    if (locked.current) return;
    locked.current = true;
    setStatus("busy");
    setError("");
    try {
      await confirm();
      close();
    } catch (reason) {
      locked.current = false;
      setStatus("idle");
      setError(reason instanceof Error ? reason.message : "Could not save changes.");
    }
  }
  const busy = status === "busy";
  return <dialog ref={dialog} className="review-dialog" aria-labelledby="confirmation-title"
    onCancel={e => { e.preventDefault(); cancelHold(); if (!busy) close(); }}>
    <h2 id="confirmation-title">{title}</h2><p>{detail}</p>
    {error && <p role="alert" className="field-error">{error}</p>}
    <div className="confirm-actions">
      <button autoFocus className="button button-secondary" disabled={busy} onClick={close}>Cancel</button>
      <button className="hold-action" data-holding={status === "holding"} disabled={busy}
        onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary) return;
          cancelHold();
          setStatus("holding");
          timer.current = window.setTimeout(submit, 800);
        }}
        onPointerUp={cancelHold} onPointerLeave={cancelHold} onPointerCancel={cancelHold} onBlur={cancelHold}
        onClick={event => { if (event.detail === 0) void submit(); }}>
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="8" fill="none" pathLength="100" stroke="currentColor" strokeWidth="2" />
        </svg>
        {busy ? "Saving…" : "Hold to " + action}
      </button>
    </div>
    <button className="text-button" disabled={busy} onClick={submit}>Confirm without holding</button>
  </dialog>;
}
