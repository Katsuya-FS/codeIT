import { EmptyState, Skeleton } from "./Feedback";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiFetch } from "./api";
import { TitleBadge } from "./components/TitleBadge";
import { useDashboard } from "./dashboard/useDashboard";
import "./leaderboard.css";

type Standings = {
  page: number;
  pageSize: number;
  totalEntries: number;
  entries: { rank: number; displayName: string; level: number; activeTitleId: string; earnedPoints: number; isYou: boolean }[];
};

type Result = {
  requestKey: string;
  boardKey: string;
  standings?: Standings;
  unavailable?: boolean;
};

export function OverallLeaderboard({ ready, role, viewerId }: { ready: boolean; role?: string; viewerId?: string }) {
  return <main className="page-content leaderboard-page">
    <h1>Overall Leaderboard</h1>
    {!ready ? <p role="status">Loading…</p> : !viewerId ? (
      <p><Link to="/login">Sign in</Link> to view the leaderboard.</p>
    ) : role === "Student" || role === "Teacher" ? (
      <Leaderboard viewerId={viewerId} />
    ) : <p>The overall leaderboard is available to students and teachers.</p>}
  </main>;
}

export function Leaderboard({ viewerId, classroomId }: { viewerId: string; classroomId?: string }) {
  const { profile } = useDashboard();
  const [params, setParams] = useSearchParams();
  const rawPage = params.get("page");
  const page = rawPage && /^[1-9]\d*$/.test(rawPage) && Number.isSafeInteger((Number(rawPage) - 1) * 25) ? Number(rawPage) : 1;
  const endpoint = classroomId ? `/classrooms/${encodeURIComponent(classroomId)}/leaderboard` : "/leaderboards/overall";
  const [attempt, setAttempt] = useState(0);
  const boardKey = `${viewerId}:${endpoint}`;
  const requestKey = `${boardKey}:${page}:${attempt}`;
  const [result, setResult] = useState<Result | null>(null);
  const current = result?.requestKey === requestKey ? result : null;
  const standings = current?.standings;
  const lastPage = standings ? Math.max(1, Math.ceil(standings.totalEntries / standings.pageSize)) : null;
  const paginationVisible = result?.boardKey === boardKey && !!result.standings && result.standings.totalEntries > result.standings.pageSize;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      let next: Result = { requestKey, boardKey };
      try {
        const response = await apiFetch(`${endpoint}?page=${page}`, { signal: controller.signal });
        if (response.ok) next = { requestKey, boardKey, standings: await response.json() as Standings };
        else next.unavailable = [401, 403, 404].includes(response.status);
      } catch {
        // Network and response errors use the retry state.
      }
      if (!controller.signal.aborted) setResult(next);
    }
    void load();
    return () => controller.abort();
  }, [boardKey, endpoint, page, requestKey]);

  useEffect(() => {
    if (lastPage === null || page <= lastPage) return;
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set("page", String(lastPage));
      return next;
    }, { replace: true });
  }, [lastPage, page, setParams]);

  function goToPage(nextPage: number) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (nextPage === 1) next.delete("page");
      else next.set("page", String(nextPage));
      return next;
    });
  }

  return <section className="panel leaderboard" aria-label={classroomId ? "Classroom leaderboard" : "Overall standings"}>
    {classroomId && <h2>Classroom Leaderboard</h2>}
    <p className="leaderboard-description">{classroomId ? "Current classroom members ranked by lifetime CodeIT points." : "Active students ranked by lifetime CodeIT points."}</p>
    {!current || (lastPage !== null && page > lastPage) ? <Skeleton label="Loading standings" layout="table" rows={5} /> : current.unavailable ? (
      <p role="status">This leaderboard is unavailable to your account.</p>
    ) : !standings ? (
      <><p role="alert">Could not load the leaderboard.</p><button type="button" className="button button-secondary" onClick={() => setAttempt((value) => value + 1)}>Retry</button></>
    ) : standings.totalEntries === 0 ? <EmptyState>No students to rank yet.</EmptyState> : (
      <table className="leaderboard-table">
        <thead><tr><th scope="col">Rank</th><th scope="col">Name</th><th scope="col">Title</th><th scope="col"><span className="points-prefix">Earned </span>Points</th></tr></thead>
        <tbody>{standings.entries.map((entry, index) => (
          <tr key={`${standings.page}-${index}`} data-viewer={entry.isYou || undefined}>
            <td>{entry.rank}</td>
            <th scope="row">{entry.displayName}{entry.isYou && <> <span className="leaderboard-you">You</span></>}</th>
            <td><TitleBadge id={entry.isYou ? profile.data?.titles?.activeTitleId ?? entry.activeTitleId : entry.activeTitleId} /></td>
            <td>{entry.earnedPoints.toLocaleString()}</td>
          </tr>
        ))}</tbody>
      </table>
    )}
    <nav className="leaderboard-pagination" aria-label="Leaderboard pages" hidden={!paginationVisible}>
      <button className="button button-secondary" type="button" aria-disabled={lastPage === null || page <= 1} onClick={() => lastPage !== null && page > 1 && goToPage(page - 1)}>Previous</button>
      <span role="status">Page {page}{lastPage !== null && ` of ${lastPage}`}</span>
      <button className="button button-secondary" type="button" aria-disabled={lastPage === null || page >= lastPage} onClick={() => lastPage !== null && page < lastPage && goToPage(page + 1)}>Next</button>
    </nav>
  </section>;
}
