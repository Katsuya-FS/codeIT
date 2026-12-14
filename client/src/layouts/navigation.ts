import { Bell, BookOpen, ChartNoAxesCombined, Code2, Files, GraduationCap, LayoutDashboard, Library, Map, Trophy, Upload, UserCheck, Users, type LucideIcon } from "lucide-react";
export type Destination = { to: string; label: string; icon: LucideIcon; group: string; badge?: string };

export function home(role: string) {
  if (role === "Student") return "/my-learning";
  if (role === "Teacher") return "/teaching";
  return "/admin";
}

export function destinations(role: string) {
  const links: Destination[] = [];
  function add(group: string, label: string, to: string, icon: LucideIcon, badge?: string) {
    links.push({ group, label, to, icon, badge });
  }
  add("Workspace", "Dashboard", home(role), LayoutDashboard);
  if (role === "Teacher" || role === "Student") {
    if (role === "Teacher") {
      add("Workspace", "Classrooms", "/classrooms", GraduationCap);
      add("Workspace", "Upload a lesson", "/upload-a-lesson", Upload);
    } else add("Workspace", "My progress", "/progress", ChartNoAxesCombined);
    add("Learning", "Learning paths", "/learning-paths", Map);
    add("Learning", "Lessons", "/lessons", BookOpen);
    add("Learning", "Practice", "/challenges", Code2);
    if (role === "Student") add("Community", "Classrooms", "/classrooms", GraduationCap);
    add("Community", "Leaderboard", "/leaderboard", Trophy);
  } else {
    add("User management", "Accounts", "/admin/accounts", Users);
    add("User management", "Teacher requests", "/admin/role-requests", UserCheck, "roles");
    if (role === "Super Admin") {
      add("Curriculum", "Lesson submissions", "/admin/submissions", Files, "reviews");
      add("Curriculum", "Lessons", "/admin/lessons", Library);
      add("Curriculum", "Challenges", "/admin/challenges", Code2);
      add("Curriculum", "Upload a lesson", "/upload-a-lesson", Upload);
    }
  }
  return links;
}

export const notifications = { label: "Notifications", to: "/notifications", icon: Bell, group: "Workspace" };

export function activeLink(path: string, links: Destination[]) {
  if (path.startsWith("/learn/")) return links.find(link => link.to === "/learning-paths");
  return links.find(link => path === link.to || (link.to !== "/admin" && path.startsWith(link.to + "/")));
}
