import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, AudioLines, CheckCircle2, Clapperboard, Clock3, FileClock, HardDrive,
  History, Images, LayoutDashboard, Link2, ShieldCheck, Sparkles, Trash2, Zap,
} from "lucide-react";
import MediaConverter from "./components/MediaConverter";
import ImageTool from "./components/ImageTool";
import LinkHub from "./components/LinkHub";
import { useStoredState } from "./hooks";
import { formatBytes, uid } from "./lib/utils";

const NAV = [
  { id: "home", label: "Tổng quan", icon: LayoutDashboard, title: "Một hộp công cụ, nhiều định dạng", subtitle: "Chuyển đổi media ngay trên thiết bị, không upload." },
  { id: "audio", label: "Âm thanh", icon: AudioLines, title: "Âm thanh & trích audio", subtitle: "Đổi MP3, WAV, M4A, OGG, FLAC hoặc tách tiếng từ video." },
  { id: "video", label: "Video", icon: Clapperboard, title: "Video converter", subtitle: "Chuyển MP4/WebM, giảm độ phân giải và nén video." },
  { id: "image", label: "Hình ảnh", icon: Images, title: "Image converter", subtitle: "Đổi WebP/JPG/PNG, nén và resize hàng loạt." },
  { id: "links", label: "YouTube & Links", icon: Link2, title: "Media link hub", subtitle: "Tải direct audio/video, tách MP3 hoặc phát YouTube chính thức." },
];

const TOOL_CARDS = [
  { id: "audio", icon: AudioLines, title: "Âm thanh", text: "MP3, WAV, M4A, OGG, FLAC. Tách audio từ video mà không cần cài phần mềm.", tags: ["MP3", "WAV", "Trích audio"] },
  { id: "video", icon: Clapperboard, title: "Video", text: "MP4 H.264 hoặc WebM, chọn chất lượng, resize và cắt một đoạn.", tags: ["MP4", "WebM", "Nén video"] },
  { id: "image", icon: Images, title: "Hình ảnh", text: "WebP, JPG, PNG; chỉnh chất lượng, giới hạn chiều rộng và tải cả lô ZIP.", tags: ["WebP", "Resize", "Batch"] },
  { id: "links", icon: Link2, title: "YouTube & Links", text: "Tải direct MP3/audio, tách MP3 từ video trực tiếp; lưu link và phát YouTube chính thức.", tags: ["Tải audio", "Tách MP3", "Embed"] },
];

