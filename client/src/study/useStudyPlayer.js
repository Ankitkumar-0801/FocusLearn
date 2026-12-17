import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { parseYouTubeUrl } from "../youtube.js";

// All video, playlist, progress, timestamp and notes logic for the Study Room.
export default function useStudyPlayer({ recordLessonCompletion }) {
  const location = useLocation();
  const [savedPlayback] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("focuslearn-current-playback")) || {}
      );
    } catch {
      return {};
    }
  });
  const [videoUrl, setVideoUrl] = useState(savedPlayback.videoUrl || "");
  const [videoId, setVideoId] = useState(savedPlayback.videoId || "");
  const [playlistId, setPlaylistId] = useState(savedPlayback.playlistId || "");
  const [player, setPlayer] = useState(null);
  const [videoTitle, setVideoTitle] = useState("");
  // What is typed in the URL box; videoUrl changes only after "Load".
  const [urlInput, setUrlInput] = useState(savedPlayback.videoUrl || "");
  // Changing this recreates the player, so onReady runs again on every load.
  const [reloadKey, setReloadKey] = useState(0);
  const [activeVideoId, setActiveVideoId] = useState(savedPlayback.videoId || "");
  // Players that have started playing. Before that they report 0:00.
  const startedPlayersRef = useRef(new WeakSet());
  // A position to jump to once another playlist episode has started playing.
  const pendingSeekRef = useRef(null);
  const [episodeList, setEpisodeList] = useState([]);
  const [currentEpisode, setCurrentEpisode] = useState(0);
  const [completedEpisodes, setCompletedEpisodes] = useState([]);
  const [loadError, setLoadError] = useState("");
  const lastWatchSampleRef = useRef({ playlistId: "", index: -1, time: 0 });

  function markEpisodeCompleted(index) {
    if (!playlistId || !Number.isInteger(index) || index < 0) return;
    if (completedEpisodes.includes(index)) return;

    setCompletedEpisodes((previous) => {
      if (previous.includes(index)) return previous;

      const updated = [...previous, index].sort((a, b) => a - b);
      localStorage.setItem(
        `focuslearn-completed:${playlistId}`,
        JSON.stringify(updated),
      );
      return updated;
    });

    recordLessonCompletion(`playlist:${playlistId}:episode:${index}`);
  }

  useEffect(() => {
    setEpisodeList([]);
    lastWatchSampleRef.current = { playlistId, index: -1, time: 0 };

    if (!playlistId) {
      setCompletedEpisodes([]);
      return;
    }

    const saved = localStorage.getItem(`focuslearn-completed:${playlistId}`);
    setCompletedEpisodes(saved ? JSON.parse(saved) : []);
  }, [playlistId]);

  // Course progress is based only on episodes marked completed.
  useEffect(() => {
    if (!playlistId || episodeList.length === 0) return;

    const totalLessons = episodeList.length;
    const completedCount = Math.min(completedEpisodes.length, totalLessons);
    const progress = Math.round((completedCount / totalLessons) * 100);

    try {
      const savedCourses =
        JSON.parse(localStorage.getItem("focuslearn-courses")) || [];
      const updatedCourses = savedCourses.map((course) => {
        const match = course.playlistUrl?.match(/[?&]list=([\w-]+)/);
        if (match && match[1] === playlistId) {
          return {
            ...course,
            progress,
            lessons: `${completedCount} / ${totalLessons} lessons completed`,
          };
        }
        return course;
      });
      localStorage.setItem(
        "focuslearn-courses",
        JSON.stringify(updatedCourses),
      );
    } catch (error) {
      console.error("Could not update course completion progress:", error);
    }
  }, [playlistId, episodeList.length, completedEpisodes]);

  const [restoreIndex, setRestoreIndex] = useState(
    savedPlayback.playlistIndex || 0,
  );
  const [restoreTime, setRestoreTime] = useState(
    savedPlayback.currentTime || 0,
  );
  const restorePendingRef = useRef(
    Boolean(savedPlayback.playlistId || savedPlayback.videoId),
  );
  const [bookmarks, setBookmarks] = useState(() => {
    const savedBookmarks = localStorage.getItem("focuslearn-bookmarks");

    return savedBookmarks ? JSON.parse(savedBookmarks) : [];
  });

  const [timestampMessage, setTimestampMessage] = useState("");
  // Notes belong to a playlist or a single video (see notes/useNotes.js).
  const notesKey = playlistId
    ? `playlist:${playlistId}`
    : videoId
      ? `video:${videoId}`
      : "general";

  useEffect(() => {
    localStorage.setItem("focuslearn-bookmarks", JSON.stringify(bookmarks));
  }, [bookmarks]);

  // Save the current video, playlist position, and timestamp while learning.
  useEffect(() => {
    if (!videoUrl) return;

    function saveCurrentPlayback() {
      const playback = {
        videoUrl,
        videoId,
        playlistId,
        playlistIndex: restoreIndex,
        currentTime: restoreTime,
      };

      if (player && startedPlayersRef.current.has(player)) {
        try {
          playback.currentTime = player.getCurrentTime() || 0;

          if (playlistId) {
            const currentIndex = player.getPlaylistIndex();
            const playlistVideos = player.getPlaylist();

            if (
              Number.isInteger(currentIndex) &&
              currentIndex >= 0 &&
              Array.isArray(playlistVideos) &&
              playlistVideos.length > 0
            ) {
              playback.playlistIndex = currentIndex;

              // Count only actual watched time; seeking does not add watch time.
              if (player.getPlayerState() === 1) {
                const currentTime = player.getCurrentTime() || 0;
                const sample = lastWatchSampleRef.current;

                if (
                  sample.playlistId === playlistId &&
                  sample.index === currentIndex
                ) {
                  const watchedDelta = currentTime - sample.time;

                  // The save interval is 2 seconds. Ignore large jumps/seeks.
                  if (watchedDelta > 0 && watchedDelta <= 4) {
                    const watchKey = `focuslearn-watch-time:${playlistId}`;
                    let watchTimes = {};

                    try {
                      watchTimes =
                        JSON.parse(localStorage.getItem(watchKey)) || {};
                    } catch {
                      watchTimes = {};
                    }

                    watchTimes[currentIndex] =
                      (Number(watchTimes[currentIndex]) || 0) + watchedDelta;
                    localStorage.setItem(watchKey, JSON.stringify(watchTimes));

                    const duration = player.getDuration() || 0;
                    if (
                      duration > 0 &&
                      watchTimes[currentIndex] >= duration * 0.9
                    ) {
                      markEpisodeCompleted(currentIndex);
                    }
                  }
                }

                lastWatchSampleRef.current = {
                  playlistId,
                  index: currentIndex,
                  time: currentTime,
                };
              } else {
                lastWatchSampleRef.current = {
                  playlistId,
                  index: currentIndex,
                  time: player.getCurrentTime() || 0,
                };
              }
            }
          }

          const currentVideo = player.getVideoData?.()?.video_id;
          if (currentVideo) playback.videoId = currentVideo;
        } catch {
          // Keep the last saved position if the YouTube player is not ready.
        }
      }

      // Keep a separate saved position for each playlist/video, plus the latest item.
      const playbackKey = playlistId
        ? `playlist:${playlistId}`
        : `video:${videoId || videoUrl}`;

      let playbackLibrary = {};
      try {
        playbackLibrary =
          JSON.parse(localStorage.getItem("focuslearn-playback-library")) || {};
      } catch {
        playbackLibrary = {};
      }

      playbackLibrary[playbackKey] = playback;
      localStorage.setItem(
        "focuslearn-playback-library",
        JSON.stringify(playbackLibrary),
      );
      localStorage.setItem(
        "focuslearn-current-playback",
        JSON.stringify(playback),
      );
    }

    saveCurrentPlayback();
    const interval = setInterval(saveCurrentPlayback, 2000);
    return () => {
      saveCurrentPlayback();
      clearInterval(interval);
    };
  }, [videoUrl, videoId, playlistId, player, restoreIndex, restoreTime]);

  // Load a course selected from Dashboard/My Courses, otherwise keep the saved playlist.
  useEffect(() => {
    const courseUrl = location.state?.playlistUrl;
    if (!courseUrl) return;

    const parsed = parseYouTubeUrl(courseUrl);
    if (!parsed) return;

    const nextPlaylistId = parsed.playlistId;
    const nextVideoId = parsed.videoId;
    const playbackKey = nextPlaylistId
      ? `playlist:${nextPlaylistId}`
      : `video:${nextVideoId || courseUrl}`;

    let coursePlayback = {};
    try {
      const playbackLibrary =
        JSON.parse(localStorage.getItem("focuslearn-playback-library")) || {};
      coursePlayback = playbackLibrary[playbackKey] || {};
    } catch {
      coursePlayback = {};
    }

    setVideoUrl(courseUrl);
    setUrlInput(courseUrl);
    setPlaylistId(nextPlaylistId);
    setVideoId(coursePlayback.videoId || nextVideoId);
    setRestoreIndex(coursePlayback.playlistIndex || 0);
    setRestoreTime(coursePlayback.currentTime || 0);
    restorePendingRef.current = Boolean(
      coursePlayback.currentTime || coursePlayback.playlistIndex,
    );
    setPlayer(null);
    setActiveVideoId("");
    setVideoTitle("");
    setReloadKey((key) => key + 1);
  }, [location.state, savedPlayback]);

  function deleteBookmark(id) {
    setBookmarks((previous) =>
      previous.filter((bookmark) => bookmark.id !== id),
    );
  }

  function loadVideo() {
    const parsed = parseYouTubeUrl(urlInput);

    if (!parsed) {
      setLoadError("Please enter a valid YouTube video or playlist URL.");
      return;
    }

    setLoadError("");
    const nextUrl = urlInput.trim();
    const nextPlaylistId = parsed.playlistId;
    const nextVideoId = parsed.videoId;
    const playbackKey = nextPlaylistId
      ? `playlist:${nextPlaylistId}`
      : `video:${nextVideoId || nextUrl}`;

    let coursePlayback = {};
    try {
      const playbackLibrary =
        JSON.parse(localStorage.getItem("focuslearn-playback-library")) || {};
      coursePlayback = playbackLibrary[playbackKey] || {};
    } catch {
      coursePlayback = {};
    }

    setVideoUrl(nextUrl);
    setPlaylistId(nextPlaylistId);
    setVideoId(coursePlayback.videoId || nextVideoId);
    setRestoreIndex(coursePlayback.playlistIndex || 0);
    setRestoreTime(coursePlayback.currentTime || 0);
    restorePendingRef.current = Boolean(
      coursePlayback.currentTime || coursePlayback.playlistIndex,
    );
    setPlayer(null);
    setActiveVideoId("");
    setVideoTitle("");
    setReloadKey((key) => key + 1);
  }

  function formatTime(seconds) {
    const totalSeconds = Math.floor(seconds);
    const minutes = Math.floor(totalSeconds / 60);
    const remainingSeconds = totalSeconds % 60;

    return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
  }

  function addBookmark() {
    setTimestampMessage("");
    if (!player) {
      setTimestampMessage("Please load a video first.");
      return;
    }

    const currentTime = player.getCurrentTime();
    const roundedTime = Math.floor(currentTime);
    const bookmarkVideoId = player.getVideoData?.()?.video_id || activeVideoId;

    if (!bookmarkVideoId) {
      setTimestampMessage("Press play first, then save the timestamp.");
      return;
    }

    const alreadyExists = bookmarks.some(
      (bookmark) =>
        bookmark.videoId === bookmarkVideoId &&
        Math.floor(bookmark.time) === roundedTime,
    );

    if (alreadyExists) {
      setTimestampMessage("This timestamp is already saved.");
      return;
    }

    const newBookmark = {
      id: Date.now(),
      videoId: bookmarkVideoId,
      time: currentTime,
      label: formatTime(currentTime),
    };

    setActiveVideoId(bookmarkVideoId);
    setBookmarks((previous) => [...previous, newBookmark]);
    setTimestampMessage("Timestamp saved successfully!");
  }

  function jumpToBookmark(time) {
    if (player) {
      player.seekTo(time, true);
      player.playVideo();
    }
  }

  // Where the video is right now, so a note can point back to it.
  function getMoment() {
    if (!player) return null;
    try {
      return {
        time: Math.floor(player.getCurrentTime() || 0),
        index: playlistId ? currentEpisode : null,
      };
    } catch {
      return null;
    }
  }

  // Jump to a saved moment, switching playlist episode first if needed.
  function jumpToMoment({ time, index }) {
    if (!player) return false;
    if (playlistId && Number.isInteger(index) && index !== currentEpisode) {
      restorePendingRef.current = false;
      pendingSeekRef.current = time;
      player.playVideoAt(index);
      setCurrentEpisode(index);
    } else {
      player.seekTo(time, true);
      player.playVideo();
    }
    return true;
  }

  // Bookmarks saved before this update have no videoId, so they stay visible.
  const visibleBookmarks = bookmarks.filter(
    (bookmark) => !bookmark.videoId || bookmark.videoId === activeVideoId,
  );

  function handleReady(event) {
    const youtube = event.target;
    setPlayer(youtube);
    setActiveVideoId(youtube.getVideoData?.()?.video_id || videoId);
    setVideoTitle(youtube.getVideoData?.()?.title || "");
    if (playlistId) {
      const existing = youtube.getPlaylist?.();
      if (!Array.isArray(existing) || existing.length === 0 || restoreIndex > 0) {
        youtube.cuePlaylist({ list: playlistId, listType: "playlist", index: restoreIndex });
      }
      syncPlaylist(youtube);
    } else if (restorePendingRef.current && restoreTime > 0) {
      youtube.seekTo(restoreTime, true);
    }
  }

  function syncPlaylist(youtube) {
    const videos = youtube.getPlaylist();
    if (Array.isArray(videos) && videos.length > 0) setEpisodeList(videos);
    const index = youtube.getPlaylistIndex();
    if (Number.isInteger(index) && index >= 0) setCurrentEpisode(index);
  }

  function handleStateChange(event) {
    const youtube = event.target;
    if (event.data === 1) startedPlayersRef.current.add(youtube);
    const data = youtube.getVideoData?.();
    if (data?.video_id) setActiveVideoId(data.video_id);
    setVideoTitle(data?.title || "");
    if (event.data === 0 && playlistId) markEpisodeCompleted(youtube.getPlaylistIndex());
    else if (event.data === 0 && videoId) recordLessonCompletion(`video:${videoId}`);
    if (event.data === 1 && pendingSeekRef.current !== null) {
      youtube.seekTo(pendingSeekRef.current, true);
      pendingSeekRef.current = null;
    }
    if (event.data === 1 && restorePendingRef.current) {
      if (restoreTime > 0) youtube.seekTo(restoreTime, true);
      restorePendingRef.current = false;
    }
    syncPlaylist(youtube);
  }

  function pauseVideo() {
    try {
      player?.pauseVideo();
    } catch {
      // The player may already have been removed.
    }
  }

  function playEpisode(index) {
    if (!player) return;
    restorePendingRef.current = false;
    player.playVideoAt(index);
    setCurrentEpisode(index);
  }

  return {
    urlInput, setUrlInput, loadVideo, loadError,
    videoUrl, videoId, activeVideoId, playlistId, reloadKey, videoTitle,
    handleReady, handleStateChange, pauseVideo,
    episodeList, currentEpisode, completedEpisodes, playEpisode,
    bookmarks: visibleBookmarks, addBookmark, jumpToBookmark, deleteBookmark, timestampMessage,
    notesKey, getMoment, jumpToMoment,
  };
}
