import { ArrowRight, BriefcaseBusiness, CheckCheck, ChevronDown, CodeXml, Lightbulb, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";

export type Guide = {
  sequence: number; title: string; language: string; objective: string; scenario: string;
  concept: string; syntax: string; code: string; input?: string; output: string; trace: string[];
  mistake: string; practice: string; checks: [string, string][];
  exercises: { id: string; title: string; language: string; difficulty: string; sequence: number }[];
};

export function LessonGuide({ unit }: { unit: Guide }) {
  const filename = unit.language === "python" ? "main.py" : unit.language === "java" ? "Main.java" : "Program.cs";
  return <article className="guide">
    <section className="glass-panel guide-intro">
      <span className="guide-label">Learning objective</span><p>{unit.objective}</p>
      <div className="guide-context"><BriefcaseBusiness size={21} /><p>{unit.scenario}</p></div>
      <h2>How it works</h2><p>{unit.concept}</p>
      <h2>Syntax</h2><p>{unit.syntax}</p>
    </section>
    <section className="glass-panel">
      <h2>Worked example</h2>
      <div className="guide-code">
        <div><CodeXml size={18}/>{filename}</div>
        <pre aria-label="Example code" tabIndex={0}><code>{unit.code}</code></pre>
        <div className="guide-io">
          {unit.input && <section><span>Example input</span><pre>{unit.input}</pre></section>}
          <section><span>Expected output</span><pre>{unit.output}</pre></section>
        </div>
      </div>
      <h2>Trace the program</h2>
      <ol>{unit.trace.map(step => <li key={step}>{step}</li>)}</ol>
      <div className="guide-context"><TriangleAlert size={19} /><div><strong>Common mistake</strong><p>{unit.mistake}</p></div></div>
      <div className="guide-context"><Lightbulb size={19} /><div><strong>Professional practice</strong><p>{unit.practice}</p></div></div>
    </section>
    <section className="glass-panel">
      <h2><CheckCheck size={22}/> Check your understanding</h2>
      <p>Predict each answer, then expand the question to check your reasoning.</p>
      {unit.checks.map(([question,answer], i) => <details key={question}>
        <summary><span>{i + 1}</span>{question}<ChevronDown size={18}/></summary><p>{answer}</p>
      </details>)}
    </section>
    {unit.exercises.length > 0 && <section className="glass-panel guide-practice">
      <h2>Put it into practice</h2>
      {unit.exercises.map(exercise => <Link key={exercise.id}
        to={`/challenges?language=${exercise.language}&challenge=${exercise.id}`}>
        <CodeXml size={20}/><span>{exercise.title}<small>Challenge {exercise.sequence} · {exercise.difficulty}</small></span>
        <ArrowRight size={18}/>
      </Link>)}
    </section>}
  </article>;
}
