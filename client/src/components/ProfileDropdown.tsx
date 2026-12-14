import { useRef } from "react";
import { Link } from "react-router-dom";
import { Award, ChevronDown, House, LogOut, PencilLine, UserRound } from "lucide-react";
import { useDashboard } from "../dashboard/useDashboard";
import { openTitleSelector, titleById } from "../levelTitles";
import { LevelMeter, ProfileAvatar, TitleBadge } from "./TitleBadge";

export function ProfileDropdown({ open, toggle, close, logout }: {
  open: boolean; toggle: () => void; close: () => void; logout: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const { user, profile } = useDashboard();
  const student = user.role === "Student";
  const summary = profile.data?.summary;
  const titleId = profile.data?.titles?.activeTitleId;
  return <div className="header-disclosure" data-panel="profile">
    <button className="shell-account" aria-label={`Profile, ${user.displayName}`} ref={button}
      aria-expanded={open} aria-controls={open ? "profile-dropdown" : undefined} onClick={toggle}>
      <ProfileAvatar name={user.displayName} />
      <strong>{user.displayName}<small>{titleId ? titleById(titleId).name : user.role}</small></strong>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div className="shell-pop profile-dropdown" id="profile-dropdown">
      <div className="account-summary">
        <ProfileAvatar name={user.displayName} />
        <div><strong>{user.displayName}</strong><small>{user.role}</small></div>
        {titleId && <TitleBadge id={titleId} />}
        {summary && <LevelMeter level={summary.level} exp={summary.currentLevelExp ?? 0} />}
      </div>
      <nav aria-label="Profile options">
        <Link to="/profile" onClick={close}><UserRound />View profile</Link>
        {(student || user.role === "Teacher") &&
          <Link to="/profile?edit=1" onClick={close}><PencilLine />Edit profile</Link>}
        {student && <button aria-haspopup="dialog" onClick={() => {
          button.current?.focus();
          openTitleSelector();
        }}><Award />Change title</button>}
        <Link to="/" onClick={close}><House />CodeIT home</Link>
        <button className="account-exit" onClick={() => { close(); logout(); }}><LogOut />Sign out</button>
      </nav>
    </div>}
  </div>;
}
