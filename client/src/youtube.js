// One parser for both "Add Course" and the Study Room, so they accept the same links.
export function parseYouTubeUrl(value) {
  let url;
  try {
    const text = value.trim();
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }

  const validHosts = [
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
  ];
  if (!validHosts.includes(url.hostname)) return null;

  const rawVideoId =
    url.hostname === "youtu.be"
      ? url.pathname.split("/")[1]
      : url.searchParams.get("v") ||
        url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1];
  const rawPlaylistId = url.searchParams.get("list");

  const videoId = /^[\w-]{11}$/.test(rawVideoId || "") ? rawVideoId : "";
  const playlistId = /^[\w-]+$/.test(rawPlaylistId || "") ? rawPlaylistId : "";

  return videoId || playlistId ? { videoId, playlistId } : null;
}
