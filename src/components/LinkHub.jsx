import { useState } from "react";
import { AlertCircle, Check, Copy, ExternalLink, Link2, LoaderCircle, Music2, Play, Plus, ShieldCheck, Trash2, Youtube } from "lucide-react";
import { fetchYouTubeMetadata, parseMediaLink } from "../lib/mediaLinks";
import { uid } from "../lib/utils";
import { useStoredState } from "../hooks";

export default function LinkHub({ onDone }) {
  const [links, setLinks] = useStoredState("mediabox-links-v1", []);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState("");
  const [copied, setCopied] = useState("");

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

  return (
    <div className="link-hub">
      <section className="panel link-input-panel">
        <div className="panel-heading"><div><span className="section-kicker">YouTube & media links</span><h2>Lưu link, phát chính thức, quản lý nguồn</h2></div><ShieldCheck size={24} /></div>
        <div className="policy-note"><AlertCircle size={19} /><div><strong>Không rip hoặc tải nhạc từ YouTube</strong><p>Ứng dụng chỉ nhúng trình phát chính thức và lưu link. Không tách audio, không vượt giới hạn tải xuống hoặc quyền riêng tư. Hãy chỉ tải nội dung bạn sở hữu hoặc được cấp phép từ máy chủ gốc.</p></div></div>
        <form onSubmit={addLink} className="link-form">
          <label className="url-field"><Link2 size={18} /><input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Dán link YouTube hoặc URL media trực tiếp…" required /></label>
          <input className="title-input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Tên gợi nhớ (không bắt buộc)" />
          <button className="button primary" disabled={loading}>{loading ? <LoaderCircle className="spin" size={17} /> : <Plus size={17} />} {loading ? "Đang thêm…" : "Thêm link"}</button>
        </form>
        {error && <div className="alert error"><AlertCircle size={17} />{error}</div>}
        <div className="link-examples"><span>Hỗ trợ: youtube.com, youtu.be, Shorts</span><span>Direct: MP3, MP4, WebM, ảnh…</span><span>Link thường: lưu và mở nguồn</span></div>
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
                <div className="link-actions">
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