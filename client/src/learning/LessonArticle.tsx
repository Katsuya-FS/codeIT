import { useEffect, useRef, useState, type ReactNode } from "react";
import { classHighlighter, highlightCode } from "@lezer/highlight";
import { BookOpen, Check, ChevronDown, CodeXml, Copy, Lightbulb, List, Route } from "lucide-react";
import { KnowledgeCheck, LessonGuide, read, remember } from "./LessonGuide";
import { PracticeLinks } from "./LearningJourney";
import "./article.css";

export type Documentation = {
  heading: string;
  explanation: string;
  languageNote: string;
  example: { code: string; output: string; explanation: string };
  correction: { before: string; after: string; why: string };
  exercise: string;
  solution: string;
  takeaway: string;
};

type ReaderProps = React.ComponentProps<typeof LessonGuide>;

export function LessonReader(props: ReaderProps) {
  const key = ["codeit.reader", props.userId, props.lessonId, props.versionId].join(".");
  const [guided, setGuided] = useState(() => read(key + ".mode") === "guided");
  const doc = props.unit.documentation;
  if (!doc) return <LessonGuide {...props} />;
  function change(value: boolean) {
    setGuided(value);
    remember(key + ".mode", value ? "guided" : "article");
  }
  return <>
    <div className="reader-modes" role="group" aria-label="Reading mode">
      <button aria-pressed={!guided} onClick={() => change(false)}><BookOpen size={16}/>Documentation</button>
      <button aria-pressed={guided} onClick={() => change(true)}><Route size={16}/>Guided lesson</button>
    </div>
    {guided ? <LessonGuide {...props} /> : <Article {...props} doc={doc} storageKey={key + ".section"} />}
  </>;
}

async function parse(language: string, code: string) {
  const mode = language === "java" ? (await import("@codemirror/lang-java")).javaLanguage :
    language === "python" ? (await import("@codemirror/lang-python")).pythonLanguage :
    (await import("@replit/codemirror-lang-csharp")).csharpLanguage;
  const tokens: ReactNode[] = [];
  highlightCode(code, mode.parser.parse(code), classHighlighter, (value, classes) => {
    tokens.push(classes ? <span className={classes} key={tokens.length}>{value}</span> : value);
  }, () => tokens.push("\n"));
  return tokens;
}

function Program({ language, code, input, output }: {
  language: string; code: string; input?: string; output: string;
}) {
  const [tokens, setTokens] = useState<ReactNode[]>();
  const [status, setStatus] = useState("Copy");
  useEffect(() => {
    let active = true;
    void parse(language, code).then(result => { if (active) setTokens(result); }).catch(() => {
      // Plain code stays readable if the optional parser cannot load.
    });
    return () => { active = false; };
  }, [language, code]);
  useEffect(() => {
    if (status === "Copy") return;
    const timeout = setTimeout(() => setStatus("Copy"), 2300);
    return () => clearTimeout(timeout);
  }, [status]);
  const file = language === "java" ? "Main.java" : language === "python" ? "main.py" : "Program.cs";
  return <div className="guide-code">
    <div><CodeXml size={17}/>{file}
      <button onClick={async () => {
        try { await navigator.clipboard.writeText(code); setStatus("Copied"); }
        catch { setStatus("Select code to copy"); }
      }}>{status === "Copied" ? <Check size={15}/> : <Copy size={15}/>}<span aria-live="polite">{status}</span></button>
    </div>
    <pre tabIndex={0} aria-label={file + " source"}><code>{tokens ?? code}</code></pre>
    <div className="guide-io">
      {input && <section><span>Example input</span><pre>{input}</pre></section>}
      <section><span>Expected output</span><pre>{output}</pre></section>
    </div>
  </div>;
}

const sections = ["Overview", "Core concepts", "Syntax", "Worked example", "Another example", "Common mistake",
  "Quick check", "Practice", "Summary"];

