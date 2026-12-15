import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, Braces, ChevronRight, Menu, MessageSquare, PanelLeft, Search, X } from "lucide-react";
import { DashboardContext, useDashboard, useDashboardData, type Session } from "../dashboard/useDashboard";
import { ProfileDropdown } from "../components/ProfileDropdown";
import { TitleSelector } from "../components/TitleSelector";
import { CommandPalette } from "../components/CommandPalette";
import { AttentionList } from "../dashboard/Widgets";
import CodeITSupport from "../CodeITSupport";
import AppearanceControl from "../AppearanceControl";
import { activeLink, destinations, home } from "./navigation";

function Sidebar({ collapsed, toggle, close, support }: {
  collapsed: boolean; toggle: () => void; close: () => void; support: () => void;
}) {
  const { user, updates } = useDashboard();
  const { pathname } = useLocation();
  const links = destinations(user.role);
  const active = activeLink(pathname, links);
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const list = nav.current;
    const item = list?.querySelector<HTMLElement>("[aria-current]");
    if (!list || !item) return;
    const measure = () => {
      list.style.setProperty("--active-top", item.offsetTop + "px");
      list.style.setProperty("--active-height", item.offsetHeight + "px");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    observer.observe(item);
    return () => observer.disconnect();
  }, [pathname, collapsed]);
  return <div className="rail-content">
    <Link to={home(user.role)} className="shell-brand" aria-label="CodeIT dashboard" onClick={close}>
      <span><Braces size={22} /></span><strong>code<b>IT</b></strong></Link>
    <nav ref={nav} aria-label="Workspace navigation">
      {active && <div className="rail-highlight" aria-hidden="true" />}
      {[...new Set(links.map(link => link.group))].map(group => <div className="rail-group" key={group}>
        <h2>{group}</h2>
        {links.filter(link => link.group === group).map(link => {
          const count = updates.find(item => item.id === link.badge)?.count;
          return <Link key={link.to} to={link.to} onClick={close} aria-label={link.label} title={link.label}
            aria-current={active === link ? pathname === link.to ? "page" : "location" : undefined}>
            <link.icon size={19} /><span>{link.label}</span>{count && <b>{count}</b>}
          </Link>;
        })}
      </div>)}
    </nav>
    <div className="rail-foot">
      <button className="conversation-launch-button" onClick={support} title="Help and support" aria-label="Help and support" aria-haspopup="dialog">
        <MessageSquare size={18} aria-hidden="true"/><span>Help &amp; support</span>
      </button>
      <button className="rail-toggle" onClick={toggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
        <PanelLeft size={18}/><span>Collapse sidebar</span>
      </button>
    </div>
  </div>;
}

