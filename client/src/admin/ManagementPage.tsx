import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "../Feedback";
import { ResourceState } from "../components/ResourceState";
import { useLearningResource } from "../learningPath";
import { refreshDashboard, useDashboard } from "../dashboard/useDashboard";
import { Retry } from "../dashboard/Widgets";
import { SelectionToolbar, useSelection } from "../components/SelectionToolbar";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { change, type AdminPageResult, type AdminSubmission, type AdminAccount, type AdminLesson, type AdminChallenge } from "./adminApi";

type Request = { id: string; status: string; student: { displayName: string; email: string }; requestedAt: string };
type RecordRow = AdminSubmission | AdminAccount | AdminLesson | Request | AdminChallenge;
const languages = ["all", "java", "python", "csharp"];
const reviewStatuses = ["pending", "approved", "rejected", "all"];
const views = {
  accounts: { label: "Accounts", path: "/admin/users", columns: ["Name", "Email", "Role", "Status", "Registered"] },
  requests: { label: "Teacher requests", path: "/admin/role-requests", columns: ["Student", "Email", "Requested", "Status", "Decision"] },
  lessons: { label: "Lessons", path: "/admin/dashboard/lessons", columns: ["Lesson", "Module", "Version", "Status", "Action"] },
  submissions: { label: "Lesson submissions", path: "/admin/dashboard/submissions", columns: ["Lesson", "Teacher", "Module", "Submitted", "Status", "Review"] },
  challenges: { label: "Published challenges", path: "/admin/dashboard/challenges", columns: ["Challenge", "Language", "Difficulty", "Sequence"] },
};
type View = keyof typeof views;
const date = (value: string) => new Date(value).toLocaleDateString();
const badge = (status: string) => <span className={"admin-status status-" + status}>{status}</span>;

export default function ManagementPage({ view }: { view: View }) {
  const { user, token } = useDashboard();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState(params.get("search") ?? "");
  const search = params.get("search") ?? "";
  const config = views[view];
  const filters: Record<string, string[]> = {};
  if (view === "accounts") filters.role = ["all", "Student", "Teacher", ...(user.role === "Super Admin" ? ["Admin", "Super Admin"] : [])];
  if (view === "lessons" || view === "challenges") filters.language = view === "lessons" ? [...languages, "other"] : languages;
  if (view === "lessons") filters.status = ["all", "published", "unpublished"];
  if (view === "submissions" || view === "requests") filters.status = reviewStatuses;
  if (view === "submissions") filters.order = ["newest", "oldest"];
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const query = new URLSearchParams({ page: String(page), limit: "10" });
  if (search && view !== "requests") query.set("search", search);
  for (const [key, options] of Object.entries(filters)) {
    const value = params.get(key) ?? "";
    query.set(key, options.includes(value) ? value : options[0]);
  }
  const endpoint = config.path + "?" + query;
  const { data, error, retry } = useLearningResource<AdminPageResult<RecordRow>>(token, endpoint);
  function update(key: string, value: string) {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (key !== "page") next.delete("page");
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: key === "search" });
  }
  useEffect(() => { setDraft(search); }, [search]);
  useEffect(() => {
    if (draft.trim() === search) return;
    const timer = setTimeout(() => update("search", draft.trim()), 300);
    return () => clearTimeout(timer);
  }, [draft, search]);
  const last = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  useEffect(() => {
    if (data && page > last) update("page", String(last));
  }, [data, last, page]);
  return <main className="dashboard">
    <h1>{config.label}</h1>
    <section className="management">
      <div className="list-filters">
        {view !== "requests" && <input type="search" aria-label={"Search " + config.label} maxLength={120}
          placeholder={view === "accounts" ? "Search name or email" : "Search " + config.label.toLowerCase()}
          value={draft} onChange={e => setDraft(e.target.value)} />}
        {Object.entries(filters).map(([key, options]) => <label key={key}>{key}
          <select value={query.get(key) ?? ""} onChange={e => update(key, e.target.value)}>
            {options.map(value => <option key={value} value={value}>{value === "csharp" ? "C#" : value}</option>)}
          </select></label>)}
      </div>
      <ResourceState loading={!error && !data} label="Loading records" layout="table" rows={6}>
        {error ? <Retry label={config.label.toLowerCase()} retry={retry}/> : data &&
        <>
          <div className="list-count" role="status">{data.total} results</div>
          {data.data.length ? <Records key={endpoint} view={view} rows={data.data} retry={retry} /> :
            <EmptyState>No matching records. <button className="text-button" onClick={() => { setDraft(""); setParams({}); }}>Clear filters</button></EmptyState>}
          <nav className="list-pagination" aria-label="Results pages">
            <button className="button button-secondary" disabled={page <= 1} onClick={() => update("page", String(page - 1))}>Previous</button>
            <span>Page {page} of {last}</span>
            <button className="button button-secondary" disabled={page >= last} onClick={() => update("page", String(page + 1))}>Next</button>
          </nav>
        </>}
      </ResourceState>
    </section>
  </main>;
}

