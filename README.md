# MediaBox Local

Một trang web nhiều công cụ để chuyển đổi **âm thanh, video, hình ảnh**, trích audio khỏi video và quản lý media link. Tệp media được xử lý ngay trong trình duyệt bằng **FFmpeg.wasm** và **Canvas**; không có backend upload.

> Phần YouTube chỉ lưu link, ảnh thumbnail và nhúng trình phát chính thức qua `youtube-nocookie.com`. Ứng dụng **không rip video, không tải nhạc/audio từ YouTube và không vượt giới hạn tải xuống hoặc quyền riêng tư**.

![MediaBox Local](docs/screenshots/01-home.png)

**Web demo:** https://nuiiie.github.io/mediabox-local/  
**Repository:** https://github.com/Nuiiie/mediabox-local

## Tính năng

| Mục | Khả năng |
| --- | --- |
| Âm thanh | MP3, WAV, M4A/AAC, OGG Vorbis, FLAC; chỉnh bitrate, sample rate, mono/stereo; cắt từ mốc thời gian hoặc theo thời lượng |
| Trích audio | Chọn MP4/WebM/MOV/MKV… ở mục Âm thanh để giữ phần tiếng và xuất audio |
| Video | MP4 H.264 hoặc WebM VP8; CRF, giới hạn chiều rộng 1280/854/640 px; resize giữ tỷ lệ; cắt đoạn |
| Hình ảnh | JPG, PNG, WebP, GIF, SVG, BMP, AVIF đầu vào; xuất WebP/JPG/PNG; quality, resize không upscale, tối đa 20 ảnh/lô |
| Batch | Tải từng ảnh hoặc đóng toàn bộ kết quả thành ZIP bằng `fflate`; tên trùng được đánh số |
| Link hub | Tải direct audio/video/image; tách MP3 từ video URL trực tiếp nếu CORS cho phép; YouTube watch/youtu.be/Shorts/live/music, lưu local, thumbnail, official embed |
| Riêng tư | Không tài khoản, watermark hay lưu tệp media trên server; lịch sử chỉ gồm tên, loại, kích thước |

## Chạy local

Yêu cầu Node.js 20+ và npm.

```bash
npm install
npm run dev
```

Mở địa chỉ Vite in ra. Lần chuyển đổi audio/video đầu tiên cần Internet để tải lõi FFmpeg (~31 MB) từ jsDelivr; các lần sau dùng lõi đã nạp trong phiên. Xử lý ảnh và quản lý thư viện link không cần FFmpeg.

## Kiểm thử

```bash
npm test                 # unit test parser, định dạng và resize
npm run build            # production build
npm run test:e2e         # cần dev server ở cổng 4174
npm run test:formats     # cần production/dev server ở cổng 4175
npm run test:links       # tải direct MP3 và tách MP3 từ direct MP4
```

Có thể đổi địa chỉ bằng biến môi trường:

```bash
BASE_URL=http://127.0.0.1:4174 npm run test:e2e
BASE_URL=http://127.0.0.1:4175 npm run test:formats
```

Playwright cần Chromium nếu máy chưa có:

```bash
npx playwright install chromium
```

Các test trình duyệt dùng tệp tổng hợp rất ngắn trong `samples/`, kiểm tra chuyển đổi thật và tải kết quả. Ảnh chụp bằng chứng nằm trong `docs/screenshots/`.

## Kết quả kiểm chứng hiện tại

- **8/8 unit test pass**.
- Production build thành công.
- **`npm audit --omit=dev`: 0 lỗ hổng**.
- Browser smoke test pass trên dev, production, URL public GitHub Pages và đường dẫn con `/mediabox-local/`.
- Chuyển đổi thật đã kiểm tra: MP3→WAV, video→MP3, MP4→MP4, MP3→M4A/OGG/FLAC, MP4→WebM VP8 kèm resize, PNG→WebP/JPG/PNG.
- Batch ảnh tải ZIP; YouTube thêm link, lấy metadata và mở `youtube-nocookie.com` embed; protocol lạ bị chặn.
- Direct MP3 và direct MP4 đều tải file gốc thành công; direct MP4 cũng tách và tải được MP3 thật từ URL GitHub.
- Mobile viewport 390×844 đã chụp kiểm tra.

## Kiến trúc

```text
src/
  App.jsx                    Điều hướng một trang, thống kê và lịch sử local
  components/
    MediaConverter.jsx       Audio/video/extract audio
    ImageTool.jsx            Batch image và ZIP
    LinkHub.jsx              Thư viện link, thumbnail, official embed
    Dropzone.jsx             Chọn hoặc kéo thả tệp
  lib/
    ffmpegService.js         Lazy-load FFmpeg core, exec, cleanup, cancel
    mediaFormats.js          Định dạng và tham số FFmpeg
    imageConverter.js        Canvas decode/draw/encode/resize
    mediaLinks.js            Parse URL, chặn host giả mạo, oEmbed
  hooks.js                   localStorage và object URL lifecycle
```

FFmpeg chạy trong worker của `@ffmpeg/ffmpeg`. Cấu hình Vite loại FFmpeg khỏi dependency pre-bundling để worker hoạt động ổn định. Bản single-thread không yêu cầu `SharedArrayBuffer` hay header COOP/COEP, phù hợp static hosting như GitHub Pages.

## Giới hạn cần biết

- Audio/video: tối đa **250 MB/tệp** trong UI. Tệp dài, 4K hoặc WebM có thể xử lý chậm; cần giữ tab mở.
- Ảnh: tối đa **25 MB/ảnh**, **20 ảnh/lô**. GIF động chỉ lấy khung đầu; HEIC/RAW không hỗ trợ trực tiếp.
- Trình duyệt và codec quyết định khả năng decode đầu vào. FFmpeg.wasm không bảo đảm mọi codec/container.
- Link media trực tiếp chỉ preview/mở từ nguồn; không tải qua proxy để vượt CORS hoặc quyền truy cập.
- YouTube metadata dùng oEmbed và thumbnail từ tên miền YouTube; nếu mạng chặn, ứng dụng vẫn lưu link với tên mặc định.
- Kết quả chỉ tồn tại trong tab cho đến khi người dùng tải xuống. Tải lại trang sẽ mất kết quả media chưa lưu.

## Build tĩnh

```bash
npm run build
```

Thư mục `dist/` có thể đưa lên bất kỳ static host nào. `base: "./"` giúp asset chạy cả ở root lẫn subpath.
