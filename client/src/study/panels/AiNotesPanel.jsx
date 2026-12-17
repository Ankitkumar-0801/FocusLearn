import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Loader2,
  Pencil,
  Eye,
  Sparkles,
  Trash2,
} from "lucide-react";

const MODES = [
  { id: "summary", label: "Summary" },
  { id: "detailed", label: "Detailed" },
  { id: "cheatsheet", label: "Cheat Sheet" },
];

// Lightweight inline formatting for **bold** and `code` without extra packages.
function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

function MarkdownPreview({ content }) {
  const lines = content.split("\n");
  return (
    <div className="fls-ai-preview">
      {lines.map((line, i) => {
        if (line.startsWith("### ")) return <h4 key={i}>{renderInline(line.slice(4))}</h4>;
        if (line.startsWith("## ")) return <h3 key={i}>{renderInline(line.slice(3))}</h3>;
        if (line.startsWith("# ")) return <h2 key={i}>{renderInline(line.slice(2))}</h2>;
        if (/^[-*]\s+/.test(line)) {
          return (
            <div key={i} className="fls-ai-bullet">
              <span>•</span>
              <span>{renderInline(line.replace(/^[-*]\s+/, ""))}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(line)) {
          const match = line.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={i} className="fls-ai-bullet">
              <strong>{match[1]}</strong>
              <span>{renderInline(match[2])}</span>
            </div>
          );
        }
        if (!line.trim()) return <div key={i} className="fls-ai-spacer" />;
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export default function AiNotesPanel({ study }) {
  const currentVideoId = study?.activeVideoId || study?.videoId || "";
  const videoTitle = study?.videoTitle || "";
  const storageKey = currentVideoId
    ? `focuslearn-ai-notes:video:${currentVideoId}`
    : `focuslearn-ai-notes:${study?.notesKey || "general"}`;

  const [mode, setMode] = useState("detailed");
  const [extraText, setExtraText] = useState("");
  const [notes, setNotes] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);
  const [showInput, setShowInput] = useState(false);

  // Load saved AI notes whenever the active video changes.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey) || "";
      setNotes(saved);
      setEditing(false);
      setError("");
      setStatus("");
    } catch {
      setNotes("");
    }
  }, [storageKey]);

  // Persist edits automatically.
  useEffect(() => {
    try {
      if (notes) localStorage.setItem(storageKey, notes);
      else localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors in private mode.
    }
  }, [notes, storageKey]);

  async function handleGenerate() {
    setError("");
    setStatus("");
    setLoading(true);

    try {
      const response = await fetch("/api/ai-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId: currentVideoId,
          videoTitle,
          mode,
          extraText,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not generate AI notes.");
        if (!extraText.trim()) setShowInput(true);
        return;
      }

      setNotes(data.notes);
      setEditing(false);
      setStatus(
        data.usedTranscript
          ? "Generated from YouTube transcript."
          : data.warning || "Generated from your pasted input.",
      );
    } catch {
      setError(
        "Cannot reach the server. Make sure `npm run dev` is running in server/.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!notes) return;
    try {
      await navigator.clipboard.writeText(notes);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Could not copy notes to clipboard.");
    }
  }

  function handleDownload() {
    if (!notes) return;
    const blob = new Blob([notes], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = (videoTitle || currentVideoId || "focuslearn-notes")
      .replace(/[^a-z0-9-_]+/gi, "-")
      .toLowerCase();
    link.href = url;
    link.download = `${safeName}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fls-ai-notes">
      <div className="fls-ai-toolbar">
        <div className="fls-row">
          <select
            className="fls-input"
            aria-label="Note style"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            disabled={loading}
          >
            {MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="fls-button"
            onClick={() => setShowInput((v) => !v)}
          >
            {showInput ? "Hide Context" : "Add Context"}
          </button>
        </div>

        <button
          type="button"
          className="fls-button primary"
          onClick={handleGenerate}
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 size={14} className="fls-spin" /> Generating...
            </>
          ) : (
            <>
              <Sparkles size={14} /> Generate Notes
            </>
          )}
        </button>
      </div>

      {showInput && (
        <textarea
          className="fls-input fls-ai-context"
          rows={3}
          placeholder="Optional: paste a transcript, rough notes, or a topic (used if captions aren't available)..."
          value={extraText}
          onChange={(e) => setExtraText(e.target.value)}
        />
      )}

      {error && <p className="fls-error">{error}</p>}
      {status && !error && <p className="fls-note">{status}</p>}

      {notes ? (
        <>
          <div className="fls-ai-actions">
            <span className="fls-note grow">
              {videoTitle || (currentVideoId ? `Video: ${currentVideoId}` : "Saved notes")}
            </span>

            <button
              type="button"
              className="fls-button fls-icon-btn"
              title={editing ? "Preview notes" : "Edit notes"}
              aria-label={editing ? "Preview notes" : "Edit notes"}
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? <Eye size={14} /> : <Pencil size={14} />}
            </button>

            <button
              type="button"
              className="fls-button fls-icon-btn"
              title="Copy Markdown"
              aria-label="Copy Markdown"
              onClick={handleCopy}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>

            <button
              type="button"
              className="fls-button fls-icon-btn"
              title="Download .md"
              aria-label="Download Markdown"
              onClick={handleDownload}
            >
              <Download size={14} />
            </button>

            <button
              type="button"
              className="fls-button danger fls-icon-btn"
              title="Clear notes"
              aria-label="Clear notes"
              onClick={() => {
                setNotes("");
                setStatus("");
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>

          {editing ? (
            <textarea
              className="fls-input fls-ai-editor"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              aria-label="Edit AI notes"
            />
          ) : (
            <div className="fls-ai-body">
              <MarkdownPreview content={notes} />
            </div>
          )}
        </>
      ) : (
        <div className="fls-empty fls-placeholder fls-ai-empty">
          <Sparkles size={28} />
          <strong>AI Notes</strong>
          <p className="fls-note">
            {currentVideoId
              ? "Click Generate Notes to turn this lesson into structured notes."
              : "Load a YouTube video or click Add Context to paste text."}
          </p>
        </div>
      )}
    </div>
  );
}