import { useEffect, useRef, useState } from "react";
import { Lightbulb, Play, RotateCcw, Undo2 } from "lucide-react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";
import { Skeleton } from "../Feedback";
import { useLearningResource } from "../learningPath";
import type { Comparison } from "./Assessment";

type Config = {
  title: string;
  objective: string;
  hint: string;
  demo: string;
  fields: string[][];
  lab: number;
  initial: string[];
  sample: string;
  expected: string;
  store?: Record<string, (string | number)[][]>;
};
type Result = {
  sample: Comparison;
  passed: number;
  total: number;
  completed: boolean;
  pointsAwarded: number;
  submitted: boolean;
};
export default function Simulation({
  id,
  token,
  student,
  back,
  storage,
  complete,
  beforeSubmission,
  reference,
  next,
}: {
  id: string;
  token: string | null;
  student: boolean;
  back: string;
  storage: string;
  complete: (points: number) => void;
  beforeSubmission: () => Promise<void>;
  reference: () => void;
  next?: () => void;
}) {
  const endpoint = "/challenges/" + id + "/simulation";
  const { data, error, retry } = useLearningResource<Config>(token, endpoint);
  if (error)
    return (
      <button className="quiet-btn" onClick={retry}>
        Retry simulation
      </button>
    );
  if (!data) return <Skeleton label="Loading simulation" />;
  return <Workspace {...{ endpoint, config: data, student, back, storage, complete, beforeSubmission, reference, next }} />;
}

