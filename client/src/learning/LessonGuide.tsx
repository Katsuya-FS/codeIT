import { Program, useHighlight, type Documentation } from "./LessonArticle";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Compass,
  Copy,
  Flag,
  Lightbulb,
  List,
  Play,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import type { Exercise } from "../learningPath";
import { PracticeLinks } from "./LearningJourney";

const ConceptLab = lazy(() => import("./ConceptLab"));

type Question = { prompt: string; options: string[]; correct: number; explanation: string };
export type Guide = {
  documentation?: Documentation;
  subject?: string;
  skills?: string;
  prior?: string;
  minutes?: number;
  illustrative?: boolean;
  comparisons?: { language: string; code: string }[];
  sequence: number;
  title: string;
  language: string;
  objective: string;
  scenario: string;
  concept: string;
  syntax: string;
  code: string;
  input?: string;
  output: string;
  trace: string[];
  mistake: string;
  practice: string;
  checks: [string, string][];
  exercises: Exercise[];
  questions?: Question[];
  frames?: { line: number; state: string; output: string; explanation: string }[];
};

const steps = [
  { name: "Discover", icon: Compass },
  { name: "Understand", icon: BookOpen },
  { name: "Explore", icon: CodeXml },
  { name: "Check yourself", icon: CheckCheck },
  { name: "Practice", icon: Flag },
];

export function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Reading still works without storage. */
  }
}

function ExecutionWalkthrough({ unit }: { unit: Guide }) {
  const tokens = useHighlight(unit.language, unit.code);
  const [index, change] = useState(-1);
  const [copy, setCopy] = useState("Copy");
  const code = useRef<HTMLPreElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const frames =
    unit.frames ??
    unit.trace.map((explanation, i) => ({
      explanation,
      state: "",
      line: 0,
      output: i === unit.trace.length - 1 ? unit.output : "",
    }));
  const frame = frames[index];
  const last = index === frames.length - 1;
  const filename = unit.language === "python" ? "main.py" : unit.language === "java" ? "Main.java" : "Program.cs";
  useLayoutEffect(() => {
    const pane = code.current;
    if (!pane) return;
    const current = pane.querySelector<HTMLElement>("[data-active=true]");
    pane.scrollTop = current ? current.offsetTop - pane.clientHeight / 2 : 0;
    if (index < 0) return;
    const bottom = controls.current?.getBoundingClientRect().bottom ?? 0;
    if (bottom > window.innerHeight - 96) window.scrollBy({ top: bottom - window.innerHeight + 96, behavior: "instant" });
  }, [index]);
  useEffect(() => {
    if (copy === "Copy") return;
    const timer = window.setTimeout(() => setCopy("Copy"), 2200);
    return () => window.clearTimeout(timer);
  }, [copy]);
  return (
    <>
      <h2>What will this print?</h2>
      <p>Make a prediction, then follow the program one step at a time.</p>
      <div className="guide-code">
        <div>
          <CodeXml size={18} />
          {filename}
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(unit.code);
                setCopy("Copied");
              } catch {
                setCopy("Select code to copy");
              }
            }}
          >
            <Copy size={15} />
            {copy}
          </button>
        </div>
        <pre ref={code} tabIndex={0} aria-label="Example code">
          <code>
            {unit.code.split("\n").map((line, i) => (
              <span className="walk-line" data-active={frame?.line === i + 1} key={i} data-line={i + 1}>
                {tokens?.[i] ?? line}
                {"\n"}
              </span>
            ))}
          </code>
        </pre>
        <div className="guide-io">
          {unit.input && (
            <section>
              <span>Example input</span>
              <pre>{unit.input}</pre>
            </section>
          )}
          <section>
            <span>{last ? "Expected output" : "Output so far"}</span>
            <pre>{frame?.output || "—"}</pre>
          </section>
        </div>
      </div>
      {frame && (
        <div className="trace-copy" aria-live="polite">
          <strong>
            Step {index + 1} of {frames.length}
            {frame.line > 0 && " · Line " + frame.line}
          </strong>
          {frame.state && <code>{frame.state}</code>}
          <p>{frame.explanation}</p>
        </div>
      )}
      <div className="walk-buttons" ref={controls}>
        {frame && (
          <button className="quiet-btn" onClick={() => change(-1)}>
            <RotateCcw size={16} />
            Restart
          </button>
        )}
        {index > 0 && (
          <button className="quiet-btn" onClick={() => change(index - 1)}>
            <ChevronLeft size={16} />
            Back
          </button>
        )}
        {!last && (
          <button className="learn-btn" onClick={() => change(index + 1)}>
            {frame ? "Next step" : "Show how it works"}
            <Play size={15} />
          </button>
        )}
        {!frame && (
          <button className="quiet-btn" onClick={() => change(frames.length - 1)}>
            Reveal output
          </button>
        )}
      </div>
    </>
  );
}

