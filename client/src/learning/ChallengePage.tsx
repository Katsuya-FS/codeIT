import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, CodeXml, List, Maximize2, Minimize2, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { apiFetch } from "../api";
import { tracks, useLearningResource, type ChallengeProgress } from "../learningPath";
import { EmptyState, Skeleton } from "../Feedback";
import CodingTutor from "../CodingTutor";
import type { PracticeLanguage } from "../ChallengeEditor";
import { LanguageSelect } from "../components/LanguageSelect";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { type CompletionCelebration, progressReward, progressSnapshot, stageLabel } from "./achievements";
import { Assessment, diagnostic, type Grade, type Comparison } from "./Assessment";
import { ChallengeNavigator, PracticeActionBar, SidePanel } from "./PracticeTools";

const Simulation=lazy(()=>import("./Simulation"));
function LessonReference({id,token}:{id:string;token:string|null}){
  const {data,error,retry}=useLearningResource<{title:string;guide?:{title:string;concept:string;practice:string;syntax:string;code:string;documentation?:{explanation:string}}}>(token,"/lessons/"+id);
  const guide=data?.guide;
  return <section className="lesson-peek"><span className="guide-label">Lesson reference</span>
    {error?<button className="quiet-btn" onClick={retry}>Retry</button>:!data?<Skeleton label="Loading lesson"/>:
      <><h2>{guide?.title??data.title}</h2><p>{guide?.concept}</p><p>{guide?.documentation?.explanation}</p>
        {guide&&<><pre>{guide.code}</pre><p>{guide.syntax}</p><strong>Professional practice</strong><p>{guide.practice}</p></>}
        <Link to={"/lessons/"+id}>Read full lesson →</Link></>}
  </section>;
}

const ChallengeEditor = lazy(() => import("../ChallengeEditor"));

