import { useEffect, useLayoutEffect, useState, ViewTransition } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowDown, ArrowRight, BookOpen, Terminal, Code2, Check, Flag, Play, Trophy } from "lucide-react";
import { languagePath, LearningFeedback, PathMeter, tracks, useLearningPath } from "./learningPath";
import { EmptyState } from "./Feedback";
function LanguageEmblem({ logo, slug }: { logo: string; slug: string }) {
  return <ViewTransition name={`language-emblem-${slug}`} default="none" share="language-emblem">
    <span className="track-icon"><img src={logo} alt="" width={48} height={48} /></span>
  </ViewTransition>;
}
export function safeTrackReturn(path: string | null) {
  return tracks.some(track => path === "/learn/" + track.slug) ? path : null;
}
const steps = [
  { title: "Learn a concept", detail: "Follow a lesson in the language you chose.", icon: BookOpen },
  { title: "Solve a challenge", detail: "Write a solution, run your code, and use the feedback to try again.", icon: Code2 },
  { title: "Earn your next level", detail: "Collect EXP as you complete activities and unlock new level titles.", icon: Trophy },
];

const samples = [
  { name: "Java", file: "Main.java", lines: ['class Main {', '  public static void main(String[] args) {', '    System.out.println("Hello, world!");', '  }', '}'] },
  { name: "Python", file: "main.py", lines: ['message = "Hello, world!"', 'print(message)'] },
  { name: "C#", file: "Program.cs", lines: ['using System;', '', 'Console.WriteLine("Hello, world!");'] },
];

function LanguagePreview() {
  const [sample, setSample] = useState(samples[0]);
  return <div className="language-preview">
    <div className="preview-title"><Code2 size={17} /><span>{sample.file}</span></div>
    <div className="preview-choices" role="group" aria-label="Code sample language">{samples.map(item =>
      <button key={item.name} aria-pressed={sample === item} onClick={() => setSample(item)}>{item.name}</button>
    )}</div>
    <pre key={sample.name}>{sample.lines.map((line, i) => <code key={i}><i aria-hidden="true">{i + 1}</i>{line.split(/(".*?"|\b(?:class|public|static|void|using)\b)/g).map((part, index) =>
      <span key={index} className={part.startsWith('"') ? "sample-string" : index % 2 ? "sample-keyword" : undefined}>{part}</span>)} </code>)}</pre>
    <div className="preview-output"><Terminal size={16} aria-label="Output" /><samp>Hello, world!</samp></div>
  </div>;
}

export function LandingPage() {
  const [step, setStep] = useState(0);
  const { hash } = useLocation();
  useLayoutEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [hash]);
  useEffect(() => {
    const update = () => {
      const nodes = Array.from(document.querySelectorAll(".quest-step"));
      setStep(Math.max(0, nodes.filter(node => node.getBoundingClientRect().top < window.innerHeight * 0.66).length - 1));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return <main className="story">
    <section id="welcome" className="story-hero"><div><h1>Learn to code, one challenge at a time.</h1>
      <p>Choose a language, build your skills with short lessons, and put each concept to work in a coding challenge.</p>
      <a className="quest-button" href="#languages">Choose a language <ArrowDown size={18}/></a></div>
      <LanguagePreview />
    </section>
    <section id="how" className="story-how"><h2>How it works</h2><div className="quest-path">{steps.map((item, i) =>
      <article className="quest-step" data-active={step === i} key={item.title}><span><item.icon/></span><div><h3>{item.title}</h3><p>{item.detail}</p></div></article>)}</div></section>
    <section id="languages"><h2>Choose a language</h2><div className="track-grid">{tracks.map(track =>
      <Link className={"track-card " + track.slug} to={"/learn/" + track.slug} key={track.slug}><LanguageEmblem logo={track.logo} slug={track.slug}/><h3>{track.name}</h3><p>{track.description}</p><span className="track-action">Explore {track.name} <ArrowRight size={17}/></span></Link>)}</div></section>
    <Link className="track-action" to="/my-learning">My learning <ArrowRight size={17}/></Link>
  </main>;
}

export function TrackPage({ ready, token, student }: { ready: boolean; token: string | null; student: boolean }) {
  const { slug } = useParams();
  const track = tracks.find(item => item.slug === slug);
  const state = useLearningPath(track ? token : null, student);
  const path = languagePath(state.modules, slug ?? "", state.completed);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [slug]);
  if (!track) return <main className="story"><h1>Language track unavailable</h1><Link to="/#languages">All languages</Link></main>;
  return <main className="story track-page">
    <Link className="back-link" to="/#languages">← All languages</Link>
    <header className="path-hero"><LanguageEmblem logo={track.logo} slug={track.slug}/><div><h1>{track.name} learning path</h1><p>{track.description}</p>
      {state.completed && path.total > 0 && <PathMeter name={track.name} count={path.count} total={path.total}/>}
      {path.next && <Link className="quest-button" to={"/lessons/" + path.next.id}><Play size={16}/> {path.count ? "Continue" : "Start"} · {path.next.title}</Link>}
      {path.finished && <strong className="path-award"><Trophy size={18}/> Track complete</strong>}
      {ready && !token && <Link className="quest-button" to={"/login?returnTo=/learn/" + slug}>Sign in to start learning <ArrowRight size={16}/></Link>}
    </div></header>
    {!ready && <p role="status">Loading…</p>}
    {token && <><LearningFeedback state={state} student={student}/>
    {state.catalog.data && !path.total && <EmptyState>No published lessons yet. Explore another language to keep learning.</EmptyState>}
    {path.chapters.map((module,index) => <section key={module.id} className="path-chapter">
      <span className="chapter-number">Module {index + 1}</span><h2>{module.title}</h2>
      <ol>{module.lessons.map((lesson,i) => {
        const done = state.completed?.has(lesson.id);
        const next = lesson.id === path.next?.id;
        return <li key={lesson.id}><Link className="mission-row" data-state={done ? "done" : next ? "next" : undefined} to={"/lessons/" + lesson.id}>
          <span className="mission-node" aria-hidden="true">{done ? <Check size={18}/> : next ? <Play size={16}/> : i + 1}</span>
          <strong>{lesson.title}</strong>{(done || next) && <small>{done ? "Completed" : "Up next"}</small>}<ArrowRight size={16}/>
        </Link></li>;
      })}</ol></section>)}
    <div className="path-finish">{path.total > 0 && <strong><Flag size={20}/>{path.finished ? "Track complete" : "End of the path"}</strong>}
    <Link className="quest-button" to={"/challenges?language=" + slug}>Practice {track.name} <ArrowRight size={16}/></Link></div></>}
  </main>;
}
