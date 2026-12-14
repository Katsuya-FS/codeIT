import { flushSync } from "react-dom";
import { useLayoutEffect, useState } from "react";

import { Monitor, Moon, Sun } from "lucide-react";

const choices = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
] as const;

type Appearance = "system" | "light" | "dark";

export default function AppearanceControl({ compact, open, onToggle }: {
  compact: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const [solid, setSolid] = useState(() => document.documentElement.dataset.solid === "true");
  const [mode, setMode] = useState<Appearance>(() => {
    const saved = document.documentElement.dataset.appearance;
    return saved === "light" || saved === "dark" ? saved : "system";
  });

  useLayoutEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function apply() {
      const theme = mode === "system" ? (media.matches ? "dark" : "light") : mode;
      document.documentElement.dataset.appearance = mode;
      document.documentElement.dataset.theme = theme;
      document.querySelector('meta[name="theme-color"]')?.setAttribute(
        "content", theme === "dark" ? "#18141e" : "#5D3891",
      );
    }
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [mode]);

  function selectMode(choice: Appearance, control: HTMLInputElement) {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce && document.startViewTransition) {
      const { left, top, width, height } = control.getBoundingClientRect();
      root.style.setProperty("--reveal-x", (left + width / 2) + "px");
      root.style.setProperty("--reveal-y", (top + height / 2) + "px");
      const transition = document.startViewTransition(() => flushSync(() => setMode(choice)));
      transition.types?.add("appearance");
    } else {
      setMode(choice);
    }
    try {
      localStorage.setItem("codeit.appearance", choice);
    } catch { /* Keep the choice in memory if storage is unavailable. */ }
  }

  const selector = (
    <div className="appearance-control" role="radiogroup" aria-label="Appearance" data-mode={mode}>
      <span className="appearance-thumb" aria-hidden="true" />
      {choices.map(({ value, label, Icon }) => (
        <label className="appearance-choice" key={value} title={label === "System" ? "Follow system appearance" : label + " mode"}>
          <input type="radio" name="codeit-appearance" value={value} aria-label={label}
            checked={mode === value} onChange={event => selectMode(value, event.currentTarget)} />
          <Icon size={16} aria-hidden="true" />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
  if (!compact) return selector;
  const ModeIcon = choices.find(choice => choice.value === mode)!.Icon;
  return <div className="header-disclosure" data-panel="appearance">
    <button type="button" className="story-appearance-trigger" aria-label={`Appearance: ${mode}`}
      title="Appearance" aria-expanded={open} aria-controls="appearance-options" onClick={onToggle}><ModeIcon size={18}/></button>
    <div id="appearance-options" className="header-popover" hidden={!open}>{selector}
      <label className="solid-toggle">
        <input type="checkbox" checked={solid} onChange={event => {
          const value = event.target.checked;
          setSolid(value);
          document.documentElement.dataset.solid = String(value);
          try { localStorage.setItem("codeit.solid", String(value)); } catch { /* memory only */ }
        }}/>Solid surfaces
      </label>
    </div>
  </div>;
}
