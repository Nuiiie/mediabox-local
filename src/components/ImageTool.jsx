import { useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import { AlertCircle, CheckCircle2, Download, Image as ImageIcon, LoaderCircle, Trash2, X } from "lucide-react";
import Dropzone from "./Dropzone";
import { convertImage } from "../lib/imageConverter";
import { IMAGE_FORMATS, outputName } from "../lib/mediaFormats";
import { downloadBlob, formatBytes, uid } from "../lib/utils";

export default function ImageTool({ onDone }) {
  const [items, setItems] = useState([]);
  const [format, setFormat] = useState("webp");
  const [quality, setQuality] = useState(0.9);
  const [maxWidth, setMaxWidth] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => () => {
    itemsRef.current.forEach((item) => {
      URL.revokeObjectURL(item.previewUrl);
      if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);
    });
  }, []);

  const addFiles = (files) => {
    const accepted = files.filter((file) => file.type.startsWith("image/") || /\.(svg|bmp|gif|avif)$/i.test(file.name));
    if (!accepted.length) return;
    const available = Math.max(0, 20 - items.length);
    if (!available) {
      setError("Mỗi lô tối đa 20 ảnh. Hãy tải kết quả xuống rồi xóa lô để tiếp tục.");
      return;
    }
    const next = accepted.slice(0, available).map((file) => ({
      id: uid(),
      file,
      previewUrl: URL.createObjectURL(file),
      status: file.size > 25 * 1024 * 1024 ? "error" : "ready",
      error: file.size > 25 * 1024 * 1024 ? "Vượt quá 25 MB" : "",
      result: null,
      resultUrl: "",
      resultName: "",
      dimensions: "",
    }));
    setItems((current) => [...current, ...next]);
    setError(accepted.length > available ? "Chỉ thêm 20 ảnh đầu tiên." : "");
  };

  const updateItem = (id, patch) => setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));

  const removeItem = (id) => setItems((current) => {
    const target = current.find((item) => item.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
      if (target.resultUrl) URL.revokeObjectURL(target.resultUrl);
    }
    return current.filter((item) => item.id !== id);
  });

  const clear = () => {
    items.forEach((item) => {
      URL.revokeObjectURL(item.previewUrl);
      if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);
    });
    setItems([]);
    setError("");
  };

  const convertAll = async () => {
    setBusy(true);
    setError("");
    const extension = format === "jpeg" ? "jpg" : format;
    for (const item of itemsRef.current) {
      if (item.status === "error") continue;
      updateItem(item.id, { status: "processing", error: "" });
      try {
        const converted = await convertImage(item.file, { format, quality, maxWidth });
        if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);
        const resultUrl = URL.createObjectURL(converted.blob);
        const resultName = outputName(item.file.name, extension);
        updateItem(item.id, {
          status: "done",
          result: converted.blob,
          resultUrl,
          resultName,
          dimensions: `${converted.originalWidth}×${converted.originalHeight} → ${converted.width}×${converted.height}`,
        });
        onDone?.({ kind: "image", source: item.file.name, output: resultName, size: converted.blob.size });
      } catch (conversionError) {
        updateItem(item.id, { status: "error", error: conversionError.message || "Không thể chuyển đổi" });
      }
    }
    setBusy(false);
  };

  const downloadAll = async () => {
    const done = items.filter((item) => item.result);
    if (!done.length) return;
    const entries = {};
    const used = new Set();
    for (const item of done) {
      let name = item.resultName;
      let suffix = 2;
      while (used.has(name)) {
        name = item.resultName.replace(/(\.[^.]+)$/, `-${suffix}$1`);
        suffix += 1;
      }
      used.add(name);
      entries[name] = new Uint8Array(await item.result.arrayBuffer());
    }
    const zipped = zipSync(entries, { level: 6 });
    downloadBlob(new Blob([zipped], { type: "application/zip" }), "mediabox-images.zip");
  };

  const doneCount = items.filter((item) => item.status === "done").length;

  return (
    <div className="tool-layout image-layout">
      <section className="panel tool-main">
        <div className="panel-heading">
          <div><span className="section-kicker">Image converter</span><h2>Đổi định dạng, nén và resize ảnh</h2></div>
          <span className="local-chip">Canvas · Local</span>
        </div>
        <Dropzone accept="image/*,.svg,.bmp" multiple onFiles={addFiles} compact={items.length > 0} title="Thả một hoặc nhiều ảnh vào đây" hint="PNG, JPG, WebP, GIF, SVG, BMP, AVIF · tối đa 20 ảnh, 25 MB/ảnh" />

        <div className="image-settings">
          <label>Định dạng<select value={format} onChange={(event) => setFormat(event.target.value)} disabled={busy}>{IMAGE_FORMATS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>Chiều rộng tối đa<select value={maxWidth} onChange={(event) => setMaxWidth(Number(event.target.value))} disabled={busy}><option value="0">Giữ nguyên</option><option value="1920">1920 px</option><option value="1280">1280 px</option><option value="800">800 px</option><option value="512">512 px</option></select></label>
          <label className="quality-control">Chất lượng <strong>{Math.round(quality * 100)}%</strong><input type="range" min="0.4" max="1" step="0.01" value={quality} onChange={(event) => setQuality(Number(event.target.value))} disabled={busy || format === "png"} /><small>{format === "png" ? "PNG không dùng quality" : "Áp dụng cho WebP/JPG"}</small></label>
          <div className="image-actions"><button className="button secondary" onClick={clear} disabled={!items.length || busy}><Trash2 size={15} /> Xóa lô</button><button className="button primary" onClick={convertAll} disabled={!items.length || busy}>{busy ? <LoaderCircle className="spin" size={16} /> : <ImageIcon size={16} />} {busy ? "Đang xử lý…" : `Chuyển ${items.filter((item) => item.status !== "error").length || ""} ảnh`}</button></div>
        </div>

        {error && <div className="alert error"><AlertCircle size={17} />{error}</div>}
        {items.length > 0 && <div className="batch-summary"><span>{items.length} ảnh · {doneCount} hoàn tất</span>{doneCount > 0 && <button className="button secondary small" onClick={downloadAll}><Download size={14} /> Tải tất cả (.zip)</button>}</div>}
        <div className="image-grid">
          {items.map((item) => (
            <article className="image-card" key={item.id}>
              <div className="image-preview"><img src={item.resultUrl || item.previewUrl} alt={item.file.name} />{!busy && <button onClick={() => removeItem(item.id)} aria-label="Xóa ảnh"><X size={14} /></button>}{item.status === "processing" && <span className="image-status"><LoaderCircle className="spin" size={17} /></span>}{item.status === "done" && <span className="image-status done"><CheckCircle2 size={17} /></span>}</div>
              <div className="image-info"><strong>{item.file.name}</strong><span>{formatBytes(item.file.size)}{item.result ? ` → ${formatBytes(item.result.size)}` : ""}</span>{item.dimensions && <small>{item.dimensions}</small>}{item.error && <small className="error-text">{item.error}</small>}</div>
              {item.result && <a className="download-link" href={item.resultUrl} download={item.resultName}><Download size={14} /> Tải ảnh</a>}
            </article>
          ))}
        </div>
        {!items.length && <div className="empty-inline"><ImageIcon size={29} /><strong>Chưa có ảnh nào</strong><span>Kết quả sẽ xuất hiện tại đây, sẵn sàng tải từng ảnh hoặc cả lô.</span></div>}
      </section>
      <aside className="panel side-guide"><span className="section-kicker">Lưu ý</span><h3>GIF động và ảnh trong suốt</h3><ul className="check-list"><li><CheckCircle2 size={15} /> GIF/SVG được rasterize; GIF động chỉ lấy khung hình đầu.</li><li><CheckCircle2 size={15} /> WebP/PNG giữ nền trong suốt; JPG dùng nền trắng.</li><li><CheckCircle2 size={15} /> Resize giữ đúng tỷ lệ, không cắt ảnh.</li><li><CheckCircle2 size={15} /> Ảnh HEIC/RAW không được trình duyệt hỗ trợ trực tiếp.</li></ul><div className="note-box"><strong>Riêng tư</strong><p>Canvas xử lý ngay trong tab. Không có bước upload trung gian và không có watermark.</p></div></aside>
    </div>
  );
}