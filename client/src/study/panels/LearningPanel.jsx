import { useState } from "react";
import YouTube from "react-youtube";
import { Bookmark, CheckCircle2, ListVideo, Play, X } from "lucide-react";

function currentCourse(playlistId, videoUrl) {
  try {
    const courses = JSON.parse(localStorage.getItem("focuslearn-courses")) || [];
    return courses.find((c) =>
      playlistId ? c.playlistUrl?.includes(`list=${playlistId}`) : c.playlistUrl === videoUrl,
    );
  } catch {
    return undefined;
  }
}

export default function LearningPanel({ study }) {
  const [showEpisodes, setShowEpisodes] = useState(false);
  const [search, setSearch] = useState("");
  const { playlistId, videoId, episodeList, completedEpisodes } = study;
  const course = currentCourse(playlistId, study.videoUrl);

  return (
    <div className="fls-learning">
      <form className="fls-row" onSubmit={(e) => { e.preventDefault(); study.loadVideo(); }}>
        <input className="fls-input grow" aria-label="YouTube URL" placeholder="Paste a YouTube video or playlist URL..." value={study.urlInput} onChange={(e) => study.setUrlInput(e.target.value)} />
        <button type="submit" className="fls-button primary">Load</button>
      </form>
      {study.loadError && <small className="fls-error" role="alert">{study.loadError}</small>}

      <div className="fls-video">
        {playlistId || videoId ? (
          <YouTube
            key={`${playlistId}-${videoId}-${study.reloadKey}`}
            videoId={videoId || undefined}
            onReady={study.handleReady}
            onStateChange={study.handleStateChange}
            opts={{
              width: "100%",
              height: "100%",
              playerVars: {
                autoplay: 0,
                rel: 0,
                ...(playlistId ? { listType: "playlist", list: playlistId } : {}),
              },
            }}
          />
        ) : (
          <div className="fls-empty"><Play size={34} /><strong>No lesson loaded</strong><span>Paste a YouTube link to begin</span></div>
        )}
      </div>

      <div className="fls-card">
        <small>{course ? course.category : "Current lesson"}</small>
        <h2>{course?.title || study.videoTitle || (playlistId ? "YouTube playlist" : videoId ? "YouTube video" : "Choose a lesson")}</h2>
        {course && study.videoTitle && <p>{study.videoTitle}</p>}
        {course && <p>{course.lessons}</p>}
      </div>

      <div className="fls-row wrap">
        {playlistId && (
          <button type="button" className="fls-button" onClick={() => setShowEpisodes(!showEpisodes)}>
            <ListVideo size={14} /> {showEpisodes ? "Hide episodes" : "Browse episodes"}
          </button>
        )}
        <button type="button" className="fls-button" onClick={study.addBookmark}><Bookmark size={14} /> Save timestamp</button>
        {playlistId && <span className="fls-note"><CheckCircle2 size={13} /> {completedEpisodes.length}{episodeList.length ? ` / ${episodeList.length}` : ""} completed</span>}
      </div>
      {study.timestampMessage && <small className="fls-note" role="status">{study.timestampMessage}</small>}

      {playlistId && showEpisodes && (
        <>
          <input className="fls-input" type="number" min="1" placeholder={episodeList.length ? "Find episode number" : "Loading episodes..."} value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="fls-episodes">
            {episodeList.map((id, index) => ({ id, index }))
              .filter(({ index }) => String(index + 1).includes(search.trim()))
              .map(({ id, index }) => (
                <button type="button" key={`${id}-${index}`} onClick={() => study.playEpisode(index)}
                  className={`${study.currentEpisode === index ? "active" : ""} ${completedEpisodes.includes(index) ? "done" : ""}`}>
                  {completedEpisodes.includes(index) ? `✓ ${index + 1}` : index + 1}
                </button>
              ))}
          </div>
        </>
      )}

      {study.bookmarks.length > 0 && (
        <div className="fls-row wrap">
          {study.bookmarks.map((mark) => (
            <span className="fls-chip" key={mark.id}>
              <button type="button" onClick={() => study.jumpToBookmark(mark.time)}>{mark.label}</button>
              <button type="button" aria-label={`Delete timestamp ${mark.label}`} onClick={() => study.deleteBookmark(mark.id)}><X size={12} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
