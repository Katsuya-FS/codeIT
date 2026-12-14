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
  onChange: (challengeId: string, code: string) => void;
};

export default function ChallengeEditor({ challengeId, language, initialCode, onChange }: Props) {
  const mode = use(languageMode(language));
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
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
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, [initialState]);

  function jumpToTask() {
    const editor = view.current;
    if (!editor) return;
    const doc = editor.state.doc;
    const marker = doc.toString().indexOf("TODO:");
    const line = marker < 0 ? doc.line(doc.lines) : doc.lineAt(marker);
    editor.dispatch({ selection: { anchor: line.to }, effects: EditorView.scrollIntoView(line.to, { y: "center" }) });
    editor.focus();
  }
  function runCommand(command: (editor: EditorView) => boolean) {
    const editor = view.current;
    if (!editor) return;
    editor.focus();
    command(editor);
  }

  return (
    <div className={expanded ? "challenge-code-editor expanded" : "challenge-code-editor"}>
      <div className="code-editor-toolbar" role="group" aria-label="Editor controls">
        <button type="button" onClick={jumpToTask}>Go to task</button>
        <button type="button" onClick={() => runCommand(indentMore)}>Indent</button>
        <button type="button" onClick={() => runCommand(indentLess)}>Outdent</button>
        <button type="button" onClick={() => runCommand(openSearchPanel)}>Find</button>
        <button type="button" onClick={() => runCommand(gotoLine)}>Go to line</button>
        <button type="button" aria-controls={editorId} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Collapse editor" : "Expand editor"}
        </button>
      </div>
      <div className="code-editor-host" ref={host} id={editorId} />
      <div className="code-editor-status">
        <span id={hintId}>Press Esc, then Tab to leave the editor.</span>
        <span>{position}</span>
      </div>
    </div>
  );
}
