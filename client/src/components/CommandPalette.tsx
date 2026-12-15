import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, User, X } from "lucide-react";
import { useDashboard } from "../dashboard/useDashboard";
import { destinations, notifications } from "../layouts/navigation";
import { useLearningPath } from "../learningPath";

export function CommandPalette({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const { user, token } = useDashboard();
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(0);
  const learner = user.role === "Student" || user.role === "Teacher";
  const { modules } = useLearningPath(learner ? token : null, false);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(draft.trim().toLowerCase()); setActive(0); }, 150);
    return () => clearTimeout(timer);
  }, [draft]);
  const choices = [...destinations(user.role), notifications, { to: "/profile", label: "My profile", icon: User },
    ...modules.flatMap(module => module.lessons.map(lesson => ({
      label: module.title + " · " + lesson.title, to: "/lessons/" + lesson.id, icon: BookOpen,
    })))].filter(row => row.label.toLowerCase().includes(search) || (row.to === "/learning-paths" && "lessons".includes(search))).slice(0, 12);
  function choose(to: string) {
    close();
    navigate(to);
  }
  useEffect(() => { document.getElementById("command-" + active)?.scrollIntoView({ block: "nearest" }); }, [active]);
  return <dialog className="shell-dialog palette" aria-label="Search CodeIT" ref={dialog} onCancel={close}>
    <div className="palette-input"><input autoFocus role="combobox" aria-controls="commands" aria-expanded="true"
      aria-label="Find a page or lesson" aria-autocomplete="list" aria-activedescendant={choices[active] ? "command-" + active : undefined}
      placeholder="Find a page or lesson" value={draft} onChange={event => setDraft(event.target.value)}
      onKeyDown={event => {
        if (!choices.length) return;
        if (event.key === "Enter" && choices[active]) choose(choices[active].to);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          setActive(i => (i + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length);
        }
      }} /><button className="shell-icon" onClick={close} aria-label="Close search"><X /></button></div>
    <small role="status">{choices.length ? choices.length + " results" : "No matches. Try a different title."}</small>
    <div id="commands" role="listbox" aria-label="Search results">{choices.map(({ to, icon: Icon, label }, i) =>
      <button key={to} role="option" aria-selected={active === i} id={"command-" + i} tabIndex={-1} onClick={() => choose(to)}>
        <Icon size={18} />{label}
      </button>)}</div>
  </dialog>;
}
