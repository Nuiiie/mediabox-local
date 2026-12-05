import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";

export default function Dropzone({ accept, multiple = false, disabled = false, onFiles, title, hint, compact = false }) {
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  const choose = (files) => {
    if (files?.length) onFiles([...files]);
  };
  return (
    <div
      className={`dropzone ${dragging ? "dragging" : ""} ${compact ? "compact" : ""}`}
      role="button"
      tabIndex={0}
      aria-disabled={disabled}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(event) => { if ((event.key === "Enter" || event.key === " ") && !disabled) input.current?.click(); }}
      onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => { event.preventDefault(); setDragging(false); if (!disabled) choose(event.dataTransfer.files); }}
    >
      <input ref={input} type="file" accept={accept} multiple={multiple} hidden onChange={(event) => { choose(event.target.files); event.target.value = ""; }} />
      <div className="dropzone-icon"><UploadCloud size={compact ? 23 : 29} /></div>
      <strong>{title}</strong>
      <span>{hint}</span>
      <em>Chọn tệp hoặc kéo thả vào đây</em>
    </div>
  );
}