function Workspace({
  endpoint,
  config,
  student,
  back,
  storage,
  complete,
  beforeSubmission,
  reference,
  next,
}: {
  endpoint: string;
  config: Config;
  student: boolean;
  back: string;
  storage: string;
  complete: (points: number) => void;
  beforeSubmission: () => Promise<void>;
  reference: () => void;
  next?: () => void;
}) {
  const [values, setValues] = useState<string[]>(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem(storage) ?? "null");
      if (Array.isArray(draft) && draft.length === config.fields.length && draft.every((v) => typeof v === "string"))
        return draft;
    } catch {
      /* storage is optional */
    }
    return config.initial;
  });
  const [history, setHistory] = useState<string[][]>([]);
  const [result, setResult] = useState<Result>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [hint, setHint] = useState(false);
  const [frame, show] = useState(0);
  const preview = useRef<HTMLElement>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    try {
      sessionStorage.setItem(storage, JSON.stringify(values));
    } catch {
      /* private mode */
    }
  }, [storage, values]);
  function change(updated: string[], undo = false) {
    setHistory((h) => (undo ? h.slice(0, -1) : [...h.slice(-79), values]));
    setValues(updated);
    setMessage("");
    setResult(undefined);
    show(0);
  }
  const lines = result?.sample.actual.split(/ → | · |\n/) ?? [];
  async function evaluate(submit: boolean) {
    if (!student || busy) return;
    setBusy(true);
    setMessage("");
    setResult(undefined);
    const request = new AbortController();
    controller.current = request;
    try {
      if (submit) await beforeSubmission();
      if (request.signal.aborted) return;
      const response = await apiFetch(endpoint + (submit ? "/submissions" : "/run"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ values }),
        signal: request.signal,
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.message || "Check your settings and try again.");
      if (request.signal.aborted) return;
      show(0);
      setResult({ ...data, submitted: submit });
      if (data.completed) complete(data.pointsAwarded);
    } catch (error) {
      if (!request.signal.aborted) setMessage(error instanceof Error ? error.message : "Unable to check your work.");
    } finally {
      setBusy(false);
      requestAnimationFrame(() => preview.current?.scrollIntoView({ block: "nearest" }));
    }
  }
  return (
    <>
      <section className="studio-paper lab-paper">
        <header className="task-brief">
          <span className="guide-label">Interactive simulation · Local scenarios</span>
          <div className="task-heading">
            <h1>{config.title}</h1>
          </div>
          <p>{config.objective}</p>
          <button className="quiet-btn" onClick={reference}>
            Lesson reference
          </button>
        </header>
        <div className="lab-layout">
          <div>
            <div className="lab-tools">
              <strong>{config.store ? "Query workspace" : "Configure your model"}</strong>
              <button className="quiet-btn" disabled={busy || !history.length} onClick={() => change(history.at(-1)!, true)}>
                <Undo2 size={16} />
                Undo
              </button>
              <button className="quiet-btn" disabled={busy} onClick={() => change(config.initial)}>
                <RotateCcw size={16} />
                Reset
              </button>
            </div>
            <p>{config.demo}</p>
            <fieldset disabled={busy} className="lab-fields">
              {config.fields.map(([label, ...options], i) => (
                <label key={label}>
                  {label}
                  {config.store ? (
                    <textarea
                      maxLength={1500}
                      spellCheck={false}
                      rows={9}
                      placeholder="SELECT …"
                      value={values[i]}
                      onChange={(e) => change([e.target.value])}
                    />
                  ) : (
                    <select value={values[i]} onChange={(e) => change(values.map((v, j) => (i === j ? e.target.value : v)))}>
                      <option value="">Choose…</option>
                      {options.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  )}
                </label>
              ))}
            </fieldset>
            {config.store &&
              Object.entries(config.store).map(([table, rows]) => (
                <DataGrid
                  key={table}
                  name={table}
                  rows={rows}
                  columns={table === "orders" ? ["customer_id", "amount", "status", "month"] : ["id", "name"]}
                />
              ))}
          </div>
          <aside>
            <strong>Try the sample</strong>
            <Model config={config} values={values} />
            <h3>Expected result</h3>
            {config.store ? <Sales text={config.expected} /> : <pre>{config.expected}</pre>}
            <section ref={preview} tabIndex={-1} role="status">
              {message && <p>{message}</p>}
              {hint && <div className="guide-context">{config.hint}</div>}
              {result && (
                <>
                  <h3>
                    {result.completed
                      ? "You did it!"
                      : result.sample.passed
                        ? result.submitted
                          ? "The sample works. Try another case."
                          : "Your sample works!"
                        : "Let’s try another approach"}
                  </h3>
                  {(!result.sample.passed || (result.submitted && !result.completed)) && !hint && <p>{config.hint}</p>}
                  <strong>Your result</strong>
                  {config.store ? (
                    <Sales text={lines.slice(0, frame || undefined).join("\n")} />
                  ) : (
                    <pre>{frame ? lines.slice(0, frame).join(" → ") : result.sample.actual}</pre>
                  )}
                  <button className="quiet-btn" onClick={() => show(frame >= lines.length ? 0 : frame + 1)}>
                    {frame === 0
                      ? "Replay step by step"
                      : frame === lines.length
                        ? "Finish replay"
                        : "Next event · " + frame + "/" + lines.length}
                  </button>
                  {result.submitted && (
                    <details>
                      <summary>View detailed assessment</summary>
                      <p>
                        {result.passed} of {result.total} scenarios passed · {result.pointsAwarded} EXP
                      </p>
                    </details>
                  )}
                  {result.completed && (
                    <div className="walk-buttons">
                      <Link to={back}>Return to learning</Link>
                      {next && (
                        <button className="quiet-btn" onClick={next}>
                          Next challenge →
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          </aside>
        </div>
      </section>
      <footer className="practice-actions simulation-actions">
        {student ? (
          <>
            <button
              className="quiet-btn"
              onClick={() => {
                setHint(!hint);
                requestAnimationFrame(() => preview.current?.scrollIntoView({ block: "center" }));
              }}
              aria-pressed={hint}
            >
              <Lightbulb size={17} />
              Hint
            </button>
            <button className="quiet-btn" disabled={busy} onClick={() => void evaluate(false)}>
              <Play size={16} />
              Run
            </button>
            <button className="learn-btn" disabled={busy} onClick={() => void evaluate(true)}>
              {busy ? "Checking…" : "Submit"}
            </button>
          </>
        ) : (
          "Simulation preview"
        )}
      </footer>
    </>
  );
}

function Model({ config, values: v }: { config: Config; values: string[] }) {
  const nodes: Record<number, string[]> = {
    14: [v[0], v[1], v[3]],
    17: ["Car " + (v[0] || "…") + " Vehicle", "Bike " + (v[1] || "…") + " Vehicle", "Car " + (v[2] || "…") + " Engine"],
    18: ["Member", v[0], "Available · 1"],
    23: ["Student (" + (v[0] || "?") + ")", "Enrollment (" + (v[2] || "?") + ")", "Course (" + (v[1] || "?") + ")"],
    24: v.slice(0, 3).map((owner, i) => ["Name", "Title", "Grade"][i] + " → " + (owner || "?")),
    27: [v[0], v[1], v[2]],
    28: ["Storefront", ...v.slice(0, 3)],
  };
  return (
    <div className="lab-model">
      {config.lab === 18 && <LibraryPreview key={v.join("/")} settings={v} />}
      {config.lab === 21 ? (
        <RouteDiagram />
      ) : (
        <div className="lab-nodes">
          {nodes[config.lab]?.map((node, i) => (
            <span key={i}>{node || "?"}</span>
          ))}
        </div>
      )}
      <p>{config.sample}</p>
    </div>
  );
}

function LibraryPreview({ settings: [action, member, limit, restore] }: { settings: string[] }) {
  const [copies, setCopies] = useState(1);
  const [name, setName] = useState("Mia");
  const [notice, setNotice] = useState("");
  function click(event: "Borrow" | "Return") {
    if (event === "Return" || action === "Return") {
      if (restore === "Restore up to one") setCopies(Math.min(1, copies + 1));
      if (restore === "Add without limit") setCopies(copies + 1);
      setNotice("Returned");
    } else if (!name.trim() && member === "Required") setNotice("Missing member");
    else if (!copies && limit === "Reject") setNotice("Unavailable");
    else {
      setCopies(copies - 1);
      setNotice("Issued");
    }
  }
  return (
    <div className="library-preview">
      <p>Test the form · Choose each setting to connect the controls.</p>
      <label>
        Member <input value={name} maxLength={30} onChange={(event) => setName(event.target.value)} />
      </label>
      <div className="walk-buttons">
        {(["Borrow", "Return"] as const).map((event) => (
          <button
            key={event}
            className="quiet-btn"
            disabled={!action || !member || !limit || !restore}
            onClick={() => click(event)}
          >
            {event}
          </button>
        ))}
        <button
          className="quiet-btn"
          onClick={() => {
            setCopies(1);
            setNotice("");
          }}
        >
          Restart form
        </button>
      </div>
      <strong role="status">
        {notice} · Available copies {copies}
      </strong>
    </div>
  );
}
function RouteDiagram() {
  const [visited, visit] = useState("");
  const [tree, showTree] = useState(false);
  return (
    <div>
      <button
        className="quiet-btn"
        aria-pressed={tree}
        onClick={() => {
          showTree(!tree);
          visit("");
        }}
      >
        {tree ? "Show graph" : "Compare with a tree"}
      </button>
      <svg viewBox="0 0 310 154" role="img" aria-label={"A to B and C. B to D, C to E" + (tree ? "" : ", D to A")}>
        <defs>
          <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0 0 L6 3 0 6Z" fill="currentColor" />
          </marker>
        </defs>
        {["M48 68 L124 36", "M48 86 L124 118", "M166 29 H252", "M166 125 H252", "M266 47 Q180 92 50 77"]
          .slice(0, tree ? 4 : 5)
          .map((d) => (
            <path key={d} d={d} stroke="currentColor" fill="none" strokeWidth="2" markerEnd="url(#arrow)" />
          ))}
        {[
          [29, 77],
          [145, 29],
          [145, 125],
          [274, 29],
          [274, 125],
        ].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="18" fill={visited.includes("ABCDE"[i]) ? "#107552" : "#6941ab"} />
            <text x={x} y={y + 5} fill="white" textAnchor="middle">
              {"ABCDE"[i]}
            </text>
          </g>
        ))}
      </svg>
      <p>Predict the visit order. The tree removes the return edge.</p>
      <div className="lab-nodes">
        {"ABCDE".split("").map((node) => (
          <button key={node} disabled={visited.includes(node)} onClick={() => visit(visited + node)}>
            {node}
          </button>
        ))}
      </div>
      <output>{visited.split("").join(" → ") || "Choose a start node"}</output>
      <button className="quiet-btn" disabled={!visited} onClick={() => visit(visited.slice(0, -1))}>
        Back one node
      </button>
      {visited.length === 5 && (
        <p>{visited === "ABCDE" ? "Yes, you visited each layer in order." : "Start at A, then compare distances from A."}</p>
      )}
    </div>
  );
}
function Sales({ text }: { text: string }) {
  return text === "(no rows)" ? (
    <p>{text}</p>
  ) : (
    <DataGrid name="Sales" columns={["Customer ID", "Total"]} rows={text.split("\n").map((s) => s.split(" | "))} />
  );
}
function DataGrid({ columns, rows, name }: { columns: string[]; rows: (string | number)[][]; name: string }) {
  return (
    <div className="lab-table" tabIndex={0}>
      <table>
        <caption>{name}</caption>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