function Article({ unit, doc, storageKey, lessonId, solved, actions }: ReaderProps & {
  doc: Documentation; storageKey: string;
}) {
  const article = useRef<HTMLElement>(null);
  const menu = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [resume, setResume] = useState(() => Number(read(storageKey)));
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const nodes = article.current!.querySelectorAll<HTMLElement>(".article-section");
    let frame = 0;
    function measure() {
      frame = 0;
      const header = document.querySelector(".workspace-top")?.clientHeight ?? 0;
      const threshold = header + (menu.current?.querySelector("button")?.clientHeight ?? 0) + 44;
      let current = 0;
      nodes.forEach((node, i) => { if (node.getBoundingClientRect().top <= threshold) current = i; });
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) current = nodes.length - 1;
      setActive(current);
    }
    function follow() { if (!frame) frame = requestAnimationFrame(measure); }
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
      cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    if (active) remember(storageKey, String(active));
  }, [active, storageKey]);
  function jump(index: number) {
    setExpanded(false);
    setResume(0);
    // Wait for the mobile contents menu to collapse before measuring the target.
    requestAnimationFrame(() => {
      const section = article.current?.querySelectorAll<HTMLElement>(".article-section")[index];
      const heading = section?.querySelector("h2");
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      section?.scrollIntoView({ block: "start" });
    });
  }
  const parts = [
    <>
      <span className="guide-label">Learning objective</span>
      <h2>{unit.objective}</h2>
      <p>{unit.scenario}</p>
      {resume > 0 && sections[resume] && <button className="quiet-btn" onClick={() => jump(resume)}>Resume at {sections[resume]} →</button>}
    </>,
    <><h2>{doc.heading}</h2><p>{unit.concept}</p><p>{doc.explanation}</p></>,
    <><h2>Syntax reference</h2><p>{unit.syntax}</p><p>{doc.languageNote}</p></>,
    <><h2>Worked example</h2><p>Predict the output, then check each step below.</p>
      <Program language={unit.language} code={unit.code} input={unit.input} output={unit.output} />
      <h3>How it works</h3><ol>{unit.trace.map(line => <li key={line}>{line}</li>)}</ol></>,
    <><h2>Another example</h2><p>{doc.example.explanation}</p>
      <Program language={unit.language} {...doc.example} /></>,
    <><h2>Common mistake</h2><p>{unit.mistake}</p>
      <div className="correction"><strong>Incorrect</strong><pre><code>{doc.correction.before}</code></pre>
        <strong>Corrected</strong><pre><code>{doc.correction.after}</code></pre></div>
      <p>{doc.correction.why}</p>
      <div className="guide-context"><Lightbulb size={19}/><div><strong>Good practice</strong><p>{unit.practice}</p></div></div></>,
    unit.questions?.length ? <KnowledgeCheck questions={unit.questions}/> :
      <><h2>Quick check</h2>{unit.checks.map(([question, answer]) =>
        <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</>,
    <><h2>Try it yourself</h2><p>{doc.exercise}</p><details><summary>Check your reasoning</summary><p>{doc.solution}</p></details>
      {!!unit.exercises.length && <><h3>Related challenges</h3><PracticeLinks tasks={unit.exercises} lesson={lessonId} solved={solved}/></>}</>,
    <><h2>Summary</h2><p>{doc.takeaway}</p>{actions}</>,
  ];
  return <div className="article-layout">
    <nav ref={menu} className="article-index glass-panel" aria-label="On this page" data-expanded={expanded}
      onKeyDown={event => {
        if (event.key === "Escape" && expanded) {
          setExpanded(false);
          menu.current?.querySelector("button")?.focus();
        }
      }}>
      <strong>On this page</strong>
      <button className="article-toggle" aria-expanded={expanded} aria-controls="article-topics"
        onClick={() => setExpanded(!expanded)}><List size={17}/>{sections[active]}<ChevronDown size={16}/></button>
      <div id="article-topics">{sections.map((name, i) =>
        <button key={name} aria-current={active === i ? "location" : undefined} onClick={() => jump(i)}>{name}</button>)}</div>
    </nav>
    <article ref={article} className="guide article-body glass-panel">
      {parts.map((part, i) => <section key={sections[i]} className="article-section" aria-label={sections[i]}>
        {part}
      </section>)}
    </article>
  </div>;
}
