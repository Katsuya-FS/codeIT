import { useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, Award, BookOpen, Check, CodeXml, LockKeyhole, PencilLine, RefreshCw } from "lucide-react";
import { FeaturedBadges } from "./FeaturedBadges";
import { apiFetch } from "../api";
import { Skeleton } from "../Feedback";
import { LevelMeter, ProfileAvatar, TitleBadge } from "../components/TitleBadge";
import { type ProfileData, type Session, useDashboard } from "../dashboard/useDashboard";
import { useLearningResource } from "../learningPath";
import { levelTitles, openTitleSelector, type TitleState } from "../levelTitles";

type Props = {
  user: Session | null; token: string | null;
  onUpdated: (user: Session) => void; setNotice: (message: string) => void;
};

export default function ProfilePage(props: Props) {
  if (!props.user || !props.token) return <main className="auth-wrap">
    <div className="auth-card"><h1>Sign in to view profiles</h1>
      <Link className="button button-primary" to="/login">Sign in <ArrowRight size={16} /></Link>
    </div>
  </main>;
  return <MemberProfile {...props} />;
}

function MemberProfile({ onUpdated, setNotice }: Props) {
  const { id } = useParams();
  const { user, token, profile } = useDashboard();
  const [params, setParams] = useSearchParams();
  const visitor = useLearningResource<ProfileData>(id ? token : null, "/profiles/" + encodeURIComponent(id ?? ""));
  const resource = id ? visitor : profile;
  const member = resource.data;
  const editable = !id && ["Student", "Teacher"].includes(user.role);
  const editing = editable && params.get("edit") === "1";
  const done = () => setParams({}, { replace: true });

  if (!member) return <main className="member-page">{resource.error ?
    <div role="alert">This profile couldn’t be loaded. <button className="text-button" onClick={resource.retry}>Try again</button>
      <Link to="/classrooms" className="text-button">Back to classrooms</Link></div> :
    <Skeleton label="Loading profile…" />}</main>;

  const { summary } = member;
  const titles = !id ? member.titles : undefined;
  const activeTitleId = member.id === user.id ? profile.data?.titles?.activeTitleId : undefined;
  return <main className="member-page">
    <section className="glass-panel member-card">
      <div className="member-banner" aria-hidden="true">
        <svg viewBox="0 0 480 110" fill="none">
          <path d="M0 86H90L151 25H255L311 81H393L462 12H490M76 122L141 57H222L278 113M250 -12L314 52H380L443 -11" stroke="currentColor" strokeWidth="2"/>
          {[ [90,86], [151,25], [255,25], [311,81], [393,81], [141,57], [380,52] ].map(([x,y]) =>
            <circle key={x} cx={x} cy={y} r="5" stroke="currentColor" strokeWidth="2" fill="#7851b5" />)}
          <path d="M202 6v16m-8-8h16M358 59v16m-8-8h16M107 29v12m-6-6h12M439 69v20m-10-10h20" stroke="#ffdb94" strokeWidth="3"/>
        </svg>
      </div>
      <div className="member-content">
        <div className="member-top">
          <ProfileAvatar name={member.displayName} />
          {editable && !editing && <Link className="identity-button" to="/profile?edit=1"><PencilLine size={16} />Edit profile</Link>}
        </div>
        <div className="member-name"><h1>{member.displayName}</h1><span>{member.role}</span></div>
        {summary && <div className="member-title">
          <TitleBadge id={activeTitleId ?? summary.activeTitleId} />
          {titles && <button className="change-title" aria-haspopup="dialog" onClick={openTitleSelector}>
            <RefreshCw size={14} />Change title</button>}
        </div>}
        {member.role === "Student" && <FeaturedBadges
          featured={member.featuredBadgeIds ?? []} earned={id ? undefined : member.earnedBadgeIds}
          notify={setNotice} />}
        {summary && <div className="member-stats">
          {titles ? <div>
            <LevelMeter level={summary.level} exp={summary.currentLevelExp ?? 0} />
            <small>{summary.totalPoints} total EXP · {100 - (summary.currentLevelExp ?? 0)} to next level</small>
          </div> : <div><strong>Level {summary.level}</strong></div>}
          <div><strong><BookOpen />{summary.completedLessonCount}</strong>Lessons completed</div>
          <div><strong><CodeXml />{summary.completedChallengeCount}</strong>Challenges completed</div>
          {titles && <div><strong><Award />{titles.earnedTitleIds.length}</strong>Titles earned</div>}
        </div>}
        {editing ? <ProfileEditor member={member} cancel={done} save={updated => {
          profile.update(current => ({ ...current, ...updated }));
          onUpdated({ ...user, displayName: updated.displayName });
          setNotice("Profile saved.");
          done();
        }} /> : <div className="member-about">
          <h2>About me</h2>
          <p>{member.bio || (editable ? "Edit your profile to add a bio." : "No bio yet.")}</p>
        </div>}
        {!id && member.email && <div className="member-email"><LockKeyhole size={14} />{member.email} · Only visible to you</div>}
      </div>
    </section>
    {titles && <TitleCollection titles={titles} />}
  </main>;
}

function TitleCollection({ titles }: { titles: TitleState }) {
  return <section className="glass-panel member-collection">
    <div className="title-heading"><h2>Title collection</h2>
      <span>{titles.earnedTitleIds.length} / {levelTitles.length} earned</span>
    </div>
    <ul>{levelTitles.map(title => {
      const locked = !titles.earnedTitleIds.includes(title.id);
      const equipped = title.id === titles.activeTitleId;
      return <li key={title.id} data-title={title.id} data-locked={locked} data-equipped={equipped}>
        <title.icon aria-hidden="true" /><strong>{title.name}</strong>
        <small>{locked ? <><LockKeyhole size={13} /><span className="sr-only">Locked until</span>Level {title.level}</> :
          equipped ? <><Check size={14} />Equipped</> : "Earned"}</small>
      </li>;
    })}</ul>
  </section>;
}

function ProfileEditor({ member, cancel, save }: {
  member: ProfileData; cancel: () => void; save: (next: ProfileData) => void;
}) {
  const [name, setName] = useState(member.displayName);
  const [bio, setBio] = useState(member.bio ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const invalid = name.trim().length < 2;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalid || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch("/me/profile", { method: "PATCH",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ displayName: name.trim(), bio }) });
      const result = await response.json();
      if (!response.ok) throw Error(Array.isArray(result.message) ? result.message.join(" ") : result.message);
      save(result);
    } catch (reason) {
      setError(reason instanceof Error && reason.message || "Could not save your profile.");
    } finally { setBusy(false); }
  }
  return <form className="profile-form" onSubmit={submit}>
    <label>Display name<input required minLength={2} maxLength={80} value={name} aria-invalid={invalid}
      onChange={event => setName(event.target.value)} />
      {invalid && <small role="status">Enter at least two characters.</small>}
    </label>
    <label>About me<textarea maxLength={500} rows={4} value={bio} onChange={event => setBio(event.target.value)}
      placeholder="Share a little about your learning journey." /><small>{bio.length}/500 characters</small></label>
    {error && <p role="alert" className="profile-error">{error}</p>}
    <div className="identity-actions">
      <button type="button" className="identity-button" disabled={busy} onClick={cancel}>Cancel</button>
      <button className="button button-primary" disabled={busy || invalid}>{busy ? "Saving…" : "Save profile"}</button>
    </div>
  </form>;
}
