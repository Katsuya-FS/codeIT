import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Award, Check, LockKeyhole, PencilLine, X } from "lucide-react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";
import { LanguageSelect } from "../components/LanguageSelect";
import { useDashboard } from "../dashboard/useDashboard";
import { badgeCatalog } from "../learning/achievements";
import { tracks } from "../learningPath";

const limit = 3;
const collection = tracks.flatMap(track => badgeCatalog.map(badge => ({
  ...badge, track, id: track.slug + ":" + badge.key,
})));
type Badge = typeof collection[number];

function selectedBadges(ids: string[]) {
  return ids.map(id => collection.find(badge => badge.id === id)).filter(badge => !!badge);
}

function Medal({ badge }: { badge: Badge }) {
  return <span className="profile-medal" aria-hidden="true">
    <badge.icon size={23} />
    <img src={badge.track.logo} alt="" width={21} height={21} />
  </span>;
}

export function FeaturedBadges({ featured, earned, notify }: {
  featured: string[]; earned?: string[]; notify: (message: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const selected = selectedBadges(featured);
  if (!earned && !selected.length) return null;
  return <section className="featured-badges" aria-label="Featured badges">
    <div className="title-heading">
      <h2>Featured badges</h2>
      {earned && <button className="change-title" aria-haspopup="dialog" onClick={() => setEditing(true)}>
        <PencilLine size={14}/>Edit badges
      </button>}
    </div>
    {selected.length ? <ul className="badge-showcase">
      {selected.map(badge => <li key={badge.id}>
        <Medal badge={badge} />
        <div><small>{badge.track.name}</small><strong>{badge.name}</strong><span>{badge.achievement}</span></div>
      </li>)}
    </ul> : <div className="badges-empty"><Award size={24}/>
      {earned?.length ? <span>You’ve earned {earned.length} of {collection.length} badges. Choose up to three to show here.</span> :
        <span>Complete a built-in lesson or challenge to earn your first badge. <Link to="/learning-paths">Explore learning paths</Link></span>}
    </div>}
    {editing && earned && <BadgeEditor initial={featured} earned={earned} close={() => setEditing(false)}
      saved={() => { setEditing(false); notify("Featured badges saved."); }} />}
  </section>;
}

function BadgeEditor({ initial, earned, close, saved }: {
  initial: string[]; earned: string[]; close: () => void; saved: () => void;
}) {
  const { profile } = useDashboard();
  const dialog = useRef<HTMLDialogElement>(null);
  const preview = useRef<HTMLOListElement>(null);
  const [selection, setSelection] = useState(initial);
  const [language, setLanguage] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selected = selectedBadges(selection);
  const changed = selection.length !== initial.length || selection.some((id, i) => initial[i] !== id);
  const visible = collection.filter(badge => language === "all" || badge.track.slug === language);
  const positions = useRef(new Map<string, DOMRect>());

  useEffect(() => {
    const node = dialog.current!;
    const opener = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  function change(next: string[]) {
    if (busy) return;
    positions.current.clear();
    preview.current?.querySelectorAll("li").forEach(node => {
      positions.current.set(node.dataset.badge!, node.getBoundingClientRect());
    });
    setSelection(next);
    setError("");
  }
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    preview.current?.querySelectorAll("li").forEach(node => {
      const old = positions.current.get(node.dataset.badge!);
      if (!old) return;
      const rect = node.getBoundingClientRect();
      node.animate?.([{ transform: `translate(${old.x - rect.x}px, ${old.y - rect.y}px)` }, { transform: "none" }],
        { duration: 220, easing: "ease-out" });
    });
  }, [selection]);

  function toggle(id: string) {
    if (selection.includes(id)) change(selection.filter(item => item !== id));
    else if (selection.length < limit && earned.includes(id)) change([...selection, id]);
  }
  function move(index: number, to: number) {
    const next = [...selection];
    [next[index], next[to]] = [next[to], next[index]];
    change(next);
  }
  async function save() {
    if (!changed || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch("/me/badges", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ badgeIds: selection }),
      });
      if (!response.ok) throw Error();
      const updated: { featuredBadgeIds: string[]; earnedBadgeIds: string[] } = await response.json();
      profile.update(current => ({ ...current, ...updated }));
      saved();
    } catch {
      setError("Couldn’t save your badges. Your selection is still here. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return <dialog ref={dialog} className="shell-dialog badge-editor" aria-labelledby="badge-heading" aria-busy={busy}
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <div className="title-heading">
      <h2 id="badge-heading">Edit featured badges</h2>
      <button className="shell-icon" aria-label="Close badge editor" disabled={busy} onClick={close}><X /></button>
    </div>
    <div className="badge-scroll">
      <div className="title-heading">
        <strong aria-live="polite">Profile preview · {selected.length} of {limit}</strong>
        <button className="change-title" disabled={busy || !selection.length} onClick={() => change([])}>Clear all</button>
      </div>
      {selected.length ? <ol className="badge-preview" ref={preview}>
        {selected.map((badge, i) => {
          const name = badge.track.name + " " + badge.name;
          return <li key={badge.id} data-badge={badge.id}>
            <Medal badge={badge}/>
            <div><small>{badge.track.name}</small><strong>{badge.name}</strong></div>
            <div className="badge-order">
              <button aria-label={"Move " + name + " earlier"} disabled={busy || i === 0} onClick={() => move(i, i-1)}><ArrowLeft size={16}/></button>
              <button aria-label={"Move " + name + " later"} disabled={busy || i === selected.length-1} onClick={() => move(i, i+1)}><ArrowRight size={16}/></button>
              <button aria-label={"Remove " + name} disabled={busy} onClick={() => toggle(badge.id)}><X size={16}/></button>
            </div>
          </li>;
        })}
      </ol> : <div className="badges-empty"><Award size={23}/>No badges featured. Choose up to three below.</div>}
      <p className="badge-visibility">Anyone signed in can see your featured badges on your profile.</p>
      <div className="learning-filters">
        <strong>Collection · {earned.length} of {collection.length} earned</strong>
        <LanguageSelect value={language} filter onChange={setLanguage} />
      </div>
      <ul className="badge-options">
        {visible.map(badge => {
          const locked = !earned.includes(badge.id);
          const active = selection.includes(badge.id);
          return <li key={badge.id}>
            <button disabled={busy || locked || (!active && selected.length === limit)}
              data-locked={locked} aria-pressed={active} onClick={() => toggle(badge.id)}>
              <Medal badge={badge}/>
              <span><small>{badge.track.name}</small><strong>{badge.name}</strong><span>{badge.goal}</span></span>
              {locked ? <LockKeyhole aria-label="Locked" size={15}/> : active ? <Check aria-label="Featured" size={18}/> : null}
            </button>
          </li>;
        })}
      </ul>
    </div>
    <div className="badge-footer">
      {error && <p role="alert" className="profile-error">{error}</p>}
      <div className="identity-actions">
        <small role="status">{selection.length === limit ? "Remove one to feature another." : selection.length + " of " + limit + " selected"}</small>
        <button className="identity-button" disabled={busy} onClick={close}>Cancel</button>
        <button className="button button-primary" disabled={busy || !changed} onClick={save}>{busy ? "Saving…" : "Save badges"}</button>
      </div>
    </div>
  </dialog>;
}