function Records({ rows, view, retry }: { rows: RecordRow[]; view: View; retry: () => void }) {
  const { user } = useDashboard();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<Omit<ComponentProps<typeof ConfirmDialog>, "close">>();
  const selectable = view === "submissions" || view === "lessons";
  const items = rows.map(row => ({ id: row.id, title: "title" in row ? row.title : "",
    to: view === "submissions" ? "/admin/submissions/" + row.id : undefined }));
  const selection = useSelection(items);
  function ask(action: string, detail: string, url: string, method: "PATCH" | "POST", body?: Record<string, string>) {
    setPending({ title: action + "?", detail, action: action.toLowerCase(), confirm: async () => {
      await change(url, method, body);
      selection.clear();
      setDrafts({});
      retry();
      refreshDashboard();
    } });
  }
  function cells(row: RecordRow): ReactNode {
    if ("student" in row) return <>
      <td data-label="Student">{row.student.displayName}</td><td data-label="Email">{row.student.email}</td><td data-label="Requested">{date(row.requestedAt)}</td>
      <td data-label="Status">{badge(row.status)}</td><td data-label="Decision">{row.status === "pending" && ["Approve", "Reject"].map(action =>
        <button className="admin-table-action" key={action} onClick={() => ask(action + " request",
          action + " teacher access request from " + row.student.displayName + "?", "/admin/role-requests/" + row.id + "/" + action.toLowerCase(), "POST")}>{action}</button>)}</td>
    </>;
    if ("roleName" in row) {
      const role = drafts[row.id] ?? row.roleName;
      const active = row.status === "active";
      const action = active ? "Deactivate" : "Activate";
      const base = "/admin/users/" + row.id;
      return <><td data-label="Name">{row.displayName}</td><td data-label="Email">{row.email}</td><td data-label="Role">
        {["Student", "Teacher"].includes(row.roleName) ? <div className="account-role-control">
          <select aria-label={"Role for " + row.displayName} value={role}
            onChange={event => setDrafts({ ...drafts, [row.id]: event.target.value })}>
            <option>Student</option><option>Teacher</option>
          </select>
          <button className="admin-table-action" disabled={role === row.roleName}
            onClick={() => ask("Save role", "Change " + row.displayName + " to " + role + "?", base + "/role", "PATCH", { role })}>Save</button>
        </div> : row.roleName}</td>
        <td data-label="Status">{badge(row.status)} {row.roleName !== "Super Admin" && (row.roleName !== "Admin" || user.role === "Super Admin") &&
          <button className="admin-table-action" onClick={() => ask(action + " account", action + " access for " + row.email + "?", base + "/status", "PATCH", { status: active ? "inactive" : "active" })}>{action}</button>}</td>
        <td data-label="Registered">{date(row.createdAt)}</td></>;
    }
    if ("teacherName" in row) return <><td data-label="Lesson">{row.title}</td><td data-label="Teacher">{row.teacherName}<small className="admin-cell-subtitle">{row.teacherEmail}</small></td>
      <td data-label="Module">{row.moduleTitle}</td><td data-label="Submitted">{date(row.createdAt)}</td><td data-label="Status">{badge(row.status)}</td>
      <td data-label="Review"><Link to={"/admin/submissions/" + row.id}>{row.status === "pending" ? "Review PDF" : "View PDF"}</Link></td></>;
    if ("publishedVersion" in row) {
      const published = row.status === "published";
      const action = published ? "Unpublish" : "Republish";
      return <><td data-label="Lesson">{row.title}</td><td data-label="Module">{row.moduleTitle}</td><td data-label="Version">{row.publishedVersion ? "v" + row.publishedVersion : "—"}</td>
        <td data-label="Status">{badge(row.status)}</td><td data-label="Action"><button className="admin-table-action" onClick={() => ask(action + " lesson",
          row.title + (published ? " will be hidden from students. Completion records are retained." : " will be available to students."),
          "/admin/lessons/" + row.id + "/" + action.toLowerCase(), "PATCH")}>{action}</button></td></>;
    }
    return <><td data-label="Challenge">{row.title}</td><td data-label="Language">{row.language === "csharp" ? "C#" : row.language}</td><td data-label="Difficulty">{row.difficulty}</td><td data-label="Sequence">{row.sequence}</td></>;
  }
  return <>
    <div className="admin-table-wrap" tabIndex={0} role="region" aria-label={views[view].label}>
      <table className="admin-table" aria-label={views[view].label}>
        <thead><tr>{selectable && <th scope="col" className="selection-heading"><label><input {...selection.input()} ref={el => {
          if (el) el.indeterminate = selection.selected.length > 0 && selection.selected.length < items.length;
        }}/><span>Select page</span></label></th>}{views[view].columns.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={row.id}>
          {selectable && <td className="select-row"><input {...selection.input(items[i])}/></td>}{cells(row)}
        </tr>)}</tbody>
      </table>
    </div>
    {selection.selected.length > 0 && <SelectionToolbar selected={selection.selected} clear={selection.clear} />}
    {pending && <ConfirmDialog {...pending} close={() => setPending(undefined)} />}
  </>;
}
