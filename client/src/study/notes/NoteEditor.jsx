import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold, Clock, Heading2, Heading3, Italic, List, ListOrdered, Quote, Redo2, Strikethrough, Undo2,
} from "lucide-react";
import Timestamp from "./TimestampNode.js";
import "./notes.css";

function ToolButton({ label, active, onClick, children }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active}
      className={`note-tool ${active ? "on" : ""}`}
      onMouseDown={(event) => event.preventDefault()} // keep the cursor in the note
      onClick={onClick}>
      {children}
    </button>
  );
}

// Mounted once per note (see the key in NotesPanel), so switching notes never mixes content.
export default function NoteEditor({ html, onChange, onAddTimestamp, onOpenTimestamp }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      Placeholder.configure({ placeholder: "Write your notes here. Use the clock button to pin the current moment of the video." }),
      Timestamp,
    ],
    content: html,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { "aria-label": "Note text", class: "note-body" } },
    onUpdate: ({ editor: current }) => onChange(current.isEmpty ? "" : current.getHTML()),
  });

  if (!editor) return null;
  const chain = () => editor.chain().focus();

  return (
    <div className="note-editor">
      <div className="note-toolbar" role="toolbar" aria-label="Formatting">
        <ToolButton label="Bold" active={editor.isActive("bold")} onClick={() => chain().toggleBold().run()}><Bold size={14} /></ToolButton>
        <ToolButton label="Italic" active={editor.isActive("italic")} onClick={() => chain().toggleItalic().run()}><Italic size={14} /></ToolButton>
        <ToolButton label="Strikethrough" active={editor.isActive("strike")} onClick={() => chain().toggleStrike().run()}><Strikethrough size={14} /></ToolButton>
        <span className="note-sep" />
        <ToolButton label="Heading" active={editor.isActive("heading", { level: 2 })} onClick={() => chain().toggleHeading({ level: 2 }).run()}><Heading2 size={15} /></ToolButton>
        <ToolButton label="Sub-heading" active={editor.isActive("heading", { level: 3 })} onClick={() => chain().toggleHeading({ level: 3 }).run()}><Heading3 size={15} /></ToolButton>
        <ToolButton label="Bullet list" active={editor.isActive("bulletList")} onClick={() => chain().toggleBulletList().run()}><List size={15} /></ToolButton>
        <ToolButton label="Numbered list" active={editor.isActive("orderedList")} onClick={() => chain().toggleOrderedList().run()}><ListOrdered size={15} /></ToolButton>
        <ToolButton label="Quote" active={editor.isActive("blockquote")} onClick={() => chain().toggleBlockquote().run()}><Quote size={14} /></ToolButton>
        <span className="note-sep" />
        <ToolButton label="Undo" onClick={() => chain().undo().run()}><Undo2 size={14} /></ToolButton>
        <ToolButton label="Redo" onClick={() => chain().redo().run()}><Redo2 size={14} /></ToolButton>
        <span className="note-sep" />
        <button type="button" className="note-stamp" title="Insert the current video time" onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const moment = onAddTimestamp();
            if (!moment) return;
            chain().insertContent([{ type: "timestamp", attrs: { seconds: moment.time, index: moment.index } }, { type: "text", text: " " }]).run();
          }}>
          <Clock size={14} /> Timestamp
        </button>
      </div>
      <div className="note-scroll" onClick={(event) => {
        const chip = event.target.closest?.("[data-timestamp]");
        if (!chip) return;
        const index = chip.getAttribute("data-index");
        onOpenTimestamp({ time: Number(chip.getAttribute("data-seconds")) || 0, index: index === null ? null : Number(index) });
      }}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
