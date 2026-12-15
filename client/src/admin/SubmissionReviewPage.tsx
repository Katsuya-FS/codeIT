import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../api";
import { Skeleton } from "../Feedback";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useLearningResource } from "../learningPath";
import { refreshDashboard, useDashboard } from "../dashboard/useDashboard";
import { Retry } from "../dashboard/Widgets";
import { change, type AdminSubmission } from "./adminApi";

export default function SubmissionReviewPage() {
  const { id } = useParams();
  const { token } = useDashboard();
  const path = "/admin/dashboard/submissions/" + id;
  const { data, error, retry } = useLearningResource<AdminSubmission>(token, path);
  const [preview, setPreview] = useState("");
  const [reload, setReload] = useState(0);
  const [reason, setReason] = useState("");
  const [decision, decide] = useState<"approve" | "reject">();
  const [result, setResult] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let url = "";
    setPreview("");
    void apiFetch(path + "/file", { signal: controller.signal }).then(async response => {
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (!controller.signal.aborted) {
        url = URL.createObjectURL(blob);
        setPreview(url);
      }
    }).catch(() => { if (!controller.signal.aborted) setPreview("failed"); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [path, reload]);
  if (error) return <main className="dashboard"><Retry label="submission" retry={retry}/></main>;
  if (!data) return <main className="dashboard"><Skeleton label="Loading submission" layout="reader" /></main>;
  return <main className="dashboard">
    <Link to="/admin/submissions">Back to submissions</Link>
    <h1>{data.title}</h1>
    <section className="management">
      <p>{data.teacherName} · {data.moduleTitle} · {data.status}</p><p>{data.description}</p>
      {preview === "failed" ? <Retry label="PDF" retry={() => setReload(value => value + 1)}/> :
        preview ? <><a href={preview} target="_blank" rel="noreferrer">Open {data.fileName}</a>
          <iframe className="submission-pdf-preview" src={preview} title={data.title + " PDF"} /></> : <Skeleton label="Loading PDF" />}
      {data.rejectionReason && <p>Feedback sent to teacher · {data.rejectionReason}</p>}
      {result ? <p role="status">{result}</p> : data.status === "pending" && <div className="review-actions">
        <button className="button button-primary" disabled={!preview || preview === "failed"} onClick={() => decide("approve")}>Approve and publish</button>
        <label>Rejection reason <textarea maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} />
          <small>{reason.length}/2000 · Minimum 5 characters</small></label>
        <button className="button button-secondary" disabled={reason.trim().length < 5} onClick={() => decide("reject")}>Reject submission</button>
      </div>}
    </section>
    {decision && <ConfirmDialog title={decision === "approve" ? "Publish this lesson?" : "Send rejection feedback?"}
      detail={decision === "approve" ? data.title + " will become available to learners." : reason} action={decision} close={() => decide(undefined)}
      confirm={async () => {
        await change(path + "/" + decision, "POST", decision === "reject" ? { reason: reason.trim() } : undefined);
        setResult(decision === "approve" ? "Lesson published." : "Feedback sent.");
        retry();
        refreshDashboard();
      }} />}
  </main>;
}
