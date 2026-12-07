import { useEffect, useRef, useState } from "react";
import { EyeOff, GripVertical, Maximize2, Minimize2, Minus, Expand, Shrink, Square } from "lucide-react";
import { HEADER, computeLayout, resizedSizes } from "./layoutModel.js";

const PHONE_QUERY = "(max-width: 720px)"; // keep in sync with study.css

function dropSide(rect, x, y) {
  const px = (x - rect.x) / rect.w;
  const py = (y - rect.y) / rect.h;
  if (y - rect.y < HEADER) return "center";
  const edges = [["left", px], ["right", 1 - px], ["top", py], ["bottom", 1 - py]];
  const [side, distance] = edges.sort((a, b) => a[1] - b[1])[0];
  return distance < 0.25 ? side : "center";
}

function previewRect(rect, side) {
  const r = { left: rect.x, top: rect.y, width: rect.w, height: rect.h };
  if (side === "left" || side === "right") r.width = rect.w / 2;
  if (side === "top" || side === "bottom") r.height = rect.h / 2;
  if (side === "right") r.left += rect.w / 2;
  if (side === "bottom") r.top += rect.h / 2;
  return r;
}

export default function Workspace({ panels, layout, actions }) {
  const rootRef = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState(null);
  const [resizing, setResizing] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia(PHONE_QUERY).matches);

  useEffect(() => {
    const query = window.matchMedia(PHONE_QUERY);
    const update = () => setMobile(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const element = rootRef.current;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    observer.observe(element);
    const onFullscreen = () => setFullscreen(document.fullscreenElement === element);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      observer.disconnect();
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, []);

  const computed = computeLayout(layout.tree, size.w, size.h);
  const maximized = computed.groups.find((g) => g.node.id === layout.max);
  const groups = mobile
    ? []
    : maximized
      ? [{ node: maximized.node, x: 0, y: 0, w: size.w, h: size.h }]
      : computed.groups;
  const dividers = mobile || maximized ? [] : computed.dividers;

  function point(event) {
    const box = rootRef.current.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  // Dragging a tab (or the grip, for a whole group) to a new position.
  function startDrag(event, tabs, label) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ tabs, label, start: point(event), at: point(event), moving: false, target: null });
  }

  function moveDrag(event) {
    if (!drag) return;
    const at = point(event);
    const moving = drag.moving || Math.hypot(at.x - drag.start.x, at.y - drag.start.y) > 6;
    const over = moving && groups.find((g) => at.x >= g.x && at.x <= g.x + g.w && at.y >= g.y && at.y <= g.y + g.h);
    const target = over ? { id: over.node.id, side: dropSide(over, at.x, at.y), rect: over } : null;
    setDrag({ ...drag, at, moving, target });
  }

  function endDrag() {
    if (drag?.moving && drag.target) actions.move(drag.tabs, drag.target.id, drag.target.side);
    setDrag(null);
  }

  const dragHandlers = (tabs, label) => ({
    onPointerDown: (event) => startDrag(event, tabs, label),
    onPointerMove: moveDrag,
    onPointerUp: endDrag,
    onPointerCancel: () => setDrag(null),
  });

  function toggleFullscreen(groupId) {
    if (fullscreen) {
      document.exitFullscreen?.();
      if (layout.max === groupId) actions.toggleMaximize(groupId);
      return;
    }
    if (layout.max !== groupId) actions.toggleMaximize(groupId);
    rootRef.current.requestFullscreen?.()?.catch(() => {});
  }

  // Every panel stays mounted; only its position and visibility change.
  function placement(id) {
    if (mobile) {
      return layout.mobileTab === id ? { left: 0, top: 0, width: size.w, height: size.h } : null;
    }
    const owner = groups.find((g) => g.node.active === id && !g.node.minimized);
    return owner
      ? { left: owner.x + 1, top: owner.y + HEADER, width: Math.max(0, owner.w - 2), height: Math.max(0, owner.h - HEADER - 1) }
      : null;
  }

  return (
    <div ref={rootRef} className={`ws ${drag?.moving || resizing ? "is-busy" : ""}`}>
      {groups.map(({ node, x, y, w, h }) => {
        const vertical = node.minimized && w <= HEADER + 1;
        const isMax = layout.max === node.id;
        return (
          <div key={node.id} className={`ws-group ${vertical ? "is-vertical" : ""}`} style={{ left: x, top: y, width: w, height: h }}>
            <div className="ws-header" style={vertical ? undefined : { height: HEADER - 1 }}>
              <button type="button" className="ws-icon ws-grip" title="Drag to move this panel group" aria-label="Move panel group" {...dragHandlers(node.tabs, "Panel group")}>
                <GripVertical size={14} />
              </button>
              <div className="ws-tabs" role="tablist">
                {node.tabs.map((id) => {
                  const { title, icon: Icon } = panels[id];
                  return (
                    <button type="button" role="tab" aria-selected={node.active === id} key={id}
                      className={`ws-tab ${node.active === id ? "active" : ""}`} data-tab={id}
                      style={{ "--accent": panels[id].accent }}
                      onClick={() => actions.activate(node.id, id)} {...dragHandlers([id], title)}>
                      <Icon size={14} /><span>{title}</span>
                    </button>
                  );
                })}
              </div>
              <div className="ws-controls">
                <button type="button" className="ws-icon" title={`Hide ${panels[node.active].title}`} onClick={() => actions.hide([node.active])}><EyeOff size={14} /></button>
                <button type="button" className="ws-icon" title={node.minimized ? "Restore panel" : "Minimize panel"} onClick={() => actions.toggleMinimize(node.id)}>{node.minimized ? <Square size={13} /> : <Minus size={14} />}</button>
                <button type="button" className="ws-icon" title={isMax ? "Restore panel size" : "Maximize panel"} onClick={() => actions.toggleMaximize(node.id)}>{isMax ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</button>
                <button type="button" className="ws-icon" title={fullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={() => toggleFullscreen(node.id)}>{fullscreen ? <Shrink size={14} /> : <Expand size={14} />}</button>
              </div>
            </div>
          </div>
        );
      })}

      {Object.entries(panels).map(([id, panel]) => {
        const style = placement(id);
        return (
          <section key={id} data-panel={id} aria-label={panel.title}
            className={`ws-panel ${style ? "" : "is-hidden"}`} style={{ ...style, "--accent": panel.accent }}>
            {panel.render()}
          </section>
        );
      })}

      {dividers.map((d) => (
        <div key={d.key} role="separator" tabIndex={d.disabled ? -1 : 0}
          aria-orientation={d.dir === "row" ? "vertical" : "horizontal"} aria-label="Resize panels"
          className={`ws-divider ${d.dir} ${d.disabled ? "disabled" : ""} ${resizing?.key === d.key ? "active" : ""}`}
          style={{ left: d.x, top: d.y, width: d.w, height: d.h }}
          onPointerDown={(event) => {
            if (d.disabled || event.button !== 0) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            setResizing({ ...d, start: d.dir === "row" ? event.clientX : event.clientY });
          }}
          onPointerMove={(event) => {
            if (resizing?.key !== d.key) return;
            const now = resizing.dir === "row" ? event.clientX : event.clientY;
            actions.resize(resizing.splitId, resizedSizes(resizing, now - resizing.start));
          }}
          onPointerUp={() => setResizing(null)}
          onPointerCancel={() => setResizing(null)}
          onKeyDown={(event) => {
            const keys = d.dir === "row" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
            const direction = keys.indexOf(event.key);
            if (d.disabled || direction < 0) return;
            event.preventDefault();
            actions.resize(d.splitId, resizedSizes(d, direction ? 24 : -24));
          }}
        />
      ))}

      {drag?.moving && drag.target && <div className="ws-drop" style={previewRect(drag.target.rect, drag.target.side)} />}
      {drag?.moving && <div className="ws-ghost" style={{ left: drag.at.x + 12, top: drag.at.y + 12 }}>{drag.label}</div>}

      {!mobile && !layout.tree && (
        <div className="ws-empty">
          <p>All panels are hidden.</p>
          <button type="button" className="fls-button primary" onClick={actions.restoreDefault}>Restore default layout</button>
        </div>
      )}
    </div>
  );
}
