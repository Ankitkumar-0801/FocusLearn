import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import useNotes from "../notes/useNotes.js";
import NoteEditor from "../notes/NoteEditor.jsx";

const STATUS = { saved: "All changes saved", saving: "Saving...", error: "Could not save: browser storage is full" };

export default function NotesPanel({ study }) {
  const store = useNotes(study.notesKey);
  const { notes, activeNote } = store;
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");

  if (!activeNote) return null;

  function addTimestamp() {
    const moment = study.getMoment();
    setMessage(moment ? "" : "Load a video first, then pin a moment.");
    return moment;
  }

  function openTimestamp(moment) {
    setMessage(study.jumpToMoment(moment) ? "" : "Load this course's video to jump to a moment.");
  }

  return (
    <div className="fls-notes">
      <div className="note-list">
        <div className="note-tabs" role="tablist" aria-label="Notes in this course">
          {notes.map((note) => (
            <button type="button" role="tab" key={note.id} aria-selected={note.id === activeNote.id}
              className={note.id === activeNote.id ? "active" : ""}
              onClick={() => { store.select(note.id); setConfirming(false); }}>
              {note.title.trim() || "Untitled"}
            </button>
          ))}
        </div>
        <button type="button" className="fls-button" title="Add a new note" onClick={() => { store.add(); setConfirming(false); }}>
          <Plus size={14} /> New
        </button>
      </div>

      <input className="fls-input note-title" aria-label="Note title" placeholder="Note title" maxLength={60}
        value={activeNote.title} onChange={(event) => store.rename(activeNote.id, event.target.value)} />

      <NoteEditor key={`${study.notesKey}:${activeNote.id}`} html={activeNote.html}
        onChange={(html) => store.setContent(activeNote.id, html)}
        onAddTimestamp={addTimestamp} onOpenTimestamp={openTimestamp} />

      <div className="note-footer">
        <small className={`fls-note status-${store.status}`} role="status">{message || STATUS[store.status]}</small>
        {confirming ? (
          <span className="fls-row">
            <small className="fls-note">Delete this note?</small>
            <button type="button" className="fls-button danger" onClick={() => { store.remove(activeNote.id); setConfirming(false); }}>Delete</button>
            <button type="button" className="fls-button" onClick={() => setConfirming(false)}>Cancel</button>
          </span>
        ) : (
          <button type="button" className="fls-button" onClick={() => setConfirming(true)}><Trash2 size={13} /> Delete</button>
        )}
      </div>
    </div>
  );
}
