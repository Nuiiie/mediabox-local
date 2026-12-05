import { describe, expect, it } from "vitest";
import { buildMediaArgs, inputNameFor, outputName } from "../src/lib/mediaFormats.js";
import { extractYouTubeId, parseMediaLink, safeHttpUrl } from "../src/lib/mediaLinks.js";
import { fitDimensions } from "../src/lib/imageConverter.js";

describe("media format planning", () => {
  it("builds audio extraction args with trim and codec", () => {
    const plan = buildMediaArgs({ mode: "audio", fileName: "clip.mp4", format: "mp3", bitrate: "192k", start: 2, duration: 10 });
    expect(plan.inputName).toBe("input.mp4");
    expect(plan.outputName).toBe("output.mp3");
    expect(plan.args).toContain("libmp3lame");
    expect(plan.args).toContain("-vn");
    expect(plan.args.slice(0, 4)).toEqual(["-ss", "2", "-i", "input.mp4"]);
    expect(plan.mime).toBe("audio/mpeg");
  });

  it("uses browser-safe VP8 rather than hanging VP9 defaults", () => {
    const plan = buildMediaArgs({ mode: "video", fileName: "clip.mov", format: "webm", resolution: "854", crf: 30 });
    expect(plan.args).toContain("libvpx");
    expect(plan.args).not.toContain("libvpx-vp9");
    expect(plan.args).toContain("scale=min(iw\\,854):-2");
  });

  it("sanitizes output and input names", () => {
    expect(outputName("a/b:clip?.mp4", "mp3")).toBe("a-b-clip-.mp3");
    expect(inputNameFor("movie.MKV")).toBe("input.mkv");
  });
});

describe("image sizing", () => {
  it("keeps aspect ratio and never upscales", () => {
    expect(fitDimensions(4000, 3000, 1280)).toEqual({ width: 1280, height: 960 });
    expect(fitDimensions(400, 300, 1280)).toEqual({ width: 400, height: 300 });
  });
});

describe("link parsing", () => {
  it("extracts IDs from common YouTube URL forms", () => {
    expect(extractYouTubeId("https://www.youtube.com/watch?v=M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(extractYouTubeId("https://youtu.be/M7lc1UVf-VE?t=2")).toBe("M7lc1UVf-VE");
    expect(extractYouTubeId("https://www.youtube.com/shorts/M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(extractYouTubeId("https://music.youtube.com/watch?v=M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
  });

  it("rejects lookalike hosts and non-http protocols", () => {
    expect(extractYouTubeId("https://youtube.com.evil.example/watch?v=M7lc1UVf-VE")).toBeNull();
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(parseMediaLink("file:///etc/passwd")).toBeNull();
  });

  it("classifies direct media without downloading it", () => {
    const result = parseMediaLink("https://cdn.example.com/audio/song.mp3");
    expect(result).toMatchObject({ type: "direct", mediaKind: "audio", fileName: "song.mp3" });
    expect(parseMediaLink("https://example.com/article")).toMatchObject({ type: "link", mediaKind: "link" });
  });

  it("does not crash on malformed percent escapes", () => {
    const result = parseMediaLink("https://example.com/bad%zz.mp3");
    expect(result).toMatchObject({ type: "direct", mediaKind: "audio" });
    expect(result.fileName).toContain("bad%zz.mp3");
  });
});