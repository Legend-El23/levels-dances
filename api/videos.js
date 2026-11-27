// api/videos.js
// Vercel Serverless Function
// Endpoint: /api/videos
//
// Requires these environment variables set in Vercel:
//   YOUTUBE_API_KEY          (required)
//   YOUTUBE_CHANNEL_HANDLE   (optional, defaults to "@levelsdances")

export default async function handler(request, response) {
  const API_KEY = process.env.YOUTUBE_API_KEY;
  const CHANNEL_HANDLE = process.env.YOUTUBE_CHANNEL_HANDLE || "@levelsdances";

  // ---- Guard: key must be present ----
  if (!API_KEY) {
    return response.status(500).json({
      error: "YOUTUBE_API_KEY is not set in the environment.",
    });
  }

  try {
    // ---- 1. Resolve handle → channel uploads playlist ----
    const chRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels" +
        "?part=contentDetails" +
        "&forHandle=" +
        encodeURIComponent(CHANNEL_HANDLE) +
        "&key=" +
        API_KEY
    );
    const chData = await chRes.json();

    if (!chRes.ok) {
      return response.status(chRes.status).json({
        error: "YouTube channels.list failed",
        detail: chData.error?.message || "Unknown error",
      });
    }

    if (!chData.items || chData.items.length === 0) {
      return response.status(404).json({
        error: `Channel not found for handle "${CHANNEL_HANDLE}".`,
        hint: "Check YOUTUBE_CHANNEL_HANDLE in Vercel env vars. It must include the @ symbol.",
      });
    }

    const uploadsId = chData.items[0].contentDetails.relatedPlaylists.uploads;

    // ---- 2. Fetch latest 12 videos from the uploads playlist ----
    const plRes = await fetch(
      "https://www.googleapis.com/youtube/v3/playlistItems" +
        "?part=snippet,contentDetails" +
        "&playlistId=" +
        encodeURIComponent(uploadsId) +
        "&maxResults=12" +
        "&key=" +
        API_KEY
    );
    const plData = await plRes.json();

    if (!plRes.ok) {
      return response.status(plRes.status).json({
        error: "YouTube playlistItems.list failed",
        detail: plData.error?.message || "Unknown error",
      });
    }

    if (!plData.items || plData.items.length === 0) {
      return response.status(200).json({ demo: false, videos: [] });
    }

    // ---- 3. Shape into what script.js expects ----
    const videos = plData.items.map((item) => {
      const s = item.snippet || {};
      const thumbs = s.thumbnails || {};
      const bestThumb =
        thumbs.maxres?.url ||
        thumbs.high?.url ||
        thumbs.medium?.url ||
        thumbs.default?.url ||
        "";

      return {
        id: item.contentDetails.videoId,
        title: s.title,
        date: item.contentDetails.videoPublishedAt,
        thumb: bestThumb,
        url: `https://www.youtube.com/watch?v=${item.contentDetails.videoId}`,
      };
    });

    // ---- 4. Return with cache headers to save quota ----
    response.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
    return response.status(200).json({ demo: false, videos });
  } catch (err) {
    console.error("youtube function error:", err);
    return response.status(500).json({
      error: "Unexpected error in youtube function",
      detail: err.message,
    });
  }
}