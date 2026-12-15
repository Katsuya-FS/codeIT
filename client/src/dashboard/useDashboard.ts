import type { TitleState } from "../levelTitles";
import { createContext, useContext, useEffect, useState } from "react";
import { useLearningResource } from "../learningPath";

export type Session = { id: string; displayName: string; email: string; role: string };
export type ProfileData = {
  id: string; displayName: string; bio: string | null; role: string; email?: string;
  titles?: TitleState;
  earnedBadgeIds?: string[];
  featuredBadgeIds?: string[];
  summary?: {
    activeTitleId: string; level: number; completedLessonCount: number; completedChallengeCount: number;
    totalPoints?: number; currentLevelExp?: number;
  };
};
type Attention = {
  id: string; title: string; kind: "quiz" | "resume" | "join" | "challenge" | "rejected" | "approved";
  dueAt?: string; room?: string; classroomId?: string; language?: string; challengeId?: string; count?: number;
};
type Summary = { classrooms?: number; students?: number; rooms?: { id: string; name: string; pending: number }[]; items: Attention[] };
type Submission = { id: string; title: string; teacherName: string; createdAt: string };
export type Update = { id: string; title: string; detail: string; to: string; count: number; dismissible?: boolean; priority?: boolean };

function toUpdate(item: Attention): Update {
  const base = { id: item.kind + item.id, title: item.title, count: 1 };
  const room = "/classrooms/" + item.classroomId;
  const due = item.dueAt ? new Date(item.dueAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
  switch (item.kind) {
    case "resume": return { ...base, priority: true, to: room + "/quizzes/" + item.id, detail: "Resume quiz · " + (due || item.room) };
    case "quiz": return { ...base, priority: true, to: room + "/quizzes", detail: item.room + " · Due " + due };
    case "challenge": return { ...base, to: "/challenges?language=" + item.language + "&challenge=" + item.challengeId, detail: "Assigned in " + item.room };
    case "join": return { ...base, to: room + "/people", detail: item.count + " pending join requests", count: item.count ?? 1 };
    case "approved": return { ...base, to: "/upload-a-lesson", detail: "Lesson published", dismissible: true };
    case "rejected": return { ...base, to: "/upload-a-lesson", detail: "Lesson needs revision" };
  }
}

export function useDashboardData(user: Session, token: string) {
  const admin = user.role === "Super Admin" || user.role === "Admin";
  const profile = useLearningResource<ProfileData>(token, "/me", true);
  const summary = useLearningResource<Summary>(admin ? null : token, "/me/dashboard", true);
  const roles = useLearningResource<{ total: number }>(admin ? token : null, "/admin/role-requests?status=pending&limit=1", true);
  const reviews = useLearningResource<{ total: number; data: Submission[] }>(user.role === "Super Admin" ? token : null,
    "/admin/dashboard/submissions?status=pending&limit=3&order=oldest", true);
  const [room, setRoom] = useState<{ id: string; name: string }>();
  const dismissalKey = "codeit.dismissed." + user.id + "." + user.role;
  const [hidden, hide] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(dismissalKey) ?? "[]");
      return Array.isArray(saved) ? saved.filter(value => typeof value === "string") : [];
    } catch { return []; }
  });
  useEffect(() => {
    try { sessionStorage.setItem(dismissalKey, JSON.stringify(hidden)); } catch { /* memory only */ }
  }, [dismissalKey, hidden]);
  const [undo, setUndo] = useState<string>();
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(undefined), 8000);
    return () => window.clearTimeout(timer);
  }, [undo]);
  const refresh = admin ? roles.retry : summary.retry;
  const refreshReviews = reviews.retry;
  useEffect(() => {
    const onFocus = () => { refresh(); refreshReviews(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh, refreshReviews]);
  useEffect(() => {
    const times = summary.data?.items?.flatMap(item => item.dueAt ? [Date.parse(item.dueAt)] : []) ?? [];
    const wait = Math.min(300000, ...times.map(time => Math.max(1000, time - Date.now() + 500)));
    const timer = window.setTimeout(() => { refresh(); refreshReviews(); }, wait);
    return () => window.clearTimeout(timer);
  }, [summary.data, roles.data, refresh, refreshReviews]);

  const updates = (summary.data?.items ?? []).map(toUpdate).filter(item => !hidden.includes(item.id));
  if (roles.data?.total) updates.push({ id: "roles", count: roles.data.total, title: "Teacher requests",
    detail: roles.data.total + " pending review", to: "/admin/role-requests" });
  if (reviews.data?.total) updates.push({ id: "reviews", count: reviews.data.total, title: "Lesson submissions",
    detail: reviews.data.total + " pending review", to: "/admin/submissions" });
  return { user, token, profile, room, setRoom, summary, roles, reviews, updates, undo,
    loading: admin ? (!roles.data && !roles.error) || (user.role === "Super Admin" && !reviews.data && !reviews.error) : !summary.data && !summary.error,
    error: roles.error || reviews.error || summary.error,
    retry: () => { refresh(); refreshReviews(); },
    dismiss: (id: string) => { hide(current => [...current, id]); setUndo(id); },
    restore: () => { hide(current => current.filter(id => id !== undo)); setUndo(undefined); },
  };
}

export const DashboardContext = createContext<ReturnType<typeof useDashboardData> | null>(null);
export function useDashboard() {
  const value = useContext(DashboardContext);
  if (!value) throw Error("Dashboard session required");
  return value;
}

export function refreshDashboard() {
  window.dispatchEvent(new Event("codeit-progress-updated"));
}