type Challenge = ChallengeProgress & {
  title: string;
  statement: string;
  difficulty: string;
  hint?: string;
  starterCode: string;
  details?: { objective: string; constraints: string; rules: string; practice: string; instructions: string };
  sampleInput: string;
  sampleOutput: string;
};
export default function ChallengePage({
  student, userId,
  token,
  setNotice,
  onCelebrate,
}: {
  student: boolean; userId:string; token: string | null;
  setNotice: (message: string) => void;
  onCelebrate: (celebration: CompletionCelebration) => void;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedChallenge = searchParams.get("challenge");
  const requestedLanguage = searchParams.get("language");
  const language = requestedLanguage === "python" || requestedLanguage === "csharp" ? requestedLanguage : "java";
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [catalog, setCatalog] = useState<{ language: PracticeLanguage; items: Challenge[]; error?: string }>();
  const items = catalog?.language === language ? catalog.items : [];
  const selected = items.find((item) => item.id === requestedChallenge) ?? items.at(0);
  const selectedId = selected?.id;
  const progressBefore=useRef<Awaited<ReturnType<typeof progressSnapshot>>>(null);
  const draftPrefix="codeit.draft."+userId+".";
  const [beside,setBeside]=useState(false);
  const [size,resize]=useState(53);
  const drafts = useRef(new Map<string, string>());

  const [grading, setGrading] = useState(false);
  const [message, setMessage] = useState("");
  const [assessment, setAssessment] = useState<{ sample: Comparison; grade?: Grade; source: string }>();
  const [editedSinceTest, setEditedSinceTest] = useState(false);
  const testedSource = useRef<string | undefined>(undefined);
  const saveDraft = useCallback((id: string, code: string) => {
    drafts.current.set(id, code);
    try{sessionStorage.setItem(draftPrefix+id,code);}catch{/* session only */}
    setEditedSinceTest(testedSource.current !== undefined && testedSource.current !== code);
  }, [draftPrefix]);
  const [runningSample, setRunningSample] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [consoleView, setConsoleView] = useState<"terminal" | "results">("terminal");
  const [sessionId, setSessionId] = useState("");
  const [terminal, setTerminal] = useState("");
  const terminalRef = useRef("");
  const [terminalInput, setTerminalInput] = useState("");
  const [waitingForInput, setWaitingForInput] = useState(false);
  const [waitingMethod, setWaitingMethod] = useState("next");
  const [interactiveRunning, setInteractiveRunning] = useState(false);
  const [submission, setSubmission] = useState<string>();
  const [brief, setBrief] = useState<"example"|"rules"|null>(null);
  const [panel, setPanel] = useState<"map"|"tutor"|"reference"|null>(null);
  const [expanded, setExpanded] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const studio = useRef<HTMLElement>(null);
  const paper = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const consolePane = useRef<HTMLElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  // Each visit has its own lifetime, including a quick switch back to the same exercise.
  const visit = useRef(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    function measure() {
      studio.current?.style.setProperty("--screen", (viewport?.height ?? window.innerHeight) + "px");
    }
    measure();
    viewport?.addEventListener("resize", measure);
    return () => viewport?.removeEventListener("resize", measure);
  }, [token]);
  useLayoutEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [terminal]);
  useLayoutEffect(() => {
    if (!assessment && !waitingForInput && !message && !expanded && !interactiveRunning) return;
    const page = paper.current, panel = consolePane.current;
    if (!page || !panel) return;
    const top = panel.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop;
    page.scrollTop = Math.min(top, page.scrollHeight - page.clientHeight);
  }, [assessment, message, expanded, waitingForInput, interactiveRunning, consoleView]);

  useLayoutEffect(() => {
    visit.current++;
    setBrief(null);
    setPanel(null);
    setExpanded(false);
    setSubmission(undefined);
    if (paper.current) paper.current.scrollTop = 0;
    if (selectedId) heading.current?.focus({preventScroll:true});
    setSessionId("");
    setInteractiveRunning(false);
    setWaitingForInput(false);
    setTerminalInput("");
    setGrading(false);
    setMessage("");
    setAssessment(undefined);
    setRunningSample(false);
    setResetting(false);
    testedSource.current = undefined;
    setEditedSinceTest(false);
    setConsoleView("terminal");
    setTerminal("");
    terminalRef.current = "";
    return () => { visit.current++; };
  }, [language, selectedId]);

  function sourceFor(challenge: Challenge) {
    let saved=null;
    try{saved=sessionStorage.getItem(draftPrefix+challenge.id);}catch{/* session only */}
    return drafts.current.get(challenge.id) ?? saved ?? challenge.starterCode;
  }
  function appendTerminal(text: string) {
    terminalRef.current = (terminalRef.current + text).slice(-10_000);
    setTerminal(terminalRef.current);
  }
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void apiFetch(`/challenges?language=${language}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load challenges.");
        const data = (await response.json()) as Challenge[];
        if (!controller.signal.aborted) setCatalog({ language, items: data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setCatalog({ language, items: [], error: error instanceof Error ? error.message : "Unable to load challenges." });
        }
      });
    return () => controller.abort();
  }, [token, language, catalogAttempt]);
  useEffect(() => {
    if (!sessionId) return;
    const currentVisit = visit.current;
    let active = true;
    let cursor = 0;
    const pause = (ms: number) =>
      new Promise((resolve) => window.setTimeout(resolve, ms));
    const poll = async () => {
      while (active) {
        try {
          const response = await apiFetch(
            `/challenges/interactive-sessions/${sessionId}/events?cursor=${cursor}`,
          );
          if (!response.ok)
            throw new Error("Interactive session disconnected.");
          const data = (await response.json()) as {
            events: Array<{
              id: number;
              type: string;
              text?: string;
              method?: string;
              message?: string;
            }>;
            finished: boolean;
          };
          if (!active || visit.current !== currentVisit) return;
          for (const event of data.events) {
            cursor = event.id;
            if (event.type === "output") appendTerminal(event.text ?? "");
            if (event.type === "input") {
              setWaitingForInput(true);
              setWaitingMethod(event.method ?? "next");
              appendTerminal(`\n? input required (${event.method === "nextInt" ? "whole number" : event.method === "nextLine" ? "line of text" : "text"})\n`);
            }
            if (event.type === "error") setMessage(diagnostic(event.message ?? ""));
            if (event.type === "error")
              appendTerminal(`\nError: ${event.message ?? "Program stopped."}\n`);
            if (event.type === "done" || event.type === "error") {
              setInteractiveRunning(false);
              setWaitingForInput(false);
            }
          }
          if (data.finished) {
            setInteractiveRunning(false);
            setWaitingForInput(false);
            setSessionId("");
            return;
          }
        } catch (error) {
          if (!active || visit.current !== currentVisit) return;
          appendTerminal(`\n${error instanceof Error ? error.message : "Interactive session disconnected."}\n`);
          setInteractiveRunning(false);
          setWaitingForInput(false);
          setSessionId("");
          return;
        }
        await pause(350);
      }
    };
    void poll();
    return () => {
      active = false;
      void apiFetch(`/challenges/interactive-sessions/${sessionId}`, {
        method: "DELETE",
      }).catch(() => undefined);
    };
  }, [sessionId]);
  function resetTerminal(source?: string) {
    testedSource.current = source;
    setEditedSinceTest(false);
    setMessage("");
    setAssessment(undefined);
    setConsoleView("terminal");
    setTerminal("");
    terminalRef.current = "";
  }
  async function runSample() {
    if (!selected || interactiveRunning || grading || runningSample) return;
    const currentVisit = visit.current;
    const code = sourceFor(selected);
    resetTerminal(code);
    setRunningSample(true);
    try {
      const response = await apiFetch(`/challenges/${selected.id}/run`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, input: selected.sampleInput }),
      });
      const result = await response.json();
      if (visit.current !== currentVisit) return;
      if (!response.ok || result.status === "error") {
        setMessage(result.message ? (response.ok ? diagnostic(result.message) + " " : "") + result.message : "Could not run the sample.");
        return;
      }
      appendTerminal(result.output || "(no output)");
      if (result.sample) {
        setAssessment({ sample: result.sample, source: code });
        setConsoleView("results");
      }
    } catch {
      if (visit.current === currentVisit) setMessage("Could not run the sample. Try again.");
    } finally { if (visit.current === currentVisit) setRunningSample(false); }
  }
  async function submitForGrading() {
    if (!selected || !token) return;
    const currentVisit = visit.current;
    const code = sourceFor(selected);
    setGrading(true);
    resetTerminal(code);
    try {
      const previousLevel = selected.completed ? null : await progressSnapshot();
      const response = await apiFetch(
        `/challenges/${selected.id}/submissions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, input: selected.sampleInput }),
        },
      );
      const body = (await response.json()) as Grade;
      if (!response.ok) {
        if (visit.current === currentVisit) setMessage(body.message || "Grading is unavailable. Try again.");
        return;
      }
      if (body.completed) {
        setCatalog((current) => current && {
          ...current,
          items: current.items.map((item) => item.id === selected.id ? { ...item, completed: true } : item),
        });
        window.dispatchEvent(new Event("codeit-progress-updated"));
      }
      if (visit.current !== currentVisit) return;
      if (body.completed && body.pointsAwarded && body.pointsAwarded > 0) {
        const updatedLevel = await progressSnapshot();
        if (visit.current !== currentVisit) return;

        setNotice("");
        onCelebrate({
          activity: "challenge",
          title: selected.title,
          points: body.pointsAwarded,
          ...progressReward(previousLevel, updatedLevel, language),
          project: selected.project,
        });
      }
      setSubmission(code);
      if (body.output) appendTerminal(body.output);
      if (body.sample) {
        setAssessment({ sample: body.sample, grade: body, source: code });
        setConsoleView("results");
      }
    } catch {
      if (visit.current === currentVisit) {
        setMessage("Could not reach the API. Check that the server is running.");
      }
    } finally {
      if (visit.current === currentVisit) setGrading(false);
    }
  }
  async function startInteractive() {
    if (!selected || !token || interactiveRunning) return;
    const currentVisit = visit.current;
    const code = sourceFor(selected);
    resetTerminal();
    setWaitingForInput(false);
    setInteractiveRunning(true);
    try {
      const response = await apiFetch(
        `/challenges/${selected.id}/interactive-sessions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        },
      );
      const body = (await response.json()) as {
        sessionId?: string;
        message?: string;
      };
      if (!response.ok || !body.sessionId)
        throw new Error(body.message ?? "Could not start the interactive run.");
      if (visit.current !== currentVisit) {
        void apiFetch(`/challenges/interactive-sessions/${body.sessionId}`, { method: "DELETE" });
        return;
      }
      setSessionId(body.sessionId);
    } catch (error) {
      if (visit.current !== currentVisit) return;
      setInteractiveRunning(false);
      setMessage(
        error instanceof Error
          ? diagnostic(error.message) + " " + error.message
          : "Could not start the interactive run.",
      );
    }
  }
  async function sendInteractiveInput(event: FormEvent) {
    const currentVisit = visit.current;
    event.preventDefault();
    if (
      !sessionId ||
      !waitingForInput ||
      (waitingMethod !== "nextLine" && !terminalInput.trim())
    )
      return;
    const value =
      waitingMethod === "nextLine" ? terminalInput : terminalInput.trim();
    try {
      const response = await apiFetch(
        `/challenges/interactive-sessions/${sessionId}/input`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: value }),
        },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok)
        throw new Error(body.message ?? "Could not send input.");
      if (visit.current !== currentVisit) return;
      appendTerminal(`› ${value}\n`);
      setTerminalInput("");
      setWaitingForInput(false);
    } catch (error) {
      if (visit.current !== currentVisit) return;
      appendTerminal(`\n${error instanceof Error ? error.message : "Could not send input."}\n`);
    }
  }
  async function stopInteractive() {
    const currentVisit = visit.current;
    if (sessionId)
      await apiFetch(`/challenges/interactive-sessions/${sessionId}`, {
        method: "DELETE",
      }).catch(() => undefined);
    if (visit.current !== currentVisit) return;
    setSessionId("");
    setInteractiveRunning(false);
    setWaitingForInput(false);
    appendTerminal("\n[Run stopped]\n");
  }
  if (!token)
    return (
      <main className="auth-wrap">
        <div className="auth-card">
          <h1>Sign in to practice</h1>
          <Link to="/login" className="button button-primary">
            Sign in <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  const origin = searchParams.get("fromLesson");
  const fromLesson = origin && /^[a-zA-Z0-9_-]{1,80}$/.test(origin) ? origin : undefined;
  const back = fromLesson ? "/lessons/" + fromLesson : "/learning-paths?language=" + language;
  const track = tracks.find(track => track.slug === language)!;
  const next = items.find(task => task.id !== selected?.id && !task.completed && task.sequence > (selected?.sequence ?? 0)) ??
    items.find(task => task.id !== selected?.id && !task.completed);
  const hint = selected?.hint ?? selected?.details?.practice ?? "Trace the example one line at a time. Where does the first value change?";
  const busy = runningSample || grading || interactiveRunning;
  function choose(id: string) {
    setPanel(null);
    if (id !== selectedId) setSearchParams({language, challenge:id}, {replace:true});
  }
  const navigator = selected && <ChallengeNavigator tasks={items} active={selected.id} choose={choose}/>;
  const reference=selected?.lessonId??fromLesson;
  return <main className="practice-studio" data-focus={focusMode} ref={studio}>
    <div className="studio-top">
      <Link to={back} aria-label={fromLesson ? "Back to lesson" : "Back to " + track.name + " path"}>
        <ArrowLeft size={17}/><span>{fromLesson ? "Back to lesson" : track.name + " path"}</span>
      </Link>
      <LanguageSelect value={language} onChange={language => setSearchParams({ language })} />
      <span className="studio-position">{selected && "Challenge " + (items.indexOf(selected)+1) + " of " + items.length}</span>
      <button className="quiet-btn map-trigger" onClick={() => setPanel("map")} aria-haspopup="dialog"><List size={18}/>Challenges</button>
      <button className="quiet-btn focus-trigger" aria-pressed={focusMode} onClick={() => setFocusMode(!focusMode)}>
        {focusMode ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}{focusMode ? "Show journey" : "Focus mode"}
      </button>
    </div>
    {catalog?.language !== language ? <Skeleton label="Loading challenges" layout="studio" /> : catalog.error ?
      <div role="alert">{catalog.error} <button className="text-button" onClick={() => { setCatalog(undefined); setCatalogAttempt(n => n+1); }}>Retry</button></div>
      : !selected ? <EmptyState>No challenges available. Try another language.</EmptyState> :
      <div className="studio-layout">
        <aside className="desktop-map">{navigator}</aside>
        <div className="studio-work" key={selected.id}>
          {selected.kind==="simulation"?<Suspense fallback={<Skeleton label="Loading simulation"/>}>
            <Simulation id={selected.id} token={token} student={student} storage={draftPrefix+selected.id} back={back}
              reference={()=>setPanel("reference")} next={next?()=>choose(next.id):undefined}
              beforeSubmission={async()=>{progressBefore.current=selected.completed?null:await progressSnapshot();}}
              complete={async points=>{
                const activeVisit=visit.current;
                const before=progressBefore.current;
                setCatalog(current=>current&&({...current,items:current.items.map(t=>t.id===selected.id?{...t,completed:true}:t)}));
                window.dispatchEvent(new Event("codeit-progress-updated"));
                if(points){
                  const after=await progressSnapshot();
                  if(activeVisit===visit.current)onCelebrate({title:selected.title,activity:"challenge",points,
                    ...progressReward(before,after,language),project:selected.project});
                }
              }}/>
          </Suspense>:<>
          <section className="studio-paper" ref={paper} aria-label="Challenge workspace">
            <div className="task-brief">
              <div className="task-heading"><h1 tabIndex={-1} ref={heading}>{selected.title}</h1>
                <span>{selected.completed ? "Completed" : selected.project?"Project":selected.subject??stageLabel(selected.sequence)}</span>
              </div>
              <p>{selected.details?.objective ?? selected.statement}</p>
              <div className="brief-buttons">
                <button aria-expanded={brief === "example"} onClick={() => setBrief(brief === "example" ? null : "example")}>
                  <CodeXml size={16}/>Example<ChevronDown size={14}/></button>
                <button aria-expanded={brief === "rules"} onClick={() => setBrief(brief === "rules" ? null : "rules")}>
                  <BookOpen size={16}/>Requirements<ChevronDown size={14}/></button>
                {reference&&<button onClick={()=>setPanel("reference")}><BookOpen size={16}/>Lesson</button>}
                <button className="split-switch" aria-pressed={beside} onClick={()=>setBeside(!beside)}>{beside?"Stack panels":"Side by side"}</button>
                <input className="studio-resize" type="range" title="Editor size" aria-label="Editor size" min={35} max={65} value={size} onChange={e=>resize(Number(e.target.value))}/>
              </div>
              {brief === "example" && <div className="sample-box">
                <div>Example input<pre>{selected.sampleInput || "(no input)"}</pre></div>
                <div>Expected output<pre>{selected.sampleOutput}</pre></div>
              </div>}
              {brief === "rules" && <div className="task-rules">
                {selected.details ? <><p>{selected.details.constraints}</p><p>{selected.details.rules}</p>
                  <strong>Good practice</strong><p>{selected.details.practice}</p></> : selected.statement}
              </div>}
            </div>
            <div className="code-split" data-beside={beside} style={{"--share":size+"%","--editor-vh":(size-53)+"vh"} as React.CSSProperties}>
            <Suspense fallback={<div className="editor-placeholder"><Skeleton label="Loading editor" /></div>}>
              <ChallengeEditor key={editorKey} challengeId={selected.id} language={language} initialCode={sourceFor(selected)}
                filename={language === "python" ? "main.py" : language === "java" ? "Main.java" : "Program.cs"}
                busy={busy} reset={() => setResetting(true)} onChange={saveDraft}/>
            </Suspense>
            <section className="terminal-panel" aria-label="Program console" ref={consolePane} data-expanded={expanded}>
              <div className="console-views" role="group" aria-label="Console view">
                <button aria-pressed={consoleView === "terminal"} onClick={() => setConsoleView("terminal")}>Terminal</button>
                <button aria-pressed={consoleView === "results"} disabled={!assessment}
                  onClick={() => setConsoleView("results")}>Results</button>
                <button onClick={() => setPanel("tutor")} aria-haspopup="dialog">Tutor</button>
                <button className="expand-console" aria-label={expanded ? "Shrink console" : "Expand console"} aria-pressed={expanded}
                  onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}</button>
              </div>
              {consoleView === "results" && assessment ? <>
                {editedSinceTest && <p className="previous-results" role="status">You’ve made changes. Run again to see the latest results.</p>}
                <Assessment sample={assessment.sample} grade={assessment.grade} hint={hint} review={() => setPanel("tutor")}/>
                {assessment.grade?.completed && <div className="after-solve">
                  <Link to={back}>{fromLesson ? "Return to lesson" : "View path"}<ArrowRight size={16}/></Link>
                  {next && <button onClick={() => choose(next.id)}>Next challenge<ArrowRight size={16}/></button>}
                </div>}
                <details className="reviewed-snapshot"><summary>View tested code</summary><pre>{assessment.source}</pre></details>
              </> : <>
                <details className="terminal-instructions"><summary>Challenge instructions</summary>
                  <pre>{selected.details?.instructions ?? selected.statement}</pre></details>
                <div className="terminal-output" ref={transcript} aria-live="polite">
                  {terminal || (interactiveRunning ? "Running…" : "Ready when you are. Run the sample or enter your own input with Interactive run.")}
                </div>
                {waitingForInput && <form className="terminal-input-row" onSubmit={event => void sendInteractiveInput(event)}>
                  <label htmlFor="terminal-input">Your input</label>
                  <input autoFocus id="terminal-input" value={terminalInput} onChange={event => setTerminalInput(event.target.value)}
                    placeholder={waitingMethod === "nextLine" ? "Type a line of text" : "Type one value"}/>
                  <button className="learn-btn" disabled={waitingMethod !== "nextLine" && !terminalInput.trim()}>Send</button>
                </form>}
              </>}
              {message && <p className="console-notice" role="status">{message}</p>}
            </section></div>
          </section>
          {student ? <PracticeActionBar grading={grading} sampling={runningSample} running={interactiveRunning}
            start={startInteractive} sample={runSample} stop={stopInteractive} submit={submitForGrading} help={() => setPanel("tutor")}/> :
            <footer className="practice-actions">Practice preview · Running and submitting require a student profile.</footer>}
          {resetting && <ConfirmDialog title="Reset code?" detail="Replace your edits with the starter code for this challenge?"
            action="reset" close={() => setResetting(false)} confirm={async () => {
              drafts.current.delete(selected.id); try{sessionStorage.removeItem(draftPrefix+selected.id);}catch{/* session only */} setEditorKey(n=>n+1); resetTerminal(); setSubmission(undefined);
            }}/>}
          <SidePanel open={panel === "tutor"} side="right" name="Coding Tutor" close={() => setPanel(null)}>
            {student ? <CodingTutor challengeId={selected.id} token={token} readSource={() => sourceFor(selected)}
              submitted={submission} hint={hint}/> : <div className="task-brief"><h2>Teaching hint</h2><p>{hint}</p></div>}
          </SidePanel>
          </>}
          <SidePanel open={panel==="reference"} side="right" name="Lesson reference" close={()=>setPanel(null)}>
            {panel==="reference"&&reference&&<LessonReference id={reference} token={token}/>}
          </SidePanel>
          <SidePanel open={panel === "map"} side="left" name="Challenge list" close={() => setPanel(null)}>
            {panel === "map" && navigator}
          </SidePanel>
        </div>
      </div>}
  </main>;
}
