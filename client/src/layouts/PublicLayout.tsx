import { type ReactNode, useEffect, useRef, useState } from "react";
import { ArrowRight, Braces, Menu } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import AppearanceControl from "../AppearanceControl";

export default function PublicLayout({ children }: { children: ReactNode }) {
  const [panel, setPanel] = useState<"navigation" | "appearance" | null>(null);
  const location = useLocation();
  const header = useRef<HTMLElement>(null);
  useEffect(() => setPanel(null), [location]);
  useEffect(() => {
    function outside(event: Event) {
      if (!header.current?.contains(event.target as Node)) setPanel(null);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  const links = <><Link to="/">Overview</Link><Link to="/#languages">Languages</Link><Link to="/#how">How it works</Link></>;
  return <>
    <header className="topbar story-header" ref={header} onKeyDown={event => {
      if (event.key === "Escape") {
        header.current?.querySelector<HTMLButtonElement>("button[aria-expanded=true]")?.focus();
        setPanel(null);
      }
    }}>
      <Link className="brand" to="/"><span className="brand-mark"><Braces size={20}/></span><span>code<span className="brand-accent">IT</span></span></Link>
      <nav className="story-links">{links}</nav>
      <div className="top-actions">
        <AppearanceControl compact open={panel === "appearance"} onToggle={() => setPanel(panel === "appearance" ? null : "appearance")} />
        <Link className="button button-primary" to="/login">Sign in <ArrowRight size={15}/></Link>
        <div className="header-disclosure public-menu">
          <button className="story-nav-trigger" aria-label="Navigation" aria-expanded={panel === "navigation"}
            onClick={() => setPanel(panel === "navigation" ? null : "navigation")}><Menu size={19}/></button>
          {panel === "navigation" && <div className="header-popover"><nav>{links}</nav></div>}
        </div>
      </div>
    </header>
    {children}
    <footer className="footer"><span>© 2026 CodeIT Learning</span><Link to="/#how">How it works</Link></footer>
  </>;
}
