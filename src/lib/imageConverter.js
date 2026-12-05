export function fitDimensions(width, height, maxWidth = 0) {
  if (!maxWidth || width <= maxWidth) return { width, height };
  const ratio = maxWidth / width;
  return { width: Math.round(width * ratio), height: Math.max(1, Math.round(height * ratio)) };
}

async function loadSource(file) {
  if ("createImageBitmap" in globalThis) {
    try {
      return await createImageBitmap(file);
    } catch {
      // SVG and a few browser-specific formats fall back to HTMLImageElement.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return image;
  } finally {
    // The image has decoded; object URL can be released after drawing.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function convertImage(file, { format = "webp", quality = 0.9, maxWidth = 0 } = {}) {
  const source = await loadSource(file);
  const originalWidth = source.width || source.naturalWidth;
  const originalHeight = source.height || source.naturalHeight;
  if (!originalWidth || !originalHeight) throw new Error("Không đọc được kích thước ảnh");
  const { width, height } = fitDimensions(originalWidth, originalHeight, Number(maxWidth));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: format !== "jpeg" });
  if (!context) throw new Error("Trình duyệt không hỗ trợ Canvas");
  if (format === "jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
  }
  context.drawImage(source, 0, 0, width, height);
  if (typeof source.close === "function") source.close();
  const mime = format === "jpeg" ? "image/jpeg" : `image/${format}`;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, Number(quality)));
  canvas.width = 1;
  canvas.height = 1;
  if (!blob) throw new Error("Trình duyệt không mã hóa được định dạng này");
  return { blob, width, height, originalWidth, originalHeight };
}