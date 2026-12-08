import { ArrowRight } from "lucide-react";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import "./conversation.css";

export type ChatSource = { id: string; title: string; url: string };
export type ConversationMessage = {
  id: number;
  speaker: "you" | "assistant";
  text: string;
  sources?: ChatSource[];
  detail?: ReactNode;
  failed?: boolean;
};

export function ConversationThread({ title, messages, empty, pending, retry, onFollowSource }: {
  title: string;
  messages: ConversationMessage[];
  empty: ReactNode;
  pending?: string;
  retry?: { id: number; run: () => void };
  onFollowSource?: () => void;
}) {
  const pane = useRef<HTMLDivElement>(null);
  const latestMessage = useRef<HTMLElement>(null);
  const follow = useRef(true);
  const wasPending = useRef(false);
  const newest = messages.at(-1);
  useLayoutEffect(() => {
    const element = pane.current;
    const started = Boolean(pending) && !wasPending.current;
    wasPending.current = Boolean(pending);
    if (element && (follow.current || started || newest?.speaker === "you")) {
      const latest = latestMessage.current;
      if (!pending && newest?.detail && latest && latest.offsetHeight > element.clientHeight) {
        element.scrollTop += latest.getBoundingClientRect().top - element.getBoundingClientRect().top - 12;
      } else {
        element.scrollTop = element.scrollHeight;
      }
      follow.current = true;
    }
  }, [newest, pending]);

  return (
    <div
      className="conversation-thread"
      ref={pane}
      role="log"
      aria-label={`${title} conversation`}
      aria-relevant="additions text"
      tabIndex={0}
      onScroll={(event) => {
        const target = event.currentTarget;
        follow.current = target.scrollHeight - target.scrollTop - target.clientHeight < 64;
      }}
    >
      {!messages.length && empty}
      {messages.map((message) => (
        <article key={message.id} ref={message === newest ? latestMessage : undefined}
          className={`conversation-message conversation-${message.speaker}`}>
          <span className="conversation-author">{message.speaker === "you" ? "You" : title}</span>
          <div className={`conversation-bubble${message.failed ? " conversation-error" : ""}`}>
            <p>{message.text}</p>
            {message.detail}
            {message.sources?.length ? (
              <ul className="conversation-sources" aria-label="Related CodeIT pages">
                {message.sources.map(source => (
                  <li key={source.id}><Link to={source.url} onClick={onFollowSource}>{source.title}<ArrowRight size={13} aria-hidden="true" /></Link></li>
                ))}
              </ul>
            ) : null}
            {message.failed && retry?.id === message.id && !pending && (
              <button type="button" className="conversation-secondary" onClick={retry.run}>Retry</button>
            )}
          </div>
        </article>
      ))}
      {pending && <p className="conversation-progress">{pending}</p>}
    </div>
  );
}

export function ConversationComposer({ label, value, placeholder, pending, onChange, onSend, action }: {
  label: string;
  value: string;
  placeholder: string;
  pending: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  action?: ReactNode;
}) {
  const inputId = useId();
  return (
    <form className="conversation-composer" onSubmit={(event) => {
      event.preventDefault();
      if (value.trim() && !pending) onSend();
    }}>
      <label htmlFor={inputId}>{label}</label>
      <textarea
        id={inputId}
        rows={2}
        maxLength={1000}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <div className="conversation-actions">
        {action}
        <button type="submit" className="conversation-send" disabled={pending || !value.trim()}>
          Send <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