function Shell({ children, logout, welcoming }: { children: ReactNode; logout: () => void; welcoming: boolean }) {
  const { user, token, room, updates, undo, restore } = useDashboard();
  const { pathname, search, hash } = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("codeit.sidebar.collapsed") === "true"; } catch { return false; }
  });
  const [width, setWidth] = useState(window.innerWidth);
  const roomId = pathname.startsWith("/classrooms/") ? pathname.split("/")[2] : undefined;
  const [panel, setPanel] = useState<"search" | "notifications" | "profile" | "titles" | "appearance" | "drawer" | "support" | null>(null);
  const [titleNotice, setTitleNotice] = useState("");
  useEffect(() => {
    if (!titleNotice) return;
    const timer = window.setTimeout(() => setTitleNotice(""), 3200);
    return () => window.clearTimeout(timer);
  }, [titleNotice]);
  const drawer = useRef<HTMLDialogElement>(null);
  const header = useRef<HTMLElement>(null);
  const wasWelcoming = useRef(welcoming);
  useLayoutEffect(() => {
    if (wasWelcoming.current && !welcoming) {
      document.getElementById("workspace-main")?.focus({ preventScroll: true });
    }
    wasWelcoming.current = welcoming;
  }, [welcoming]);
  const desktop = width >= 1200;
  const practice = pathname === "/challenges" || pathname.startsWith("/lessons/");
  const [practiceExpanded, setPracticeExpanded] = useState(false);
  useEffect(() => { if (!practice) setPracticeExpanded(false); }, [practice]);
  const compact = !desktop || (practice ? !practiceExpanded : collapsed);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function indicateBoundary(event: WheelEvent) {
      if (motion.matches || !(event.target instanceof Element)) return;
      const panel = event.target.closest<HTMLElement>(".rail-content nav,.palette [role=listbox],.update-pop");
      if (!panel || !event.deltaY || panel.scrollHeight <= panel.clientHeight) return;
      const top = event.deltaY < 0;
      if (top ? panel.scrollTop > 0 : panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1) return;
      panel.style.setProperty("--edge", top ? "10px" : "-10px");
      panel.classList.add("scroll-edge");
      panel.addEventListener("animationend", () => panel.classList.remove("scroll-edge"), { once: true });
    }
    document.addEventListener("wheel", indicateBoundary, { passive: true });
    return () => document.removeEventListener("wheel", indicateBoundary);
  }, []);
  const count = updates.reduce((sum, item) => sum + item.count, 0);
  const current = activeLink(pathname, destinations(user.role));
  const detail = current && pathname !== current.to;
  const title = detail ? pathname.startsWith("/admin/") ? "Review submission" : pathname.startsWith("/lessons/") ? "Lesson" :
    pathname.startsWith("/learn/") ? "Language track" : pathname.split("/")[3] || "Classroom"
    : current?.label ?? (pathname === "/notifications" ? "Notifications" : pathname === "/" ? "Overview" : "Profile");

  function toggle() {
    if (!desktop) return setPanel("drawer");
    if (practice) return setPracticeExpanded(value => !value);
    try { localStorage.setItem("codeit.sidebar.collapsed", String(!collapsed)); } catch { /* session only */ }
    setCollapsed(!collapsed);
  }
  const close = () => setPanel(null);
  const support = () => setPanel("support");
  useEffect(() => {
    if (user.role !== "Student") return;
    const showTitles = () => setPanel("titles");
    window.addEventListener("codeit-open-titles", showTitles);
    return () => window.removeEventListener("codeit-open-titles", showTitles);
  }, [user.role]);
  useEffect(() => { setPanel(null); }, [pathname, search, hash]);
  useEffect(() => {
    document.title = title + " · CodeIT";
    return () => { document.title = "CodeIT"; };
  }, [title]);
  useEffect(() => {
    function resize() {
      setWidth(window.innerWidth);
      if (window.innerWidth >= 1200) setPanel(current => current === "drawer" ? null : current);
    }
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (panel === "drawer") dialog.showModal();
    else if (dialog.open) dialog.close();
  }, [panel]);
  useEffect(() => {
    const group = header.current?.querySelector<HTMLElement>(`[data-panel="${panel}"]`);
    function onKey(event: KeyboardEvent) {
      if (welcoming) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" &&
        !(event.target as HTMLElement).closest("input,textarea,[contenteditable=true],.cm-editor") && !document.querySelector("dialog[open],[aria-modal=true]")) {
        event.preventDefault();
        setPanel("search");
      }
      if (event.key === "Escape" && group) {
        setPanel(null);
        group.querySelector<HTMLButtonElement>("button")?.focus();
      }
    }
    function outside(event: Event) {
      if (group && !group.contains(event.target as Node)) setPanel(null);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [panel, welcoming]);
  return <div className="workspace-shell" data-compact={compact} inert={welcoming}>
    <a className="skip-content" href="#workspace-main">Skip to content</a>
    {width >= 768 && <aside className="workspace-rail"><Sidebar collapsed={compact} toggle={toggle} close={close} support={support}/></aside>}
    <header className="workspace-top" ref={header}>
      <button className="shell-icon" aria-label={desktop ? "Toggle sidebar" : "Open navigation"} onClick={toggle}><Menu /></button>
      <nav aria-label="Breadcrumb" className="shell-title">
        {detail && <><Link to={current.to}>{current.label}</Link><ChevronRight size={14}/></>}
        {roomId && room?.id === roomId && <><Link to={"/classrooms/" + roomId}>{room.name}</Link><ChevronRight size={14}/></>}
        <strong>{title}</strong>
      </nav>
      <Link className="mobile-brand" to={home(user.role)}>code<b>IT</b></Link>
      <button className="shell-search" aria-label="Search pages and lessons" onClick={() => setPanel("search")}>
        <Search size={18}/><span>Search CodeIT</span><kbd>Ctrl K</kbd></button>
      <div className="header-disclosure" data-panel="notifications">
        <button className="shell-icon" aria-label={`Notifications, ${count} outstanding`} aria-expanded={panel === "notifications"}
          onClick={() => setPanel(panel === "notifications" ? null : "notifications")}><Bell />{count > 0 && <b>{count > 99 ? "99+" : count}</b>}</button>
        {panel === "notifications" && <div className="shell-pop update-pop"><strong>Notifications</strong>
          <AttentionList /><Link to="/notifications" onClick={close}>View all updates</Link></div>}
      </div>
      <AppearanceControl compact open={panel === "appearance"} onToggle={() => setPanel(panel === "appearance" ? null : "appearance")} />
      <ProfileDropdown open={panel === "profile"} toggle={() => setPanel(panel === "profile" ? null : "profile")}
        close={close} logout={logout} />
    </header>
    <div className="workspace-body" tabIndex={-1} id="workspace-main">
      {width < 768 && detail && !pathname.startsWith("/classrooms/") && !pathname.startsWith("/lessons/") && !pathname.startsWith("/learn/") &&
        <Link className="mobile-parent" to={current.to}>← {current.label}</Link>}
      {children}
    </div>
    <dialog ref={drawer} className="shell-dialog rail-drawer" aria-label="Navigation" onCancel={close}
      onClick={event => { if (event.target === drawer.current) close(); }}>
      <button className="shell-icon drawer-close" aria-label="Close navigation" onClick={close}><X /></button>
      {!desktop && <Sidebar collapsed={false} close={close} toggle={close} support={support} />}
    </dialog>
    <CodeITSupport role={user.role} token={token} open={panel === "support"} onClose={close} />
    {panel === "titles" && <TitleSelector close={close} saved={message => { close(); setTitleNotice(message); }} />}
    {panel === "search" && <CommandPalette close={close} />}
    {titleNotice && <div className="toast" role="status">
      <span className="title-success" aria-hidden="true"><span className="reward-particles">
        {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ rotate: `${i * 45}deg` }} />)}
      </span>✓</span>{titleNotice}
    </div>}
    {!titleNotice && undo && <div className="toast" role="status">Update dismissed <button onClick={restore}>Undo</button></div>}
  </div>;
}

export default function DashboardLayout({ children, user, token, logout, welcoming }: {
  children: ReactNode; user: Session; token: string; logout: () => void; welcoming: boolean;
}) {
  const value = useDashboardData(user, token);
  return <DashboardContext.Provider value={value}><Shell logout={logout} welcoming={welcoming}>{children}</Shell></DashboardContext.Provider>;
}
