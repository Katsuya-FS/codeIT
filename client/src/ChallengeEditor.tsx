import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentLess,
  indentMore,
  indentWithTab,
} from "@codemirror/commands";
import {
  bracketMatching,
  continuedIndent,
  foldEffect,
  foldGutter,
  foldKeymap,
  HighlightStyle,
  indentNodeProp,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { gotoLine, openSearchPanel, searchKeymap } from "@codemirror/search";
import { countColumn, EditorState, type Extension } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { use, useEffect, useId, useRef, useState } from "react";
import "./challenge-editor.css";

export type PracticeLanguage = "java" | "python" | "csharp";

const loadLanguage = {
  java: () => import("@codemirror/lang-java").then(({ java }) => java()),
  python: () => import("@codemirror/lang-python").then(({ python }) => python()),
  csharp: () => import("@replit/codemirror-lang-csharp").then(({ csharpLanguage }) => csharpLanguage.configure({
    props: [
      indentNodeProp.add({
        Delim: continuedIndent({ except: /^\s*(?:[})\]]|case\b|default:)/ }),
      }),
    ],
  })),
};
const languageModes = new Map<PracticeLanguage, Promise<Extension>>();

function languageMode(language: PracticeLanguage) {
  let mode = languageModes.get(language);
  if (!mode) {
    mode = loadLanguage[language]();
    languageModes.set(language, mode);
  }
  return mode;
}

const codeColors = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword], color: "var(--editor-keyword)" },
  { tag: [tags.string, tags.regexp, tags.escape], color: "var(--editor-string)" },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: "var(--editor-literal)" },
  { tag: [tags.typeName, tags.className, tags.function(tags.variableName)], color: "var(--editor-type)" },
  { tag: [tags.comment, tags.meta], color: "var(--editor-comment)" },
]);

const editorExtensions = [
  EditorView.lineWrapping,
  EditorState.tabSize.of(4),
  indentUnit.of("    "),
  indentOnInput(),
  lineNumbers(),
  highlightActiveLineGutter(),
  highlightActiveLine(),
  highlightSpecialChars(),
  drawSelection(),
  history(),
  foldGutter(),
  bracketMatching(),
  closeBrackets(),
  syntaxHighlighting(codeColors),
  EditorView.domEventObservers({
    keydown(event, editor) {
      if (event.key === "Escape") editor.setTabFocusMode(2000);
    },
  }),
  keymap.of([
    ...closeBracketsKeymap,
    indentWithTab,
    ...defaultKeymap,
    ...historyKeymap,
    ...searchKeymap,
    ...foldKeymap,
  ]),
];

type Props = {
  challengeId: string;
  language: PracticeLanguage;
  initialCode: string;
  reset: () => void;
  busy: boolean;
  filename: string;
  onChange: (challengeId: string, code: string) => void;
};

export default function ChallengeEditor({ challengeId, language, initialCode, onChange, reset, busy, filename }: Props) {
  const mode = use(languageMode(language));
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const editorId = useId();
  const hintId = useId();
  const [expanded, setExpanded] = useState(false);
  const [position, setPosition] = useState("Ln 1, Col 1");
  const [initialState] = useState(() => EditorState.create({
    doc: initialCode,
    extensions: [
      editorExtensions,
      mode,
      EditorView.contentAttributes.of({
        "aria-label": `${language === "csharp" ? "C#" : language === "python" ? "Python" : "Java"} source code`,
        "aria-describedby": hintId,
        spellcheck: "false",
        autocapitalize: "off",
        autocorrect: "off",
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) onChange(challengeId, update.state.doc.toString());
        if (update.selectionSet || update.docChanged) {
          const { doc, selection } = update.state;
          const line = doc.lineAt(selection.main.head);
          const column = countColumn(doc.sliceString(line.from, selection.main.head), update.state.tabSize);
          setPosition(`Ln ${line.number}, Col ${column + 1}`);
        }
      }),
    ],
  }));

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({ state: initialState, parent: host.current });
    view.current = editor;
    const doc = editor.state.doc;
    const lines = doc.toString().split("\n");
    const count = lines.findIndex(line => !line.trim().startsWith(language === "python" ? "#" : "//"));
    if (count > 5) {
      editor.dispatch({effects:foldEffect.of({from:doc.line(1).to, to:doc.line(count).to})});
    }
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, [initialState, language]);

  function jumpToTask() {
    const editor = view.current;
    if (!editor) return;
    const doc = editor.state.doc;
    const marker = doc.toString().indexOf("TODO:");
    const line = marker < 0 ? doc.line(doc.lines) : doc.lineAt(marker);
    const next = line.number < doc.lines ? doc.line(line.number + 1) : undefined;
    const indent = line.text.match(/^\s*/)?.[0] ?? "";
    let anchor = line.to;
    if (marker >= 0) {
      if (!next || next.text.trimStart().startsWith("}")) {
        // Give a fresh starter an editable line outside the TODO comment.
        editor.dispatch({ changes: { from: line.to, insert: "\n" + indent } });
        anchor += 1 + indent.length;
      } else {
        const condition = line.text.includes("Fix the condition")
          ? doc.sliceString(next.from).match(/^\s*if\b/m) : null;
        anchor = next.from + (condition?.index ?? 0) + (condition?.[0] ?? next.text).search(/\S|$/);
      }
    }
    editor.dispatch({ selection: { anchor }, effects: EditorView.scrollIntoView(anchor, { y: "center" }) });
    editor.focus();
  }
  function runCommand(command: (editor: EditorView) => boolean) {
    const editor = view.current;
    if (!editor) return;
    if (menu.current) menu.current.open = false;
    editor.focus();
    command(editor);
  }

  return (
    <div className={expanded ? "challenge-code-editor expanded" : "challenge-code-editor"}>
      <div className="code-editor-toolbar" role="group" aria-label="Editor controls">
        <strong>{filename}</strong>
        <button type="button" onClick={jumpToTask}>Go to task</button>
        <button type="button" aria-controls={editorId} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Collapse" : "Expand"}
        </button>
        <details ref={menu} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
          onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); } }}>
          <summary>Tools</summary>
          <div>
            <button type="button" onClick={() => runCommand(indentMore)}>Indent</button>
            <button type="button" onClick={() => runCommand(indentLess)}>Outdent</button>
            <button type="button" onClick={() => runCommand(openSearchPanel)}>Find</button>
            <button type="button" onClick={() => runCommand(gotoLine)}>Go to line</button>
            <button type="button" disabled={busy} onClick={() => { menu.current?.querySelector("summary")?.focus(); if (menu.current) menu.current.open = false; reset(); }}>Reset code</button>
          </div>
        </details>
      </div>
      <div className="code-editor-host" ref={host} id={editorId} />
      <div className="code-editor-status">
        <span id={hintId}>Press Esc, then Tab to leave the editor.</span>
        <span>{position}</span>
      </div>
    </div>
  );
}
