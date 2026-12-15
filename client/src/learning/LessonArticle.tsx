import { useEffect, useState, type ReactNode } from "react";
import { classHighlighter, highlightCode } from "@lezer/highlight";
import { Check, CodeXml, Copy } from "lucide-react";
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

async function parse(language: string, code: string) {
  const mode =
    language === "java"
      ? (await import("@codemirror/lang-java")).javaLanguage
      : language === "python"
        ? (await import("@codemirror/lang-python")).pythonLanguage
        : (await import("@replit/codemirror-lang-csharp")).csharpLanguage;
  const tokens: ReactNode[][] = [[]];
  highlightCode(
    code,
    mode.parser.parse(code),
    classHighlighter,
    (value, classes) => {
      tokens.at(-1)!.push(
        classes ? (
          <span className={classes} key={tokens.at(-1)!.length}>
            {value}
          </span>
        ) : (
          value
        ),
      );
    },
    () => tokens.push([]),
  );
  return tokens;
}

export function Program({
  language,
  code,
  input,
  output,
}: {
  language: string;
  code: string;
  input?: string;
  output: string;
}) {
  const tokens = useHighlight(language, code);
  const [status, setStatus] = useState("Copy");

  useEffect(() => {
    if (status === "Copy") return;
    const timeout = setTimeout(() => setStatus("Copy"), 2300);
    return () => clearTimeout(timeout);
  }, [status]);
  const file = language === "java" ? "Main.java" : language === "python" ? "main.py" : "Program.cs";
  return (
    <div className="guide-code">
      <div>
        <CodeXml size={17} />
        {file}
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setStatus("Copied");
            } catch {
              setStatus("Select code to copy");
            }
          }}
        >
          {status === "Copied" ? <Check size={15} /> : <Copy size={15} />}
          <span aria-live="polite">{status}</span>
        </button>
      </div>
      <pre tabIndex={0} aria-label={file + " source"}>
        <code>
          {tokens?.map((row, i) => (
            <span key={i}>
              {row}
              {"\n"}
            </span>
          )) ?? code}
        </code>
      </pre>
      <div className="guide-io">
        {input && (
          <section>
            <span>Example input</span>
            <pre>{input}</pre>
          </section>
        )}
        <section>
          <span>Expected output</span>
          <pre>{output}</pre>
        </section>
      </div>
    </div>
  );
}

export function useHighlight(language: string, code: string) {
  const [tokens, setTokens] = useState<ReactNode[][]>();
  useEffect(() => {
    let active = true;
    void parse(language, code)
      .then((result) => {
        if (active) setTokens(result);
      })
      .catch(() => {
        // Plain code stays readable if the optional parser cannot load.
      });
    return () => {
      active = false;
    };
  }, [language, code]);
  return tokens;
}
