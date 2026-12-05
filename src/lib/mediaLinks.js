const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"]);
const DIRECT_MEDIA = {
  mp3: "audio", wav: "audio", ogg: "audio", m4a: "audio", aac: "audio", flac: "audio",
  mp4: "video", webm: "video", mov: "video", m4v: "video",
  png: "image", jpg: "image", jpeg: "image", webp: "image", gif: "image", avif: "image",
};

export function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

export function extractYouTubeId(value) {
  const url = safeHttpUrl(value);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  let id = null;
  if (host === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0];
  else if (YOUTUBE_HOSTS.has(host)) {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else {
      const parts = url.pathname.split("/").filter(Boolean);
      if (["embed", "shorts", "live"].includes(parts[0])) id = parts[1];
    }
  }
  return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
}

export function parseMediaLink(value) {
  const url = safeHttpUrl(String(value).trim());
  if (!url) return null;
  const youtubeId = extractYouTubeId(url.href);
  if (youtubeId) {
    return {
      type: "youtube",
      videoId: youtubeId,
      url: `https://www.youtube.com/watch?v=${youtubeId}`,
      thumbnail: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      mediaKind: "video",
    };
  }
  const extension = url.pathname.split(".").pop()?.toLowerCase();
  const mediaKind = DIRECT_MEDIA[extension];
  let fileName = url.pathname.split("/").pop() || url.hostname;
  try {
    fileName = decodeURIComponent(fileName);
  } catch {
    // Keep the raw path segment when percent escapes are malformed.
  }
  return {
    type: mediaKind ? "direct" : "link",
    url: url.href,
    mediaKind: mediaKind || "link",
    fileName,
  };
}

export async function fetchDirectMedia(value, { limit = 250 * 1024 * 1024 } = {}) {
  const url = safeHttpUrl(value);
  if (!url) throw new Error("URL media không hợp lệ.");
  const response = await fetch(url.href);
  if (!response.ok) throw new Error(`Máy chủ nguồn trả lỗi HTTP ${response.status}.`);
  const length = Number(response.headers.get("content-length") || 0);
  if (length > limit) throw new Error("Tệp nguồn vượt quá giới hạn 250 MB của trình duyệt.");
  const blob = await response.blob();
  if (!blob.size) throw new Error("Tệp nguồn không có dữ liệu.");
  if (blob.size > limit) throw new Error("Tệp nguồn vượt quá giới hạn 250 MB của trình duyệt.");
  return blob;
}

export async function fetchYouTubeMetadata(url, timeout = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
    const response = await fetch(endpoint, { signal: controller.signal });
    if (!response.ok) return null;
    const data = await response.json();
    return { title: data.title || "", author: data.author_name || "" };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}