import { useEffect, useRef, useState } from "react";
import { Check, LockKeyhole, X } from "lucide-react";
import { apiFetch } from "../api";
import { useDashboard } from "../dashboard/useDashboard";
import { levelTitles, titleById, type TitleState } from "../levelTitles";
import { TitleBadge } from "./TitleBadge";

export function TitleSelector({ close, saved }: { close: () => void; saved: (message: string) => void }) {
  const { profile } = useDashboard();
  const dialog = useRef<HTMLDialogElement>(null);
  const titles = profile.data?.titles;
  const [choice, choose] = useState<string | null | undefined>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const original = titles?.automatic ? null : titles?.activeTitleId;
  const selection = choice === undefined ? original : choice;
  const preview = selection ?? titles?.earnedTitleIds.at(-1);

  useEffect(() => {
    const node = dialog.current!;
    const origin = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (document.activeElement !== document.body) return;
      const target = origin instanceof HTMLElement && origin !== document.body && origin.isConnected
        ? origin : document.querySelector<HTMLElement>(".shell-account");
      target?.focus({ preventScroll: true });
    };
  }, []);

  async function save() {
    if (busy || selection === original) return;
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch("/me/title", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titleId: selection }),
      });
      if (!response.ok) throw Error();
      const next: TitleState = await response.json();
      profile.update(current => ({ ...current, titles: next,
        summary: current.summary && { ...current.summary, activeTitleId: next.activeTitleId } }));
      saved(titleById(next.activeTitleId).name + (next.automatic ? " equipped automatically" : " equipped"));
    } catch {
      setError("Your title couldn’t be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <dialog className="shell-dialog title-selector" ref={dialog} aria-labelledby="title-heading"
    aria-busy={busy}
    onClick={event => {
      if (busy || event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    }}
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <div className="title-heading">
      <h2 id="title-heading">Change title</h2>
      <button className="shell-icon" disabled={busy} aria-label="Close title picker" onClick={close}><X /></button>
    </div>
    {titles && preview ? <>
      <div className="title-preview" aria-live="polite">
        <span>Profile preview</span><TitleBadge id={preview} />
      </div>
      <fieldset disabled={busy}>
        <legend>{titles.earnedTitleIds.length} of {levelTitles.length} titles earned</legend>
        {levelTitles.map(title => {
          const locked = !titles.earnedTitleIds.includes(title.id);
          const equipped = title.id === titles.activeTitleId;
          return <label key={title.id} data-title={title.id} data-locked={locked} className="title-option">
            <input type="radio" name="title" disabled={locked} value={title.id} checked={preview === title.id}
              onClick={() => choose(title.id)} onChange={() => choose(title.id)} />
            <title.icon aria-hidden="true" />
            <span>{title.name}<small>{locked ? "Unlocks at level " : "Level "}{title.level}</small></span>
            {locked ? <LockKeyhole size={16} aria-label="Locked" /> :
              equipped && <small className="equipped"><Check size={14} />Equipped</small>}
          </label>;
        })}
        <label className="title-auto"><input type="checkbox" checked={selection === null}
          onChange={event => choose(event.target.checked ? null : preview)} />Automatically equip newest title</label>
      </fieldset>
      {error && <p role="alert" className="profile-error">{error}</p>}
      <div className="identity-actions">
        <button className="identity-button" disabled={busy} onClick={close}>Cancel</button>
        <button className="button button-primary" onClick={save} disabled={busy || selection === original}>
          {busy ? "Saving…" : selection === original ? "Equipped" : selection === null ? "Enable automatic" : "Equip title"}
        </button>
      </div>
    </> : profile.error || profile.data ? <p role="alert">Titles unavailable. <button className="text-button" onClick={profile.retry}>Retry</button></p>
      : <p role="status">Loading titles…</p>}
  </dialog>;
}
