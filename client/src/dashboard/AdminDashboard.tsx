import { Link } from "react-router-dom";
import { BookOpen, Code2, GraduationCap, Upload, Users } from "lucide-react";
import { EmptyState } from "../Feedback";
import { ResourceState } from "../components/ResourceState";
import { useLearningResource } from "../learningPath";
import { SwipeRow } from "../SwipeRow";
import { AttentionList, Panel, Retry, StatCard } from "./Widgets";
import { useDashboard } from "./useDashboard";

type Totals = { students: number; teachers: number; publishedLessons: number; publishedChallenges: number };

export default function AdminDashboard() {
  const { token, user, reviews, loading } = useDashboard();
  const superAdmin = user.role === "Super Admin";
  const { data, error, retry } = useLearningResource<Totals>(token, "/admin/dashboard", true);
  return <ResourceState loading={loading || (!data && !error)} label="Loading dashboard" layout="overview"><main className="dashboard">
    <div className="dash-heading"><h1>{user.role} dashboard</h1>
      {superAdmin && <Link to="/upload-a-lesson" className="button button-primary"><Upload size={16}/>Upload a lesson</Link>}
    </div>
    {error ? <Retry label="platform totals" retry={retry} /> : data &&
      <div className="dash-stats admin-totals">
        <StatCard icon={Users} label="Registered students" value={data.students} to="/admin/accounts?role=Student" />
        <StatCard icon={GraduationCap} label="Registered teachers" value={data.teachers} to="/admin/accounts?role=Teacher" />
        {superAdmin && <>
          <StatCard icon={BookOpen} label="Published lessons" value={data.publishedLessons} to="/admin/lessons?status=published" />
          <StatCard icon={Code2} label="Published challenges" value={data.publishedChallenges} to="/admin/challenges" />
        </>}
      </div>}
    <div className="dash-split">
      <Panel title="Needs attention" to="/notifications"><AttentionList /></Panel>
      <Panel title="Quick actions">
        <div className="dash-row"><Link to="/admin/accounts">Manage accounts</Link></div>
        <div className="dash-row"><Link to="/admin/role-requests">Review teacher requests</Link></div>
        {superAdmin && <div className="dash-row"><Link to="/admin/lessons">Manage lessons</Link></div>}
      </Panel>
    </div>
    {superAdmin && <Panel title="Oldest pending reviews" to="/admin/submissions">
      {reviews.error ? <Retry label="reviews" retry={reviews.retry}/> : reviews.data &&
        reviews.data.data.length ? reviews.data.data.map(row => {
          const to = "/admin/submissions/" + row.id;
          return <SwipeRow key={row.id} name={row.title} to={to}><div className="dash-row">
            <Link to={to}><span>{row.title}<small>{row.teacherName} · {new Date(row.createdAt).toLocaleDateString()}</small></span>Review</Link>
          </div></SwipeRow>;
        }) : <EmptyState>All submissions reviewed. <Link to="/admin/submissions?status=all">View history</Link></EmptyState>}
    </Panel>}
  </main></ResourceState>;
}
