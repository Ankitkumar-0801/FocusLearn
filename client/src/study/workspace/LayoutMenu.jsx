import { useState } from "react";
import { SlidersHorizontal, Trash2 } from "lucide-react";
import { findGroupOf } from "./layoutModel.js";

export default function LayoutMenu({ panels, layout, actions }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  function save(event) {
    event.preventDefault();
    const title = name.trim() || `My layout ${layout.saved.length + 1}`;
    actions.saveLayout(title);
    setName("");
    setMessage(`Saved "${title}".`);
  }

  return (
    <div className="fls-menu" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" className="fls-button" aria-expanded={open} onClick={() => { setOpen(!open); setMessage(""); }}>
        <SlidersHorizontal size={14} /> Customize
      </button>
      {open && (
        <>
          <div className="fls-backdrop" onClick={() => setOpen(false)} />
          <div className="fls-popover">
            <h3>Panels</h3>
            {Object.entries(panels).map(([id, panel]) => {
              const shown = Boolean(findGroupOf(layout.tree, id));
              return (
                <label key={id} className="fls-check">
                  <input type="checkbox" checked={shown} onChange={() => (shown ? actions.hide([id]) : actions.show(id))} />
                  {panel.title}
                </label>
              );
            })}
            <h3>Saved layouts</h3>
            <form onSubmit={save} className="fls-row">
              <input className="fls-input" placeholder="Layout name" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
              <button type="submit" className="fls-button primary">Save</button>
            </form>
            {message && <small className="fls-note">{message}</small>}
            {layout.saved.map((item) => (
              <div className="fls-row" key={item.name}>
                <button type="button" className="fls-button grow" onClick={() => { actions.restoreLayout(item.name); setMessage(`Restored "${item.name}".`); }}>{item.name}</button>
                <button type="button" className="fls-button" aria-label={`Delete ${item.name}`} onClick={() => actions.deleteLayout(item.name)}><Trash2 size={13} /></button>
              </div>
            ))}
            <h3>Reset</h3>
            <button type="button" className="fls-button" onClick={actions.restoreDefault}>Restore default layout</button>
            <button type="button" className="fls-button danger" onClick={() => { actions.resetEverything(); setMessage("Layouts reset. Your notes and progress are unchanged."); }}>Reset all layouts</button>
          </div>
        </>
      )}
    </div>
  );
}
