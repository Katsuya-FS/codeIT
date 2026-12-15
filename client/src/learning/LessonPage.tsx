import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { Skeleton } from "../Feedback";
import { apiFetch } from "../api";
import { languagePath, LearningFeedback, PathMeter, tracks, useLearningPath } from "../learningPath";
import { LessonGuide } from "./LessonGuide";
import type { Guide } from "./LessonGuide";
import { progressReward, progressSnapshot, type CompletionCelebration } from "./achievements";

type LessonDetail = {
  guide?: Guide;
  id: string;
  title: string;
  module: { title: string };
  version: { id: string; versionNumber: number; content: string };
  attachment: { fileName: string; url: string } | null;
  nextLesson: { id: string; title: string } | null;
};

export default function LessonPage({
  userId,
  student, token,
  setNotice,
  onCelebrate,
}: {
  userId?: string; student: boolean;
  token: string | null;
  setNotice: (message: string) => void;
  onCelebrate: (celebration: CompletionCelebration) => void;
}) {
  const { id } = useParams();
  const { state: origin } = useLocation();
  const fromLessons = typeof origin?.lessonSearch === "string";
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfAttempt, setPdfAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const state = useLearningPath(token, student);
  const [saved, setSaved] = useState(false);
  const completed = state.completed && new Set(state.completed);
  if (saved && completed && id) completed.add(id);
  const complete = saved || (!!id && completed?.has(id));
  const course = state.modules.find(module => module.lessons.some(item => item.id === id));
  const track = lesson?.guide ? tracks.find(item => item.slug === course?.language) : undefined;
  const path = languagePath(state.modules, course?.language ?? "", completed);
  const position = path.lessons.findIndex(item => item.id === id);
  const sequence=track?path.lessons:course?.lessons.filter(item=>!item.subject)??[];
  const index=sequence.findIndex(item=>item.id===id);
  const next = [...sequence.slice(index+1),...sequence.slice(0,index)].find(item=>!completed?.has(item.id));

  useEffect(() => {
    if (!token) return;
    setFailed(false);
    setLesson(null);
    setSaved(false);
    const controller = new AbortController();
    void apiFetch(`/lessons/${id}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("This lesson is not available.");
        const data = (await response.json()) as LessonDetail;
        if (!controller.signal.aborted) setLesson(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [id, token, attempt]);

  const attachment = lesson?.attachment?.url;
  useEffect(() => {
    if (!attachment) return;
    const controller = new AbortController();
    let objectUrl = "";
    setPdfUrl("");
    void apiFetch(attachment, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setPdfUrl(objectUrl);
    }).catch(() => { if (!controller.signal.aborted) setPdfUrl("failed"); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment, pdfAttempt]);
  async function markComplete() {
    if (!token || !lesson) return;
    setBusy(true);
    try {
      const previousLevel = state.progress.data ?? null;
      const response = await apiFetch(`/lessons/${lesson.id}/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonVersionId: lesson.version.id }),
      });
      if (!response.ok) throw new Error("Unable to save lesson progress.");
      const result = (await response.json()) as { pointsAwarded: number };
      setSaved(true);
      if (result.pointsAwarded > 0) {
        const updatedLevel = await progressSnapshot();
        setNotice("");
        onCelebrate({
          activity: "lesson",
          title: lesson.guide?.title ?? lesson.title,
          points: result.pointsAwarded,
          ...progressReward(previousLevel, updatedLevel, course?.language),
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
  if (!lesson || state.loading)
    return (
      <main className="lesson-page">
        {failed && !state.loading ? <p role="alert">This lesson could not load. <button className="button button-secondary"
          onClick={() => setAttempt(n => n + 1)}>Retry lesson</button></p> : <Skeleton label="Loading lesson" layout="reader" />}
      </main>
    );
  const actions = (<div className="lesson-actions">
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
            state={fromLessons ? origin : undefined}
          >
            Next lesson: {next.title} <ArrowRight size={16} />
          </Link>
        )}
        {track && path.finished && <Link className="button button-secondary" to={"/learning-paths?language=" + track.slug}>View completed path <ArrowRight size={16}/></Link>}
      </div>);
  return (
    <main className="lesson-page resource-content">
      <Link to={fromLessons ? { pathname: "/learning-paths", search: origin.lessonSearch } : track ? "/learning-paths?language=" + track.slug : "/learning-paths"} className="back-link">
        ← {fromLessons || !track ? "Back to learning paths" : "Back to " + track.name + " path"}
      </Link>
      <header className="reader-heading"><p className="eyebrow">{lesson.module.title}{track && position >= 0 && ` · Lesson ${position + 1} of ${path.total}`}</p>
      <h1>{lesson.guide?.title ?? lesson.title}</h1>
      {complete && <strong className="reader-complete"><Check size={16}/> Completed</strong>}
      {track && completed && path.total > 0 && <PathMeter name={track.name} count={path.count} total={path.total}/>}
      </header>
      <LearningFeedback state={state} student={student}/>
      {lesson.guide ? <LessonGuide moduleProgress={course && completed ? [course.lessons.filter(row=>completed.has(row.id)).length,course.lessons.length] : undefined} key={lesson.version.id} unit={lesson.guide}
        lessonId={lesson.id} versionId={lesson.version.id} userId={userId!} actions={actions}
        solved={new Set(state.progress.data?.completedChallenges.map(task => task.id))} /> :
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
              href={pdfUrl && pdfUrl !== "failed" ? pdfUrl : undefined}
              target="_blank"
              rel="noreferrer"
            >
              Open PDF
            </a>
          </div>
          {pdfUrl === "failed" ? <p role="alert">PDF unavailable. <button className="text-button"
            onClick={() => setPdfAttempt(n => n + 1)}>Retry PDF</button></p> : pdfUrl ? (
            <iframe
              className="lesson-pdf-preview"
              src={pdfUrl}
              title={`Lesson material: ${lesson.attachment.fileName}`}
            />
          ) : (
            <Skeleton label="Loading lesson PDF" />
          )}
        </section>
      )}
      {!lesson.guide && actions}
    </main>
  );
}
