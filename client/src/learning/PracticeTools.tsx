import { useEffect, useRef, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Flag, Lightbulb, Play, Send, Square, X } from "lucide-react";
import type { ChallengeProgress } from "../learningPath";

export function SidePanel({ open, side, name, close, children }: {
  open: boolean; side: "left" | "right"; name: string; close: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!open || !node) return;
    const opener = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true});
    };
  }, [open]);
  return <dialog className="practice-drawer" ref={ref} aria-label={name} data-side={side}
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === ref.current) close(); }}>
    <div className="drawer-surface">
      <button className="shell-icon close-practice" onClick={close} aria-label={"Close " + name}><X/></button>
      {children}
    </div>
  </dialog>;
}

export function ChallengeNavigator({ tasks, active, choose }: {
  tasks: ChallengeProgress[]; active: string; choose: (id: string) => void;
}) {
  const list = useRef<HTMLElement>(null);
  const completed = tasks.filter(task => task.completed).length;
  useEffect(() => {
    const node = list.current;
    const item = node?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!node || !item) return;
    const chapter = item.closest("details");
    if (chapter) chapter.open = true;
    const offset = item.getBoundingClientRect().top - node.getBoundingClientRect().top;
    if (offset < 0 || offset + item.clientHeight > node.clientHeight) node.scrollTop += offset - node.clientHeight/2;
  }, [active]);
  return <nav className="practice-map glass-panel" aria-label="Challenge list" ref={list}>
    <h2>Your journey</h2>
    <small>{completed} of {tasks.length} completed</small>
    <progress value={completed} max={tasks.length} aria-label="Challenges completed"/>
    {[...new Set(tasks.map(t=>t.module??"More practice"))].map(title => {
      const group = tasks.filter(t => (t.module??"More practice")===title);
      if (!group.length) return null;
      const current = group.some(t => t.id === active);
      return <details key={title} open={current}>
        <summary><ChevronRight size={15}/>{title}<small>{group.filter(t => t.completed).length}/{group.length}</small></summary>
        {group.map(task => <button key={task.id} aria-current={active === task.id ? "step" : undefined}
          data-solved={!!task.completed} onClick={() => choose(task.id)}>
          <span>{task.completed ? <Check size={15} aria-label="Completed"/> : task.project ? <Flag size={15}/> : task.sequence}</span>
          <div>{task.title}{task.kind==="simulation" && <small> · Simulation</small>}</div>
        </button>)}
      </details>;
    })}
  </nav>;
}

export function PracticeActionBar({ grading, sampling, running, start, sample, stop, submit, help }: {
  grading: boolean; sampling: boolean; running: boolean; start: () => void; sample: () => void;
  stop: () => void; submit: () => void; help: () => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const busy = grading || sampling || running;
  function hideMenu() {
    if (!menu.current) return;
    menu.current.querySelector("summary")?.focus();
    menu.current.open = false;
  }
  return <footer className="practice-actions">
    <button className="quiet-btn hint-btn" aria-label="Get a hint" onClick={help} aria-haspopup="dialog"><Lightbulb size={17}/><span>Get a </span>hint</button>
    <div className="run-options">
      {running ? <button className="quiet-btn" onClick={stop}><Square size={15}/>Stop</button> : <>
        <button className="quiet-btn" disabled={busy} onClick={sample} aria-label="Run sample">
          <Play size={15}/>{sampling ? "Running…" : "Run"}<span> sample</span>
        </button>
        <details ref={menu} onBlur={event => {if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open=false;}}
          onKeyDown={event => { if (event.key === "Escape") hideMenu(); }}>
          <summary aria-label="More run options"><ChevronDown size={16}/></summary>
          <div><button disabled={busy} onClick={() => { hideMenu(); start(); }}>Interactive run</button></div>
        </details>
      </>}
    </div>
    <button className="learn-btn" disabled={busy} onClick={submit} aria-label={grading ? "Checking solution" : "Submit solution"}>
      {grading ? "Checking…" : <>Submit<span> solution</span><Send size={16}/></>}
    </button>
  </footer>;
}
