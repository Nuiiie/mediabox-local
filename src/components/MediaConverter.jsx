import { useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileAudio, FileVideo, LoaderCircle, RotateCcw, ShieldCheck, Sparkles, X } from "lucide-react";
import Dropzone from "./Dropzone";
import { AUDIO_FORMATS, VIDEO_FORMATS, outputName } from "../lib/mediaFormats";
import { cancelConversion, convertMedia, isFFmpegLoaded } from "../lib/ffmpegService";
import { formatBytes } from "../lib/utils";
import { useObjectUrl } from "../hooks";

const LIMIT = 250 * 1024 * 1024;

export default function MediaConverter({ mode, onDone }) {
  const audio = mode === "audio";
  const formats = audio ? AUDIO_FORMATS : VIDEO_FORMATS;
  const [file, setFile] = useState(null);
  const [format, setFormat] = useState(audio ? "mp3" : "mp4");
  const [bitrate, setBitrate] = useState("192k");
  const [sampleRate, setSampleRate] = useState("44100");
  const [channels, setChannels] = useState("2");
  const [crf, setCrf] = useState("28");
  const [resolution, setResolution] = useState("original");
  const [start, setStart] = useState(0);
  const [duration, setDuration] = useState(0);
  const [phase, setPhase] = useState("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [logs, setLogs] = useState([]);
  const sourceUrl = useObjectUrl(file);
  const resultUrl = useObjectUrl(result?.blob);
  const busy = phase === "loading" || phase === "processing";
  const formatConfig = formats.find((item) => item.id === format);

  const reset = () => {
    setFile(null);
    setResult(null);
    setError("");
    setLogs([]);
    setProgress(0);
    setPhase("idle");
  };

  const selectFile = (files) => {
    const next = files[0];
    if (!next) return;
    if (next.size > LIMIT) {
      setError("Tệp vượt quá 250 MB. Hãy cắt ngắn hoặc dùng bản nhẹ hơn để tránh tràn bộ nhớ trình duyệt.");
      return;
    }
    setFile(next);
    setResult(null);
    setError("");
    setPhase("idle");
    setProgress(0);
  };

  const convert = async () => {
    if (!file) return;
    setError("");
    setResult(null);
    setProgress(0);
    setPhase(isFFmpegLoaded() ? "processing" : "loading");
    try {
      const converted = await convertMedia(file, { mode, format, bitrate, sampleRate, channels, crf, resolution, start, duration }, {
        onStatus: setPhase,
        onProgress: setProgress,
        onLog: setLogs,
      });
      const name = outputName(file.name, formatConfig.extension);
      setResult({ ...converted, name });
      setPhase("done");
      setProgress(1);
      onDone?.({ kind: audio ? "audio" : "video", source: file.name, output: name, size: converted.blob.size });
    } catch (conversionError) {
      setPhase("error");
      setError(conversionError?.message || "Không thể chuyển đổi tệp này. Hãy thử định dạng khác hoặc tệp ngắn hơn.");
    }
  };

  const cancel = () => {
    cancelConversion();
    setPhase("idle");
    setProgress(0);
    setError("Đã dừng phiên chuyển đổi. Lõi FFmpeg sẽ được nạp lại ở lần tiếp theo.");
  };

  return (
    <div className="tool-layout">
      <section className="panel tool-main">
        <div className="panel-heading">
          <div><span className="section-kicker">{audio ? "Âm thanh & trích audio" : "Video converter"}</span><h2>{audio ? "Đổi định dạng, tách nhạc khỏi video" : "Chuyển đổi và nén video"}</h2></div>
          <span className="local-chip"><ShieldCheck size={14} /> Local</span>
        </div>

        {!file ? (
          <Dropzone
            accept={audio ? "audio/*,video/*,.mkv,.flac,.m4a" : "video/*,.mkv,.mov"}
            onFiles={selectFile}
            title={audio ? "Thả audio hoặc video vào đây" : "Thả video vào đây"}
            hint={audio ? "MP3, WAV, M4A, OGG, FLAC hoặc trích audio từ MP4/WebM/MOV…" : "MP4, WebM, MOV, MKV, AVI… tối đa 250 MB"}
          />
        ) : (
          <div className="selected-file">
            <div className="file-icon">{audio ? <FileAudio size={25} /> : <FileVideo size={25} />}</div>
            <div><strong>{file.name}</strong><span>{formatBytes(file.size)} · {file.type || "media"}{file.size > 100 * 1024 * 1024 ? " · Tệp lớn, có thể chậm" : ""}</span></div>
            {!busy && <button className="icon-button" onClick={reset} aria-label="Bỏ tệp"><X size={18} /></button>}
          </div>
        )}

        {file && (
          <>
            <div className="settings-grid">
              <label>Định dạng đầu ra<select value={format} onChange={(event) => setFormat(event.target.value)} disabled={busy}>{formats.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select><small>{formatConfig.description}</small></label>
              {audio && !["wav", "flac"].includes(format) && <label>Bitrate<select value={bitrate} onChange={(event) => setBitrate(event.target.value)} disabled={busy}><option value="128k">128 kbps · gọn</option><option value="192k">192 kbps · cân bằng</option><option value="256k">256 kbps · cao</option><option value="320k">320 kbps · tối đa</option></select></label>}
              {audio && <label>Sample rate<select value={sampleRate} onChange={(event) => setSampleRate(event.target.value)} disabled={busy}><option value="44100">44,1 kHz</option><option value="48000">48 kHz</option></select></label>}
              {audio && <label>Kênh<select value={channels} onChange={(event) => setChannels(event.target.value)} disabled={busy}><option value="2">Stereo</option><option value="1">Mono</option></select></label>}
              {!audio && <label>Độ phân giải<select value={resolution} onChange={(event) => setResolution(event.target.value)} disabled={busy}><option value="original">Giữ nguyên</option><option value="1280">Tối đa 1280 px</option><option value="854">Tối đa 854 px</option><option value="640">Tối đa 640 px</option></select></label>}
              {!audio && <label>Chất lượng CRF<select value={crf} onChange={(event) => setCrf(event.target.value)} disabled={busy}><option value="23">23 · đẹp hơn, file lớn</option><option value="28">28 · cân bằng</option><option value="32">32 · nén mạnh hơn</option></select></label>}
              <label>Bắt đầu từ (giây)<input type="number" min="0" step="0.1" value={start} onChange={(event) => setStart(event.target.value)} disabled={busy} /></label>
              <label>Thời lượng (giây, 0 = hết)<input type="number" min="0" step="0.1" value={duration} onChange={(event) => setDuration(event.target.value)} disabled={busy} /></label>
            </div>
            {busy && (
              <div className="progress-box">
                <div className="progress-label"><span><LoaderCircle className="spin" size={16} />{phase === "loading" ? "Đang tải lõi FFmpeg (~31 MB, chỉ lần đầu)…" : "Đang chuyển đổi trên thiết bị…"}</span><strong>{Math.round(progress * 100)}%</strong></div>
                <div className="progress-track"><span style={{ width: `${Math.max(3, progress * 100)}%` }} /></div>
                <small>Không đóng tab. Video dài hoặc WebM có thể mất vài phút.</small>
              </div>
            )}
            {error && <div className="alert error"><AlertCircle size={18} /><span>{error}</span></div>}
            <div className="action-row">
              {busy ? <button className="button danger" onClick={cancel}>Dừng</button> : <button className="button primary" onClick={convert}><Sparkles size={17} /> {audio ? "Chuyển đổi / trích audio" : "Chuyển đổi video"}</button>}
              {!busy && <button className="button secondary" onClick={reset}><RotateCcw size={16} /> Làm lại</button>}
            </div>
          </>
        )}

        {result && (
          <div className="result-card">
            <div className="result-heading"><CheckCircle2 size={22} /><div><strong>Đã chuyển đổi xong</strong><span>{result.name} · {formatBytes(result.blob.size)}</span></div></div>
            {resultUrl && (audio ? <audio controls src={resultUrl} preload="metadata" /> : <video controls src={resultUrl} preload="metadata" />)}
            {resultUrl && <a className="button primary" href={resultUrl} download={result.name}><Download size={17} /> Tải {result.outputLabel || formatConfig.label}</a>}
            {result.command && <details><summary>Chi tiết kỹ thuật</summary><code>{result.command}</code><pre>{logs.slice(-12).join("\n")}</pre></details>}
          </div>
        )}
      </section>

      <aside className="panel side-guide">
        <span className="section-kicker">Mẹo nhanh</span>
        <h3>{audio ? "Tách audio không cần phần mềm" : "Nén vừa đủ để dễ chia sẻ"}</h3>
        <ul className="check-list">
          <li><CheckCircle2 size={15} /> Chọn video đầu vào ở mục Âm thanh để chỉ giữ tiếng.</li>
          <li><CheckCircle2 size={15} /> MP3 192 kbps phù hợp đa số nhu cầu nghe.</li>
          <li><CheckCircle2 size={15} /> WAV/FLAC lớn hơn nhưng không mất dữ liệu nén.</li>
          {!audio && <li><CheckCircle2 size={15} /> CRF 28 là điểm khởi đầu cân bằng; số nhỏ hơn cho chất lượng cao hơn.</li>}
          <li><CheckCircle2 size={15} /> Tệp được xử lý trong RAM, không upload.</li>
        </ul>
        <div className="note-box"><strong>Giới hạn trình duyệt</strong><p>Tối đa 250 MB/tệp. Video dài, 4K hoặc WebM có thể rất chậm. Hãy giữ tab mở và tránh chạy nhiều job cùng lúc.</p></div>
      </aside>
    </div>
  );
}