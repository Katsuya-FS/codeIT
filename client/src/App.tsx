import { type ChallengeProgress, languagePath, LearningFeedback, PathMeter, tracks, useLearningPath } from "./learningPath";
import { Checkpoints, EmptyState, Skeleton } from "./Feedback";
import { SwipeRow } from "./SwipeRow";
import SkillMap from "./SkillMap";
import DashboardLayout from "./layouts/DashboardLayout";
import PublicLayout from "./layouts/PublicLayout";
import { home } from "./layouts/navigation";
import { AttentionList } from "./dashboard/Widgets";
import { refreshDashboard, useDashboard, type ProfileData } from "./dashboard/useDashboard";
import { LessonGuide, type Guide } from "./learning/LessonGuide";
import { Assessment, type Grade, type Comparison } from "./learning/Assessment";
import { ConfirmDialog } from "./components/ConfirmDialog";

import { LandingPage, TrackPage, safeTrackReturn } from "./Landing";
import CodingTutor, { type CodingTutorHandle } from "./CodingTutor";
import { levelUpReward, openTitleSelector, type LevelSnapshot } from "./levelTitles";
import ProfilePage from "./profile/ProfilePage";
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
  Check,
  CircleAlert,
  Code2,
  LoaderCircle,
  LockKeyhole,
  Play,
  Plus,
  Sparkles,
  Trophy,
  Upload,
  X,
} from "lucide-react";

const StudentDashboard = lazy(() => import("./dashboard/StudentDashboard"));
const TeacherDashboard = lazy(() => import("./dashboard/TeacherDashboard"));
const AdminDashboard = lazy(() => import("./dashboard/AdminDashboard"));
const ManagementPage = lazy(() => import("./admin/ManagementPage"));
const SubmissionReviewPage = lazy(() => import("./admin/SubmissionReviewPage"));
const PathsPage = lazy(() => import("./learning/LearningPages").then(module => ({ default: module.PathsPage })));
const LessonsPage = lazy(() => import("./learning/LearningPages").then(module => ({ default: module.LessonsPage })));
const ProgressPage = lazy(() => import("./learning/LearningPages").then(module => ({ default: module.ProgressPage })));

type User = { id: string; displayName: string; email: string; role: string };
type CompletionCelebration = {
  activity: "lesson" | "challenge";
  title: string;
  points: number;
  levelUp?: number;
  unlockedTitle?: string;
};
const api = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api/v1";

async function fetchStudentLevel(): Promise<LevelSnapshot | null> {
  try {
    const response = await apiFetch("/me");
    if (!response.ok) return null;
    const { summary, titles } = (await response.json()) as ProfileData;
    return summary && titles ? { level: summary.level, titles } : null;
  } catch {
    return null;
  }
}