export default function App() {
  const initialSection = typeof window !== "undefined" ? window.location.hash.slice(1) : "home";
  const [section, setSection] = useState(NAV.some((item) => item.id === initialSection) ? initialSection : "home");
  const [history, setHistory] = useStoredState("mediabox-history-v1", []);
  const [links] = useStoredState("mediabox-links-v1", []);
  const current = NAV.find((item) => item.id === section) || NAV[0];

  useEffect(() => {
    window.history.replaceState(null, "", section === "home" ? `${location.pathname}${location.search}` : `#${section}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [section]);

  const addHistory = (entry) => {
    setHistory((currentHistory) => [{
      id: uid(),
      at: new Date().toISOString(),
      ...entry,
    }, ...currentHistory].slice(0, 40));
  };

  const stats = useMemo(() => ({
    jobs: history.filter((item) => item.kind !== "link").length,
    links: links.length,
    savedBytes: history.reduce((sum, item) => sum + (item.size || 0), 0),
  }), [history, links]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setSection("home")}><span className="brand-mark"><Zap size={22} /></span><span><strong>MediaBox</strong><small>Local tools</small></span></button>
        <nav aria-label="Công cụ media">
          {NAV.map((item) => {
            const Icon = item.icon;
            return <button key={item.id} className={section === item.id ? "active" : ""} onClick={() => setSection(item.id)}><Icon size={19} /><span>{item.label}</span>{item.id === "links" && links.length > 0 && <em>{links.length}</em>}</button>;
          })}
        </nav>
        <div className="sidebar-note"><ShieldCheck size={21} /><strong>Tệp không rời thiết bị</strong><p>FFmpeg.wasm và Canvas xử lý trong trình duyệt.</p></div>
        <div className="sidebar-foot">Không tài khoản · Không watermark</div>
      </aside>

      <div className="main-shell">
        <header className="topbar"><div><span className="mobile-brand"><Zap size={17} /> MediaBox</span><span className="breadcrumb">MediaBox / {current.label}</span><h1>{current.title}</h1><p>{current.subtitle}</p></div><span className="privacy-pill"><ShieldCheck size={15} /> Local-first</span></header>
        <main>
          {section === "home" && (
            <>
              <section className="hero-panel">
                <div className="hero-copy"><span className="eyebrow"><Sparkles size={14} /> Audio · Video · Image · Links</span><h2>Đổi định dạng.<br /><span>Giữ dữ liệu ở lại.</span></h2><p>Một trang cho các tác vụ media thường ngày. Không cần cài FFmpeg, không chờ upload và không lo watermark.</p><button className="button primary hero-button" onClick={() => setSection("audio")}>Bắt đầu chuyển đổi <ArrowRight size={17} /></button></div>
                <div className="hero-stats"><div><strong>{stats.jobs}</strong><span>lượt xử lý</span></div><div><strong>{stats.links}</strong><span>link đã lưu</span></div><div><strong>{formatBytes(stats.savedBytes)}</strong><span>kết quả đã tạo</span></div></div>
              </section>

              <section className="tool-cards">{TOOL_CARDS.map((card) => { const Icon = card.icon; return <button key={card.id} className={`tool-card ${card.id}`} onClick={() => setSection(card.id)}><span className="tool-card-icon"><Icon size={25} /></span><span className="tool-card-arrow"><ArrowRight size={19} /></span><strong>{card.title}</strong><p>{card.text}</p><span className="tag-row">{card.tags.map((tag) => <em key={tag}>{tag}</em>)}</span></button>; })}</section>

              <section className="home-grid">
                <div className="panel format-panel"><div className="panel-heading"><div><span className="section-kicker">Định dạng</span><h2>Đầu vào → đầu ra</h2></div></div><div className="format-table"><div><strong>Âm thanh</strong><span>MP3, WAV, M4A, AAC, OGG, FLAC, video…</span><b>MP3 · WAV · M4A · OGG · FLAC</b></div><div><strong>Video</strong><span>MP4, WebM, MOV, MKV, AVI…</span><b>MP4 · WebM</b></div><div><strong>Hình ảnh</strong><span>JPG, PNG, WebP, GIF, SVG, BMP, AVIF</span><b>WebP · JPG · PNG</b></div></div><small>Khả năng decode phụ thuộc codec và trình duyệt. FFmpeg.wasm không hỗ trợ mọi định dạng trên mọi máy.</small></div>
                <div className="panel privacy-panel"><ShieldCheck size={30} /><span className="section-kicker">Privacy by design</span><h2>Không có nút upload vì không cần upload</h2><p>Tệp được đọc vào bộ nhớ trình duyệt. Chỉ lõi FFmpeg (~31 MB) được tải từ CDN ở lần chuyển đổi đầu tiên.</p><ul><li><CheckCircle2 size={15} /> Không tài khoản</li><li><CheckCircle2 size={15} /> Không lưu tệp lên server</li><li><CheckCircle2 size={15} /> Không watermark</li></ul></div>
              </section>

              {history.length > 0 && <HistoryPanel history={history} onClear={() => setHistory([])} />}
            </>
          )}
          {section === "audio" && <MediaConverter key="audio" mode="audio" onDone={addHistory} />}
          {section === "video" && <MediaConverter key="video" mode="video" onDone={addHistory} />}
          {section === "image" && <ImageTool onDone={addHistory} />}
          {section === "links" && <LinkHub onDone={addHistory} />}
          {section !== "home" && history.length > 0 && <HistoryPanel history={history} onClear={() => setHistory([])} compact />}
        </main>
        <footer><span><strong>MediaBox Local</strong> · Công cụ media local-first</span><span>FFmpeg.wasm · Canvas · YouTube IFrame chính thức</span></footer>
      </div>
    </div>
  );
}

function HistoryPanel({ history, onClear, compact = false }) {
  return (
    <section className={`panel history-panel ${compact ? "compact" : ""}`}>
      <div className="history-heading"><div><span className="section-kicker"><History size={13} /> Hoạt động</span><h2>{compact ? "Gần đây" : "Lịch sử trên thiết bị"}</h2></div><button className="text-button" onClick={onClear}><Trash2 size={14} /> Xóa lịch sử</button></div>
      <div className="history-list">
        {history.slice(0, compact ? 4 : 8).map((item) => <div className="history-item" key={item.id}><span className={`history-icon ${item.kind}`}>{item.kind === "audio" ? <AudioLines size={17} /> : item.kind === "video" ? <Clapperboard size={17} /> : item.kind === "image" ? <Images size={17} /> : <Link2 size={17} />}</span><div><strong>{item.source}</strong><span>{item.output}{item.size ? ` · ${formatBytes(item.size)}` : ""}</span></div><time>{new Date(item.at).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}</time></div>)}
      </div>
      <div className="history-foot"><FileClock size={14} /> Chỉ lưu tên, loại và kích thước kết quả — không lưu tệp media.</div>
    </section>
  );
}