import { type ChallengeProgress, type CourseModule, ChallengeProgressPanel, DashboardTrack, languagePath, LearningFeedback, PathMeter, tracks, useLearningPath } from "./learningPath";
import { LandingPage, TrackPage, safeTrackReturn } from "./Landing";
import AppearanceControl from "./AppearanceControl";
import { levelUpReward, titleForLevel } from "./levelTitles";
import { Leaderboard, OverallLeaderboard } from "./Leaderboard";
import { RouteContent } from "./RouteContent";
import type { PracticeLanguage } from "./ChallengeEditor";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  lazy,
  Suspense,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  apiFetch,
  refreshSession,
  setAccessToken as setClientToken,
} from "./api";
import {
  ArrowRight,
  BookOpen,
  Braces,
  Check,
  ChevronDown,
  CircleHelp,
  Code2,
  GraduationCap,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Menu,
  MessageCircle,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Upload,
  Users,
  X,
} from "lucide-react";

type User = { id: string; displayName: string; email: string; role: string };
type CompletionCelebration = {
  activity: "lesson" | "challenge";
  title: string;
  points: number;
  levelUp?: number;
  unlockedTitle?: string;
};
const api = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api/v1";

async function fetchStudentLevel(): Promise<number | null> {
  try {
    const response = await apiFetch("/me/progress");
    if (!response.ok) return null;
    const progress = (await response.json()) as { level?: unknown };
    return typeof progress.level === "number" ? progress.level : null;
  } catch {
    return null;
  }
}

