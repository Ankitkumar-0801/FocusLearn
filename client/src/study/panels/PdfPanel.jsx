import { useEffect, useRef, useState } from "react";
import {
  FileText,
  FolderOpen,
  Link2,
  Plus,
  Trash2,
  X,
} from "lucide-react";

const DB_NAME = "focuslearn-pdfs";
const STORE_NAME = "files";
const STATE_KEY = "focuslearn-pdf-state";

function openPdfDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function listSavedPdfs() {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const items = (req.result || []).sort((a, b) => b.addedAt - a.addedAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

async function savePdfToDb(file) {
  const db = await openPdfDb();
  const record = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    size: file.size,
    addedAt: Date.now(),
    blob: file,
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

async function deletePdfFromDb(id) {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function PdfPanel() {
  const fileInputRef = useRef(null);
  const [savedPdfs, setSavedPdfs] = useState([]);
  const [activeId, setActiveId] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STATE_KEY))?.activeId || "";
    } catch {
      return "";
    }
  });
  const [remoteUrl, setRemoteUrl] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STATE_KEY))?.remoteUrl || "";
    } catch {
      return "";
    }
  });
  const [urlDraft, setUrlDraft] = useState("");
  const [blobUrl, setBlobUrl] = useState("");
  const [showLibrary, setShowLibrary] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    listSavedPdfs()
      .then(setSavedPdfs)
      .catch(() => setError("Could not access local PDF storage."));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify({ activeId, remoteUrl }));
    } catch {
      // Ignore storage errors in private mode.
    }
  }, [activeId, remoteUrl]);

  useEffect(() => {
    if (!activeId) {
      setBlobUrl("");
      return;
    }
    const match = savedPdfs.find((item) => item.id === activeId);
    if (!match?.blob) {
      setBlobUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(match.blob);
    setBlobUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [activeId, savedPdfs]);

  async function handleFiles(fileList) {
    setError("");
    const pdfs = Array.from(fileList || []).filter(
      (file) =>
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf"),
    );

    if (pdfs.length === 0) {
      setError("Please select a valid .pdf file.");
      return;
    }

    try {
      let lastSaved = null;
      for (const file of pdfs) {
        lastSaved = await savePdfToDb(file);
      }
      const updated = await listSavedPdfs();
      setSavedPdfs(updated);
      if (lastSaved) {
        setRemoteUrl("");
        setActiveId(lastSaved.id);
        setShowLibrary(false);
      }
    } catch {
      setError("Could not save PDF locally.");
    }
  }

  function handleLoadUrl(event) {
    event.preventDefault();
    setError("");
    const trimmed = urlDraft.trim();
    if (!trimmed) return;

    try {
      const parsed = new URL(
        /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
      );
      setActiveId("");
      setRemoteUrl(parsed.toString());
      setShowLibrary(false);
    } catch {
      setError("Please enter a valid PDF URL.");
    }
  }

  async function handleDelete(id) {
    try {
      await deletePdfFromDb(id);
      const updated = await listSavedPdfs();
      setSavedPdfs(updated);
      if (activeId === id) {
        setActiveId(updated[0]?.id || "");
      }
    } catch {
      setError("Could not delete PDF.");
    }
  }

  const activeRecord = savedPdfs.find((item) => item.id === activeId);
  const baseUrl = blobUrl || remoteUrl;

  return (
    <div
      className={`fls-pdf ${dragOver ? "is-dragover" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div className="fls-pdf-main">
        {error && (
          <div className="fls-pdf-error">
            <span className="fls-error">{error}</span>
            <button
              type="button"
              className="ws-icon"
              aria-label="Dismiss error"
              onClick={() => setError("")}
            >
              <X size={14} />
            </button>
          </div>
        )}

        {baseUrl ? (
          <iframe
            key={activeId || remoteUrl}
            src={baseUrl}
            title={activeRecord?.name || "PDF Reader"}
            className="fls-pdf-frame"
          />
        ) : (
          <div className="fls-empty fls-placeholder fls-pdf-empty">
            <FileText size={28} />
            <strong>Open a PDF to study</strong>
            <p className="fls-note">
              Drag & drop a PDF here, click + on the right, or load a URL.
            </p>
            <form className="fls-row fls-pdf-urlbar" onSubmit={handleLoadUrl}>
              <input
                type="url"
                className="fls-input grow"
                placeholder="Paste a direct PDF URL..."
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
              />
              <button type="submit" className="fls-button">
                <Link2 size={14} /> Load
              </button>
            </form>
          </div>
        )}

        {showLibrary && (
          <div className="fls-pdf-drawer">
            <div className="fls-pdf-drawer-head">
              <strong>Saved PDFs ({savedPdfs.length})</strong>
              <button
                type="button"
                className="ws-icon"
                aria-label="Close library"
                onClick={() => setShowLibrary(false)}
              >
                <X size={14} />
              </button>
            </div>

            <form className="fls-row" onSubmit={handleLoadUrl}>
              <input
                type="url"
                className="fls-input grow"
                placeholder="Paste a direct PDF URL..."
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
              />
              <button type="submit" className="fls-button">
                <Link2 size={14} />
              </button>
            </form>

            {savedPdfs.length > 0 ? (
              <ul className="fls-pdf-list">
                {savedPdfs.map((item) => (
                  <li
                    key={item.id}
                    className={item.id === activeId ? "active" : ""}
                  >
                    <button
                      type="button"
                      className="fls-pdf-item"
                      onClick={() => {
                        setRemoteUrl("");
                        setActiveId(item.id);
                        setShowLibrary(false);
                      }}
                    >
                      <FileText size={14} />
                      <span className="grow">{item.name}</span>
                      <small>{formatBytes(item.size)}</small>
                    </button>
                    <button
                      type="button"
                      className="fls-button danger"
                      aria-label={`Delete ${item.name}`}
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="fls-note">No saved PDFs yet.</p>
            )}
          </div>
        )}
      </div>

      <div className="fls-pdf-rail" aria-label="PDF actions">
        <button
          type="button"
          className="fls-button primary fls-pdf-rail-btn"
          title="Open PDF"
          aria-label="Open PDF"
          onClick={() => fileInputRef.current?.click()}
        >
          <Plus size={16} />
        </button>

        <button
          type="button"
          className={`fls-button fls-pdf-rail-btn ${showLibrary ? "is-active" : ""}`}
          title={`Library (${savedPdfs.length})`}
          aria-label="PDF Library"
          onClick={() => setShowLibrary((v) => !v)}
        >
          <FolderOpen size={16} />
        </button>
      </div>
    </div>
  );
}