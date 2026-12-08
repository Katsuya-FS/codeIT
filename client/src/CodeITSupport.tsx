import { MessageSquare, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { apiFetch } from "./api";
import { ConversationComposer, ConversationThread, type ChatSource, type ConversationMessage } from "./Conversation";

const suggestions: Record<string, readonly string[]> = {
  Student: ["How do I join a classroom?", "How do I earn points?"],
  Teacher: ["How do I create a quiz?", "How do I submit a PDF lesson?"],
  Admin: ["How do I review Teacher requests?", "How do I manage Student accounts?"],
  "Super Admin": ["How do I review a submitted lesson?", "How do I publish curriculum?"],
};

type SupportReply = { answer?: string; sources?: ChatSource[]; role?: string; message?: string };

export default function CodeITSupport({ token, role }: { token: string | null; role: string }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<{ id: number; prompt: string }>();
  const [confirmedRole, setConfirmedRole] = useState(role);
  const dialog = useRef<HTMLDialogElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const inFlight = useRef<AbortController | null>(null);
  const topicIds = useRef<string[]>([]);
  const nextId = useRef(0);
  const dialogId = useId();
  const titleId = useId();

  useEffect(() => {
    const panel = dialog.current;
    if (open && panel && !panel.open) panel.showModal();
  }, [open]);
  useEffect(() => () => inFlight.current?.abort(), []);

  function close() {
    dialog.current?.close();
    setOpen(false);
    launcher.current?.focus();
  }

  async function ask(prompt: string, retryId?: number) {
    if (!token || !prompt.trim() || inFlight.current) return;
    const request = new AbortController();
    inFlight.current = request;
    const userMessage: ConversationMessage = { id: ++nextId.current, speaker: "you", text: prompt };
    setMessages(current => retryId
      ? current.filter(message => message.id !== retryId)
      : [...current, userMessage]);
    setQuestion("");
    setRetry(undefined);
    setBusy(true);
    try {
      const response = await apiFetch("/support/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt.trim(), topicIds: topicIds.current }),
        signal: request.signal,
      });
      const payload = await response.json().catch(() => ({})) as SupportReply;
      if (request.signal.aborted) return;
      if (!response.ok || !payload.answer || !payload.role) {
        throw new Error(payload.message || "CodeIT Support is temporarily unavailable. Please try again.");
      }
      const roleChanged = payload.role !== confirmedRole;
      if (roleChanged) setConfirmedRole(payload.role);
      const sources = payload.sources ?? [];
      topicIds.current = sources.map(source => source.id);
      const reply: ConversationMessage = {
        id: ++nextId.current, speaker: "assistant", text: payload.answer, sources,
      };
      setMessages(current => roleChanged ? [userMessage, reply] : [...current, reply]);
    } catch (error) {
      if (request.signal.aborted) return;
      const id = ++nextId.current;
      setRetry({ id, prompt });
      setMessages(current => [...current, {
        id, speaker: "assistant", failed: true,
        text: error instanceof Error ? error.message : "CodeIT Support is temporarily unavailable.",
      }]);
    } finally {
      if (inFlight.current === request) {
        inFlight.current = null;
        if (!request.signal.aborted) setBusy(false);
      }
    }
  }

  return (
    <aside className="support-launcher">
      <button type="button" ref={launcher} className="conversation-launch-button" onClick={() => setOpen(true)}
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? dialogId : undefined}>
        <MessageSquare size={17} aria-hidden="true" /> Support
      </button>
      {open && (
        <dialog className="conversation-panel support-dialog" ref={dialog} id={dialogId} aria-labelledby={titleId}
          onCancel={(event) => { event.preventDefault(); close(); }}>
          <header className="conversation-header">
            <div>
              <h2 id={titleId}>CodeIT Support</h2>
              <p>Help with CodeIT features available to your account.</p>
            </div>
            <button type="button" className="conversation-close" aria-label="Close Support" onClick={close}>
              <X size={19} aria-hidden="true" />
            </button>
          </header>
          <ConversationThread title="CodeIT Support" messages={messages} pending={busy ? "Looking up CodeIT help…" : undefined}
            onFollowSource={close}
            retry={retry ? { id: retry.id, run: () => void ask(retry.prompt, retry.id) } : undefined}
            empty={<div className="conversation-empty">
              <p>What would you like to do in CodeIT?</p>
              <div className="conversation-suggestions">
                {(suggestions[confirmedRole] ?? ["How do I sign in?", "How do I change the appearance?"]).map(prompt => (
                  <button key={prompt} type="button" onClick={() => void ask(prompt)} disabled={!token || busy}>{prompt}</button>
                ))}
              </div>
            </div>}
          />
          <ConversationComposer label="Your question" value={question} placeholder="Ask about CodeIT"
            pending={busy || !token} onChange={setQuestion} onSend={() => void ask(question)} />
        </dialog>
      )}
    </aside>
  );
}
