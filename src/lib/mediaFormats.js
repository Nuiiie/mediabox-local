export const AUDIO_FORMATS = [
  { id: "mp3", label: "MP3", extension: "mp3", mime: "audio/mpeg", description: "Phổ biến, dễ chia sẻ" },
  { id: "wav", label: "WAV", extension: "wav", mime: "audio/wav", description: "Không nén, dung lượng lớn" },
  { id: "m4a", label: "M4A / AAC", extension: "m4a", mime: "audio/mp4", description: "Chất lượng tốt, file gọn" },
  { id: "ogg", label: "OGG Vorbis", extension: "ogg", mime: "audio/ogg", description: "Mã nguồn mở" },
  { id: "flac", label: "FLAC", extension: "flac", mime: "audio/flac", description: "Nén không mất dữ liệu" },
];

export const VIDEO_FORMATS = [
  { id: "mp4", label: "MP4 · H.264", extension: "mp4", mime: "video/mp4", description: "Tương thích rộng" },
  { id: "webm", label: "WebM · VP8", extension: "webm", mime: "video/webm", description: "Tối ưu cho web" },
];

export const IMAGE_FORMATS = [
  { id: "webp", label: "WebP", mime: "image/webp", description: "Nhẹ, hỗ trợ trong suốt" },
  { id: "jpeg", label: "JPG", mime: "image/jpeg", description: "Tương thích mọi nơi" },
  { id: "png", label: "PNG", mime: "image/png", description: "Không mất dữ liệu" },
];

export function outputName(fileName = "media", extension = "out") {
  const base = fileName.replace(/\.[^.]+$/, "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").trim() || "media";
  return `${base.slice(0, 120)}.${extension}`;
}

export function inputNameFor(fileName = "") {
  const extension = fileName.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
  return `input.${extension || "media"}`;
}

export function buildMediaArgs({ mode, fileName, format, bitrate = "192k", sampleRate = "44100", channels = "2", crf = "28", resolution = "original", start = 0, duration = 0 }) {
  const inputName = inputNameFor(fileName);
  const formatConfig = (mode === "audio" ? AUDIO_FORMATS : VIDEO_FORMATS).find((item) => item.id === format);
  if (!formatConfig) throw new Error("Định dạng đầu ra không được hỗ trợ");
  const outputName = `output.${formatConfig.extension}`;
  const args = [];
  if (Number(start) > 0) args.push("-ss", String(Number(start)));
  args.push("-i", inputName);
  if (Number(duration) > 0) args.push("-t", String(Number(duration)));

  if (mode === "audio") {
    args.push("-vn");
    if (format === "mp3") args.push("-c:a", "libmp3lame", "-b:a", bitrate);
    else if (format === "wav") args.push("-c:a", "pcm_s16le");
    else if (format === "m4a") args.push("-c:a", "aac", "-b:a", bitrate);
    else if (format === "ogg") args.push("-c:a", "libvorbis", "-b:a", bitrate);
    else if (format === "flac") args.push("-c:a", "flac");
    args.push("-ar", sampleRate, "-ac", channels);
  } else if (format === "mp4") {
    if (resolution !== "original") args.push("-vf", `scale=min(iw\\,${resolution}):-2`);
    args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", String(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart");
  } else {
    if (resolution !== "original") args.push("-vf", `scale=min(iw\\,${resolution}):-2`);
    args.push("-c:v", "libvpx", "-deadline", "good", "-cpu-used", "5", "-crf", String(crf), "-b:v", "1M", "-c:a", "libvorbis", "-b:a", "128k");
  }
  args.push(outputName);
  return { inputName, outputName, args, mime: formatConfig.mime };
}