import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "focuslearn-notes-v2";
const OLD_KEY = "focuslearn-notes-by-media"; // plain-text notes from the earlier version
const LEGACY_KEY = "focuslearn-study-notes";

const makeId = () =>
  globalThis.crypto?.randomUUID?.() || `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const escapeHtml = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Old notes were plain text. Turn them into paragraphs so nothing is lost.
const textToHtml = (text) =>
  text
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");

const newNote = (title) => ({ id: makeId(), title, html: "", updatedAt: Date.now() });

function load(firstKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") return saved;
  } catch {
    console.error("Could not read saved notes.");
  }

  const store = {};
  const addOld = (key, text) => {
    if (typeof text !== "string" || !text.trim()) return;
    const note = { ...newNote("My notes"), html: textToHtml(text) };
    store[key] = { activeId: note.id, notes: [note] };
  };
  try {
    const old = JSON.parse(localStorage.getItem(OLD_KEY)) || {};
    Object.entries(old).forEach(([key, text]) => addOld(key, text));
  } catch {
    // Nothing to move.
  }
  if (!Object.keys(store).length) addOld(firstKey, localStorage.getItem(LEGACY_KEY));
  return store;
}

function write(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

// Multiple notes for each course, saved automatically.
export default function useNotes(courseKey) {
  const [store, setStore] = useState(() => load(courseKey));
  const [status, setStatus] = useState("saved"); // saved | saving | error
  const storeRef = useRef(store);
  storeRef.current = store;
  const mounted = useRef(false);

  // Every course always has at least one note.
  useEffect(() => {
    setStore((previous) => {
      if (previous[courseKey]?.notes?.length) return previous;
      const note = newNote("Note 1");
      return { ...previous, [courseKey]: { activeId: note.id, notes: [note] } };
    });
  }, [courseKey]);

  // Wait for a pause in typing, then save.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return undefined;
    }
    setStatus("saving");
    const timer = setTimeout(() => setStatus(write(store) ? "saved" : "error"), 500);
    return () => clearTimeout(timer);
  }, [store]);

  // Never lose the last few keystrokes when the tab closes or the page changes.
  useEffect(() => {
    const flush = () => write(storeRef.current);
    const onHide = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      flush();
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  const course = store[courseKey];
  const notes = course?.notes || [];
  const activeNote = notes.find((note) => note.id === course?.activeId) || notes[0];

  function change(fn) {
    setStore((previous) => {
      const current = previous[courseKey] || { activeId: null, notes: [] };
      return { ...previous, [courseKey]: fn(current) };
    });
  }

  const patchNote = (id, patch) =>
    change((current) => ({
      ...current,
      notes: current.notes.map((note) =>
        note.id === id ? { ...note, ...patch, updatedAt: Date.now() } : note,
      ),
    }));

  return {
    notes,
    activeNote,
    status,
    select: (id) => change((current) => ({ ...current, activeId: id })),
    add: () =>
      change((current) => {
        const note = newNote(`Note ${current.notes.length + 1}`);
        return { activeId: note.id, notes: [...current.notes, note] };
      }),
    rename: (id, title) => patchNote(id, { title }),
    setContent: (id, html) => patchNote(id, { html }),
    remove: (id) =>
      change((current) => {
        const left = current.notes.filter((note) => note.id !== id);
        if (!left.length) {
          const note = newNote("Note 1");
          return { activeId: note.id, notes: [note] };
        }
        const stillActive = left.some((note) => note.id === current.activeId);
        return { activeId: stillActive ? current.activeId : left[0].id, notes: left };
      }),
  };
}
