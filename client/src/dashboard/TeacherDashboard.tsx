import { Link } from "react-router-dom";
import { BookOpen, UserPlus, Users, Plus, Upload } from "lucide-react";
import { EmptyState } from "../Feedback";
import { ResourceState } from "../components/ResourceState";
import { AttentionList, Panel, StatCard } from "./Widgets";
import { useDashboard } from "./useDashboard";

export default function TeacherDashboard() {
  const { summary, updates } = useDashboard();
  const pending = updates.filter(row => row.id.startsWith("join")).reduce((sum, item) => sum + item.count, 0);
  return <ResourceState loading={summary.loading} label="Loading teaching dashboard" layout="overview"><main className="dashboard">
    <div className="dash-heading"><h1>Teaching dashboard</h1>
      <Link className="button button-primary" to="/classrooms?create=1"><Plus size={16} /> Create classroom</Link></div>
    {summary.data ? <div className="dash-stats">
      <StatCard icon={BookOpen} label="Active classrooms" value={summary.data.classrooms ?? 0} to="/classrooms" />
      <StatCard icon={Users} label="Active students" value={summary.data.students ?? 0} to="/classrooms" />
      <StatCard icon={UserPlus} label="Join requests" value={pending} to="/notifications" />
    </div> : null}
    <div className="dash-split">
      <Panel title="Needs attention" to="/notifications"><AttentionList /></Panel>
      <Panel title="Quick actions"><div className="dash-row"><Link to="/upload-a-lesson"><Upload size={18}/>Upload a lesson</Link></div>
        <div className="dash-row"><Link to="/classrooms"><Users size={18}/>Manage classrooms</Link></div></Panel>
    </div>
    <Panel title="Recent classrooms" to="/classrooms">{summary.data ?
      summary.data.rooms?.length ? summary.data.rooms.map(room =>
        <div className="dash-row" key={room.id}><Link to={`/classrooms/${room.id}/people`}>{room.name}<small>{room.pending} {Number(room.pending) === 1 ? "request" : "requests"}</small></Link></div>)
        : <EmptyState>Ready to teach? <Link to="/classrooms?create=1">Create a classroom</Link></EmptyState> :
      null}</Panel>
  </main></ResourceState>;
}