export default function App() {
  const { pathname, hash } = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const admin = user?.role === "Admin" || user?.role === "Super Admin";
  const superAdmin = user?.role === "Super Admin";
  const learner = user?.role === "Student" || user?.role === "Teacher";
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
      if (user) {
        try {
          sessionStorage.removeItem("codeit.dismissed." + user.id + "." + user.role);
          sessionStorage.removeItem("codeit.weekly." + user.id);
        } catch { /* Storage is optional. */ }
      }
      setNotice("");
      setCelebration(null);
      setUser(null);
      setAccessToken(null);
      setClientToken(null);
    }
  };
  const canUpload = user?.role === "Teacher" || user?.role === "Super Admin";
  const content = (
      <RouteContent><Suspense fallback={<Skeleton label="Loading page" />}><Routes>
        <Route
          path="/login"
          element={
            <AuthPage
              key="login"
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
              key="register"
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
        <Route path="/dashboard" element={<Navigate replace to={user ? home(user.role) : "/login"} />} />
        <Route path="/my-learning" element={hash === "#curriculum" && superAdmin ? <Navigate replace to="/admin/lessons" /> : hash === "#curriculum" ? <Navigate replace to="/lessons" /> :
          hash === "#learning-paths" ? <Navigate replace to="/learning-paths" /> :
          user?.role === "Student" ? <StudentDashboard /> : <Navigate replace to={user ? home(user.role) : "/login"} />} />
        <Route path="/teaching" element={user?.role === "Teacher" ? <TeacherDashboard /> : <Navigate replace to="/dashboard" />} />
        <Route path="/learning-paths" element={learner ? <PathsPage /> : <Navigate replace to="/dashboard" />} />
        <Route path="/lessons" element={learner ? <LessonsPage /> : <Navigate replace to="/dashboard" />} />
        <Route path="/progress" element={user?.role === "Student" ? <ProgressPage /> : <Navigate replace to="/dashboard" />} />
        <Route path="/notifications" element={user ? <main className="dashboard"><h1>Notifications</h1><div className="glass-panel"><AttentionList full /></div></main> : <Navigate replace to="/login" />} />
        <Route path="/admin" element={!admin ? <Navigate replace to="/dashboard" /> :
          hash === "#curriculum" && superAdmin ? <Navigate replace to="/admin/lessons" /> : <AdminDashboard />} />
        {(["accounts", "requests", "lessons", "challenges", "submissions"] as const).map(view =>
          <Route key={view} path={"/admin/" + (view === "requests" ? "role-requests" : view)}
            element={(superAdmin || (admin && ["accounts","requests"].includes(view)))
              ? <ManagementPage key={view} view={view}/> : <Navigate replace to="/dashboard" />} />)}
        <Route path="/admin/submissions/:id" element={superAdmin ? <SubmissionReviewPage key={pathname}/> : <Navigate replace to="/dashboard" />} />
        <Route path="/" element={["#continue", "#curriculum", "#learning-paths"].includes(hash) ? <Navigate replace to={"/my-learning" + hash} /> : <LandingPage />} />
        <Route path="/learn/:slug" element={<TrackPage student={user?.role === "Student"} ready={sessionReady} token={accessToken} />} />
        <Route path="/leaderboard" element={<OverallLeaderboard ready={sessionReady} role={user?.role} viewerId={user?.id} />} />
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes></Suspense></RouteContent>
  );
  return (
    <div className="app-shell">
      <SkillMap />
      {!sessionReady ? <main className="page-content"><Skeleton label="Restoring session" /></main> :
        user && accessToken ? <DashboardLayout key={user.id + user.role} user={user} token={accessToken} logout={logout}>{content}</DashboardLayout> :
        <PublicLayout>{content}</PublicLayout>}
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
        <span className="reward-particles" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ rotate: `${i * 45}deg` }} />)}</span>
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
        {celebration.unlockedTitle && <button className="unlock-action" onClick={() => {
          onDismiss();
          openTitleSelector();
        }}>Change title</button>}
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

type AuthField = "displayName" | "email" | "password";
type AuthErrors = Partial<Record<AuthField, string>>;