function App() {
  const { pathname, hash } = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const landing = pathname === "/";
  const admin = user?.role === "Admin" || user?.role === "Super Admin";
  const [compact, setCompact] = useState(() => window.matchMedia("(max-width: 850px)").matches);
  const [openPanel, setOpenPanel] = useState<"navigation" | "appearance" | "profile" | null>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    setOpenPanel(null);
  }, [pathname, hash]);
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 850px)");
    const resize = () => { setCompact(mobile.matches); setOpenPanel(null); };
    mobile.addEventListener("change", resize);
    return () => mobile.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    if (!openPanel) return;
    const group = header.current?.querySelector<HTMLElement>(`[data-panel="${openPanel}"]`);
    const close = () => setOpenPanel(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        group?.querySelector<HTMLButtonElement>("button[aria-expanded]")?.focus();
      }
    };
    const onOutside = (event: Event) => {
      if (event.target instanceof Node && !group?.contains(event.target)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [openPanel]);
  const [notice, setNotice] = useState("");
  const [celebration, setCelebration] = useState<CompletionCelebration | null>(
    null,
  );
  const dismissCelebration = useCallback(() => setCelebration(null), []);
  useEffect(() => {
    void refreshSession()
      .then((session) => {
        if (session) {
          setUser({
            id: session.user.id,
            displayName: session.user.displayName,
            email: session.user.email,
            role: session.user.role,
          });
          setAccessToken(session.accessToken);
        }
      })
      .finally(() => setSessionReady(true));
  }, []);
  const saveUser = (next: User, token: string) => {
    setUser(next);
    setAccessToken(token);
    setClientToken(token);
  };
  const logout = async () => {
    try {
      await fetch(`${api}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setUser(null);
      setAccessToken(null);
      setClientToken(null);
    }
  };
  const canUpload = user?.role === "Teacher" || user?.role === "Super Admin";
  const systemLinks = <>{admin ? <Link to="/admin" aria-current={pathname === "/admin" ? "page" : undefined}>{user?.role === "Super Admin" ? "Super Admin dashboard" : "Account management"}</Link> : <>
    <Link aria-current={landing ? "page" : undefined} to="/">Overview</Link>
    <Link aria-current={pathname === "/my-learning" || pathname.startsWith("/lessons/") ? "location" : undefined} to="/my-learning">My learning</Link>
    <Link aria-current={pathname === "/challenges" ? "page" : undefined} to="/challenges">Practice</Link>
    <Link aria-current={pathname.startsWith("/classrooms") ? "location" : undefined} to="/classrooms">Classroom</Link>
    {(user?.role === "Student" || user?.role === "Teacher") && <Link aria-current={pathname === "/leaderboard" ? "page" : undefined} to="/leaderboard">Leaderboard</Link>}
  </>}{canUpload && <Link to="/upload-a-lesson" aria-current={pathname === "/upload-a-lesson" ? "page" : undefined}>Upload a lesson</Link>}</>;
  const navigationMenu = <div className="story-navigation header-disclosure" data-panel="navigation">
    <button className="story-nav-trigger" type="button" aria-expanded={openPanel === "navigation"} aria-controls="landing-navigation"
      aria-label="Navigation" onClick={() => setOpenPanel(openPanel === "navigation" ? null : "navigation")}>
      <Menu size={20}/>
    </button>
    <div id="landing-navigation" className="header-popover" hidden={openPanel !== "navigation"} onClick={() => setOpenPanel(null)}>
      <nav aria-label="System navigation">{systemLinks}</nav>
    </div>
  </div>;
  return (
    <div className="app-shell">
      <header ref={header} className={landing ? "topbar story-header" : "topbar"}>
        <Link to="/" className="brand">
          <span className="brand-mark">
            <Braces size={20} />
          </span>
          <span>
            code<span className="brand-accent">IT</span>
          </span>
        </Link>
        {(!landing || !compact) && <nav className={landing ? "story-links" : "main-nav"} aria-label="System navigation">{systemLinks}</nav>}
        <div className="top-actions">
          <AppearanceControl compact={landing} open={openPanel === "appearance"} onToggle={() => setOpenPanel(openPanel === "appearance" ? null : "appearance")} />
          {user ? (
            <div className="header-disclosure" data-panel="profile">
              <button
                className="profile-button"
                aria-label="Account" aria-expanded={openPanel === "profile"}
                onClick={() => setOpenPanel(openPanel === "profile" ? null : "profile")}
              >
                <span className="avatar">
                  {user.displayName.slice(0, 1).toUpperCase()}
                </span>
                <ChevronDown size={15} />
              </button>
              {openPanel === "profile" && (
                <div className="profile-menu">
                  <div className="profile-menu-name">{user.displayName}</div>
                  <div className="profile-menu-email">{user.email}</div>
                  <Link to="/profile" onClick={() => setOpenPanel(null)}>
                    View and edit profile
                  </Link>
                  <button onClick={logout}>
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link className="button button-primary" to="/login">
              Sign in <ArrowRight size={16} />
            </Link>
          )}
          {landing && compact && navigationMenu}
        </div>
      </header>
      {user && <CodeItSupport token={accessToken} />}
      <RouteContent><Routes>
        <Route
          path="/login"
          element={
            <AuthPage
              mode="login"
              onAuthenticated={saveUser}
              setNotice={setNotice}
            />
          }
        />
        <Route
          path="/register"
          element={
            <AuthPage
              mode="register"
              onAuthenticated={saveUser}
              setNotice={setNotice}
            />
          }
        />
        <Route
          path="/lessons/:id"
          element={
            <LessonPage key={pathname + (user?.id ?? "")} student={user?.role === "Student"}
              token={accessToken}
              setNotice={setNotice}
              onCelebrate={setCelebration}
            />
          }
        />
        <Route
          path="/challenges"
          element={
            <ChallengePage
              key={user?.id}
              token={accessToken}
              setNotice={setNotice}
              onCelebrate={setCelebration}
            />
          }
        />
        <Route path="/upload-a-lesson" element={!sessionReady ? <main className="page-content">Loading…</main> :
          canUpload && accessToken ? <main className="classroom-page teaching-page"><TeacherLessonSubmissionPanel key={user?.id} token={accessToken} setNotice={setNotice}/></main> :
          <Navigate replace to={user ? "/" : "/login"}/>}/>
        {["/classrooms", "/classrooms/:classroomId/*", "/classrooms/:classroomId/quizzes/new"].map(route =>
          <Route key={route} path={route} element={<ClassroomPage key={pathname + (user?.id ?? "")} user={user} token={accessToken} setNotice={setNotice}/>}/>
        )}
        <Route
          path="/classrooms/:classroomId/quizzes/:quizId"
          element={
            <ClassroomQuizPage
              user={user}
              token={accessToken}
              setNotice={setNotice}
            />
          }
        />
        <Route
          path="/profile"
          element={
            <ProfilePage key={pathname + (user?.id ?? "")}
              user={user}
              token={accessToken}
              onUpdated={setUser}
              setNotice={setNotice}
            />
          }
        />
        <Route
          path="/profiles/:id"
          element={
            <ProfilePage key={pathname + (user?.id ?? "")}
              user={user}
              token={accessToken}
              onUpdated={setUser}
              setNotice={setNotice}
            />
          }
        />
        <Route
          path="/admin"
          element={
            <AdminPage
              key={user ? user.id + user.role : "signed-out"}
              ready={sessionReady}
              user={user}
              token={accessToken}
              setNotice={setNotice}
            />
          }
        />
        <Route
          path="/my-learning"
          element={
            <Dashboard
              key={user?.id ?? "guest"}
              user={user}
              accessToken={accessToken}
              setNotice={setNotice}
            />
          }
        />
        <Route path="/" element={["#continue", "#curriculum"].includes(hash) ? <Navigate replace to={"/my-learning" + hash} /> : <LandingPage />} />
        <Route path="/learn/:slug" element={<TrackPage student={user?.role === "Student"} ready={sessionReady} token={accessToken} />} />
        <Route path="/leaderboard" element={<OverallLeaderboard ready={sessionReady} role={user?.role} viewerId={user?.id} />} />
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes></RouteContent>
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button onClick={() => setNotice("")} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}
      {celebration && (
        <CompletionPopup
          celebration={celebration}
          onDismiss={dismissCelebration}
        />
      )}
      <footer className="footer">
        <span>© 2026 CodeIT Learning</span>
        <span>
          Built for curious minds <Sparkles size={14} />
        </span>
        <a href="#help">
          Help center <CircleHelp size={14} />
        </a>
      </footer>
    </div>
  );
}

function CompletionPopup({
  celebration,
  onDismiss,
}: {
  celebration: CompletionCelebration;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, 6500);
    return () => window.clearTimeout(timer);
  }, [celebration, onDismiss]);

  const activityLabel = celebration.activity === "lesson" ? "LESSON" : "CHALLENGE";
  const label = celebration.levelUp
    ? `${activityLabel} COMPLETE · LEVEL UP`
    : `${activityLabel} COMPLETE`;
  return (
    <aside
      className={`completion-popup ${celebration.levelUp ? "level-up" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={`${celebration.unlockedTitle ? `Title unlocked: ${celebration.unlockedTitle}. ` : ""}${label}: ${celebration.levelUp ? `Level ${celebration.levelUp}` : celebration.title}, ${celebration.points} EXP earned`}
    >
      <span className="completion-popup-icon" aria-hidden="true">
        <Trophy size={22} />
        <Sparkles className="completion-sparkle" size={14} />
      </span>
      <span className="completion-popup-copy">
        <span className="completion-popup-label">{label}</span>
        <strong>
          {celebration.levelUp
            ? `Level ${celebration.levelUp}!`
            : celebration.title}
        </strong>
        <span>
          {celebration.unlockedTitle ? `Title unlocked: ${celebration.unlockedTitle}` : celebration.levelUp
            ? `You leveled up after completing ${celebration.title}.`
            : "Great work. Your learning progress just grew."}
        </span>
      </span>
      <span className="completion-popup-reward">
        <Sparkles size={15} />+{celebration.points} EXP
      </span>
      <button onClick={onDismiss} aria-label="Dismiss completion notification">
        <X size={16} />
      </button>
    </aside>
  );
}

function AuthPage({
  mode,
  onAuthenticated,
  setNotice,
}: {
  mode: "login" | "register";
  onAuthenticated: (user: User, token: string) => void;
  setNotice: (message: string) => void;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const returnTo = safeTrackReturn(params.get("returnTo"));
  const isRegister = mode === "register";
  const [values, setValues] = useState({
    displayName: "",
    email: "",
    password: "",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const validation = (field: string, value: string) => {
    if (field === "displayName" && isRegister && value.trim().length < 2)
      return "Enter at least 2 characters.";
    if (field === "email" && !value) return "Email address is required.";
    if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
      return "Enter a valid email address.";
    if (field === "password" && !value) return "Password is required.";
    if (field === "password" && isRegister && value.length < 10)
      return "Use at least 10 characters.";
    if (field === "password" && value.length > 128)
      return "Use no more than 128 characters.";
    return "";
  };
  const change = (field: string, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFormError("");
    if (touched[field])
      setErrors((current) => ({
        ...current,
        [field]: validation(field, value),
      }));
  };
  const blur = (field: string) => {
    setTouched((current) => ({ ...current, [field]: true }));
    setErrors((current) => ({
      ...current,
      [field]: validation(field, values[field as keyof typeof values]),
    }));
  };
  const field = (
    name: "displayName" | "email" | "password",
    label: string,
    input: ReactNode,
  ) => (
    <label className="auth-field">
      {label}
      {input}
      {touched[name] &&
        (errors[name] || (values[name] ? "Looks good." : "")) && (
          <small
            className={`field-validation ${errors[name] ? "field-error" : "field-valid"}`}
            role="status"
          >
            {errors[name] || "Looks good."}
          </small>
        )}
    </label>
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const nextErrors = Object.fromEntries(
      (isRegister
        ? ["displayName", "email", "password"]
        : ["email", "password"]
      )
        .map((name) => [
          name,
          validation(name, values[name as keyof typeof values]),
        ])
        .filter(([, message]) => message),
    );
    setErrors(nextErrors);
    setTouched((current) => ({
      ...current,
      displayName: true,
      email: true,
      password: true,
    }));
    if (Object.keys(nextErrors).length) return;
    setBusy(true);
    try {
      const payload = isRegister
        ? values
        : { email: values.email, password: values.password };
      const response = await fetch(`${api}/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        const messages = Array.isArray(result.message)
          ? (result.message as string[])
          : [result.message || "Unable to continue. Please try again."];
        if (mode === "login" && response.status === 401) {
          setFormError(
            "Email or password is incorrect. Check the account details and try again.",
          );
          return;
        }
        const fieldErrors: Record<string, string> = {};
        for (const message of messages) {
          const fieldName = message.toLowerCase().includes("email")
            ? "email"
            : message.toLowerCase().includes("password")
              ? "password"
              : message.toLowerCase().includes("displayname")
                ? "displayName"
                : "";
          if (fieldName) fieldErrors[fieldName] = message;
        }
        setErrors(fieldErrors);
        if (!Object.keys(fieldErrors).length) setNotice(messages.join(" "));
        return;
      }
      onAuthenticated(
        {
          id: result.user.id,
          displayName: result.user.displayName,
          email: result.user.email,
          role: result.user.role,
        },
        result.accessToken,
      );
      navigate(
        returnTo ?? (["Admin", "Super Admin"].includes(result.user.role) ? "/admin" : "/my-learning"),
      );
    } catch {
      setFormError(
        "Could not reach CodeIT. Start the API with npm run dev, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <div className="auth-icon">
          <LockKeyhole size={22} />
        </div>
        <p className="eyebrow">YOUR LEARNING SPACE</p>
        <h1>{isRegister ? "Start building" : "Welcome back"}</h1>
        <p className="auth-subtitle">
          {isRegister
            ? "Create your account and start learning Java, Python, or C#."
            : "Sign in and pick up where you left off."}
        </p>
        <form className="auth-form" onSubmit={submit} noValidate>
          {isRegister &&
            field(
              "displayName",
              "Full name",
              <input
                name="displayName"
                autoComplete="name"
                placeholder="Alex Morgan"
                value={values.displayName}
                onChange={(event) => change("displayName", event.target.value)}
                onBlur={() => blur("displayName")}
                required
                minLength={2}
                maxLength={80}
                aria-invalid={!!errors.displayName}
              />,
            )}
          {field(
            "email",
            "Email address",
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={values.email}
              onChange={(event) => change("email", event.target.value)}
              onBlur={() => blur("email")}
              required
              aria-invalid={!!errors.email}
            />,
          )}
          {field(
            "password",
            "Password",
            <input
              name="password"
              type="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              placeholder={
                isRegister ? "At least 10 characters" : "Your password"
              }
              value={values.password}
              onChange={(event) => change("password", event.target.value)}
              onBlur={() => blur("password")}
              required
              minLength={isRegister ? 10 : 1}
              maxLength={128}
              aria-invalid={!!errors.password}
            />,
          )}
          {formError && (
            <p className="auth-form-error" role="alert">
              {formError}
            </p>
          )}
          <button className="button button-primary auth-submit" disabled={busy}>
            {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}{" "}
            <ArrowRight size={16} />
          </button>
        </form>
        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New to CodeIT?"}{" "}
          <Link to={(isRegister ? "/login" : "/register") + (returnTo ? "?returnTo=" + encodeURIComponent(returnTo) : "")}>
            {isRegister ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </div>
    </main>
  );
}

type ProfileData = {
  summary?: { level: number; completedLessonCount: number; completedChallengeCount: number };
  id: string;
  displayName: string;
  bio: string;
  role: string;
  email?: string;
};

function ProfilePage({
  user,
  token,
  onUpdated,
  setNotice,
}: {
  user: User | null;
  token: string | null;
  onUpdated: (user: User) => void;
  setNotice: (message: string) => void;
}) {
  const { id } = useParams();
  const ownProfile = !id;
  const [attempt, retry] = useState(0);
  const [progressFailed, setProgressFailed] = useState(false);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [level, setLevel] = useState<{
    level: number;
    totalPoints: number;
    levelProgressPercent: number;
    expToNextLevel: number;
    total: number;
    completedChallengeCount: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    setError("");
    setProgressFailed(false);
    void Promise.all([
      apiFetch(ownProfile ? "/me" : `/profiles/${encodeURIComponent(id!)}`),
      ownProfile && user?.role === "Student"
        ? apiFetch("/me/progress").catch(() => null)
        : Promise.resolve(null),
    ])
      .then(async ([response, progressResponse]) => {
        if (!response.ok)
          throw new Error(
            response.status === 404
              ? "This profile could not be found."
              : "Could not load this profile.",
          );
        const result = (await response.json()) as ProfileData;
        if (!active) return;
        setProfile(result);
        setDisplayName(result.displayName);
        setBio(result.bio ?? "");
        if (progressResponse?.ok) {
          const progress = await progressResponse.json();
          if (active) setLevel(progress);
        } else if (ownProfile && result.role === "Student") setProgressFailed(true);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Could not load profile.",
          );
      });
    return () => {
      active = false;
    };
  }, [token, id, ownProfile, user?.role, attempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch("/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, bio }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(" ")
            : result.message || "Could not save your profile.",
        );
      const updated = result as ProfileData;
      setProfile((current) => (current ? { ...current, ...updated } : updated));
      if (user) onUpdated({ ...user, displayName: updated.displayName });
      setNotice("Profile saved.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save your profile.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!token)
    return (
      <main className="auth-wrap">
        <div className="auth-card">
          <h1>Sign in to view profiles</h1>
          <Link className="button button-primary" to="/login">
            Sign in <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  if (error && !profile)
    return (
      <main className="profile-page">
        <p className="profile-error" role="alert">
          {error}
        </p>
        <button className="text-button" onClick={() => retry(n => n + 1)}>Try again</button>
        <Link to="/classrooms" className="text-button">
          Back to classrooms
        </Link>
      </main>
    );
  if (!profile)
    return (
      <main className="profile-page">
        <p>Loading profile…</p>
      </main>
    );
  const student = profile.role === "Student";
  const summary = ownProfile && level ? { level: level.level, completedLessonCount: level.total, completedChallengeCount: level.completedChallengeCount } : profile.summary;
  const editable = ownProfile && ["Student", "Teacher"].includes(profile.role);
  return (
    <main className="profile-page">
      <section className="panel profile-card">
        <div className="profile-heading">
          <span className="profile-avatar">
            {profile.displayName.slice(0, 1).toUpperCase()}
          </span>
          <div>
            {(!student || summary) && <p className="eyebrow">{student && summary ? titleForLevel(summary.level) : profile.role.toUpperCase() + " PROFILE"}</p>}
            <h1>{profile.displayName}</h1>
            {student ? summary && <strong className="student-profile-level">Level {summary.level}</strong> : <span className="profile-role">{profile.role}</span>}
          </div>
        </div>
        {student && summary && <dl className="profile-totals">
          <div><dt>Lessons completed</dt><dd>{summary.completedLessonCount}</dd></div>
          <div><dt>Challenges completed</dt><dd>{summary.completedChallengeCount}</dd></div>
        </dl>}
        {student && ownProfile && level && <label className="path-meter profile-exp">
          <span>{level.totalPoints} total EXP · {level.expToNextLevel} EXP to next level</span>
          <progress max={100} value={level.levelProgressPercent} aria-label="Progress to next level"/>
        </label>}
        {progressFailed && <p role="status">Progress could not load. <button className="text-button" onClick={() => retry(n => n + 1)}>Retry</button></p>}
        {editable ? (
          <form className="profile-form" onSubmit={save}>
            <label>
              Display name
              <input
                required
                minLength={2}
                maxLength={80}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </label>
            <label>
              About me{" "}
              <textarea
                maxLength={500}
                rows={5}
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                placeholder="Share a little about your learning journey."
              />
              <small>{bio.length}/500 characters</small>
            </label>
            {error && (
              <p className="profile-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="button button-primary"
              disabled={busy || displayName.trim().length < 2}
            >
              {busy ? "Saving…" : "Save profile"}
            </button>
          </form>
        ) : (
          <p className="profile-bio">
            {profile.bio || "This learner has not added a bio yet."}
          </p>
        )}
        {ownProfile && user && (
          <p className="profile-private-note">
            Your email address is private and is not shown on your public
            profile.
          </p>
        )}
      </section>
    </main>
  );
}

function Dashboard({
  user,
  accessToken,
  setNotice,
}: {
  user: User | null;
  accessToken: string | null;
  setNotice: (message: string) => void;
}) {
  const student = user?.role === "Student";
  const state = useLearningPath(accessToken, student);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#continue") document.getElementById("continue")?.scrollIntoView();
  }, [hash]);
  const { total: completedCount = 0, completedChallengeCount = 0, availableLessonCount = 0,
    availableChallengeCount = 0, totalPoints = 0, level = null, levelProgressPercent: levelProgress = 0 } = state.progress.data ?? {};
  const completedActivities =
    Math.min(completedCount, availableLessonCount) +
    Math.min(completedChallengeCount, availableChallengeCount);
  const availableActivities = availableLessonCount + availableChallengeCount;
  const overallProgress = availableActivities
    ? Math.round((completedActivities / availableActivities) * 100)
    : 0;
  return (
    <main id="overview" className="page-content">
      <div className="welcome-row">
        <div>
          <p className="eyebrow">
            {new Date()
              .toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })
              .toUpperCase()}{" "}
            <span className="eyebrow-dot" /> CODEIT LEARNING
          </p>
          <h1>
            {user
              ? `Good to see you, ${user.displayName.split(" ")[0]}.`
              : "Learn programming by building step by step."}
          </h1>
          <p className="welcome-subtitle">
            Continue with lessons and coding practice in Java, Python, and C#.
          </p>
        </div>
      </div>
      <section id="continue" className="continue-card">
        <div className="continue-copy">
          <div className="lesson-meta">
            <span className="lesson-tag">
              <span className="live-dot" /> CONTINUE LEARNING
            </span>
          </div>
          <h2>
            Choose your next lesson
          </h2>
          <p>Open your curriculum and continue with an available lesson.</p>
          {state.progress.data && <div className="lesson-progress">
            <span>
              OVERALL PROGRESS · {completedActivities}/{availableActivities}{" "}
              ACTIVITIES
            </span>
            <div>
              <i style={{ width: `${overallProgress}%` }} />
            </div>
            <b>{overallProgress}%</b>
          </div>}
          <button
            className="button button-light"
            onClick={() =>
              accessToken
                ? document
                    .getElementById("curriculum")
                    ?.scrollIntoView({ behavior: "smooth" })
                : setNotice("Sign in to see your learning content.")
            }
          >
            Continue learning <ArrowRight size={16} />
          </button>
        </div>
        <div className="mission-emblem" aria-hidden="true">
          <span><Braces /></span>
        </div>
      </section>
      {user?.role === "Student" && level !== null && (
        <section className="student-level-card panel">
          <div>
            <p className="eyebrow">YOUR LEARNING PROGRESS</p>
            <strong>Level {level}</strong>
            <span className="level-title"><Trophy size={14} />{titleForLevel(level)}</span>
            <span>{levelProgress} / 100 EXP to next level</span>
          </div>
          <div className="level-progress-track">
            <i style={{ width: `${levelProgress}%` }} />
          </div>
          <Link to="/profile" className="text-button">
            View profile <ArrowRight size={15} />
          </Link>
        </section>
      )}
      {state.progress.data && <section id="practice" className="stats-grid">
        <Stat
          icon={<Trophy />}
          label="POINTS EARNED"
          value={String(totalPoints)}
          detail="Across lessons, challenges, and quizzes"
          color="gold"
        />
        <Stat
          icon={<BookOpen />}
          label="LESSONS DONE"
          value={String(completedCount)}
          detail="Every concept counts"
          color="blue"
        />
        <Stat
          icon={<Code2 />}
          label="CHALLENGES DONE"
          value={`${completedChallengeCount}/${availableChallengeCount}`}
          detail="Problems solved"
          color="green"
        />
      </section>}
      <section className="lower-grid">
        <div className="panel" id="classroom">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">KEEP THE MOMENTUM</p>
              <h2>Your learning path</h2>
            </div>
            <button
              className="text-button"
              onClick={() =>
                document
                  .getElementById("curriculum")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              View all <ArrowRight size={15} />
            </button>
          </div>
          {accessToken && <LearningFeedback state={state} student={student}/>}
          <div className="dashboard-paths">{tracks.map(track => {
            const path = languagePath(state.modules, track.slug, state.completed);
            const action = !state.completed || !path.total ? "Explore" : path.finished ? "Review" : path.count ? "Continue" : "Start";
            return <DashboardTrack
              key={track.slug}
              track={track}
              to={"/learn/" + track.slug}
              action={action}
              progress={state.completed && path.total > 0 ? { count: path.count, total: path.total } : undefined}
              emptyMessage={state.catalog.data && !path.total ? "No lessons yet" : undefined}
            />;
          })}</div>
        </div>
        <div className="side-stack">
          <ChallengeProgressPanel token={accessToken} student={student} />
          <div className="panel classroom-prompt">
            <span className="classroom-symbol">
              <GraduationCap size={18} />
            </span>
            <div>
              <strong>Learning with a class?</strong>
              <p>Join with a teacher’s code or manage your class.</p>
            </div>
            <Link aria-label="Open classrooms" to="/classrooms">
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>
      {accessToken && <LearningCatalog modules={state.modules} completed={state.completed} />}
      <section className="bottom-note">
        <div className="note-icon">
          <ShieldCheck size={17} />
        </div>
        <span>
          <strong>Your progress belongs to you.</strong> It saves as you learn,
          and your answers stay private.
        </span>
        <span className="note-decoration">
          <Users size={16} />
        </span>
      </section>
    </main>
  );
}

type AdminSummary = {
  students: number;
  teachers: number;
  publishedLessons?: number;
  publishedChallenges?: number;
};
type AdminAccount = {
  id: string;
  displayName: string;
  email: string;
  roleName: string;
  status: string;
  createdAt: string;
};
type AdminLesson = {
  id: string;
  title: string;
  sequence: number;
  status: string;
  moduleTitle: string;
  publishedVersion: number | null;
};
type AdminChallenge = {
  id: string;
  language: string;
  title: string;
  difficulty: string;
  sequence: number;
  status: string;
};
type AdminSubmission = {
  id: string;
  title: string;
  description: string;
  status: string;
  fileName: string;
  fileSize: number;
  rejectionReason: string | null;
  createdAt: string;
  moduleId: string;
  moduleTitle: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
};
type AdminPageResult<T> = {
  data: T[];
  page: number;
  limit: number;
  total: number;
};
const ADMIN_PAGE_SIZE = 10;

async function getAdminData<T>(path: string): Promise<T> {
  const response = await apiFetch(path);
  if (!response.ok)
    throw new Error("Could not load the administrator dashboard.");
  return response.json() as Promise<T>;
}

function adminListPath(path: string, page: number, search = "", role?: string) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(ADMIN_PAGE_SIZE),
  });
  if (search.trim()) params.set("search", search.trim());
  if (role) params.set("role", role);
  return `${path}?${params.toString()}`;
}

function AdminPage({
  ready,
  user,
  token,
  setNotice,
}: {
  ready: boolean;
  user: User | null;
  token: string | null;
  setNotice: (message: string) => void;
}) {
  const superAdmin = user?.role === "Super Admin";
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [accounts, setAccounts] =
    useState<AdminPageResult<AdminAccount> | null>(null);
  const [lessons, setLessons] = useState<AdminPageResult<AdminLesson> | null>(
    null,
  );
  const [challenges, setChallenges] =
    useState<AdminPageResult<AdminChallenge> | null>(null);
  const [submissions, setSubmissions] =
    useState<AdminPageResult<AdminSubmission> | null>(null);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string>>({});
  const [roleBusy, setRoleBusy] = useState<string | null>(null);
  const [statusBusy, setStatusBusy] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { hash } = useLocation();
  useEffect(() => {
    if (loaded && hash === "#curriculum") document.getElementById("curriculum")?.scrollIntoView();
  }, [hash, loaded]);
  const [error, setError] = useState("");
  const [accountPage, setAccountPage] = useState(1);
  const [accountRole, setAccountRole] = useState("all");
  const [accountDraft, setAccountDraft] = useState("");
  const [accountSearch, setAccountSearch] = useState("");
  const [accountsBusy, setAccountsBusy] = useState(false);
  const [lessonPage, setLessonPage] = useState(1);
  const [lessonDraft, setLessonDraft] = useState("");
  const [lessonSearch, setLessonSearch] = useState("");
  const [lessonStatus, setLessonStatus] = useState("all");
  const [lessonLanguage, setLessonLanguage] = useState("all");
  const [lessonsBusy, setLessonsBusy] = useState(false);
  const [challengePage, setChallengePage] = useState(1);
  const [challengeDraft, setChallengeDraft] = useState("");
  const [challengeSearch, setChallengeSearch] = useState("");
  const [challengeLanguage, setChallengeLanguage] = useState("all");
  const [challengesBusy, setChallengesBusy] = useState(false);
  const [submissionPage, setSubmissionPage] = useState(1);
  const [submissionStatus, setSubmissionStatus] = useState("pending");
  const [submissionDraft, setSubmissionDraft] = useState("");
  const [submissionSearch, setSubmissionSearch] = useState("");
  const [submissionsBusy, setSubmissionsBusy] = useState(false);
  const [reviewing, setReviewing] = useState<AdminSubmission | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  useEffect(() => {
    if (!token || !["Admin", "Super Admin"].includes(user?.role ?? "")) return;
    let active = true;
    void Promise.all([
      getAdminData<AdminSummary>("/admin/dashboard"),
      getAdminData<AdminPageResult<AdminAccount>>(
        adminListPath("/admin/users", 1, "", "all"),
      ),
      superAdmin ? getAdminData<AdminPageResult<AdminLesson>>(
        adminListPath("/admin/dashboard/lessons", 1),
      ) : null,
      superAdmin ? getAdminData<AdminPageResult<AdminChallenge>>(
        adminListPath("/admin/dashboard/challenges", 1),
      ) : null,
      superAdmin ? getAdminData<AdminPageResult<AdminSubmission>>(
        "/admin/dashboard/submissions?page=1&limit=25&status=pending",
      ) : null,
    ])
      .then(
        ([
          nextSummary,
          nextAccounts,
          nextLessons,
          nextChallenges,
          nextSubmissions,
        ]) => {
          if (!active) return;
          setSummary(nextSummary);
          setAccounts(nextAccounts);
          setLessons(nextLessons);
          setChallenges(nextChallenges);
          setSubmissions(nextSubmissions);
        },
      )
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Could not load dashboard data.",
          );
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [token, user?.role, superAdmin]);
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  async function loadAccounts(page: number, role: string, search: string) {
    setAccountsBusy(true);
    setError("");
    try {
      const result = await getAdminData<AdminPageResult<AdminAccount>>(
        adminListPath("/admin/users", page, search, role),
      );
      setAccounts(result);
      setAccountPage(result.page);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load accounts.",
      );
    } finally {
      setAccountsBusy(false);
    }
  }
  async function updateAccountStatus(account: AdminAccount) {
    const status = account.status === "active" ? "inactive" : "active";
    setStatusBusy(account.id);
    setError("");
    try {
      const response = await apiFetch(`/admin/users/${account.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(result.message || "Could not update this account status.");
      setAccounts((current) =>
        current && {
          ...current,
          data: current.data.map((row) =>
            row.id === account.id ? { ...row, status } : row,
          ),
        },
      );
      setNotice(`${account.displayName}'s account is now ${status}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this account status.");
    } finally {
      setStatusBusy(null);
    }
  }

  async function updateAccountRole(account: AdminAccount) {
    const roleName = roleDrafts[account.id] ?? account.roleName;
    if (
      ["Admin", "Super Admin"].includes(account.roleName) ||
      roleName === account.roleName
    )
      return;
    setRoleBusy(account.id);
    setError("");
    try {
      const response = await apiFetch(`/admin/users/${account.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: roleName }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(" ")
            : result.message || "Could not update this account role.",
        );
      setAccounts((current) =>
        current
          ? {
              ...current,
              data: current.data.map((row) =>
                row.id === account.id ? { ...row, roleName } : row,
              ),
            }
          : current,
      );
      setRoleDrafts((current) => {
        const next = { ...current };
        delete next[account.id];
        return next;
      });
      try {
        setSummary(await getAdminData<AdminSummary>("/admin/dashboard"));
      } catch {
        /* The account role has already been saved; keep the current totals until the next dashboard refresh. */
      }
      setNotice(`${account.displayName} is now a ${roleName}.`);
    } catch (reason) {
      setRoleDrafts((current) => ({
        ...current,
        [account.id]: account.roleName,
      }));
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not update this account role.",
      );
    } finally {
      setRoleBusy(null);
    }
  }
  async function loadLessons(
    page: number,
    search: string,
    status = lessonStatus,
    language = lessonLanguage,
  ) {
    setLessonsBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(ADMIN_PAGE_SIZE),
        status,
        language,
      });
      if (search.trim()) params.set("search", search.trim());
      const result = await getAdminData<AdminPageResult<AdminLesson>>(
        `/admin/dashboard/lessons?${params.toString()}`,
      );
      setLessons(result);
      setLessonPage(result.page);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load lessons.",
      );
    } finally {
      setLessonsBusy(false);
    }
  }
  async function unpublishLesson(lesson: AdminLesson) {
    if (
      !window.confirm(
        `Unpublish “${lesson.title}”? Students will no longer see it, and existing completion records will be kept.`,
      )
    )
      return;
    setLessonsBusy(true);
    setError("");
    try {
      const response = await apiFetch(`/admin/lessons/${lesson.id}/unpublish`, {
        method: "PATCH",
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok)
        throw new Error(result.message || "Could not unpublish this lesson.");
      await Promise.all([
        loadLessons(lessonPage, lessonSearch),
        getAdminData<AdminSummary>("/admin/dashboard").then(setSummary),
      ]);
      setNotice("Lesson unpublished. Student completion history was retained.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not unpublish this lesson.",
      );
    } finally {
      setLessonsBusy(false);
    }
  }
  async function republishLesson(lesson: AdminLesson) {
    setLessonsBusy(true);
    setError("");
    try {
      const response = await apiFetch(`/admin/lessons/${lesson.id}/republish`, {
        method: "PATCH",
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok)
        throw new Error(result.message || "Could not republish this lesson.");
      await Promise.all([
        loadLessons(lessonPage, lessonSearch),
        getAdminData<AdminSummary>("/admin/dashboard").then(setSummary),
      ]);
      setNotice("Lesson republished and available to students.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not republish this lesson.",
      );
    } finally {
      setLessonsBusy(false);
    }
  }
  async function loadChallenges(
    page: number,
    search: string,
    language = challengeLanguage,
  ) {
    setChallengesBusy(true);
    setError("");
    try {
      const result = await getAdminData<AdminPageResult<AdminChallenge>>(
        `/admin/dashboard/challenges?${new URLSearchParams({ page: String(page), limit: String(ADMIN_PAGE_SIZE), search: search.trim(), language }).toString()}`,
      );
      setChallenges(result);
      setChallengePage(result.page);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load challenges.",
      );
    } finally {
      setChallengesBusy(false);
    }
  }
  async function loadSubmissions(page: number, status: string, search: string) {
    setSubmissionsBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(ADMIN_PAGE_SIZE),
        status,
      });
      if (search.trim()) params.set("search", search.trim());
      const result = await getAdminData<AdminPageResult<AdminSubmission>>(
        `/admin/dashboard/submissions?${params.toString()}`,
      );
      setSubmissions(result);
      setSubmissionPage(result.page);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not load lesson submissions.",
      );
    } finally {
      setSubmissionsBusy(false);
    }
  }
  async function openSubmission(submission: AdminSubmission) {
    setReviewing(submission);
    setRejectionReason("");
    setPreviewUrl("");
    try {
      const response = await apiFetch(
        `/admin/dashboard/submissions/${submission.id}/file`,
      );
      if (!response.ok) throw new Error("Could not open the uploaded PDF.");
      setPreviewUrl(URL.createObjectURL(await response.blob()));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not open the uploaded PDF.",
      );
    }
  }
  async function decideSubmission(decision: "approve" | "reject") {
    if (
      !reviewing ||
      (decision === "reject" && rejectionReason.trim().length < 5)
    )
      return;
    setReviewBusy(true);
    setError("");
    try {
      const response = await apiFetch(
        `/admin/dashboard/submissions/${reviewing.id}/${decision}`,
        {
          method: "POST",
          headers:
            decision === "reject"
              ? { "Content-Type": "application/json" }
              : undefined,
          body:
            decision === "reject"
              ? JSON.stringify({ reason: rejectionReason })
              : undefined,
        },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok)
        throw new Error(
          body.message ?? `Could not ${decision} this submission.`,
        );
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
      setReviewing(null);
      setRejectionReason("");
      await loadSubmissions(submissionPage, submissionStatus, submissionSearch);
      if (decision === "approve") {
        const [nextSummary, nextLessons] = await Promise.all([
          getAdminData<AdminSummary>("/admin/dashboard"),
          getAdminData<AdminPageResult<AdminLesson>>(
            adminListPath("/admin/dashboard/lessons", lessonPage, lessonSearch),
          ),
        ]);
        setSummary(nextSummary);
        setLessons(nextLessons);
      }
      setNotice(
        decision === "approve"
          ? "Lesson approved and published in the selected module."
          : "Lesson rejected. The teacher can see your feedback.",
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : `Could not ${decision} this submission.`,
      );
    } finally {
      setReviewBusy(false);
    }
  }
  function accountSearchSubmit(event: FormEvent) {
    event.preventDefault();
    setAccountSearch(accountDraft);
    void loadAccounts(1, accountRole, accountDraft);
  }
  function lessonSearchSubmit(event: FormEvent) {
    event.preventDefault();
    setLessonSearch(lessonDraft);
    void loadLessons(1, lessonDraft, lessonStatus, lessonLanguage);
  }
  function challengeSearchSubmit(event: FormEvent) {
    event.preventDefault();
    setChallengeSearch(challengeDraft);
    void loadChallenges(1, challengeDraft, challengeLanguage);
  }
  function submissionSearchSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmissionSearch(submissionDraft);
    void loadSubmissions(1, submissionStatus, submissionDraft);
  }

  if (!ready)
    return (
      <main className="admin-page">
        <div className="panel admin-message">Loading your account…</div>
      </main>
    );
  if (!user)
    return (
      <main className="admin-page">
        <div className="panel admin-message">
          <h1>Admin sign-in required</h1>
          <p>
            Sign in with an Admin or Super Admin account to view this dashboard.
          </p>
          <Link className="button button-primary" to="/login">
            Sign in <ArrowRight size={15} />
          </Link>
        </div>
      </main>
    );
  if (!["Admin", "Super Admin"].includes(user.role))
    return <Navigate to="/" replace />;
  if (!loaded)
    return (
      <main className="admin-page">
        <div className="panel admin-message">
          Loading administrator dashboard…
        </div>
      </main>
    );

  return (
    <main className="admin-page">
      <div className="admin-heading workspace-heading">
        <div>
          <h1>{superAdmin ? "Super Admin dashboard" : "Account management"}</h1>
          <p className="welcome-subtitle">
            {superAdmin
              ? "Manage accounts, review lesson submissions, and oversee published curriculum."
              : "Manage student and teacher roles and account access."}
          </p>
        </div>
        <ShieldCheck size={28} />
      </div>
      {error && (
        <div className="admin-error" role="alert">
          {error}
          <button
            onClick={() => setNotice(error)}
            aria-label="Show dashboard error"
          >
            Details
          </button>
        </div>
      )}
      <section className={superAdmin ? "admin-stats" : "admin-stats account-stats"} aria-label={superAdmin ? "Platform totals" : "Account totals"}>
        <Stat
          icon={<Users />}
          label="REGISTERED STUDENTS"
          value={(summary?.students ?? 0).toLocaleString()}
          detail="All account statuses"
          color="blue"
        />
        <Stat
          icon={<GraduationCap />}
          label="REGISTERED TEACHERS"
          value={(summary?.teachers ?? 0).toLocaleString()}
          detail="All account statuses"
          color="green"
        />
        {superAdmin && <><Stat
          icon={<BookOpen />}
          label="PUBLISHED LESSONS"
          value={(summary?.publishedLessons ?? 0).toLocaleString()}
          detail="With a published version"
          color="gold"
        />
        <Stat
          icon={<Code2 />}
          label="PUBLISHED CHALLENGES"
          value={(summary?.publishedChallenges ?? 0).toLocaleString()}
          detail="Available to learners"
          color="orange"
        /></>}
      </section>

      {superAdmin && <section className="panel admin-list-panel">
        <div className="admin-section-heading">
          <div>
            <p className="eyebrow">TEACHER PROPOSALS</p>
            <h2>
              Lesson submissions <small>{submissions?.total ?? 0}</small>
            </h2>
          </div>
          <form className="admin-filters" onSubmit={submissionSearchSubmit}>
            <label className="admin-search">
              <Search size={15} />
              <input
                value={submissionDraft}
                onChange={(event) => setSubmissionDraft(event.target.value)}
                placeholder="Search title or teacher"
                aria-label="Search lesson submissions"
              />
            </label>
            <select
              value={submissionStatus}
              aria-label="Filter lesson submissions"
              onChange={(event) => {
                const status = event.target.value;
                setSubmissionStatus(status);
                setReviewing(null);
                setPreviewUrl("");
                void loadSubmissions(1, status, submissionSearch);
              }}
            >
              <option value="pending">Pending review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All submissions</option>
            </select>
            <button className="button button-primary" type="submit">
              Search
            </button>
          </form>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Lesson</th>
                <th>Teacher</th>
                <th>Module</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Review</th>
              </tr>
            </thead>
            <tbody>
              {submissions?.data.map((submission) => (
                <tr key={submission.id}>
                  <td>{submission.title}</td>
                  <td>
                    {submission.teacherName}
                    <small className="admin-cell-subtitle">
                      {submission.teacherEmail}
                    </small>
                  </td>
                  <td>{submission.moduleTitle}</td>
                  <td>{new Date(submission.createdAt).toLocaleDateString()}</td>
                  <td>
                    <span
                      className={`admin-status status-${submission.status}`}
                    >
                      {submission.status}
                    </span>
                  </td>
                  <td>
                    <button
                      className="admin-table-action"
                      onClick={() => void openSubmission(submission)}
                    >
                      {submission.status === "pending"
                        ? "Review PDF"
                        : "View PDF"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!submissionsBusy && !submissions?.data.length && (
            <p className="admin-empty">No lesson submissions in this view.</p>
          )}
          {submissionsBusy && (
            <p className="admin-empty">Loading lesson submissions…</p>
          )}
        </div>
        <AdminPager
          page={submissionPage}
          limit={submissions?.limit ?? ADMIN_PAGE_SIZE}
          total={submissions?.total ?? 0}
          busy={submissionsBusy}
          onPage={(page) =>
            void loadSubmissions(page, submissionStatus, submissionSearch)
          }
        />
        {reviewing && (
          <div className="submission-review">
            <div className="submission-review-copy">
              <div>
                <p className="eyebrow">
                  LESSON PROPOSAL · {reviewing.status.toUpperCase()}
                </p>
                <h3>{reviewing.title}</h3>
                <p>
                  By {reviewing.teacherName} · {reviewing.moduleTitle}
                </p>
                <p>{reviewing.description}</p>
                <small>
                  {reviewing.fileName} ·{" "}
                  {(reviewing.fileSize / 1024 / 1024).toFixed(2)} MiB
                </small>
              </div>
              <button
                className="text-button"
                onClick={() => {
                  setReviewing(null);
                  setPreviewUrl("");
                }}
              >
                Close
              </button>
            </div>
            {previewUrl ? (
              <iframe
                className="submission-pdf-preview"
                src={previewUrl}
                title={`PDF preview for ${reviewing.title}`}
              />
            ) : (
              <p className="admin-empty">Loading PDF preview…</p>
            )}
            {reviewing.status === "pending" && (
              <div className="submission-review-actions">
                <button
                  className="button button-primary"
                  disabled={reviewBusy}
                  onClick={() => void decideSubmission("approve")}
                >
                  {reviewBusy ? "Saving…" : "Approve and publish"}
                </button>
                <label>
                  Rejection reason
                  <textarea
                    required
                    minLength={5}
                    maxLength={2000}
                    value={rejectionReason}
                    onChange={(event) => setRejectionReason(event.target.value)}
                    placeholder="Explain what the teacher should revise."
                  />
                </label>
                <button
                  className="button button-secondary"
                  disabled={reviewBusy || rejectionReason.trim().length < 5}
                  onClick={() => void decideSubmission("reject")}
                >
                  Reject submission
                </button>
              </div>
            )}
            {reviewing.status === "rejected" && reviewing.rejectionReason && (
              <p className="submission-rejection-note">
                <strong>Feedback sent to teacher:</strong>{" "}
                {reviewing.rejectionReason}
              </p>
            )}
          </div>
        )}
      </section>}

      <section className="panel admin-list-panel">
        <div className="admin-section-heading">
          <div>
            <h2>
              {superAdmin ? "All accounts" : "Student and teacher accounts"} <small>{accounts?.total ?? 0}</small>
            </h2>
          </div>
          <form className="admin-filters" onSubmit={accountSearchSubmit}>
            <label className="admin-search">
              <Search size={15} />
              <input
                value={accountDraft}
                onChange={(event) => setAccountDraft(event.target.value)}
                placeholder="Search name or email"
                aria-label="Search accounts"
              />
            </label>
            <select
              value={accountRole}
              aria-label="Filter accounts by role"
              onChange={(event) => {
                const role = event.target.value;
                setAccountRole(role);
                void loadAccounts(1, role, accountSearch);
              }}
            >
              <option value="all">All roles</option>
              <option value="Student">Students</option>
              <option value="Teacher">Teachers</option>
              {superAdmin && <>
                <option value="Admin">Admins</option>
                <option value="Super Admin">Super Admins</option>
              </>}
            </select>
            <button className="button button-primary" type="submit">
              Search
            </button>
          </form>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Registered</th>
              </tr>
            </thead>
            <tbody>
              {accounts?.data.map((account) => (
                <tr key={account.id}>
                  <td>{account.displayName}</td>
                  <td>{account.email}</td>
                  <td>
                    {["Admin", "Super Admin"].includes(account.roleName) ? (
                      <span
                        className={`admin-role role-${account.roleName.toLowerCase()}`}
                      >
                        {account.roleName}
                      </span>
                    ) : (
                      <div className="account-role-control">
                        <select
                          aria-label={`Role for ${account.displayName}`}
                          value={roleDrafts[account.id] ?? account.roleName}
                          onChange={(event) =>
                            setRoleDrafts((current) => ({
                              ...current,
                              [account.id]: event.target.value,
                            }))
                          }
                        >
                          <option value="Student">Student</option>
                          <option value="Teacher">Teacher</option>
                        </select>
                        <button
                          className="admin-table-action"
                          disabled={
                            roleBusy !== null || statusBusy !== null ||
                            (roleDrafts[account.id] ?? account.roleName) ===
                              account.roleName
                          }
                          onClick={() => void updateAccountRole(account)}
                        >
                          {roleBusy === account.id ? "Saving…" : "Save"}
                        </button>
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="account-role-control">
                      <span className={`admin-status status-${account.status}`}>
                        {account.status}
                      </span>
                      {account.roleName !== "Super Admin" && (account.roleName !== "Admin" || superAdmin) && (
                        <button
                          className="admin-table-action"
                          aria-label={`${account.status === "active" ? "Deactivate" : "Activate"} account for ${account.displayName}`}
                          disabled={statusBusy !== null || roleBusy !== null}
                          onClick={() => void updateAccountStatus(account)}
                        >
                          {statusBusy === account.id ? "Saving…" : account.status === "active" ? "Deactivate" : "Activate"}
                        </button>
                      )}
                    </div>
                  </td>
                  <td>{new Date(account.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!accountsBusy && !accounts?.data.length && (
            <p className="admin-empty">No accounts match this search.</p>
          )}
          {accountsBusy && <p className="admin-empty">Loading accounts…</p>}
        </div>
        <AdminPager
          page={accountPage}
          limit={accounts?.limit ?? ADMIN_PAGE_SIZE}
          total={accounts?.total ?? 0}
          busy={accountsBusy}
          onPage={(page) => void loadAccounts(page, accountRole, accountSearch)}
        />
      </section>

      {superAdmin && <div className="admin-content-grid">
        <section className="panel admin-list-panel">
          <div className="admin-section-heading">
            <div>
              <p className="eyebrow">LEARNING CONTENT</p>
              <h2>
                Lessons <small>{lessons?.total ?? 0}</small>
              </h2>
            </div>
            <form
              className="admin-filters admin-content-filter"
              onSubmit={lessonSearchSubmit}
            >
              <label className="admin-search">
                <Search size={15} />
                <input
                  value={lessonDraft}
                  onChange={(event) => setLessonDraft(event.target.value)}
                  placeholder="Search lessons"
                  aria-label="Search lessons"
                />
              </label>
              <select
                aria-label="Filter learning content by programming language"
                value={lessonLanguage}
                onChange={(event) => {
                  const language = event.target.value;
                  setLessonLanguage(language);
                  void loadLessons(1, lessonSearch, lessonStatus, language);
                }}
              >
                <option value="all">All languages</option>
                <option value="java">Java</option>
                <option value="csharp">C#</option>
                <option value="python">Python</option>
                <option value="other">Other</option>
              </select>
              <select
                aria-label="Filter lesson publication status"
                value={lessonStatus}
                onChange={(event) => {
                  const status = event.target.value;
                  setLessonStatus(status);
                  void loadLessons(1, lessonSearch, status);
                }}
              >
                <option value="all">All lessons</option>
                <option value="published">Published</option>
                <option value="unpublished">Unpublished</option>
              </select>
              <button className="button button-primary" type="submit">
                Search
              </button>
            </form>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Lesson</th>
                  <th>Module</th>
                  <th>Version</th>
                  <th>Lesson status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {lessons?.data.map((lesson) => (
                  <tr key={lesson.id}>
                    <td>{lesson.title}</td>
                    <td>{lesson.moduleTitle}</td>
                    <td>
                      {lesson.publishedVersion
                        ? `v${lesson.publishedVersion}`
                        : "—"}
                    </td>
                    <td>
                      <span className={`admin-status status-${lesson.status}`}>
                        {lesson.status === "published"
                          ? "Published"
                          : "Unpublished"}
                      </span>
                    </td>
                    <td>
                      {lesson.status === "published" ? (
                        <button
                          className="admin-table-action danger-action"
                          disabled={lessonsBusy}
                          onClick={() => void unpublishLesson(lesson)}
                        >
                          Unpublish
                        </button>
                      ) : (
                        <button
                          className="admin-table-action"
                          disabled={lessonsBusy}
                          onClick={() => void republishLesson(lesson)}
                        >
                          Republish
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!lessonsBusy && !lessons?.data.length && (
              <p className="admin-empty">No lessons found in this view.</p>
            )}
            {lessonsBusy && <p className="admin-empty">Loading lessons…</p>}
          </div>
          <AdminPager
            page={lessonPage}
            limit={lessons?.limit ?? ADMIN_PAGE_SIZE}
            total={lessons?.total ?? 0}
            busy={lessonsBusy}
            onPage={(page) =>
              void loadLessons(page, lessonSearch, lessonStatus)
            }
          />
        </section>
        <section className="panel admin-list-panel">
          <div className="admin-section-heading">
            <div>
              <p className="eyebrow">PRACTICE</p>
              <h2>
                Published challenges <small>{challenges?.total ?? 0}</small>
              </h2>
            </div>
            <form
              className="admin-filters admin-content-filter"
              onSubmit={challengeSearchSubmit}
            >
              <label className="admin-search">
                <Search size={15} />
                <input
                  value={challengeDraft}
                  onChange={(event) => setChallengeDraft(event.target.value)}
                  placeholder="Search challenges"
                  aria-label="Search published challenges"
                />
              </label>
              <select
                aria-label="Filter published challenges by programming language"
                value={challengeLanguage}
                onChange={(event) => {
                  const language = event.target.value;
                  setChallengeLanguage(language);
                  void loadChallenges(1, challengeSearch, language);
                }}
              >
                <option value="all">All languages</option>
                <option value="java">Java</option>
                <option value="csharp">C#</option>
                <option value="python">Python</option>
              </select>
              <button className="button button-primary" type="submit">
                Search
              </button>
            </form>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Challenge</th>
                  <th>Language</th>
                  <th>Difficulty</th>
                  <th>Sequence</th>
                </tr>
              </thead>
              <tbody>
                {challenges?.data.map((challenge) => (
                  <tr key={challenge.id}>
                    <td>{challenge.title}</td>
                    <td>
                      {challenge.language === "csharp"
                        ? "C#"
                        : challenge.language === "python"
                          ? "Python"
                          : "Java"}
                    </td>
                    <td>
                      <span className="admin-difficulty">
                        {challenge.difficulty}
                      </span>
                    </td>
                    <td>{challenge.sequence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!challengesBusy && !challenges?.data.length && (
              <p className="admin-empty">No published challenges found.</p>
            )}
            {challengesBusy && (
              <p className="admin-empty">Loading challenges…</p>
            )}
          </div>
          <AdminPager
            page={challengePage}
            limit={challenges?.limit ?? ADMIN_PAGE_SIZE}
            total={challenges?.total ?? 0}
            busy={challengesBusy}
            onPage={(page) => void loadChallenges(page, challengeSearch)}
          />
        </section>
      </div>}
    </main>
  );
}

function AdminPager({
  page,
  limit,
  total,
  busy,
  onPage,
}: {
  page: number;
  limit: number;
  total: number;
  busy: boolean;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="admin-pager">
      <span>
        {total
          ? `${(page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total}`
          : "0 results"}
      </span>
      <div>
        <button disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <strong>
          Page {page} of {pages}
        </strong>
        <button
          disabled={busy || page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function CodeItSupport({ token }: { token: string | null }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<
    Array<{
      role: "user" | "assistant";
      text: string;
      sources?: Array<{ type: string; title: string; url: string }>;
    }>
  >([
    {
      role: "assistant",
      text: "Hi! I can help you find information in CodeIT lessons and challenges. What are you working on?",
    },
  ]);
  const [busy, setBusy] = useState(false);
  const endOfMessages = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endOfMessages.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, open]);

  async function ask(event: FormEvent) {
    event.preventDefault();
    const prompt = question.trim();
    if (!token || !prompt || busy) return;
    setMessages((current) => [...current, { role: "user", text: prompt }]);
    setQuestion("");
    setBusy(true);
    try {
      const response = await apiFetch("/support/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        answer?: string;
        sources?: Array<{ type: string; title: string; url: string }>;
        message?: string;
      };
      if (!response.ok)
        throw new Error(
          payload.message ||
            "AI support is temporarily unavailable. Please try again later.",
        );
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text:
            payload.answer || "I couldn’t find an answer in CodeIT content.",
          sources: payload.sources ?? [],
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text:
            error instanceof Error
              ? error.message
              : "AI support is temporarily unavailable. Please try again later.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="codeit-support">
      {open && (
        <section
          className="codeit-support-panel"
          aria-label="CodeIT support conversation"
        >
          <header>
            <div className="support-agent-mark">
              <MessageCircle size={17} />
            </div>
            <div className="support-agent-title">
              <strong>CodeIT Support</strong>
              <small>Answers from lessons and challenges</small>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
            >
              <X size={17} />
            </button>
          </header>
          <div className="codeit-support-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`support-message support-message-${message.role}`}
              >
                <span>
                  {message.role === "assistant" ? "CodeIT Support" : "You"}
                </span>
                <p>{message.text}</p>
                {message.sources?.length ? (
                  <div className="support-source-links">
                    {message.sources.map((source, sourceIndex) => (
                      <Link
                        key={`${source.title}-${sourceIndex}`}
                        to={source.url}
                      >
                        {source.type === "lesson" ? (
                          <BookOpen size={12} />
                        ) : source.type === "challenge" ? (
                          <Code2 size={12} />
                        ) : (
                          <CircleHelp size={12} />
                        )}{" "}
                        {source.title}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            {busy && (
              <div className="support-message support-message-assistant">
                <span>CodeIT Support</span>
                <p className="support-typing">
                  <i />
                  <i />
                  <i /> Searching CodeIT resources…
                </p>
              </div>
            )}
            <div ref={endOfMessages} />
          </div>
          <form onSubmit={(event) => void ask(event)}>
            <input
              maxLength={1000}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Write a message…"
              aria-label="Your message"
            />
            <button
              className="support-send-button"
              disabled={busy || !question.trim()}
              aria-label="Send message"
            >
              <ArrowRight size={17} />
            </button>
          </form>
          <small className="support-grounding-note">
            Replies are based only on CodeIT content.
          </small>
        </section>
      )}
      <button
        className="codeit-support-toggle"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <MessageCircle size={18} />
        {open ? "Close chat" : "Support"}
      </button>
    </aside>
  );
}
type LessonDetail = {
  id: string;
  title: string;
  module: { title: string };
  version: { id: string; versionNumber: number; content: string };
  attachment: { fileName: string; url: string } | null;
  nextLesson: { id: string; title: string } | null;
};

function LearningCatalog({ modules, completed }: { modules: CourseModule[]; completed: Set<string> | null }) {
  const [language, setLanguage] = useState(() => {
    const saved = sessionStorage.getItem("codeit-lesson-language");
    return saved && ["all", "java", "csharp", "python"].includes(saved)
      ? saved
      : "all";
  });
  useEffect(() => {
    sessionStorage.setItem("codeit-lesson-language", language);
  }, [language]);
  const { hash } = useLocation();
  const available = modules.length > 0;
  useEffect(() => {
    if (available && hash === "#curriculum") document.getElementById("curriculum")?.scrollIntoView();
  }, [available, hash]);
  if (!available) return null;
  const visibleModules = modules.filter(
    (module) => language === "all" || module.language === language,
  );
  return (
    <section id="curriculum" className="catalog-card">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">YOUR CURRICULUM</p>
          <h2>Pick up a new concept</h2>
        </div>
        <BookOpen size={20} color="#6985e1" />
      </div>
      <div
        className="catalog-language-filter"
        role="group"
        aria-label="Filter lessons by programming language"
      >
        {[
          ["all", "All languages"],
          ["java", "Java"],
          ["csharp", "C#"],
          ["python", "Python"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={language === value ? "active" : ""}
            onClick={() => setLanguage(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {!visibleModules.length && (
        <p className="admin-empty">
          No lessons are available for this language yet.
        </p>
      )}
      {visibleModules.map((module) => (
        <div className="catalog-module" key={module.id}>
          <h3>{module.title}</h3>
          {module.lessons.map((lesson) => (
            <Link
              className="catalog-lesson"
              to={`/lessons/${lesson.id}`}
              key={lesson.id}
            >
              <span>
                <BookOpen size={16} />
              </span>
              <strong>{lesson.title}</strong>
              <small>{completed?.has(lesson.id) ? "Completed" : "Lesson " + lesson.sequence}</small>
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
      ))}
    </section>
  );
}

type ClassroomActivity = {
  id: string;
  challengeId: string;
  language: string;
  title: string;
  difficulty: string;
  assignedAt?: string;
};
type ClassroomSummary = {
  id: string;
  name: string;
  joinCode: string;
  activeMemberCount: number;
  pendingRequestCount: number;
  activities: ClassroomActivity[];
};
type ClassroomLessonPost = {
  id: string;
  title: string;
  description: string;
  fileName: string;
  fileSize: number;
  createdAt: string;
};

function ClassroomLessonPostPanel({
  creating, classroomId,
  setNotice,
}: {
  classroomId: string;
  creating: boolean;
  setNotice: (message: string) => void;
}) {
  const listPath = "/classrooms/" + classroomId + "/materials";
  const navigate = useNavigate();
  const [posts, setPosts] = useState<ClassroomLessonPost[]>([]);
  const [previewUrl, setPreviewUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  async function refresh() {
    const response = await apiFetch(
      `/classrooms/${classroomId}/lessons/teacher`,
    );
    if (!response.ok) throw new Error("Could not load classroom lessons.");
    setPosts((await response.json()) as ClassroomLessonPost[]);
  }
  useEffect(() => {
    if (creating) return;
    void refresh().catch((error: unknown) =>
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not load classroom lessons.",
      ),
    );
  }, [classroomId]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setNotice("Choose a PDF lesson file.");
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append("title", title);
      body.append("description", description);
      body.append("file", file);
      const response = await apiFetch(`/classrooms/${classroomId}/lessons`, {
        method: "POST",
        body,
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || "Could not post this lesson.");
      setTitle("");
      setDescription("");
      setFile(null);
      navigate(listPath);
      setNotice("Lesson posted to this classroom.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not post this lesson.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function open(post: ClassroomLessonPost) {
    try {
      const response = await apiFetch(
        `/classrooms/${classroomId}/lessons/${post.id}/teacher-file`,
      );
      if (!response.ok)
        throw new Error("Could not open this classroom lesson.");
      setPreviewUrl(URL.createObjectURL(await response.blob()));
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not open this classroom lesson.",
      );
    }
  }
  return (
    <section className="classroom-lessons teacher-tool-card">
      <div className="teaching-heading"><h2>{creating ? "Post material" : "Materials"}</h2>{creating ? <Link to={listPath}>Cancel</Link> : <Link className="button button-primary" to={listPath + "/new"}>Post material</Link>}</div>
      {creating && <p>Share a PDF with students in this classroom.</p>}
      {creating && <form
        className="teacher-submission-form"
        onSubmit={(event) => void submit(event)}
      >
        <label>
          Lesson title
          <input
            required
            minLength={2}
            maxLength={180}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="teacher-file-field">
          PDF lesson file
          <input
            required
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <small>
            {file ? `Selected: ${file.name}` : "Choose a PDF · up to 10 MiB"}
          </small>
        </label>
        <label className="teacher-description-field">
          Description
          <textarea
            required
            minLength={10}
            maxLength={5000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <button
          className="button button-primary classroom-upload-button"
          disabled={
            busy ||
            !file ||
            title.trim().length < 2 ||
            description.trim().length < 10
          }
        >
          {busy ? (
            <>
              <LoaderCircle className="upload-button-spinner" size={17} />{" "}
              Uploading lesson…
            </>
          ) : (
            <>
              <Upload size={17} /> Post material
            </>
          )}
        </button>
      </form>}
      {!creating && <>
      {posts.map((post) => (
        <article className="classroom-lesson-row" key={post.id}>
          <div>
            <strong>{post.title}</strong>
            <small>
              {post.fileName} · {new Date(post.createdAt).toLocaleDateString()}
            </small>
            <p>{post.description}</p>
          </div>
          <button
            className="button button-secondary classroom-open-button"
            onClick={() => void open(post)}
          >
            Open PDF
          </button>
        </article>
      ))}
      {!posts.length && (
        <p className="classroom-muted">No classroom lessons posted yet.</p>
      )}
      {previewUrl && (
        <div
          className="classroom-pdf-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Classroom lesson PDF"
        >
          <div className="classroom-pdf-viewer">
            <div className="classroom-pdf-toolbar">
              <strong>Classroom lesson preview</strong>
              <button
                className="button button-secondary"
                onClick={() => {
                  URL.revokeObjectURL(previewUrl);
                  setPreviewUrl("");
                }}
              >
                Close preview <X size={15} />
              </button>
            </div>
            <iframe src={previewUrl} title="Classroom lesson PDF preview" />
          </div>
        </div>
      )}
      </>}
    </section>
  );
}

function StudentClassroomLessons({
  classroomId,
  setNotice,
}: {
  classroomId: string;
  setNotice: (message: string) => void;
}) {
  const [posts, setPosts] = useState<ClassroomLessonPost[]>([]);
  const [previewUrl, setPreviewUrl] = useState("");
  useEffect(() => {
    let active = true;
    void apiFetch(`/classrooms/${classroomId}/lessons/student`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load classroom lessons.");
        const rows = (await response.json()) as ClassroomLessonPost[];
        if (active) setPosts(rows);
      })
      .catch((error: unknown) => {
        if (active)
          setNotice(
            error instanceof Error
              ? error.message
              : "Could not load classroom lessons.",
          );
      });
    return () => {
      active = false;
    };
  }, [classroomId]);
  async function open(post: ClassroomLessonPost) {
    try {
      const response = await apiFetch(
        `/classrooms/${classroomId}/lessons/${post.id}/student-file`,
      );
      if (!response.ok)
        throw new Error("Could not open this classroom lesson.");
      setPreviewUrl(URL.createObjectURL(await response.blob()));
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not open this classroom lesson.",
      );
    }
  }
  return (
    <div className="panel teaching-section">
      <h3>Classroom lessons</h3>
      {posts.map((post) => (
        <article className="classroom-lesson-row" key={post.id}>
          <div>
            <strong>{post.title}</strong>
            <small>
              {post.fileName} · {new Date(post.createdAt).toLocaleDateString()}
            </small>
            <p>{post.description}</p>
          </div>
          <button
            className="button button-secondary classroom-open-button"
            onClick={() => void open(post)}
          >
            Open PDF
          </button>
        </article>
      ))}
      {!posts.length && (
        <p className="classroom-muted">
          No lessons have been posted to this classroom yet.
        </p>
      )}
      {previewUrl && (
        <div
          className="classroom-pdf-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Classroom lesson PDF"
        >
          <div className="classroom-pdf-viewer">
            <div className="classroom-pdf-toolbar">
              <strong>Classroom lesson preview</strong>
              <button
                className="button button-secondary"
                onClick={() => {
                  URL.revokeObjectURL(previewUrl);
                  setPreviewUrl("");
                }}
              >
                Close preview <X size={15} />
              </button>
            </div>
            <iframe src={previewUrl} title="Classroom lesson PDF preview" />
          </div>
        </div>
      )}
    </div>
  );
}

type QuizQuestionDraft = {
  prompt: string;
  choices: { text: string; correct: boolean }[];
};
type ClassroomQuiz = {
  id: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  timeLimitMinutes: number | null;
  questionCount: number;
  submissionCount?: number;
  attemptCount?: number;
  attemptId?: string | null;
  startedAt?: string | null;
  submittedAt?: string | null;
  scorePercent?: number | null;
  correctCount?: number | null;
  answeredQuestionCount?: number | null;
};
const blankQuizQuestion = (): QuizQuestionDraft => ({
  prompt: "",
  choices: [
    { text: "", correct: true },
    { text: "", correct: false },
    { text: "", correct: false },
    { text: "", correct: false },
  ],
});

function TeacherClassroomQuizzes({
  classroomId, creating, editingId,
  setNotice,
}: {
  classroomId: string;
  creating: boolean;
  editingId?: string;
  setNotice: (message: string) => void;
}) {
  const [quizzes, setQuizzes] = useState<ClassroomQuiz[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [timeLimit, setTimeLimit] = useState("");
  const [questions, setQuestions] = useState<QuizQuestionDraft[]>([
    blankQuizQuestion(),
  ]);
  const listPath = "/classrooms/" + classroomId + "/quizzes";
  const navigate = useNavigate();
  const [editReady, setEditReady] = useState(false);
  const [editError, setEditError] = useState(false);
  const [results, setResults] = useState<{
    quiz: { title: string };
    results: {
      studentId: string;
      displayName: string;
      scorePercent: number;
      correctCount: number;
      questionCount: number;
      submittedAt: string;
    }[];
  } | null>(null);
  const [busy, setBusy] = useState(false);
  async function refresh() {
    const response = await apiFetch(
      `/classrooms/${classroomId}/quizzes/teacher`,
    );
    if (!response.ok) throw new Error("Could not load classroom quizzes.");
    setQuizzes((await response.json()) as ClassroomQuiz[]);
  }
  useEffect(() => {
    if (creating) return;
    if (!editingId) {
      void refresh().catch(() => setNotice("Could not load classroom quizzes."));
      return;
    }
    let current = true;
    void apiFetch(listPath + "/" + editingId + "/teacher").then(async response => {
      if (!response.ok) throw Error();
      const quiz = await response.json() as ClassroomQuiz & { questions: QuizQuestionDraft[] };
      if (!current) return;
      setTitle(quiz.title);
      setDescription(quiz.description ?? "");
      if (quiz.dueAt) {
        const date = new Date(quiz.dueAt);
        setDueAt(new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16));
      }
      setTimeLimit(quiz.timeLimitMinutes ? String(quiz.timeLimitMinutes) : "");
      setQuestions(quiz.questions);
      setEditReady(true);
    }).catch(() => { if (current) setEditError(true); });
    return () => { current = false; };
  }, [classroomId, creating, editingId, listPath, setNotice]);
  function changeQuestion(
    questionIndex: number,
    update: (question: QuizQuestionDraft) => QuizQuestionDraft,
  ) {
    setQuestions((current) =>
      current.map((question, index) =>
        index === questionIndex ? update(question) : question,
      ),
    );
  }
  async function saveQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = {
        title,
        description,
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
        timeLimitMinutes: timeLimit ? Number(timeLimit) : null,
        questions,
      };
      const response = await apiFetch(
        `/classrooms/${classroomId}/quizzes${editingId ? `/${editingId}` : ""}`,
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Could not save quiz.");
      navigate(listPath);
      setNotice(editingId ? "Quiz updated." : "Quiz posted to this classroom.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not save quiz.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function showResults(quiz: ClassroomQuiz) {
    try {
      const response = await apiFetch(
        `/classrooms/${classroomId}/quizzes/${quiz.id}/results`,
      );
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.message || "Could not load quiz results.");
      setResults(body);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not load quiz results.",
      );
    }
  }
  return (
    <section className="classroom-quiz-panel teacher-tool-card">
      <div className="teaching-heading"><h2>{editingId ? "Edit quiz" : creating ? "Create quiz" : "Quizzes"}</h2>
        {editingId || creating ? <Link to={listPath}>Cancel</Link> : <Link className="button button-primary" to={listPath + "/new"}>Create quiz</Link>}
      </div>
      {editingId && !editReady && <p role="status">{editError ? "Could not load this quiz." : "Loading quiz…"}</p>}
      {(creating || editReady) && <form className="quiz-builder" onSubmit={(event) => void saveQuiz(event)}>
        <label>
          Quiz title
          <input
            required
            minLength={2}
            maxLength={180}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label>
          Description <small>Optional</small>
          <textarea
            maxLength={1000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <div className="quiz-settings">
          <label>
            Due date <small>Optional</small>
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
            />
          </label>
          <label>
            Time limit in minutes <small>Optional · 1–180</small>
            <input
              type="number"
              min={1}
              max={180}
              value={timeLimit}
              onChange={(event) => setTimeLimit(event.target.value)}
            />
          </label>
        </div>
        {questions.map((question, questionIndex) => (
          <fieldset className="quiz-question-editor" key={questionIndex}>
            <legend>Question {questionIndex + 1}</legend>
            <label>
              Question prompt
              <textarea
                required
                minLength={2}
                maxLength={1000}
                value={question.prompt}
                onChange={(event) =>
                  changeQuestion(questionIndex, (current) => ({
                    ...current,
                    prompt: event.target.value,
                  }))
                }
              />
            </label>
            <p>Select the radio button beside the correct answer.</p>
            {question.choices.map((choice, choiceIndex) => (
              <div className="quiz-choice-editor" key={choiceIndex}>
                <label className="correct-choice"><input
                  type="radio"
                  name={`correct-${questionIndex}`}
                  checked={choice.correct}
                  onChange={() =>
                    changeQuestion(questionIndex, (current) => ({
                      ...current,
                      choices: current.choices.map((item, index) => ({
                        ...item,
                        correct: index === choiceIndex,
                      })),
                    }))
                  }
                  aria-label={`Mark answer ${choiceIndex + 1} as correct`}
                /> Correct</label>
                <input
                  required
                  maxLength={500}
                  value={choice.text}
                  aria-label={`Answer choice ${choiceIndex + 1}`} placeholder={`Answer choice ${choiceIndex + 1}`}
                  onChange={(event) =>
                    changeQuestion(questionIndex, (current) => ({
                      ...current,
                      choices: current.choices.map((item, index) =>
                        index === choiceIndex
                          ? { ...item, text: event.target.value }
                          : item,
                      ),
                    }))
                  }
                />
                {question.choices.length > 2 && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      changeQuestion(questionIndex, (current) => ({
                        ...current,
                        choices: current.choices
                          .filter((_, index) => index !== choiceIndex)
                          .map((item, index) =>
                            index === 0 &&
                            !current.choices.some(
                              (existing, i) =>
                                i !== choiceIndex && existing.correct,
                            )
                              ? { ...item, correct: true }
                              : item,
                          ),
                      }))
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            {question.choices.length < 6 && (
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  changeQuestion(questionIndex, (current) => ({
                    ...current,
                    choices: [...current.choices, { text: "", correct: false }],
                  }))
                }
              >
                Add answer choice
              </button>
            )}
            {questions.length > 1 && (
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  setQuestions((current) =>
                    current.filter((_, index) => index !== questionIndex),
                  )
                }
              >
                Remove question
              </button>
            )}
          </fieldset>
        ))}
        {questions.length < 50 && (
          <button
            type="button"
            className="button button-secondary"
            onClick={() =>
              setQuestions((current) => [...current, blankQuizQuestion()])
            }
          >
            Add question
          </button>
        )}
        <div className="quiz-builder-actions">
          <button
            type="submit"
            className="button button-primary"
            disabled={busy}
          >
            {busy ? "Saving…" : editingId ? "Save quiz changes" : "Post quiz"}
          </button>

        </div>
      </form>}
      {!editingId && !creating && <>
      {quizzes.map((quiz) => (
        <article className="classroom-quiz-row" key={quiz.id}>
          <div>
            <strong>{quiz.title}</strong>
            <small>
              {quiz.questionCount} questions · {quiz.submissionCount ?? 0}{" "}
              submitted
              {quiz.dueAt
                ? ` · Due ${new Date(quiz.dueAt).toLocaleString()}`
                : ""}
              {quiz.timeLimitMinutes ? ` · ${quiz.timeLimitMinutes} min` : ""}
            </small>
          </div>
          <div className="quiz-row-actions">
            <button
              className="button button-secondary"
              onClick={() => void showResults(quiz)}
            >
              View results
            </button>
            {!quiz.attemptCount && (
              <Link className="text-button" to={listPath + "/" + quiz.id + "/edit"}>Edit</Link>
            )}
          </div>
        </article>
      ))}
      {!quizzes.length && (
        <p className="classroom-muted">No quizzes posted yet.</p>
      )}
      {results && (
        <div className="quiz-results">
          <div className="panel-heading">
            <h4>{results.quiz.title} results</h4>
            <button className="text-button" onClick={() => setResults(null)}>
              Close
            </button>
          </div>
          {results.results.map((result) => (
            <div className="classroom-quiz-row" key={result.studentId}>
              <strong>{result.displayName}</strong>
              <span>
                {result.correctCount}/{result.questionCount} ·{" "}
                {result.scorePercent}%
              </span>
              <small>{new Date(result.submittedAt).toLocaleString()}</small>
            </div>
          ))}
          {!results.results.length && (
            <p className="classroom-muted">No submissions yet.</p>
          )}
        </div>
      )}
      </>}
    </section>
  );
}

function StudentClassroomQuizzes({
  classroomId,
  setNotice,
}: {
  classroomId: string;
  setNotice: (message: string) => void;
}) {
  const [quizzes, setQuizzes] = useState<ClassroomQuiz[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<ClassroomQuiz | null>(null);
  async function refresh() {
    const response = await apiFetch(
      `/classrooms/${classroomId}/quizzes/student`,
    );
    if (!response.ok) throw new Error("Could not load classroom quizzes.");
    setQuizzes((await response.json()) as ClassroomQuiz[]);
  }
  useEffect(() => {
    void refresh().catch((error: unknown) =>
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not load classroom quizzes.",
      ),
    );
  }, [classroomId]);
  return (
    <section className="panel teaching-section">
      <h3>Classroom quizzes</h3>
      {quizzes.map((quiz) => (
        <article className="classroom-quiz-row" key={quiz.id}>
          <div>
            <strong>{quiz.title}</strong>
            <small>
              {quiz.questionCount} questions
              {quiz.dueAt
                ? ` · Due ${new Date(quiz.dueAt).toLocaleString()}`
                : ""}
              {quiz.timeLimitMinutes ? ` · ${quiz.timeLimitMinutes} min` : ""}
            </small>
          </div>
          {quiz.submittedAt ? (
            <span className="quiz-score">
              {quiz.scorePercent}% · {quiz.correctCount}/
              {quiz.answeredQuestionCount}
            </span>
          ) : (
            <button
              className="button button-primary"
              onClick={() => setSelectedQuiz(quiz)}
            >
              {quiz.attemptId ? "Resume quiz" : "Start quiz"}
            </button>
          )}
        </article>
      ))}
      {!quizzes.length && (
        <p className="classroom-muted">
          No quizzes posted to this classroom yet.
        </p>
      )}
      {selectedQuiz && (
        <ClassroomQuizAttempt
          classroomId={classroomId}
          quiz={selectedQuiz}
          setNotice={setNotice}
          onClose={() => {
            setSelectedQuiz(null);
            void refresh();
          }}
        />
      )}
    </section>
  );
}

type QuizAttempt = {
  attemptId: string;
  title: string;
  description: string | null;
  startedAt: string;
  submittedAt: string | null;
  scorePercent: number | null;
  correctCount: number | null;
  questionCount: number | null;
  dueAt: string | null;
  expiresAt: string | null;
  questions: {
    id: string;
    position: number;
    prompt: string;
    choices: { id: string; text: string }[];
    selectedChoiceId: string | null;
  }[];
};
function ClassroomQuizAttempt({
  classroomId,
  quiz,
  setNotice,
  onClose,
}: {
  classroomId: string;
  quiz: ClassroomQuiz;
  setNotice: (message: string) => void;
  onClose: () => void;
}) {
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [savingAnswers, setSavingAnswers] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const submitting = useState({ current: false })[0];
  async function load() {
    const response = await apiFetch(
      `/classrooms/${classroomId}/quizzes/${quiz.id}/attempt`,
      { method: "POST" },
    );
    const body = await response.json();
    if (!response.ok)
      throw new Error(body.message || "Could not start this quiz.");
    setAttempt(body as QuizAttempt);
  }
  useEffect(() => {
    void load()
      .catch((error: unknown) =>
        setNotice(
          error instanceof Error ? error.message : "Could not start this quiz.",
        ),
      )
      .finally(() => setLoading(false));
  }, [classroomId, quiz.id]);
  const deadline = attempt
    ? [attempt.expiresAt, attempt.dueAt]
        .filter(Boolean)
        .map((value) => new Date(value as string).getTime())
        .reduce((min, value) => Math.min(min, value), Number.POSITIVE_INFINITY)
    : Number.POSITIVE_INFINITY;
  useEffect(() => {
    if (!attempt || attempt.submittedAt || !Number.isFinite(deadline)) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0 && !submitting.current) void submitAttempt(true);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [attempt?.attemptId, attempt?.submittedAt, deadline]);
  async function saveAnswer(questionId: string, choiceId: string) {
    if (!attempt || attempt.submittedAt) return;
    setAttempt((current) =>
      current
        ? {
            ...current,
            questions: current.questions.map((question) =>
              question.id === questionId
                ? { ...question, selectedChoiceId: choiceId }
                : question,
            ),
          }
        : current,
    );
    setSavingAnswers((current) => current + 1);
    try {
      const response = await apiFetch(
        `/classrooms/${classroomId}/quizzes/${quiz.id}/attempt/answers`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId, choiceId }),
        },
      );
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.message || "Could not save your answer.");
      if (body.result)
        setAttempt((current) =>
          current
            ? {
                ...current,
                submittedAt: new Date().toISOString(),
                scorePercent: body.result.scorePercent,
                correctCount: body.result.correctCount,
                questionCount: body.result.questionCount,
              }
            : current,
        );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not save your answer.",
      );
    } finally {
      setSavingAnswers((current) => Math.max(0, current - 1));
    }
  }
  async function submitAttempt(auto = false) {
    if (submitting.current || !attempt || attempt.submittedAt) return;
    submitting.current = true;
    setBusy(true);
    try {
      const response = await apiFetch(
        `/classrooms/${classroomId}/quizzes/${quiz.id}/attempt/submit`,
        { method: "POST" },
      );
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.message || "Could not submit this quiz.");
      setAttempt((current) =>
        current
          ? {
              ...current,
              submittedAt: new Date().toISOString(),
              scorePercent: body.scorePercent,
              correctCount: body.correctCount,
              questionCount: body.questionCount,
            }
          : current,
      );
      window.dispatchEvent(new Event("codeit-progress-updated"));
      if (auto) setNotice("Time is up. Your quiz was submitted.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not submit this quiz.",
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <div
      className="quiz-attempt-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={attempt?.title ?? quiz.title}
    >
      <section className="quiz-attempt-card">
        <header>
          <div>
            <p className="eyebrow">CLASSROOM QUIZ</p>
            <h2>{attempt?.title ?? quiz.title}</h2>
          </div>
          <button className="button button-secondary" onClick={onClose}>
            Close <X size={15} />
          </button>
        </header>
        {loading ? (
          <p>Opening quiz…</p>
        ) : !attempt ? (
          <p>Could not open this quiz.</p>
        ) : attempt.submittedAt ? (
          <div className="quiz-final-score">
            <strong>{attempt.scorePercent}%</strong>
            <span>
              {attempt.correctCount} of {attempt.questionCount} correct · 5 EXP
              earned
            </span>
            <p>Your answers have been submitted.</p>
          </div>
        ) : (
          <>
            <p>{attempt.description ?? quiz.description}</p>
            {secondsLeft !== null && (
              <div className="quiz-countdown" aria-live="polite">
                Time remaining: {Math.floor(secondsLeft / 60)}:
                {String(secondsLeft % 60).padStart(2, "0")}
              </div>
            )}
            {attempt.questions.map((question, index) => (
              <fieldset className="quiz-take-question" key={question.id}>
                <legend>
                  {index + 1}. {question.prompt}
                </legend>
                {question.choices.map((choice) => (
                  <label key={choice.id}>
                    <input
                      type="radio"
                      name={question.id}
                      checked={question.selectedChoiceId === choice.id}
                      onChange={() => void saveAnswer(question.id, choice.id)}
                    />
                    {choice.text}
                  </label>
                ))}
              </fieldset>
            ))}
            <button
              className="button button-primary"
              disabled={busy || savingAnswers > 0}
              onClick={() => void submitAttempt()}
            >
              {savingAnswers
                ? "Saving answers…"
                : busy
                  ? "Submitting…"
                  : "Submit quiz"}
            </button>
          </>
        )}
      </section>
    </div>
  );
}

function ClassroomQuizPage({
  user,
  token,
  setNotice,
}: {
  user: User | null;
  token: string | null;
  setNotice: (message: string) => void;
}) {
  const { classroomId = "", quizId = "" } = useParams();
  const navigate = useNavigate();
  const quizzesPath = `/classrooms/${classroomId}/quizzes`;
  if (!token || user?.role !== "Student")
    return (
      <main className="classroom-page">
        <p>Sign in with a student account to take classroom quizzes.</p>
        <Link to="/classrooms">Back to classrooms</Link>
      </main>
    );
  return (
    <main className="classroom-page teaching-page">
      <Link to={quizzesPath} className="back-link">
        ← Back to quizzes
      </Link>
      <ClassroomQuizAttempt
        key={`${classroomId}-${quizId}`}
        classroomId={classroomId}
        quiz={{
          id: quizId,
          title: "Loading quiz…",
          description: "",
          dueAt: null,
          timeLimitMinutes: null,
          questionCount: 0,
        }}
        setNotice={setNotice}
        onClose={() => navigate(quizzesPath)}
      />
    </main>
  );
}

type ClassroomDetails = ClassroomSummary & {
  members: {
    id: string;
    displayName: string;
    email: string;
    joinedAt: string;
  }[];
  pendingRequests: {
    id: string;
    displayName: string;
    email: string;
    requestedAt: string;
  }[];
};
type StudentClassrooms = {
  memberships: {
    id: string;
    name: string;
    teacherId: string;
    teacherName: string;
    joinedAt: string;
    activities: ClassroomActivity[];
  }[];
  requests: {
    id: string;
    classroomName: string;
    status: string;
    requestedAt: string;
  }[];
};

const classroomSections = ["people", "materials", "quizzes", "challenges", "leaderboard"];

function ClassroomHeading({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="teaching-heading"><h1>{title}</h1>{children}</header>;
}

function ClassroomDirectoryLink({ id, name, detail }: { id: string; name: string; detail: string }) {
  return (
    <Link className="classroom-select" to={`/classrooms/${id}`}>
      <strong>{name}</strong>
      <small>{detail}</small>
      <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}

function ClassroomHeader({ id, name, section, children }: {
  id: string; name: string; section: string; children?: ReactNode;
}) {
  return (
    <>
      <Link className="back-link" to="/classrooms">← Back to classrooms</Link>
      <ClassroomHeading title={name}>{children}</ClassroomHeading>
      <nav className="teaching-tabs" aria-label="Classroom sections">
        {classroomSections.map((item) => (
          <Link key={item} aria-current={section === item ? "page" : undefined} to={`/classrooms/${id}/${item}`}>
            {item}
          </Link>
        ))}
      </nav>
    </>
  );
}

function ClassroomUnavailable() {
  return (
    <main className="classroom-page teaching-page">
      <Link className="back-link" to="/classrooms">← Back to classrooms</Link>
      <ClassroomHeading title="Classroom unavailable" />
    </main>
  );
}

function ClassroomAssignments({ activities, student = false }: { activities: ClassroomActivity[]; student?: boolean }) {
  if (!activities.length) return <p className="classroom-muted">No challenges assigned yet.</p>;
  return activities.map((activity) => (
    <div className="classroom-assignment" key={activity.id}>
      <Code2 size={16} aria-hidden="true" />
      <span>
        <strong>{activity.title}</strong>
        <small>
          {activity.difficulty} · {activity.language === "csharp" ? "C#" : activity.language === "python" ? "Python" : "Java"}
        </small>
      </span>
      {student && (
        <Link className="assignment-open" to={`/challenges?challenge=${activity.challengeId}&language=${activity.language}`}>
          Open
        </Link>
      )}
    </div>
  ));
}

function ClassroomPage({
  user,
  token,
  setNotice,
}: {
  user: User | null;
  token: string | null;
  setNotice: (message: string) => void;
}) {
  const navigate = useNavigate();
  const { classroomId } = useParams();
  const { pathname } = useLocation();
  const base = "/classrooms/" + classroomId;
  const [section = "people", action, edit] = pathname.split("/").filter(Boolean).slice(2);
  const [creating, setCreating] = useState(false);
  const [teacherClasses, setTeacherClasses] = useState<ClassroomSummary[]>([]);
  const [selectedClass, setSelectedClass] = useState<ClassroomDetails | null>(
    null,
  );
  const [studentData, setStudentData] = useState<StudentClassrooms>({
    memberships: [],
    requests: [],
  });
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [selectedChallenge, setSelectedChallenge] = useState("");
  const [className, setClassName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  async function loadTeacher(preferredId?: string) {
    const response = await apiFetch("/classrooms/teacher");
    if (!response.ok) throw new Error("Unable to load your classrooms.");
    const classes = (await response.json()) as ClassroomSummary[];
    setTeacherClasses(classes);
    const targetId = preferredId ?? classroomId;
    if (targetId && classes.some((item) => item.id === targetId)) {
      const detailResponse = await apiFetch(`/classrooms/${targetId}`);
      if (detailResponse.ok)
        setSelectedClass((await detailResponse.json()) as ClassroomDetails);
    } else setSelectedClass(null);
    if (section !== "challenges" || !targetId) return;
    const challengeResponse = await apiFetch("/challenges?language=all");
    if (challengeResponse.ok)
      setChallenges((await challengeResponse.json()) as Challenge[]);
  }

  async function loadStudent() {
    const response = await apiFetch("/classrooms/student");
    if (!response.ok)
      throw new Error("Unable to load your classroom information.");
    setStudentData((await response.json()) as StudentClassrooms);
  }

  useEffect(() => {
    if (!token || !user) {
      setLoaded(true);
      return;
    }
    setLoaded(false);
    const load =
      user.role === "Teacher"
        ? loadTeacher()
        : user.role === "Student"
          ? loadStudent()
          : Promise.resolve();
    void load
      .catch((error: unknown) =>
        setNotice(
          error instanceof Error ? error.message : "Unable to load classrooms.",
        ),
      )
      .finally(() => setLoaded(true));
  }, [token, user?.role]);

  async function createClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await apiFetch("/classrooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: className }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || "Could not create classroom.");
      setClassName("");
      navigate("/classrooms/" + result.id);
      setNotice(
        `Classroom created. Share join code ${result.joinCode} with your students.`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not create classroom.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitJoinRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await apiFetch("/classrooms/join-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classCode: joinCode }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.message || "Could not request classroom access.",
        );
      setJoinCode("");
      await loadStudent();
      setNotice(
        result.alreadyRequested
          ? "Your request is already awaiting teacher approval."
          : `Join request sent to ${result.classroomName}.`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not request classroom access.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function decideRequest(
    requestId: string,
    decision: "approve" | "reject",
  ) {
    if (!selectedClass) return;
    setBusy(true);
    try {
      const response = await apiFetch(
        `/classrooms/${selectedClass.id}/join-requests/${requestId}/${decision}`,
        { method: "POST" },
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || "Could not update this request.");
      await loadTeacher(selectedClass.id);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not update this request.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function assignChallenge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedClass || !selectedChallenge) return;
    setBusy(true);
    try {
      const response = await apiFetch(
        `/classrooms/${selectedClass.id}/assignments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ challengeId: selectedChallenge }),
        },
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || "Could not assign this challenge.");
      setSelectedChallenge("");
      await loadTeacher(selectedClass.id);
      setNotice("Challenge assigned to the classroom.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not assign this challenge.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function leaveClassroom(classroomId: string) {
    setBusy(true);
    try {
      const response = await apiFetch(`/classrooms/${classroomId}/leave`, {
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || "Could not leave this classroom.");
      navigate("/classrooms", { replace: true });
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not leave this classroom.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!token)
    return (
      <main className="auth-wrap">
        <div className="auth-card">
          <h1>Sign in to use classrooms</h1>
          <p className="auth-subtitle">
            Teachers manage classes and students join with a code.
          </p>
          <Link to="/login" className="button button-primary">
            Sign in <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  if (!loaded)
    return (
      <main className="classroom-page">
        <p>Loading classrooms…</p>
      </main>
    );
  if (user?.role === "Teacher") {
    if (!classroomId) return <main className="classroom-page teaching-page">
      <ClassroomHeading title="Your classrooms">
        <button className="button button-primary" aria-expanded={creating} onClick={() => setCreating(!creating)}>
          {creating ? "Cancel" : "Create classroom"}
        </button>
      </ClassroomHeading>
      {creating && <form className="classroom-create panel" onSubmit={createClass}>
          <label>
            Classroom name
            <input
              required
              minLength={2}
              maxLength={120}
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              placeholder="Java 101 · Section A"
            />
          </label>
          <button className="button button-primary" disabled={busy}>
            {busy ? "Creating…" : "Create classroom"} <Plus size={16} />
          </button>
        </form>}
      <div className="teaching-directory">
        {teacherClasses.map((room) => (
          <ClassroomDirectoryLink
            key={room.id}
            id={room.id}
            name={room.name}
            detail={`${room.activeMemberCount} members · ${room.pendingRequestCount} pending requests`}
          />
        ))}
      </div>
      {!teacherClasses.length && <p>Create a classroom to invite students.</p>}
    </main>;
    if (!selectedClass) return <ClassroomUnavailable />;
    const list = !action && classroomSections.some((item) => item === section);
    const newItem = (section === "materials" || section === "quizzes") && action === "new" && !edit;
    const editQuiz = section === "quizzes" && !!action && edit === "edit" && pathname === base + "/quizzes/" + action + "/edit";
    if (!list && !newItem && !editQuiz) return <Navigate replace to={base}/>;
    return <main className="classroom-page teaching-page">
      <ClassroomHeader id={selectedClass.id} name={selectedClass.name} section={section}>
        <button className="button button-secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(selectedClass.joinCode); setNotice("Join code copied."); }
          catch { setNotice("Join code: " + selectedClass.joinCode); }
        }}>Copy join code · {selectedClass.joinCode}</button>
      </ClassroomHeader>
      {section === "leaderboard" && <Leaderboard classroomId={selectedClass.id} viewerId={user.id} />}
      {section === "people" && <section className="panel teaching-section">
                <h3>
                  Join requests{" "}
                  <small>{selectedClass.pendingRequests.length}</small>
                </h3>
                {selectedClass.pendingRequests.map((request) => (
                  <div className="classroom-person" key={request.id}>
                    <span>
                      <strong>{request.displayName}</strong>
                      <small>{request.email}</small>
                    </span>
                    <button
                      className="button button-primary"
                      disabled={busy}
                      onClick={() => void decideRequest(request.id, "approve")}
                    >
                      Approve
                    </button>
                    <button
                      className="button button-secondary"
                      disabled={busy}
                      onClick={() => void decideRequest(request.id, "reject")}
                    >
                      Reject
                    </button>
                  </div>
                ))}
                {!selectedClass.pendingRequests.length && (
                  <p className="classroom-muted">No pending join requests.</p>
                )}
                <h3>
                  Current students <small>{selectedClass.members.length}</small>
                </h3>
                {selectedClass.members.map((member) => (
                  <div className="classroom-person" key={member.id}>
                    <span>
                      <Link
                        className="classroom-profile-link"
                        to={`/profiles/${member.id}`}
                      >
                        <strong>{member.displayName}</strong>
                      </Link>
                      <small>{member.email}</small>
                    </span>
                  </div>
                ))}
                {!selectedClass.members.length && (
                  <p className="classroom-muted">
                    Approved students appear here.
                  </p>
                )}
</section>}
      {section === "challenges" && <section className="panel teaching-section">
                <h3>Assigned challenges</h3>
                <form className="classroom-assign" onSubmit={assignChallenge}>
                  <select
                    required
                    value={selectedChallenge}
                    onChange={(event) => setSelectedChallenge(event.target.value)}
                  >
                    <option value="">Choose a published challenge</option>
                    {challenges.map((challenge) => (
                      <option key={challenge.id} value={challenge.id}>
                        {challenge.title} ·{" "}
                        {challenge.language === "csharp"
                          ? "C#"
                          : challenge.language === "python"
                            ? "Python"
                            : "Java"}
                      </option>
                    ))}
                  </select>
                  <button
                    className="button button-primary"
                    disabled={busy || !selectedChallenge}
                  >
                    Assign
                  </button>
                </form>
                <ClassroomAssignments activities={selectedClass.activities} />
</section>}
      {section === "materials" && <ClassroomLessonPostPanel classroomId={classroomId} creating={action === "new"} setNotice={setNotice}/>}
      {section === "quizzes" && <TeacherClassroomQuizzes classroomId={classroomId} creating={action === "new"} editingId={edit === "edit" ? action : undefined} setNotice={setNotice}/>}
    </main>;
  }
  if (user?.role === "Student") {
    if (!classroomId) return (
      <main className="classroom-page teaching-page">
        <ClassroomHeading title="Your classrooms">
          <button className="button button-primary" aria-expanded={creating} onClick={() => setCreating(!creating)}>
            {creating ? "Cancel" : "Join classroom"}
          </button>
        </ClassroomHeading>
        {creating && (
          <form className="classroom-create panel" onSubmit={submitJoinRequest}>
            <label>
              Classroom join code
              <input
                required
                minLength={8}
                maxLength={24}
                value={joinCode}
                onChange={(event) => setJoinCode(event.target.value.trim())}
                placeholder="Enter your teacher’s code"
              />
            </label>
            <button className="button button-primary" disabled={busy}>
              {busy ? "Sending…" : "Request to join"} <ArrowRight size={16} />
            </button>
          </form>
        )}
        <div className="teaching-directory">
          {studentData.memberships.map((room) => (
            <ClassroomDirectoryLink key={room.id} id={room.id} name={room.name} detail={room.teacherName} />
          ))}
        </div>
        {!studentData.memberships.length && (
          <p>Joined classrooms appear here after your teacher approves your request.</p>
        )}
        {studentData.requests.length > 0 && (
          <section className="panel teaching-section classroom-pending">
            <h2>Pending requests</h2>
            {studentData.requests.map((request) => (
              <div className="classroom-status-row" key={request.id}>
                <strong>{request.classroomName}</strong>
                <span>Waiting for teacher approval</span>
              </div>
            ))}
          </section>
        )}
      </main>
    );

    const room = studentData.memberships.find((membership) => membership.id === classroomId);
    if (!room) return <ClassroomUnavailable />;
    if (action || !classroomSections.some((item) => item === section)) return <Navigate replace to={base} />;

    return (
      <main className="classroom-page teaching-page">
        <ClassroomHeader id={room.id} name={room.name} section={section} />
        {section === "leaderboard" && <Leaderboard classroomId={room.id} viewerId={user.id} />}
        {section === "people" && (
          <section className="panel teaching-section">
            <h3>Teacher</h3>
            <div className="classroom-person">
              <Link className="classroom-profile-link" to={`/profiles/${room.teacherId}`}>
                <strong>{room.teacherName}</strong>
              </Link>
            </div>
            <button className="button button-secondary" disabled={busy} onClick={() => void leaveClassroom(room.id)}>
              Leave classroom
            </button>
          </section>
        )}
        {section === "materials" && <StudentClassroomLessons classroomId={room.id} setNotice={setNotice} />}
        {section === "quizzes" && <StudentClassroomQuizzes classroomId={room.id} setNotice={setNotice} />}
        {section === "challenges" && (
          <section className="panel teaching-section">
            <h3>Assigned challenges</h3>
            <ClassroomAssignments activities={room.activities} student />
          </section>
        )}
      </main>
    );
  }
  return (
    <main className="classroom-page">
      <p className="eyebrow">CLASSROOMS</p>
      <h1>Classroom tools</h1>
      <p className="welcome-subtitle">
        Classroom access is available to active Student and approved Teacher
        accounts.
      </p>
    </main>
  );
}

type SubmissionModule = { id: string; title: string; sequence: number };
type TeacherSubmission = {
  id: string;
  title: string;
  description: string;
  status: string;
  fileName: string;
  fileSize: number;
  rejectionReason: string | null;
  createdAt: string;
  publishedLessonId: string | null;
  moduleTitle: string;
};

function TeacherLessonSubmissionPanel({
  token,
  setNotice,
}: {
  token: string;
  setNotice: (message: string) => void;
}) {
  const [modules, setModules] = useState<SubmissionModule[]>([]);
  const [submissions, setSubmissions] = useState<TeacherSubmission[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!token) return;
    void Promise.all([
      apiFetch("/teacher/lesson-submissions/modules"),
      apiFetch("/teacher/lesson-submissions"),
    ])
      .then(async ([moduleResponse, submissionResponse]) => {
        if (!moduleResponse.ok || !submissionResponse.ok)
          throw new Error("Could not load lesson submission options.");
        const [moduleRows, submissionRows] = await Promise.all([
          moduleResponse.json() as Promise<SubmissionModule[]>,
          submissionResponse.json() as Promise<TeacherSubmission[]>,
        ]);
        setModules(moduleRows);
        setSubmissions(submissionRows);
        setModuleId(moduleRows[0]?.id ?? "");
      })
      .catch((error: unknown) =>
        setNotice(
          error instanceof Error
            ? error.message
            : "Could not load lesson submission options.",
        ),
      )
      .finally(() => setLoaded(true));
  }, [token, setNotice]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!file || !moduleId) {
      setNotice("Choose a published module and a PDF lesson file.");
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append("title", title);
      body.append("description", description);
      body.append("moduleId", moduleId);
      body.append("file", file);
      const response = await apiFetch("/teacher/lesson-submissions", {
        method: "POST",
        body,
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok)
        throw new Error(result.message ?? "Could not submit this lesson.");
      const refresh = await apiFetch("/teacher/lesson-submissions");
      if (refresh.ok)
        setSubmissions((await refresh.json()) as TeacherSubmission[]);
      setTitle("");
      setDescription("");
      setFile(null);
      form.reset();
      setNotice("Lesson submitted for administrator review.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not submit this lesson.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel teacher-submission-panel">
      <div className="admin-section-heading">
        <div>
          <h1>Upload a lesson</h1>
          <p className="classroom-muted">
            Submit a PDF for review. Approved lessons appear in the shared curriculum.
          </p>
        </div>
        <BookOpen size={21} color="#6985e1" />
      </div>
      <form
        className="teacher-submission-form"
        onSubmit={(event) => void submit(event)}
      >
        <label>
          Lesson title
          <input
            required
            minLength={2}
            maxLength={180}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Introduction to loops"
          />
        </label>
        <label>
          Published module
          <select
            required
            value={moduleId}
            onChange={(event) => setModuleId(event.target.value)}
            disabled={!modules.length}
          >
            <option value="">
              {modules.length
                ? "Choose a module"
                : "No published modules available"}
            </option>
            {modules.map((module) => (
              <option key={module.id} value={module.id}>
                {module.title}
              </option>
            ))}
          </select>
        </label>
        <label className="teacher-description-field">
          Lesson description
          <textarea
            required
            minLength={10}
            maxLength={5000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Summarize what students will learn from this material."
          />
        </label>
        <label className="teacher-file-field">
          PDF lesson file
          <input
            required
            type="file"
            className="teacher-lesson-file-input"
            accept="application/pdf,.pdf"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <small>
            {file ? `Selected: ${file.name}` : "PDF only · up to 10 MiB"}
          </small>
        </label>
        <button
          className="button button-primary"
          disabled={busy || !loaded || !modules.length}
        >
          {busy ? "Uploading…" : "Submit for review"} <ArrowRight size={15} />
        </button>
      </form>
      <div className="teacher-submission-history">
        <div className="panel-heading">
          <h3>Your submissions</h3>
          <span>{submissions.length}</span>
        </div>
        {!loaded && <p className="admin-empty">Loading submissions…</p>}
        {loaded && !submissions.length && (
          <p className="admin-empty">You haven’t submitted a lesson yet.</p>
        )}
        {submissions.map((submission) => (
          <article className="teacher-submission-row" key={submission.id}>
            <div>
              <strong>{submission.title}</strong>
              <small>
                {submission.moduleTitle} ·{" "}
                {new Date(submission.createdAt).toLocaleDateString()}
              </small>
              <small>{submission.fileName}</small>
              {submission.rejectionReason && (
                <p className="submission-rejection-note">
                  <strong>Admin feedback:</strong> {submission.rejectionReason}
                </p>
              )}
            </div>
            <span className={`admin-status status-${submission.status}`}>
              {submission.status}
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}

function LessonPage({
  student, token,
  setNotice,
  onCelebrate,
}: {
  student: boolean;
  token: string | null;
  setNotice: (message: string) => void;
  onCelebrate: (celebration: CompletionCelebration) => void;
}) {
  const { id } = useParams();
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [pdfUrl, setPdfUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const state = useLearningPath(token, student);
  const [saved, setSaved] = useState(false);
  const completed = state.completed && new Set(state.completed);
  if (saved && completed && id) completed.add(id);
  const complete = saved || (!!id && completed?.has(id));
  const course = state.modules.find(module => module.lessons.some(item => item.id === id));
  const track = tracks.find(item => item.slug === course?.language);
  const path = languagePath(state.modules, course?.language ?? "", completed);
  const position = path.lessons.findIndex(item => item.id === id);
  const next = [...path.lessons.slice(position + 1), ...path.lessons.slice(0, position)].find(item => !completed?.has(item.id));

  useEffect(() => {
    if (!token) return;
    setLesson(null);
    setSaved(false);
    setPdfUrl("");
    let active = true;
    let objectUrl = "";
    void apiFetch(`/lessons/${id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("This lesson is not available.");
        const data = (await response.json()) as LessonDetail;
        if (active) setLesson(data);
        if (data.attachment) {
          const fileResponse = await apiFetch(data.attachment.url);
          if (!fileResponse.ok)
            throw new Error("Could not load the lesson PDF.");
          objectUrl = URL.createObjectURL(await fileResponse.blob());
          if (active) setPdfUrl(objectUrl);
          else URL.revokeObjectURL(objectUrl);
        }
      })
      .catch((error) => {
        if (active)
          setNotice(
            error instanceof Error
              ? error.message
              : "Unable to load this lesson.",
          );
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, token, setNotice]);
  async function markComplete() {
    if (!token || !lesson) return;
    setBusy(true);
    try {
      const previousLevel = await fetchStudentLevel();
      const response = await apiFetch(`/lessons/${lesson.id}/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonVersionId: lesson.version.id }),
      });
      if (!response.ok) throw new Error("Unable to save lesson progress.");
      const result = (await response.json()) as { pointsAwarded: number };
      setSaved(true);
      if (result.pointsAwarded > 0) {
        const updatedLevel = await fetchStudentLevel();
        setNotice("");
        onCelebrate({
          activity: "lesson",
          title: lesson.title,
          points: result.pointsAwarded,
          ...levelUpReward(previousLevel, updatedLevel),
        });
      } else {
        setNotice("Lesson completed. Points for this lesson were already awarded.");
      }
      window.dispatchEvent(new Event("codeit-progress-updated"));
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Unable to save lesson progress.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!token)
    return (
      <main className="auth-wrap">
        <div className="auth-card">
          <h1>Sign in to continue</h1>
          <Link to="/login" className="button button-primary">
            Sign in <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  if (!lesson)
    return (
      <main className="page-content">
        <p className="welcome-subtitle">Loading lesson…</p>
      </main>
    );
  return (
    <main className="lesson-page">
      <Link to={track ? "/learn/" + track.slug : "/my-learning"} className="back-link">
        ← {track ? "Back to " + track.name + " path" : "Back to learning"}
      </Link>
      <header className="reader-heading"><p className="eyebrow">{lesson.module.title}{track && position >= 0 && ` · Lesson ${position + 1} of ${path.total}`}</p>
      <h1>{lesson.title}</h1>
      {complete && <strong className="reader-complete"><Check size={16}/> Completed</strong>}
      {track && completed && path.total > 0 && <PathMeter name={track.name} count={path.count} total={path.total}/>}
      </header>
      <LearningFeedback state={state} student={student}/>
      <article className="lesson-body">{lesson.version.content}</article>
      {lesson.attachment && (
        <section className="lesson-pdf-section">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">LESSON MATERIAL</p>
              <h2>{lesson.attachment.fileName}</h2>
            </div>
            <a
              className="button button-secondary"
              href={pdfUrl || undefined}
              target="_blank"
              rel="noreferrer"
            >
              Open PDF
            </a>
          </div>
          {pdfUrl ? (
            <iframe
              className="lesson-pdf-preview"
              src={pdfUrl}
              title={`Lesson material: ${lesson.attachment.fileName}`}
            />
          ) : (
            <p className="admin-empty">Loading lesson PDF…</p>
          )}
        </section>
      )}
      <div className="lesson-actions">
        {student && <button
          className="button button-primary"
          onClick={markComplete}
          disabled={busy || !!complete || !completed}
        >
          {complete ? (
            <>
              <Check size={16} /> Lesson completed
            </>
          ) : busy ? (
            "Saving…"
          ) : (
            "Mark lesson complete"
          )}{" "}
          {!complete && <ArrowRight size={16} />}
        </button>}
        {complete && course && next && (
          <Link
            className="button button-secondary"
            to={`/lessons/${next.id}`}
          >
            Next lesson: {next.title} <ArrowRight size={16} />
          </Link>
        )}
        {track && path.finished && <Link className="button button-secondary" to={"/learn/" + track.slug}>View completed path <ArrowRight size={16}/></Link>}
      </div>
    </main>
  );
}

const ChallengeEditor = lazy(() => import("./ChallengeEditor"));
const practiceLanguages = ["java", "python", "csharp"] as const;

type Challenge = ChallengeProgress & {
  title: string;
  statement: string;
  difficulty: string;
  starterCode: string;
  sampleInput: string;
  sampleOutput: string;
};
function ChallengePage({
  token,
  setNotice,
  onCelebrate,
}: {
  token: string | null;
  setNotice: (message: string) => void;
  onCelebrate: (celebration: CompletionCelebration) => void;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedChallenge = searchParams.get("challenge");
  const requestedLanguage = searchParams.get("language");
  const language = requestedLanguage === "python" || requestedLanguage === "csharp" ? requestedLanguage : "java";
  const [catalog, setCatalog] = useState<{ language: PracticeLanguage; items: Challenge[] }>();
  const items = catalog?.language === language ? catalog.items : [];
  const selected = items.find((item) => item.id === requestedChallenge) ?? items.at(0);
  const selectedId = selected?.id;
  const drafts = useRef(new Map<string, string>());
  const saveDraft = useCallback((id: string, code: string) => {
    drafts.current.set(id, code);
  }, []);
  const [grading, setGrading] = useState(false);
  const [message, setMessage] = useState("");
  const [output, setOutput] = useState("");
  const [sessionId, setSessionId] = useState("");
  const runnerSource = useRef("");
  const [terminal, setTerminal] = useState("");
  const terminalRef = useRef("");
  const [terminalInput, setTerminalInput] = useState("");
  const [waitingForInput, setWaitingForInput] = useState(false);
  const [waitingMethod, setWaitingMethod] = useState("next");
  const [interactiveRunning, setInteractiveRunning] = useState(false);
  const [coachMessages, setCoachMessages] = useState<Array<{ role: "coach" | "you"; text: string; assessment?: { status: "passed" | "failed" | "unavailable"; passed: number; total: number } }>>([]);
  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachBusy, setCoachBusy] = useState(false);
  const activeChallenge = useRef(selectedId);
  useLayoutEffect(() => {
    activeChallenge.current = selectedId;
    return () => { activeChallenge.current = undefined; };
  }, [selectedId]);
  function sourceFor(challenge: Challenge) {
    return drafts.current.get(challenge.id) ?? challenge.starterCode;
  }
  function appendTerminal(text: string) {
    terminalRef.current = (terminalRef.current + text).slice(-10_000);
    setTerminal(terminalRef.current);
  }
  async function askCoach(question = "", terminalSnapshot = terminalRef.current, submittedSource?: string) {
    if (!selected || !token || coachBusy) return;
    const challengeId = selected.id;
    setCoachBusy(true);
    if (question) setCoachMessages((current) => [...current, { role: "you", text: question }]);
    try {
      const response = await apiFetch(`/challenges/${selected.id}/coach`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: submittedSource ?? sourceFor(selected), terminalOutput: terminalSnapshot.slice(-10_000), conversation: coachMessages.slice(-10).map((entry) => `${entry.role === "you" ? "Learner" : "Coach"}: ${entry.text}`).join("\n").slice(-8_000), ...(question ? { question } : {}) }),
      });
      const body = await response.json() as { answer?: string; message?: string; assessment?: { status: "passed" | "failed" | "unavailable"; passed: number; total: number } };
      if (!response.ok || !body.answer) throw new Error(body.message ?? "AI coaching is temporarily unavailable.");
      if (activeChallenge.current === challengeId) setCoachMessages((current) => [...current, { role: "coach", text: body.answer!, assessment: body.assessment }]);
    } catch (error) {
      if (activeChallenge.current === challengeId) setCoachMessages((current) => [...current, { role: "coach", text: error instanceof Error ? error.message : "AI coaching is temporarily unavailable." }]);
    } finally { if (activeChallenge.current === challengeId) setCoachBusy(false); }
  }
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void apiFetch(`/challenges?language=${language}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load challenges.");
        const data = (await response.json()) as Challenge[];
        if (!controller.signal.aborted) setCatalog({ language, items: data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setNotice(error instanceof Error ? error.message : "Unable to load challenges.");
        }
      });
    return () => controller.abort();
  }, [token, language, setNotice]);
  useEffect(() => {
    setSessionId("");
    setInteractiveRunning(false);
    setWaitingForInput(false);
    setTerminalInput("");
    setGrading(false);
    setMessage("");
    setOutput("");
    setTerminal("");
    terminalRef.current = "";
    setCoachMessages([]);
    setCoachQuestion("");
    setCoachBusy(false);
  }, [selectedId]);
  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    const source = runnerSource.current;
    let cursor = 0;
    const pause = (ms: number) =>
      new Promise((resolve) => window.setTimeout(resolve, ms));
    const poll = async () => {
      while (active) {
        try {
          const response = await apiFetch(
            `/challenges/interactive-sessions/${sessionId}/events?cursor=${cursor}`,
          );
          if (!response.ok)
            throw new Error("Interactive session disconnected.");
          const data = (await response.json()) as {
            events: Array<{
              id: number;
              type: string;
              text?: string;
              method?: string;
              message?: string;
            }>;
            finished: boolean;
          };
          if (!active || activeChallenge.current !== selectedId) return;
          for (const event of data.events) {
            cursor = event.id;
            if (event.type === "output") appendTerminal(event.text ?? "");
            if (event.type === "input") {
              setWaitingForInput(true);
              setWaitingMethod(event.method ?? "next");
              appendTerminal(`\n? input required (${event.method === "nextInt" ? "whole number" : event.method === "nextLine" ? "line of text" : "text"})\n`);
            }
            if (event.type === "error")
              appendTerminal(`\nError: ${event.message ?? "Program stopped."}\n`);
            if (event.type === "done" || event.type === "error") {
              setInteractiveRunning(false);
              setWaitingForInput(false);
              void askCoach("", terminalRef.current, source);
            }
          }
          if (data.finished) {
            setInteractiveRunning(false);
            setWaitingForInput(false);
            setSessionId("");
            return;
          }
        } catch (error) {
          if (!active || activeChallenge.current !== selectedId) return;
          appendTerminal(`\n${error instanceof Error ? error.message : "Interactive session disconnected."}\n`);
          setInteractiveRunning(false);
          setWaitingForInput(false);
          setSessionId("");
          return;
        }
        await pause(350);
      }
    };
    void poll();
    return () => {
      active = false;
      void apiFetch(`/challenges/interactive-sessions/${sessionId}`, {
        method: "DELETE",
      });
    };
  }, [sessionId]);
  async function submitForGrading() {
    if (!selected || !token) return;
    const code = sourceFor(selected);
    setGrading(true);
    setMessage("");
    try {
      const previousLevel = await fetchStudentLevel();
      const response = await apiFetch(
        `/challenges/${selected.id}/submissions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, input: selected.sampleInput }),
        },
      );
      const body = (await response.json()) as {
        status: string;
        message?: string;
        output?: string;
        completed?: boolean;
        pointsAwarded?: number;
      };
      if (body.completed) {
        setCatalog((current) => current && {
          ...current,
          items: current.items.map((item) => item.id === selected.id ? { ...item, completed: true } : item),
        });
        window.dispatchEvent(new Event("codeit-progress-updated"));
      }
      if (activeChallenge.current !== selected.id) return;
      if (body.completed && body.pointsAwarded && body.pointsAwarded > 0) {
        const updatedLevel = await fetchStudentLevel();
        if (activeChallenge.current !== selected.id) return;
        setMessage("All checks passed! Challenge complete.");
        setNotice("");
        onCelebrate({
          activity: "challenge",
          title: selected.title,
          points: body.pointsAwarded,
          ...levelUpReward(previousLevel, updatedLevel),
        });
      } else {
        setMessage(body.message ?? "Unable to grade this submission.");
      }
      if (body.output !== undefined) {
        setOutput(body.output);
        appendTerminal(body.output);
      }
      void askCoach(
        "",
        `${body.output ?? terminalRef.current}\nSubmission result: ${body.message ?? body.status}`,
        code,
      );
    } catch {
      if (activeChallenge.current === selected.id) {
        setMessage("Could not reach the API. Check that the server is running.");
      }
    } finally {
      if (activeChallenge.current === selected.id) setGrading(false);
    }
  }
  async function startInteractive() {
    if (!selected || !token || interactiveRunning) return;
    const code = sourceFor(selected);
    setTerminal("");
    terminalRef.current = "";
    setWaitingForInput(false);
    setMessage("");
    setInteractiveRunning(true);
    try {
      const response = await apiFetch(
        `/challenges/${selected.id}/interactive-sessions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        },
      );
      const body = (await response.json()) as {
        sessionId?: string;
        message?: string;
      };
      if (!response.ok || !body.sessionId)
        throw new Error(body.message ?? "Could not start the interactive run.");
      if (activeChallenge.current !== selected.id) {
        void apiFetch(`/challenges/interactive-sessions/${body.sessionId}`, { method: "DELETE" });
        return;
      }
      runnerSource.current = code;
      setSessionId(body.sessionId);
    } catch (error) {
      if (activeChallenge.current !== selected.id) return;
      setInteractiveRunning(false);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not start the interactive run.",
      );
    }
  }
  async function sendInteractiveInput(event: FormEvent) {
    event.preventDefault();
    if (
      !sessionId ||
      !waitingForInput ||
      (waitingMethod !== "nextLine" && !terminalInput.trim())
    )
      return;
    const value =
      waitingMethod === "nextLine" ? terminalInput : terminalInput.trim();
    try {
      const response = await apiFetch(
        `/challenges/interactive-sessions/${sessionId}/input`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: value }),
        },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok)
        throw new Error(body.message ?? "Could not send input.");
      if (activeChallenge.current !== selectedId) return;
      appendTerminal(`› ${value}\n`);
      setTerminalInput("");
      setWaitingForInput(false);
    } catch (error) {
      if (activeChallenge.current !== selectedId) return;
      appendTerminal(`\n${error instanceof Error ? error.message : "Could not send input."}\n`);
    }
  }
  async function stopInteractive() {
    if (sessionId)
      await apiFetch(`/challenges/interactive-sessions/${sessionId}`, {
        method: "DELETE",
      });
    if (activeChallenge.current !== selectedId) return;
    setSessionId("");
    setInteractiveRunning(false);
    setWaitingForInput(false);
    appendTerminal("\n[Run stopped]\n");
  }
  if (!token)
    return (
      <main className="auth-wrap">
        <div className="auth-card">
          <h1>Sign in to practice</h1>
          <Link to="/login" className="button button-primary">
            Sign in <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  return (
    <main className="challenge-page">
      <Link to="/" className="back-link">
        ← Back to learning
      </Link>
      <p className="eyebrow">
        {language === "csharp"
          ? "C# PRACTICE"
          : language.toUpperCase() + " PRACTICE"}
      </p>
      <h1>Code challenges</h1>
      <p className="welcome-subtitle">
        Choose a task, edit your code, and run it in the interactive terminal.
      </p>
      <div
        className="language-tabs"
        role="tablist"
        aria-label="Programming language"
      >
        {practiceLanguages.map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={language === item}
            className={language === item ? "active" : ""}
            key={item}
            onClick={() => {
              if (item !== language) setSearchParams({ language: item });
            }}
          >
            {item === "csharp" ? "C#" : item === "python" ? "Python" : "Java"}
          </button>
        ))}
      </div>
      <div className="challenge-layout">
        <aside className="challenge-list">
          {items.map((item) => (
            <button
              key={item.id}
              className={`challenge-choice ${selected?.id === item.id ? "selected" : ""}`}
              onClick={() => {
                if (item.id !== selectedId) setSearchParams({ language, challenge: item.id }, { replace: true });
              }}
            >
              <span>
                {item.sequence}. {item.title}
              </span>
              <small>
                {item.difficulty}
                {item.completed ? " · Completed ✓" : ""}
              </small>
            </button>
          ))}
          {!items.length && <p>Loading challenges…</p>}
        </aside>
        {selected && (
          <section className="challenge-workspace">
            <div className="ide-panel">
              <div className="ide-bar">
                <span>● ● ●</span>
                <strong>
                  {language === "csharp"
                    ? "Your C# code · Program.cs"
                    : language === "python"
                      ? "Your Python code · main.py"
                      : "Your Java code · Main.java"}
                </strong>
                <span>Learning subset</span>
              </div>
              <section
                className="ide-problem"
                aria-label="Read-only problem statement"
              >
                <p className="eyebrow">PROBLEM · READ ONLY</p>
                <h2>{selected.title}</h2>
                <p>{selected.statement}</p>
                <div className="ide-problem-examples">
                  <div>
                    <strong>Example input</strong>
                    <pre>{selected.sampleInput || "(no input)"}</pre>
                  </div>
                  <div>
                    <strong>Expected output</strong>
                    <pre>{selected.sampleOutput}</pre>
                  </div>
                </div>
              </section>
              <Suspense fallback={<p className="code-editor-loading" role="status">Loading code editor…</p>}>
                <ChallengeEditor
                  key={selected.id}
                  challengeId={selected.id}
                  language={language}
                  initialCode={sourceFor(selected)}
                  onChange={saveDraft}
                />
              </Suspense>
              <div className="terminal-panel">
                <div className="terminal-output" aria-live="polite">
                  {terminal ||
                    "Start the program. When it requests input, a prompt will appear here."}
                </div>
                {waitingForInput && (
                  <form
                    className="terminal-input-row"
                    onSubmit={(event) => void sendInteractiveInput(event)}
                  >
                    <label htmlFor="terminal-input">Your input</label>
                    <input
                      autoFocus
                      id="terminal-input"
                      value={terminalInput}
                      onChange={(event) => setTerminalInput(event.target.value)}
                      placeholder={
                        waitingMethod === "nextLine"
                          ? "Type a line of text"
                          : "Type one value"
                      }
                    />
                    <button
                      className="button button-primary"
                      disabled={
                        waitingMethod !== "nextLine" && !terminalInput.trim()
                      }
                    >
                      Send
                    </button>
                  </form>
                )}
                <div className="terminal-actions">
                  <span>
                    {interactiveRunning
                      ? waitingForInput
                        ? "Program is waiting for input."
                        : "Program is running…"
                      : "Input is sent when the program requests it."}
                  </span>
                  {interactiveRunning ? (
                    <button
                      className="button button-secondary"
                      onClick={() => void stopInteractive()}
                    >
                      Stop
                    </button>
                  ) : (
                    <button
                      className="button button-primary"
                      onClick={() => void startInteractive()}
                      disabled={grading}
                    >
                      <Play size={14} /> Start interactive run
                    </button>
                  )}
                </div>
              </div>
              <div className="ide-actions">
                <span>
                  Submit runs hidden tests. Only a passing submission earns
                  points.
                </span>
                <button
                  className="button button-primary"
                  onClick={() => void submitForGrading()}
                  disabled={grading || interactiveRunning}
                >
                  {grading ? "Checking…" : "Submit for grading"}
                </button>
              </div>
              {message && (
                <p className="runner-message" role="status">
                  {message}
                </p>
              )}
              {output !== "" && (
                <div className="run-output">
                  <strong>Program output</strong>
                  <pre>{output}</pre>
                </div>
              )}
            </div>
            <aside className="challenge-coach" aria-label="AI coding coach">
              <header>
                <div><Sparkles size={16} /><strong>Code assessment & coaching</strong></div>
                <button type="button" className="button button-secondary" disabled={coachBusy} onClick={() => void askCoach()}>
                  {coachBusy ? "Reviewing…" : "Review code"}
                </button>
              </header>
              <p className="challenge-coach-intro">After each run, Gemini assesses the code against this challenge and your five quality criteria. Ratings are practice feedback and do not affect grading.</p>
              <div className="challenge-coach-messages" aria-live="polite">
                {!coachMessages.length && <p className="coach-empty">Run the challenge for a rating, evidence, and one improvement for correctness, readability, maintainability, efficiency, and robustness.</p>}
                {coachMessages.map((entry, index) => <article className={`coach-message coach-message-${entry.role}`} key={`${index}-${entry.role}`}><strong>{entry.role === "you" ? "You" : "Coach"}</strong>{entry.assessment && <div className={`coach-assessment coach-assessment-${entry.assessment.status}`}><strong>{entry.assessment.status === "passed" ? "Verified correct" : entry.assessment.status === "failed" ? "Not yet correct" : "Correctness not verified"}</strong>{entry.assessment.status !== "unavailable" && <span>{entry.assessment.passed}/{entry.assessment.total} challenge checks passed</span>}</div>}<p>{entry.text}</p></article>)}
                {coachBusy && <p className="coach-working">Reviewing your challenge…</p>}
              </div>
              <form className="challenge-coach-form" onSubmit={(event) => { event.preventDefault(); const question = coachQuestion.trim(); if (!question) return; setCoachQuestion(""); void askCoach(question); }}>
                <textarea aria-label="Ask the coding coach" maxLength={1000} value={coachQuestion} onChange={(event) => setCoachQuestion(event.target.value)} placeholder="Ask for a hint or explain what is confusing…" />
                <button type="submit" className="button button-primary" disabled={coachBusy || !coachQuestion.trim()}>Ask coach</button>
              </form>
            </aside>
          </section>
        )}
      </div>
    </main>
  );
}
function Stat({
  icon,
  label,
  value,
  detail,
  color,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  color: string;
}) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>{icon}</div>
      <div className="stat-label">{label}</div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </div>
  );
}

export default App;
