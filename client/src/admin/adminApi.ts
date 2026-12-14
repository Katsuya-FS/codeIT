import { apiFetch } from "../api";
export async function change(path: string, method: "POST" | "PATCH", body?: Record<string, string>) {
  const response = await apiFetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.message || "Could not save changes. Please retry.");
  }
}

export type AdminAccount = {
  id: string;
  displayName: string;
  email: string;
  roleName: string;
  status: string;
  createdAt: string;
};
export type AdminLesson = {
  id: string;
  title: string;
  sequence: number;
  status: string;
  moduleTitle: string;
  publishedVersion: number | null;
};
export type AdminChallenge = {
  id: string;
  language: string;
  title: string;
  difficulty: string;
  sequence: number;
  status: string;
};
export type AdminSubmission = {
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
export type AdminPageResult<T> = {
  data: T[];
  page: number;
  limit: number;
  total: number;
};