function validateAuthField(name: AuthField, value: string, registering: boolean) {
  if (name === "displayName") {
    if (value.trim().length < 2) return "Enter at least 2 characters.";
    if (value.length > 80) return "Use up to 80 characters.";
  }
  if (name === "email") {
    if (!value.trim()) return "Enter your email address.";
    if (value.trim().length > 254) return "Use up to 254 characters.";
    if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value.trim())) return "Enter a valid email address.";
  }
  if (name === "password") {
    if (!value) return "Enter your password.";
    if (value.length > 128) return "Use up to 128 characters.";
    if (registering && value.length < 10) {
      const remaining = 10 - value.length;
      return `Add ${remaining} more character${remaining === 1 ? "" : "s"}.`;
    }
  }
  return "";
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
  const [feedback, setFeedback] = useState<AuthErrors>({});
  const [serverErrors, setServerErrors] = useState<AuthErrors>({});
  const [formError, setFormError] = useState("");
  const timers = useRef<Partial<Record<AuthField, number>>>({});
  useEffect(() => {
    const pending = timers.current;
    return () => Object.values(pending).forEach(id => window.clearTimeout(id));
  }, []);

  function check(name: AuthField, value: string, immediate = false) {
    window.clearTimeout(timers.current[name]);
    const update = () => {
      const error = validateAuthField(name, value, isRegister);
      setFeedback(current => ({ ...current, [name]: error }));
    };
    if (immediate) {
      update();
    } else {
      setFormError("");
      setServerErrors(current => ({ ...current, [name]: undefined }));
      setFeedback(current => ({ ...current, [name]: undefined }));
      timers.current[name] = window.setTimeout(update, 300);
    }
  }

  function field(name: AuthField, label: string, placeholder: string) {
    const error = serverErrors[name] || feedback[name];
    const valid = error === "" && (isRegister || name !== "password");
    const success = name === "password" ? "Password length requirement met." :
      name === "email" ? "Email format looks good." : "Name looks good.";
    const hint = isRegister && name === "password" ? "Use at least 10 characters." : "";
    return (
      <div className="auth-field">
        <label htmlFor={name}>{label}</label>
        <input
          id={name}
          name={name}
          type={name === "displayName" ? "text" : name}
          autoComplete={name === "displayName" ? "name" : name === "email" ? "email" : isRegister ? "new-password" : "current-password"}
          required
          placeholder={placeholder}
          minLength={name === "displayName" ? 2 : name === "password" && isRegister ? 10 : 1}
          maxLength={name === "email" ? 254 : name === "password" ? 128 : 80}
          readOnly={busy}
          onChange={event => check(name, event.currentTarget.value)}
          onBlur={event => check(name, event.currentTarget.value, true)}
          aria-invalid={Boolean(error)}
          aria-describedby={name + "-feedback"}
        />
        <small id={name + "-feedback"} role="status"
          className={`field-validation ${error ? "field-error" : valid ? "field-valid" : ""}`}>
          {error ? <CircleAlert size={14} aria-hidden="true" /> : valid && <Check size={14} aria-hidden="true" />}
          {error || (valid ? success : hint)}
        </small>
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFormError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const values = {
      displayName: String(data.get("displayName") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      password: String(data.get("password") ?? ""),
    };
    const names: AuthField[] = isRegister ? ["displayName", "email", "password"] : ["email", "password"];
    const next: AuthErrors = {};
    for (const name of names) {
      window.clearTimeout(timers.current[name]);
      next[name] = validateAuthField(name, values[name], isRegister);
    }
    setServerErrors({});
    setFeedback(next);
    const invalid = names.find(name => next[name]);
    if (invalid) {
      form.querySelector<HTMLInputElement>(`[name="${invalid}"]`)?.focus();
      return;
    }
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
        const fieldErrors: AuthErrors = {};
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
        setServerErrors(fieldErrors);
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
        returnTo ?? home(result.user.role),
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
          {isRegister && field("displayName", "Full name", "Alex Morgan")}
          {field("email", "Email address", "you@example.com")}
          {field("password", "Password", isRegister ? "Create a password" : "Your password")}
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

type LessonDetail = {
  guide?: Guide;
  id: string;
  title: string;
  module: { title: string };
  version: { id: string; versionNumber: number; content: string };
  attachment: { fileName: string; url: string } | null;
  nextLesson: { id: string; title: string } | null;
};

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
        <EmptyState>No classroom lessons posted yet.</EmptyState>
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
      refreshDashboard();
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
          {description.length > 0 && <small>{description.length}/1000 characters</small>}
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
        <EmptyState>No quizzes posted yet.</EmptyState>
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
            <EmptyState>No submissions yet.</EmptyState>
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
    refreshDashboard();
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
          <Skeleton label="Opening quiz…" />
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
            <Checkpoints steps={attempt.questions.map(question => Boolean(question.selectedChoiceId))} label="questions answered" />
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
    <SwipeRow to={`/classrooms/${id}`} name={name}><Link className="classroom-select" to={`/classrooms/${id}`}>
      <strong>{name}</strong>
      <small>{detail}</small>
      <ArrowRight size={18} aria-hidden="true" />
    </Link></SwipeRow>
  );
}

function ClassroomHeader({ id, name, section, children }: {
  id: string; name: string; section: string; children?: ReactNode;
}) {
  const { setRoom } = useDashboard();
  useEffect(() => { setRoom({ id, name }); }, [id, name, setRoom]);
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
  if (!activities.length) return <EmptyState>No challenges assigned yet.</EmptyState>;
  return <div className="assignment-list">
    {activities.map(activity => {
      const to = student ? `/challenges?challenge=${activity.challengeId}&language=${activity.language}` : undefined;
      const language = tracks.find(track => track.slug === activity.language)?.name ?? activity.language;
      return (
        <SwipeRow key={activity.id} to={to} name={activity.title}>
          <div className="classroom-assignment">
            <Code2 size={21} aria-hidden="true" />
            <span>
              <strong>{activity.title}</strong>
              <small><span>{activity.difficulty}</span><span>{language}</span></small>
            </span>
            {to && <Link className="assignment-open" to={to} aria-label={`Open ${activity.title}`}>
              Open <ArrowRight size={16} aria-hidden="true" />
            </Link>}
          </div>
        </SwipeRow>
      );
    })}
  </div>;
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
  const [classroomParams, setClassroomParams] = useSearchParams();
  const creating = classroomParams.get("create") === "1";
  function setCreating(open: boolean) {
    setClassroomParams(params => {
      if (open) params.set("create", "1");
      else params.delete("create");
      return params;
    }, { replace: true });
  }
  const [leaving, setLeaving] = useState(false);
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

  const [classroomError, setClassroomError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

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
    setClassroomError("");
    const load =
      user.role === "Teacher"
        ? loadTeacher()
        : user.role === "Student"
          ? loadStudent()
          : Promise.resolve();
    void load
      .catch((error: unknown) =>
        setClassroomError(error instanceof Error ? error.message : "Unable to load classrooms."),
      )
      .finally(() => setLoaded(true));
  }, [token, user?.role, loadAttempt]);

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
      refreshDashboard();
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
      refreshDashboard();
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
      refreshDashboard();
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
      refreshDashboard();
      navigate("/classrooms", { replace: true });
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
        <Skeleton label="Loading classrooms…" />
      </main>
    );
  if (classroomError) return <main className="classroom-page teaching-page">
    <h1>Your classrooms</h1><p role="alert">{classroomError}</p>
    <button className="button button-secondary" onClick={() => setLoadAttempt(value => value + 1)}>Retry</button>
  </main>;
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
            {className && className.trim().length < 2 && <small>Enter at least two characters.</small>}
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
      {!teacherClasses.length && <EmptyState>Create a classroom to invite students.</EmptyState>}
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
              {joinCode.length > 0 && joinCode.length < 8 && <small>Join codes have at least eight characters.</small>}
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
          <EmptyState>Joined classrooms appear here after your teacher approves your request.</EmptyState>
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
            <button className="button button-secondary" disabled={busy} onClick={() => setLeaving(true)}>
              Leave classroom
            </button>
            {leaving && <ConfirmDialog title={"Leave " + room.name + "?"} detail="You will lose access to classroom materials and assignments."
              action="leave" close={() => setLeaving(false)} confirm={() => leaveClassroom(room.id)} />}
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
      const refresh = await apiFetch("/teacher/lesson-submissions").catch(() => null);
      if (refresh?.ok) setSubmissions((await refresh.json()) as TeacherSubmission[]);
      setTitle("");
      setDescription("");
      setFile(null);
      form.reset();
      refreshDashboard();
      setNotice(refresh?.ok ? "Lesson submitted for administrator review." : "Lesson submitted. Reload to update your submission history.");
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
      <Checkpoints label="submission steps completed" steps={[Boolean(moduleId && title.trim().length >= 2 && description.trim().length >= 10), Boolean(file)]} />
      {busy && <progress aria-label="Submitting PDF" />}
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
          Lesson description · {description.length}/5000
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
          <EmptyState>Choose a module and attach a PDF to submit your first lesson.</EmptyState>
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
      <h1>{lesson.guide?.title ?? lesson.title}</h1>
      {complete && <strong className="reader-complete"><Check size={16}/> Completed</strong>}
      {track && completed && path.total > 0 && <PathMeter name={track.name} count={path.count} total={path.total}/>}
      </header>
      <LearningFeedback state={state} student={student}/>
      {lesson.guide ? <LessonGuide key={lesson.version.id} unit={lesson.guide} /> :
        <article className="lesson-body">{lesson.version.content}</article>}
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
  details?: { objective: string; constraints: string; rules: string; practice: string; instructions: string };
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
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [catalog, setCatalog] = useState<{ language: PracticeLanguage; items: Challenge[]; error?: string }>();
  const items = catalog?.language === language ? catalog.items : [];
  const selected = items.find((item) => item.id === requestedChallenge) ?? items.at(0);
  const selectedId = selected?.id;
  const drafts = useRef(new Map<string, string>());

  const [grading, setGrading] = useState(false);
  const [message, setMessage] = useState("");
  const [assessment, setAssessment] = useState<{ sample: Comparison; grade?: Grade; source: string }>();
  const [editedSinceTest, setEditedSinceTest] = useState(false);
  const testedSource = useRef<string | undefined>(undefined);
  const saveDraft = useCallback((id: string, code: string) => {
    drafts.current.set(id, code);
    setEditedSinceTest(testedSource.current !== undefined && testedSource.current !== code);
  }, []);
  const [runningSample, setRunningSample] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [consoleView, setConsoleView] = useState<"terminal" | "results">("terminal");
  const [sessionId, setSessionId] = useState("");
  const runnerSource = useRef("");
  const [terminal, setTerminal] = useState("");
  const terminalRef = useRef("");
  const [terminalInput, setTerminalInput] = useState("");
  const [waitingForInput, setWaitingForInput] = useState(false);
  const [waitingMethod, setWaitingMethod] = useState("next");
  const [interactiveRunning, setInteractiveRunning] = useState(false);
  const tutor = useRef<CodingTutorHandle>(null);
  // Each visit has its own lifetime, including a quick switch back to the same exercise.
  const visit = useRef(0);
  const choices = useRef<HTMLElement>(null);
  const workspace = useRef<HTMLElement>(null);
  const [workspaceHeight, setWorkspaceHeight] = useState<number>();

  useLayoutEffect(() => {
    visit.current++;
    setSessionId("");
    setInteractiveRunning(false);
    setWaitingForInput(false);
    setTerminalInput("");
    setGrading(false);
    setMessage("");
    setAssessment(undefined);
    setRunningSample(false);
    setResetting(false);
    testedSource.current = undefined;
    setEditedSinceTest(false);
    setConsoleView("terminal");
    setTerminal("");
    terminalRef.current = "";
    return () => { visit.current++; };
  }, [language, selectedId]);

  useLayoutEffect(() => {
    const list = choices.current;
    const active = list?.querySelector<HTMLButtonElement>(".selected");
    const panel = workspace.current;
    if (!list || !active || !panel) return;
    const measure = () => {
      list.style.setProperty("--choice-left", active.offsetLeft + "px");
      list.style.setProperty("--choice-top", active.offsetTop + active.offsetHeight / 2 + "px");
      setWorkspaceHeight(panel.offsetHeight);
    };
    measure();
    if (active.offsetTop < list.scrollTop || active.offsetTop + active.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = active.offsetTop - (list.clientHeight - active.offsetHeight) / 2;
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(list);
    for (const item of list.children) observer.observe(item);
    return () => observer.disconnect();
  }, [language, selectedId]);

  function sourceFor(challenge: Challenge) {
    return drafts.current.get(challenge.id) ?? challenge.starterCode;
  }
  function appendTerminal(text: string) {
    terminalRef.current = (terminalRef.current + text).slice(-10_000);
    setTerminal(terminalRef.current);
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
          setCatalog({ language, items: [], error: error instanceof Error ? error.message : "Unable to load challenges." });
        }
      });
    return () => controller.abort();
  }, [token, language, catalogAttempt]);
  useEffect(() => {
    if (!sessionId) return;
    const currentVisit = visit.current;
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
          if (!active || visit.current !== currentVisit) return;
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
              tutor.current?.review(source, "After run");
            }
          }
          if (data.finished) {
            setInteractiveRunning(false);
            setWaitingForInput(false);
            setSessionId("");
            return;
          }
        } catch (error) {
          if (!active || visit.current !== currentVisit) return;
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
  function resetTerminal(source?: string) {
    testedSource.current = source;
    setEditedSinceTest(false);
    setMessage("");
    setAssessment(undefined);
    setConsoleView("terminal");
    setTerminal("");
    terminalRef.current = "";
  }
  async function runSample() {
    if (!selected || interactiveRunning || grading || runningSample) return;
    const currentVisit = visit.current;
    const code = sourceFor(selected);
    resetTerminal(code);
    setRunningSample(true);
    try {
      const response = await apiFetch(`/challenges/${selected.id}/run`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, input: selected.sampleInput }),
      });
      const result = await response.json();
      if (visit.current !== currentVisit) return;
      if (!response.ok || result.status === "error") {
        setMessage(result.message || "Could not run the sample.");
        if (response.ok) tutor.current?.review(code, "After run");
        return;
      }
      appendTerminal(result.output || "(no output)");
      if (result.sample) {
        setAssessment({ sample: result.sample, source: code });
        setConsoleView("results");
      }
      tutor.current?.review(code, "After run");
    } catch {
      if (visit.current === currentVisit) setMessage("Could not run the sample. Try again.");
    } finally { if (visit.current === currentVisit) setRunningSample(false); }
  }
  async function submitForGrading() {
    if (!selected || !token) return;
    const currentVisit = visit.current;
    const code = sourceFor(selected);
    setGrading(true);
    resetTerminal(code);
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
      const body = (await response.json()) as Grade;
      if (!response.ok) {
        if (visit.current === currentVisit) setMessage(body.message || "Grading is unavailable. Try again.");
        return;
      }
      if (body.completed) {
        setCatalog((current) => current && {
          ...current,
          items: current.items.map((item) => item.id === selected.id ? { ...item, completed: true } : item),
        });
        window.dispatchEvent(new Event("codeit-progress-updated"));
      }
      if (visit.current !== currentVisit) return;
      if (body.completed && body.pointsAwarded && body.pointsAwarded > 0) {
        const updatedLevel = await fetchStudentLevel();
        if (visit.current !== currentVisit) return;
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
      if (body.output) appendTerminal(body.output);
      if (body.sample) {
        setAssessment({ sample: body.sample, grade: body, source: code });
        setConsoleView("results");
      }
      tutor.current?.review(code, "After grading");
    } catch {
      if (visit.current === currentVisit) {
        setMessage("Could not reach the API. Check that the server is running.");
      }
    } finally {
      if (visit.current === currentVisit) setGrading(false);
    }
  }
  async function startInteractive() {
    if (!selected || !token || interactiveRunning) return;
    const currentVisit = visit.current;
    const code = sourceFor(selected);
    resetTerminal();
    setWaitingForInput(false);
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
      if (visit.current !== currentVisit) {
        void apiFetch(`/challenges/interactive-sessions/${body.sessionId}`, { method: "DELETE" });
        return;
      }
      runnerSource.current = code;
      setSessionId(body.sessionId);
    } catch (error) {
      if (visit.current !== currentVisit) return;
      setInteractiveRunning(false);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not start the interactive run.",
      );
    }
  }
  async function sendInteractiveInput(event: FormEvent) {
    const currentVisit = visit.current;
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
      if (visit.current !== currentVisit) return;
      appendTerminal(`› ${value}\n`);
      setTerminalInput("");
      setWaitingForInput(false);
    } catch (error) {
      if (visit.current !== currentVisit) return;
      appendTerminal(`\n${error instanceof Error ? error.message : "Could not send input."}\n`);
    }
  }
  async function stopInteractive() {
    const currentVisit = visit.current;
    if (sessionId)
      await apiFetch(`/challenges/interactive-sessions/${sessionId}`, {
        method: "DELETE",
      });
    if (visit.current !== currentVisit) return;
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
        <span aria-hidden="true" className="language-indicator"
          style={{ transform: `translateX(${practiceLanguages.indexOf(language) * 100}%)` }} />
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
        <aside ref={choices} className="challenge-list" aria-label="Challenges">
          {selected && <i aria-hidden="true" className="choice-accent" />}
          <Checkpoints steps={items.map(item => Boolean(item.completed))} label="challenges completed" />
          {items.map((item) => (
            <button
              key={item.id}
              aria-pressed={selectedId === item.id}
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
          {catalog?.language !== language ? <Skeleton label="Loading challenges" rows={6} /> : catalog.error ?
            <div role="alert">{catalog.error} <button className="text-button" onClick={() => { setCatalog(undefined); setCatalogAttempt(value => value + 1); }}>Retry</button></div> :
            !items.length && <EmptyState>No challenges available. Try another language.</EmptyState>}
        </aside>
        {catalog?.language !== language && (
          <div className="challenge-workspace practice-placeholder" aria-hidden="true" style={{ height: workspaceHeight }}>
            <div className="panel"><Skeleton label="Loading exercise" rows={4} /></div>
            <div className="panel"><Skeleton label="Loading tutor" rows={3} /></div>
          </div>
        )}
        {selected && (
          <section ref={workspace} key={language + selected.id} className="challenge-workspace practice-content">
            <div className="ide-panel">
              <div className="ide-bar">
                <Code2 size={17} aria-hidden="true" />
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
                <p className="eyebrow">Challenge {String(selected.sequence).padStart(2,"0")} · {selected.difficulty}</p>
                <h2>{selected.title}</h2>
                {selected.details ? <>
                  <p>{selected.details.objective} {selected.details.rules}</p>
                  <details className="exercise-notes"><summary>Input &amp; coding standards</summary>
                    <p>{selected.details.constraints}</p><p>{selected.details.practice}</p>
                  </details>
                </> : <p>{selected.statement}</p>}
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
              <Suspense fallback={<div className="editor-placeholder"><Skeleton label="Loading code editor" rows={4} /></div>}>
                <ChallengeEditor
                  key={editorKey}
                  challengeId={selected.id}
                  language={language}
                  initialCode={sourceFor(selected)}
                  onChange={saveDraft}
                />
              </Suspense>
              <div className="terminal-panel">
                <div className="console-views" role="group" aria-label="Console view">
                  <button aria-pressed={consoleView === "terminal"} onClick={() => setConsoleView("terminal")}>Terminal</button>
                  <button aria-pressed={consoleView === "results"} disabled={!assessment}
                    onClick={() => setConsoleView("results")}>Test results</button>
                  <button onClick={() => workspace.current?.querySelector<HTMLElement>(".tutor-conversation")?.focus()}>Code review</button>
                </div>
                {consoleView === "results" && assessment ? <>
                  {editedSinceTest && <p className="previous-results" role="status">Your code has changed. Run it again to update these results.</p>}
                  <Assessment sample={assessment.sample} grade={assessment.grade}/>
                  <details className="reviewed-snapshot"><summary>View tested code</summary><pre>{assessment.source}</pre></details>
                </> : <>
                <details className="terminal-instructions" open={!interactiveRunning && !terminal}>
                  <summary>Challenge instructions</summary>
                  <pre>{selected.details?.instructions ?? selected.statement}</pre>
                </details>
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
                </>}
                <div className="terminal-actions">
                  <span>
                    {interactiveRunning
                      ? waitingForInput
                        ? "Program is waiting for input."
                        : "Program is running…"
                      : "Interactive mode prompts for your input."}
                  </span>
                  {!interactiveRunning && <button className="button button-secondary" disabled={grading || runningSample}
                    onClick={() => void runSample()}>{runningSample ? "Running…" : "Run sample"}</button>}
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
                      disabled={grading || runningSample}
                    >
                      <Play size={14} /> Interactive run
                    </button>
                  )}
                </div>
              </div>
              <div className="ide-actions">
                <button className="reset-editor" onClick={() => setResetting(true)}
                  disabled={grading || interactiveRunning || runningSample}>Reset code</button>
                <span>Pass every test to earn 5 EXP once.</span>
                <button
                  className="button button-primary"
                  onClick={() => void submitForGrading()}
                  disabled={grading || interactiveRunning || runningSample}
                >
                  {grading && <LoaderCircle size={16} className="grading-spinner" aria-hidden="true" />}{grading ? "Checking…" : "Submit for grading"}
                </button>
              </div>
              {message && (
                <p className="runner-message" role="status">
                  {message}
                </p>
              )}
              {resetting && <ConfirmDialog title="Reset code?" detail="This replaces your current edits with the starter code for this challenge."
                action="reset" close={() => setResetting(false)} confirm={async () => {
                  drafts.current.delete(selected.id);
                  setEditorKey(value => value + 1);
                  resetTerminal();
                }} />}
            </div>
            <CodingTutor challengeId={selected.id} token={token} readSource={() => sourceFor(selected)} ref={tutor} />
          </section>
        )}
      </div>
    </main>
  );
}