export function KnowledgeCheck({ questions }: { questions: Question[] }) {
  const [current, select] = useState(0);
  const [answers, setAnswers] = useState<Record<number, { choice?: number; checked?: boolean; show?: boolean }>>({});
  const q = questions[current];
  const state = answers[current] ?? {};
  const update = (patch: typeof state) => setAnswers((old) => ({ ...old, [current]: { ...state, ...patch } }));
  const correct = state.checked && state.choice === q.correct;
  return (
    <div className="quick-check">
      <div className="quick-header">
        <h2>Quick check</h2>
        <div>
          {questions.map((_, i) => (
            <button
              key={i}
              aria-current={i === current ? "step" : undefined}
              aria-label={"Question " + (i + 1)}
              onClick={() => select(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
      <p>Just for practice. Try as often as you like, or skip ahead.</p>
      <fieldset key={current}>
        <legend>{q.prompt}</legend>
        {q.options.map((option, i) => (
          <label key={i} data-answer={state.show && q.correct === i}>
            <input
              type="radio"
              name="guess"
              checked={state.choice === i}
              onChange={() => update({ choice: i, checked: false, show: false })}
            />
            {option}
          </label>
        ))}
      </fieldset>
      <div role="status">
        {(state.checked || state.show) && (
          <div className="check-feedback" data-correct={correct}>
            {correct ? (
              <strong>
                <Check size={18} />
                You’ve got it!
              </strong>
            ) : (
              state.checked && <strong>Let’s look at that again.</strong>
            )}
            {correct || state.show ? (
              <p>{q.explanation}</p>
            ) : (
              <p>Trace the example slowly, or reveal the explanation for a clue.</p>
            )}
          </div>
        )}
      </div>
      <div className="walk-buttons">
        {!state.checked && !state.show && (
          <button className="learn-btn" disabled={state.choice === undefined} onClick={() => update({ checked: true })}>
            Check my answer
          </button>
        )}
        {state.checked && !correct && (
          <button className="quiet-btn" onClick={() => update({ checked: false, choice: undefined, show: false })}>
            Try again
          </button>
        )}
        {!correct && !state.show && (
          <button className="quiet-btn" onClick={() => update({ show: true })}>
            Show explanation
          </button>
        )}
        {current < questions.length - 1 && (
          <button className="quiet-btn" onClick={() => select(current + 1)}>
            {correct || state.show ? "Next question" : "Skip for now"}
            <ChevronRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

export function LessonGuide({
  unit,
  lessonId,
  versionId,
  userId,
  actions,
  solved,
  moduleProgress,
}: {
  moduleProgress?: number[];
  unit: Guide;
  lessonId: string;
  versionId: string;
  userId: string;
  actions: ReactNode;
  solved: Set<string>;
}) {
  const key = "codeit.reader." + userId;
  const stepKey = [key, lessonId, versionId].join(".");
  const [step, setStep] = useState(() => {
    const section = read(stepKey + ".section");
    if (read(stepKey + ".mode") !== "guided" && section !== null && section !== "")
      return [0, 1, 1, 2, 2, 3, 3, 4, 4][Number(section)] ?? 0;
    const saved = Number(read(stepKey));
    return Number.isInteger(saved) && steps[saved] ? saved : 0;
  });
  useEffect(() => {
    try {
      sessionStorage.setItem("codeit.last." + userId + "." + unit.language, lessonId);
    } catch {
      /* optional */
    }
  }, [unit.language, lessonId, userId]);
  const doc = unit.documentation;
  const [all, setAll] = useState(() => read(key + ".all") === "true");
  const [back, setBack] = useState(false);
  const trail = useRef<HTMLElement>(null);
  const regions = useRef<(HTMLElement | null)[]>([]);
  const jump = useRef(all && step > 0);
  const trailIsHorizontal = () =>
    trail.current &&
    getComputedStyle(trail.current).position === "sticky" &&
    getComputedStyle(trail.current).gridRowStart === "auto";
  const last = step === steps.length - 1;
  useEffect(() => {
    remember(stepKey, String(step));
    remember(stepKey + ".mode", "guided");
  }, [step, stepKey]);
  useEffect(() => {
    remember(key + ".all", String(all));
  }, [key, all]);
  useLayoutEffect(() => {
    if (!jump.current) return;
    jump.current = false;
    const region = regions.current[step];
    if (!region) return;
    region.focus({ preventScroll: true });
    const header = document.querySelector(".workspace-top")?.clientHeight ?? 0;
    const y =
      region.getBoundingClientRect().top +
      window.scrollY -
      header -
      (trail.current && trailIsHorizontal() ? trail.current.offsetHeight : 0) -
      26;
    window.scrollTo({ top: Math.max(0, y), behavior: "instant" });
  }, [step, all]);
  useEffect(() => {
    if (!all) return;
    let frame = 0;
    const followReading = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const edge =
          (trail.current && trailIsHorizontal()
            ? trail.current.getBoundingClientRect().bottom
            : (document.querySelector(".workspace-top")?.clientHeight ?? 0)) + 44;
        const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
        const index = regions.current.reduce(
          (active, section, i) => (section && section.getBoundingClientRect().top <= edge ? i : active),
          0,
        );
        setStep(bottom ? steps.length - 1 : index);
      });
    };
    window.addEventListener("scroll", followReading, { passive: true });
    return () => {
      window.removeEventListener("scroll", followReading);
      cancelAnimationFrame(frame);
    };
  }, [all]);

  function move(i: number) {
    if (!steps[i]) return;
    if (step === i) {
      regions.current[i]?.focus({ preventScroll: true });
      regions.current[i]?.scrollIntoView({ block: "start" });
      return;
    }
    jump.current = true;
    setBack(i < step);
    setStep(i);
  }
  const currentLab = (all || step === 2) && [16, 17, 19, 20, 22].includes(unit.sequence);
  const companion = [
    <>
      <span className="guide-label">Before you start</span>
      <h2>{unit.minutes ?? 8} min · At your pace</h2>
      <p>{unit.prior ? "Helpful background · " + unit.prior : "No previous experience needed."}</p>
      <h2>What you’ll practice</h2>
      <p>{unit.skills ?? unit.title}</p>
      <PracticeLinks tasks={unit.exercises} lesson={lessonId} solved={solved} />
    </>,
    <>
      <span className="guide-label">Quick reference</span>
      <h2>Syntax</h2>
      {unit.illustrative ? <pre className="syntax-preview">{unit.syntax}</pre> : <p>{unit.syntax}</p>}
      {doc && (
        <div className="guide-context">
          <CodeXml size={18} />
          <p>{doc.languageNote}</p>
        </div>
      )}
      <h2>Watch for this</h2>
      <p>{unit.mistake}</p>
    </>,
    <>
      {currentLab && (
        <Suspense fallback={<p>Loading demonstration…</p>}>
          <ConceptLab number={unit.sequence} />
        </Suspense>
      )}
      <span className="guide-label">More to explore</span>
      {doc && (
        <details>
          <summary>Another example</summary>
          <p>{doc.example.explanation}</p>
          {unit.illustrative && <strong>Illustrative example · Read only</strong>}
          <Program language={unit.language} {...doc.example} />
        </details>
      )}
      {unit.comparisons?.map((row) => (
        <details key={row.language}>
          <summary>Compare with {row.language === "java" ? "Java" : "C#"}</summary>
          <strong>Illustrative example · Read only</strong>
          <Program language={row.language} code={row.code} output={doc?.example.output ?? ""} />
        </details>
      ))}
    </>,
    <>
      <span className="guide-label">Code review</span>
      <h2>Common mistake</h2>
      <p>{unit.mistake}</p>
      {doc && (
        <div className="correction">
          <strong>Before</strong>
          <pre>{doc.correction.before}</pre>
          <strong>After</strong>
          <pre>{doc.correction.after}</pre>
          {unit.mistake !== doc.correction.why && <p>{doc.correction.why}</p>}
        </div>
      )}
    </>,
    <>
      <span className="guide-label">Before submitting</span>
      <h2>Review your work</h2>
      {[unit.practice, "Check a typical case and one boundary.", "Explain your choices to another developer."].map((t) => (
        <label className="review-tick" key={t}>
          <input type="checkbox" />
          {t}
        </label>
      ))}
    </>,
  ];
  const screens = [
    <>
      <div className="discover">
        <div>
          <span className="guide-label">Your goal</span>
          <h2>{unit.objective}</h2>
        </div>
        <svg aria-hidden="true" viewBox="0 0 180 126" fill="none">
          <path d="M10 104Q56 109 50 78T103 61Q123 67 138 30" stroke="#ac8ed6" strokeWidth="3" strokeDasharray="5 6" />
          <path d="M131 44V8" stroke="#8053bf" strokeWidth="4" strokeLinecap="round" />
          <path d="M133 8h34l-9 10 9 10h-34" fill="#f6b54b" />
          <ellipse cx="130" cy="45" rx="14" ry="5" fill="#ae8add" />
          <rect x="35" y="30" width="86" height="68" rx="13" fill="#58338f" />
          <rect x="30" y="24" width="86" height="68" rx="13" fill="#845ac5" />
          <path d="M30 42h86" stroke="#dfcaff" strokeWidth="2" />
          {[42, 49, 56].map((x) => (
            <circle key={x} cx={x} cy="33" r="2" fill="#fff" />
          ))}
          <path
            d="m58 56-10 10 10 10m29-20 10 10-10 10m-10-24-9 28"
            stroke="#fff"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="m134 74 6 13 14 2-10 10 2 14-12-7-13 7 3-14-11-10 15-2Z"
            fill="#ffc863"
            stroke="#d48119"
            strokeWidth="2"
          />
        </svg>
      </div>
      <div className="guide-context">
        <BriefcaseBusiness size={21} />
        <div>
          <strong>In the real world</strong>
          <p>{unit.scenario}</p>
        </div>
      </div>
    </>,
    <>
      <h2>{doc?.heading ?? "How it works"}</h2>
      <p>{unit.concept}</p>
      {doc && <p>{doc.explanation}</p>}
      <div className="guide-context">
        <Lightbulb size={20} />
        <div>
          <strong>Professional practice</strong>
          <p>{unit.practice}</p>
        </div>
      </div>
    </>,
    <>
      <ExecutionWalkthrough unit={unit} />
      <h2>Execution notes</h2>
      <ol>
        {unit.trace.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </>,
    <>
      {unit.questions?.length ? (
        <KnowledgeCheck questions={unit.questions} />
      ) : (
        unit.checks.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))
      )}
      <div className="guide-context">
        <TriangleAlert size={18} />
        <p>These checks are optional. Nothing here affects your EXP.</p>
      </div>
    </>,
    <>
      <h2>Try it yourself</h2>
      {doc && (
        <>
          <p>{doc.exercise}</p>
          <details>
            <summary>Check your reasoning</summary>
            <p>{doc.solution}</p>
          </details>
        </>
      )}
      <h2>Put it into practice</h2>
      <p>Try an activity now or finish this lesson and return later.</p>
      <PracticeLinks tasks={unit.exercises} lesson={lessonId} solved={solved} />
      {doc && (
        <div className="guide-context">
          <Lightbulb size={18} />
          <div>
            <strong>Remember</strong>
            <p>{doc.takeaway}</p>
          </div>
        </div>
      )}
    </>,
  ];
  return (
    <article className="guide step-reader" data-back={back}>
      <nav className="lesson-trail glass-panel" ref={trail} aria-label="Lesson steps">
        <div>
          <strong>
            <span>Step </span>
            {step + 1} of 5 · {steps[step].name}
          </strong>
          <button
            className="quiet-btn"
            aria-pressed={all}
            onClick={() => {
              jump.current = true;
              setAll(!all);
            }}
          >
            <List size={16} />
            {all ? "Step view" : "View all"}
          </button>
        </div>
        <ol>
          {steps.map(({ name, icon: Icon }, i) => (
            <li key={name} data-reached={i <= step}>
              <button aria-current={step === i ? "step" : undefined} aria-label={name} title={name} onClick={() => move(i)}>
                <span>
                  <Icon size={19} />
                </span>
                <small>{name}</small>
              </button>
            </li>
          ))}
        </ol>
        {moduleProgress && (
          <div className="rail-meter">
            <strong>Current module</strong>
            <progress value={moduleProgress[0]} max={moduleProgress[1]} aria-label="Module progress" />
            {moduleProgress[0]} of {moduleProgress[1]} lessons
          </div>
        )}
      </nav>
      <div className="lesson-sheets">
        {screens.map((screen, i) => (
          <section
            className="lesson-stage"
            key={steps[i].name}
            tabIndex={-1}
            aria-label={steps[i].name}
            hidden={!all && step !== i}
            ref={(node) => {
              regions.current[i] = node;
            }}
          >
            <div className="glass-panel lesson-main">
              {all && (
                <span className="stage-label">
                  {i + 1} · {steps[i].name}
                </span>
              )}
              {screen}
            </div>
            <aside className="glass-panel lesson-side">{companion[i]}</aside>
          </section>
        ))}
      </div>
      <footer className="lesson-controls glass-panel">
        <button className="quiet-btn" disabled={!step} onClick={() => move(step - 1)}>
          <ArrowLeft size={17} />
          Previous
        </button>
        {last ? (
          actions
        ) : (
          <button className="learn-btn" onClick={() => move(step + 1)}>
            Continue
            <ArrowRight size={17} />
          </button>
        )}
      </footer>
    </article>
  );
}
