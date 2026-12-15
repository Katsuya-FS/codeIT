import { useState } from "react";

export default function ConceptLab({ number }: { number: number }) {
  const [items, setItems] = useState(["Bella", "Carlos", "Dana"]);
  const [mode, setMode] = useState("Queue");
  const [next, setNext] = useState(0);
  const [instances, setInstances] = useState([3, 3]);
  const [active, select] = useState(0);
  const [status, announce] = useState("");
  const [history, setHistory] = useState<string[][]>([]);
  if (number === 16 || number === 17)
    return (
      <div className="sandbox">
        <h2>Object inspector</h2>
        <p>Choose an item. Change its stock and compare the instances.</p>
        <div className="lab-nodes">
          {instances.map((count, i) => (
            <button key={i} aria-pressed={i === active} onClick={() => select(i)}>
              Item {i + 1} · {count}
            </button>
          ))}
        </div>
        <code>
          item{active + 1}.stock → {instances[active]}
        </code>
        <div className="walk-buttons">
          <button
            className="quiet-btn"
            disabled={instances.length >= 5}
            onClick={() => {
              select(instances.length);
              setInstances([...instances, 3]);
            }}
          >
            New item
          </button>
          {[1, -1].map((d) => (
            <button
              key={d}
              className="quiet-btn"
              disabled={d < 0 ? !instances[active] : instances[active] >= 10}
              onClick={() => setInstances(instances.map((v, i) => (i === active ? v + d : v)))}
            >
              {d > 0 ? "Restock" : "Sell one"}
            </button>
          ))}
          <button
            className="quiet-btn"
            onClick={() => {
              select(0);
              setInstances([3, 3]);
            }}
          >
            Reset
          </button>
        </div>
      </div>
    );
  if (![19, 20, 22].includes(number)) return null;
  function update(rows: string[], message: string) {
    setHistory((h) => [...h.slice(-19), items]);
    setItems(rows);
    announce(message);
  }
  return (
    <div className="sandbox">
      <h2>Try a collection</h2>
      <div className="lab-nodes">
        {["Queue", "Stack", "Linked list"].map((m) => (
          <button
            key={m}
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              announce("");
            }}
          >
            {m}
          </button>
        ))}
      </div>
      <p>
        {mode === "Stack"
          ? "Remove from the rightmost end."
          : mode === "Queue"
            ? "Arrive at the rear. Serve from the front."
            : "Follow next links from the head. Move a node to the front to change the links."}
      </p>
      <div className="lab-nodes">
        {items.map((v, i) => (
          <span key={v}>
            {i > 0 && "→ "}
            {mode === "Linked list" ? (
              <button onClick={() => update([v, ...items.filter((n) => n !== v)], v + " is now the head.")}>{v}</button>
            ) : (
              v
            )}
          </span>
        ))}
        {!items.length && "Empty"}
      </div>
      <code>
        Size {items.length} · Next {items[mode === "Stack" ? items.length - 1 : 0] ?? "—"}
      </code>
      <div className="walk-buttons">
        <button
          className="quiet-btn"
          disabled={items.length >= 8}
          onClick={() => {
            const name = ["Eli", "Francis", "Grace", "Hana"][next] ?? "Guest " + next;
            update([...items, name], "Added " + name);
            setNext(next + 1);
          }}
        >
          Add customer
        </button>
        <button
          className="quiet-btn"
          disabled={!items.length}
          onClick={() => {
            const stack = mode === "Stack";
            update(stack ? items.slice(0, -1) : items.slice(1), "Removed " + items[stack ? items.length - 1 : 0]);
          }}
        >
          Serve next
        </button>
        <button
          className="quiet-btn"
          disabled={!history.length}
          onClick={() => {
            setItems(history.at(-1)!);
            setHistory(history.slice(0, -1));
            announce("Undone");
          }}
        >
          Undo
        </button>
        <button
          className="quiet-btn"
          onClick={() => {
            setItems(["Bella", "Carlos", "Dana"]);
            setHistory([]);
            setNext(0);
            announce("Reset");
          }}
        >
          Reset
        </button>
      </div>
      <p role="status">{status}</p>
    </div>
  );
}
