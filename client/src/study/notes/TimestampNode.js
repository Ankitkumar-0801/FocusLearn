import { Node, mergeAttributes } from "@tiptap/react";

export function formatTime(total) {
  const seconds = Math.max(0, Math.floor(Number(total) || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

// A small clickable chip inside a note. It remembers a moment in a lesson.
const Timestamp = Node.create({
  name: "timestamp",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    const number = (name, fallback) => ({
      default: fallback,
      parseHTML: (el) => {
        const value = el.getAttribute(name);
        return value === null || value === "" ? fallback : Number(value);
      },
      renderHTML: (attrs) => {
        const key = name.replace("data-", "");
        return attrs[key] === null ? {} : { [name]: attrs[key] };
      },
    });
    return { seconds: number("data-seconds", 0), index: number("data-index", null) };
  },

  parseHTML() {
    return [{ tag: "span[data-timestamp]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-timestamp": "",
        class: "note-time",
        title: "Jump to this moment in the video",
      }),
      `▶ ${formatTime(node.attrs.seconds)}`,
    ];
  },

  renderText({ node }) {
    return `[${formatTime(node.attrs.seconds)}]`;
  },
});

export default Timestamp;
