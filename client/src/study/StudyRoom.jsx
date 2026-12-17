import { useEffect } from "react";
import { Brain, Clock, Pause, Play, RotateCcw, TimerReset } from "lucide-react";
import useStudyPlayer from "./useStudyPlayer.js";
import useWorkspaceLayout from "./workspace/useWorkspaceLayout.js";
import Workspace from "./workspace/Workspace.jsx";
import LayoutMenu from "./workspace/LayoutMenu.jsx";
import { PRESETS, findGroupOf } from "./workspace/layoutModel.js";
import { PANEL_IDS, buildPanels } from "./panels/registry.jsx";
import "./study.css";

const pad = (n) => String(n).padStart(2, "0");

export default function StudyRoom({
  elapsedSeconds,
  setElapsedSeconds,
  stopwatchRunning,
  setStopwatchRunning,
  recordLessonCompletion,
  recordStudySession,
}) {
  const study = useStudyPlayer({ recordLessonCompletion });
  const [layout, actions] = useWorkspaceLayout(PANEL_IDS);
  const panels = buildPanels({ study });

  // A video should not keep playing after its panel has been hidden.
  const learningHidden = !findGroupOf(layout.tree, "learning");
  const { pauseVideo } = study;
  useEffect(() => {
    if (learningHidden && !window.matchMedia("(max-width: 720px)").matches) {
      pauseVideo();
    }
  }, [learningHidden]);

  function isActive(id) {
    const owner = findGroupOf(layout.tree, id);
    return owner?.active === id && !owner.minimized && (!layout.max || layout.max === owner.id);
  }

  return (
    <div className="fls">
      <header className="fls-topbar">
        <div className="fls-brand">
          <Brain size={18} />
          <h1>Study Room</h1>
        </div>

        <nav className="fls-nav" aria-label="Study sections">
          {Object.entries(panels).map(([id, { title, icon: Icon, accent }]) => (
            <button
              type="button"
              key={id}
              data-nav={id}
              title={title}
              aria-label={title}
              style={{ "--accent": accent }}
              className={`${isActive(id) ? "active" : ""} ${findGroupOf(layout.tree, id) ? "open" : ""} ${layout.mobileTab === id ? "current" : ""}`}
              onClick={() => actions.open(id)}
            >
              <Icon size={16} />
            </button>
          ))}
        </nav>

        <div className="fls-row">
          <div className="fls-timer">
            <Clock size={13} />
            <strong>
              {pad(Math.floor(elapsedSeconds / 3600))}:
              {pad(Math.floor((elapsedSeconds % 3600) / 60))}:
              {pad(elapsedSeconds % 60)}
            </strong>
            <button
              type="button"
              className="fls-button primary fls-icon-btn"
              title={stopwatchRunning ? "Pause timer" : "Start timer"}
              aria-label={stopwatchRunning ? "Pause timer" : "Start timer"}
              onClick={() => {
                if (!stopwatchRunning) recordStudySession();
                setStopwatchRunning((r) => !r);
              }}
            >
              {stopwatchRunning ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <button
              type="button"
              className="fls-button fls-icon-btn"
              title="Reset timer"
              aria-label="Reset timer"
              onClick={() => {
                setStopwatchRunning(false);
                setElapsedSeconds(0);
              }}
            >
              <TimerReset size={13} />
            </button>
          </div>

          <select
            className="fls-input fls-desktop"
            aria-label="Workspace layout"
            value={layout.preset}
            onChange={(e) => actions.applyPreset(e.target.value)}
          >
            {Object.entries(PRESETS).map(([id, preset]) => (
              <option key={id} value={id}>
                {preset.label}
              </option>
            ))}
            <option value="custom">Custom Mode</option>
          </select>

          <button
            type="button"
            className="fls-button fls-desktop fls-icon-btn"
            title="Restore default layout"
            aria-label="Restore default layout"
            onClick={actions.restoreDefault}
          >
            <RotateCcw size={14} />
          </button>

          <div className="fls-desktop">
            <LayoutMenu panels={panels} layout={layout} actions={actions} />
          </div>
        </div>
      </header>

      <Workspace panels={panels} layout={layout} actions={actions} />
    </div>
  );
}