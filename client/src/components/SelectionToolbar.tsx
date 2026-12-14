import { useRef, useState, type InputHTMLAttributes } from "react";
import { Layers, X } from "lucide-react";
import { Link } from "react-router-dom";

export type Selectable = { id: string; title: string; to?: string };

export function useSelection(items: Selectable[]) {
  const [ids, setIds] = useState<string[]>([]);
  const anchor = useRef<string | null>(null);
  const origin = useRef<HTMLInputElement | null>(null);
  const selected = items.filter(row => ids.includes(row.id));
  function clear() {
    setIds([]);
    anchor.current = null;
    origin.current?.focus();
  }
  function input(row?: Selectable): InputHTMLAttributes<HTMLInputElement> {
    return {
      type: "checkbox",
      "aria-label": row ? "Select " + row.title : "Select all on this page",
      checked: row ? ids.includes(row.id) : selected.length > 0 && selected.length === items.length,
      onChange(event) {
        const control = event.currentTarget;
        origin.current = control;
        if (!row) {
          setIds(control.checked ? items.map(item => item.id) : []);
          anchor.current = null;
          return;
        }
        const index = items.indexOf(row);
        const previous = items.findIndex(item => item.id === anchor.current);
        if ((event.nativeEvent as MouseEvent).shiftKey && previous >= 0) {
          const range = items.slice(Math.min(previous, index), Math.max(previous, index) + 1);
          setIds([...new Set([...ids, ...range.map(item => item.id)])]);
        } else setIds(control.checked ? [...ids, row.id] : ids.filter(id => id !== row.id));
        anchor.current = row.id;
      },
      onKeyDown(event) {
        if (event.key === "Escape") clear();
        if (event.shiftKey && event.key === " " && row) {
          event.preventDefault();
          event.currentTarget.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
        }
      },
    };
  }
  return { input, selected, clear };
}

export function SelectionToolbar({ selected, clear }: { selected: Selectable[]; clear: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const [tray, setTray] = useState<Selectable[]>([]);
  const [dragging, setDragging] = useState(false);
  function review() {
    setTray(selected);
    dialog.current?.showModal();
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(selected.map(item => item.title).join("\n"));
      setMessage("Titles copied");
    } catch { setMessage("Open review to copy titles manually."); }
  }
  return <>
    <div className="selection-bar" role="toolbar" aria-label="Selected items" onKeyDown={event => {
      if (event.key === "Escape") clear();
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
      const index = buttons.indexOf(event.target as HTMLButtonElement);
      buttons[(index + buttons.length + (event.key === "ArrowRight" ? 1 : -1)) % buttons.length].focus();
    }}>
      <span className="selected-stack" draggable onDragStart={e => {
        e.dataTransfer.setData("text/plain", selected.map(item => item.title).join("\n"));
        setDragging(true);
      }} onDragEnd={() => setDragging(false)}>
        {selected.slice(0, 3).map((row, i) => <i key={row.id} style={{ transform: `translate(${3 * i}px,${-2 * i}px)` }}><Layers size={13}/></i>)}
      </span>
      <strong role="status">{selected.length} selected</strong>
      <button onClick={review} onDragOver={e => e.preventDefault()} onDrop={e => {
        e.preventDefault();
        if (dragging) review();
      }}>{dragging ? "Drop to review" : "Review"}</button>
      {selected.length === 1 && selected[0].to && <Link to={selected[0].to}>Open</Link>}
      <button onClick={copy}>Copy titles</button>
      <button aria-label="Clear selection" onClick={clear}><X size={16}/></button>
      <small role="status">{message}</small>
    </div>
    <dialog className="review-dialog" aria-label="Review tray" ref={dialog}>
      <h2>Review tray</h2>
      <ol>{tray.map(item => <li key={item.id}>{item.to ? <Link to={item.to}>{item.title}</Link> : item.title}</li>)}</ol>
      <button className="button button-secondary" onClick={() => dialog.current?.close()}>Close</button>
    </dialog>
  </>;
}
