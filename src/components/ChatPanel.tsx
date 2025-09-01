import type { ChatMessage } from "../hooks/useRealtimeSession";
import { useEffect, useMemo, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function ChatPanel({ messages }: { messages: ChatMessage[] }) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const items = useMemo(() => {
    // Hide empty messages and sort by numeric id ascending
    return messages
      .filter((m) => m.content.trim().length > 0)
      .slice()
      .sort((a, b) => Number(a.id) - Number(b.id));
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [items.length]);

  return (
    <section className="panel">
      <div className="header">
        <span className="header-icon">💬</span>
        <span className="header-title">Chat</span>
      </div>
      <div className="chat-window" role="log" aria-live="polite">
        {items.map((m) => (
          <div key={m.id} className={`message ${m.role}`}>
            <div className="avatar" aria-hidden>{m.role === "assistant" ? "🤖" : "🧑"}</div>
            <div className="bubble">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content || "\u00A0"}</ReactMarkdown>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </section>
  );
}

export default ChatPanel;
