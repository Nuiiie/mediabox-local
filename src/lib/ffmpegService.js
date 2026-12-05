import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import { buildMediaArgs } from "./mediaFormats";

const CORE_BASE = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm";
let ffmpeg = null;
let loaded = false;
let loadPromise = null;
let activeHandlers = {};
let logLines = [];

export function isFFmpegLoaded() {
  return loaded;
}

export async function loadFFmpeg(onStatus = () => {}) {
  if (loaded) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    onStatus("loading");
    ffmpeg = new FFmpeg();
    ffmpeg.on("log", ({ message }) => {
      logLines = [...logLines.slice(-79), message];
      activeHandlers.onLog?.(logLines);
    });
    ffmpeg.on("progress", ({ progress }) => {
      if (Number.isFinite(progress)) activeHandlers.onProgress?.(Math.max(0, Math.min(1, progress)));
    });
    await ffmpeg.load({
      coreURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.js`, "text/javascript"),
      wasmURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.wasm`, "application/wasm"),
    });
    loaded = true;
    onStatus("ready");
  })();
  try {
    await loadPromise;
  } catch (error) {
    loadPromise = null;
    ffmpeg = null;
    throw error;
  }
}

export async function convertMedia(file, options, handlers = {}) {
  activeHandlers = handlers;
  logLines = [];
  await loadFFmpeg(handlers.onStatus);
  activeHandlers.onStatus?.("processing");
  const plan = buildMediaArgs({ ...options, fileName: file.name, mode: options.mode });
  let inputWritten = false;
  try {
    await ffmpeg.writeFile(plan.inputName, await fetchFile(file));
    inputWritten = true;
    const code = await ffmpeg.exec(plan.args);
    if (code !== 0) throw new Error(logLines.at(-1) || `FFmpeg dừng với mã lỗi ${code}`);
    const data = await ffmpeg.readFile(plan.outputName);
    if (!data?.length) throw new Error("Không tạo được dữ liệu đầu ra");
    const blob = new Blob([data], { type: plan.mime });
    return { blob, logs: logLines, command: ["ffmpeg", ...plan.args].join(" ") };
  } finally {
    try { if (inputWritten) await ffmpeg.deleteFile(plan.inputName); } catch { /* already removed */ }
    try { await ffmpeg.deleteFile(plan.outputName); } catch { /* no output to remove */ }
    activeHandlers = {};
  }
}

export function cancelConversion() {
  if (ffmpeg) {
    ffmpeg.terminate();
    ffmpeg = null;
    loaded = false;
    loadPromise = null;
    activeHandlers = {};
  }
}