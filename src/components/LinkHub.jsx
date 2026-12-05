import { useState } from "react";
import { AlertCircle, AudioLines, Check, Copy, Download, ExternalLink, Link2, LoaderCircle, Music2, Play, Plus, ShieldCheck, Trash2, Youtube } from "lucide-react";
import { fetchDirectMedia, fetchYouTubeMetadata, parseMediaLink } from "../lib/mediaLinks";
import { convertMedia } from "../lib/ffmpegService";
import { outputName } from "../lib/mediaFormats";
import { downloadBlob, uid } from "../lib/utils";
import { useStoredState } from "../hooks";

export default function LinkHub({ onDone }) {
  const [links, setLinks] = useStoredState("mediabox-links-v1", []);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState("");
  const [copied, setCopied] = useState("");
  const [job, setJob] = useState(null);

  const addLink = async (event) => {
    event.preventDefault();
    const parsed = parseMediaLink(url);
    if (!parsed) {
      setError("Link không hợp lệ. Chỉ chấp nhận địa chỉ http hoặc https.");
      return;
    }
    setLoading(true);
    setError("");
    let metadata = null;
    if (parsed.type === "youtube") metadata = await fetchYouTubeMetadata(parsed.url);
    const entry = {
      id: uid(),
      ...parsed,
      title: title.trim() || metadata?.title || (parsed.type === "youtube" ? `YouTube video · ${parsed.videoId}` : parsed.fileName || parsed.url),
      author: metadata?.author || "",
      createdAt: new Date().toISOString(),
    };
    setLinks((current) => [entry, ...current.filter((item) => item.url !== entry.url)].slice(0, 60));
    setUrl("");
    setTitle("");
    setLoading(false);
    onDone?.({ kind: "link", source: entry.title, output: entry.type === "youtube" ? "YouTube embed" : "Media link", size: 0 });
  };

  const copy = async (entry) => {
    try {
      await navigator.clipboard.writeText(entry.url);
      setCopied(entry.id);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      setError("Trình duyệt không cho phép sao chép tự động. Hãy mở link và sao chép thủ công.");
    }
  };

  const remove = (id) => {
    setLinks((current) => current.filter((item) => item.id !== id));
    if (activeId === id) setActiveId("");
  };

  const directDownload = async (entry) => {
    if (job) return;
    setError("");
    setJob({ id: entry.id, label: `Đang tải ${entry.mediaKind === "video" ? "video" : entry.mediaKind === "image" ? "ảnh" : "audio"}…`, progress: 0 });
    try {
      const blob = await fetchDirectMedia(entry.url);
      const extension = entry.fileName.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() || (entry.mediaKind === "audio" ? "mp3" : "bin");
      const name = outputName(entry.fileName || `media-${entry.id}`, extension);
      downloadBlob(blob, name);
      onDone?.({ kind: entry.mediaKind, source: entry.title, output: name, size: blob.size });
    } catch (downloadError) {
      setError(downloadError instanceof TypeError
        ? "Không tải trực tiếp được: máy chủ nguồn có thể chặn CORS hoặc kết nối bị gián đoạn. Hãy dùng “Mở / tải từ nguồn” để tải thủ công."
        : downloadError.message || "Không tải được tệp từ nguồn.");
    } finally {
      setJob(null);
    }
  };

  const extractMp3 = async (entry) => {
    if (job) return;
    setError("");
    setJob({ id: entry.id, label: "Đang tải video từ nguồn…", progress: 0 });
    try {
      const blob = await fetchDirectMedia(entry.url);
      const file = new File([blob], entry.fileName || "video.mp4", { type: blob.type || "video/mp4" });
      const converted = await convertMedia(file, { mode: "audio", format: "mp3", bitrate: "192k", sampleRate: "44100", channels: "2" }, {
        onStatus: (status) => setJob({ id: entry.id, label: status === "loading" ? "Đang tải lõi FFmpeg…" : "Đang tách MP3 trên thiết bị…", progress: 0 }),
        onProgress: (progress) => setJob((current) => current ? { ...current, progress } : current),
      });
      const name = outputName(file.name, "mp3");
      downloadBlob(converted.blob, name);
      onDone?.({ kind: "audio", source: entry.title, output: name, size: converted.blob.size });
    } catch (extractError) {
      setError(extractError instanceof TypeError
        ? "Không lấy được video: máy chủ nguồn có thể chặn CORS hoặc kết nối bị gián đoạn. Hãy tải video từ nguồn rồi chọn tệp ở mục Âm thanh."
        : extractError.message || "Không tách được MP3 từ video này.");
    } finally {
      setJob(null);
    }
  };

  return (
    <div className="link-hub">
      <section className="panel link-input-panel">
        <div className="panel-heading"><div><span className="section-kicker">YouTube & media links</span><h2>Tải direct media, tách MP3 hoặc phát chính thức</h2></div><ShieldCheck size={24} /></div>
        <div className="policy-note"><AlertCircle size={19} /><div><strong>Direct media tải được; YouTube không rip</strong><p>Link MP3/audio có nút tải trực tiếp. Link MP4/video trực tiếp có thể tách MP3 nếu máy chủ nguồn cho phép CORS. YouTube chỉ lưu link và nhúng trình phát chính thức; không tách audio, không vượt giới hạn tải xuống hoặc quyền riêng tư.</p></div></div>
        <form onSubmit={addLink} className="link-form">
          <label className="url-field"><Link2 size={18} /><input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Dán link YouTube hoặc URL media trực tiếp…" required /></label>
          <input className="title-input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Tên gợi nhớ (không bắt buộc)" />
          <button className="button primary" disabled={loading}>{loading ? <LoaderCircle className="spin" size={17} /> : <Plus size={17} />} {loading ? "Đang thêm…" : "Thêm link"}</button>
        </form>
        {error && <div className="alert error"><AlertCircle size={17} />{error}</div>}
        <div className="link-examples"><span>Hỗ trợ: youtube.com, youtu.be, Shorts</span><span>Tải/tách: direct MP3, MP4, WebM…</span><span>Link thường: lưu và mở nguồn</span></div>
      </section>

      <section className="link-library">
        <div className="library-heading"><div><span className="section-kicker">Thư viện cục bộ</span><h2>{links.length} link đã lưu</h2></div><span>Lưu trong trình duyệt</span></div>
        {!links.length && <div className="empty-inline"><Youtube size={31} /><strong>Thư viện đang trống</strong><span>Dán một link ở trên để tạo thẻ media. Không cần tài khoản.</span></div>}
        <div className="link-grid">
          {links.map((entry) => (
            <article className={`link-card ${entry.type}`} key={entry.id}>
              {entry.type === "youtube" && activeId === entry.id ? (
                <div className="embed-wrap"><iframe src={`https://www.youtube-nocookie.com/embed/${entry.videoId}`} title={entry.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
              ) : entry.type === "youtube" ? (
                <button className="thumbnail" onClick={() => setActiveId(entry.id)}><img src={entry.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" /><span><Play size={24} /></span></button>
              ) : entry.mediaKind === "audio" ? <div className="direct-preview"><Music2 size={28} /><audio controls preload="none" src={entry.url} /></div>
                : entry.mediaKind === "video" ? <video className="direct-video" controls preload="none" src={entry.url} />
                  : entry.mediaKind === "image" ? <img className="direct-image" src={entry.url} alt={entry.title} loading="lazy" />
                    : <div className="generic-link"><Link2 size={31} /></div>}
              <div className="link-card-body">
                <span className="link-type">{entry.type === "youtube" ? "YouTube · official embed" : entry.type === "direct" ? `Direct ${entry.mediaKind}` : "Web link"}</span>
                <strong title={entry.title}>{entry.title}</strong>
                {entry.author && <small>Kênh: {entry.author}</small>}
                <p>{entry.url}</p>
                {job?.id === entry.id && <div className="link-job"><LoaderCircle className="spin" size={15} /><span>{job.label}</span>{job.progress > 0 && <strong>{Math.round(job.progress * 100)}%</strong>}</div>}
                <div className="link-actions">
                  {entry.type === "direct" && entry.mediaKind === "audio" && <button onClick={() => directDownload(entry)} disabled={Boolean(job)}><Download size={14} /> Tải audio</button>}
                  {entry.type === "direct" && entry.mediaKind === "video" && <button onClick={() => directDownload(entry)} disabled={Boolean(job)}><Download size={14} /> Tải video</button>}
                  {entry.type === "direct" && entry.mediaKind === "video" && <button onClick={() => extractMp3(entry)} disabled={Boolean(job)}><AudioLines size={14} /> Tách MP3</button>}
                  {entry.type === "direct" && entry.mediaKind === "image" && <button onClick={() => directDownload(entry)} disabled={Boolean(job)}><Download size={14} /> Tải ảnh</button>}
                  {entry.type === "youtube" && <button onClick={() => setActiveId(activeId === entry.id ? "" : entry.id)}><Play size={14} /> {activeId === entry.id ? "Ẩn player" : "Phát"}</button>}
                  <a href={entry.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> {entry.type === "direct" ? "Mở / tải từ nguồn" : "Mở nguồn"}</a>
                  <button onClick={() => copy(entry.url)}>{copied === entry.id ? <Check size={14} /> : <Copy size={14} />} {copied === entry.id ? "Đã chép" : "Chép"}</button>
                  <button className="delete" onClick={() => remove(entry.id)} aria-label="Xóa link"><Trash2 size={14} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}