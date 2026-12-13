/**
 * 本地自定义壁纸媒体库（IndexedDB 持久化）：
 * - 同时支持静态图片（PNG / JPG / WebP / GIF / AVIF / SVG）与循环动态视频（MP4 / WebM）
 * - 单文件放宽至 50MB，彻底摆脱 localStorage 5MB 配额限制
 * - 导入时自动生成轻量 16:9 缩略图 Data URL，画廊秒开；播放时按需创建并缓存 ObjectURL
 */

export type CustomWallpaperMediaKind = "image" | "video";

export interface CustomWallpaperMediaMeta {
  id: string;
  name: string;
  kind: CustomWallpaperMediaKind;
  mimeType: string;
  sizeBytes: number;
  thumbnailDataUrl: string;
  createdAt: number;
}

interface StoredMediaRecord extends CustomWallpaperMediaMeta {
  blob: Blob;
}

const DB_NAME = "zkalicode-wallpaper-media";
const DB_VERSION = 1;
const STORE_NAME = "items";
const MAX_MEDIA_BYTES = 50 * 1024 * 1024;
const THUMB_MAX_WIDTH = 420;
const THUMB_MAX_HEIGHT = 236;

const objectUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase> | null = null;

function openMediaDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable"));
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        dbPromise = null;
        reject(request.error ?? new Error("Failed to open IndexedDB"));
      };
    });
  }
  return dbPromise;
}

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `custom-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function detectCustomMediaKind(file: File): CustomWallpaperMediaKind | null {
  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  if (mime.startsWith("video/") || /\.(mp4|webm|m4v|mov)$/u.test(name)) {
    return "video";
  }
  if (mime.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|svg)$/u.test(name)) {
    return "image";
  }
  return null;
}

function drawThumbnailToCanvas(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
): string {
  const ratio = Math.min(
    1,
    THUMB_MAX_WIDTH / Math.max(1, srcWidth),
    THUMB_MAX_HEIGHT / Math.max(1, srcHeight),
  );
  const w = Math.max(1, Math.round(srcWidth * ratio));
  const h = Math.max(1, Math.round(srcHeight * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(source, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.78);
}

async function createImageThumbnail(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Image decode failed"));
      img.src = url;
    });
    return drawThumbnailToCanvas(img, img.naturalWidth || 420, img.naturalHeight || 236);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function createVideoThumbnail(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("Video metadata timeout")), 8000);
      const cleanup = () => window.clearTimeout(timeout);
      video.onloadeddata = () => {
        cleanup();
        resolve();
      };
      video.onerror = () => {
        cleanup();
        reject(new Error("Video decode failed"));
      };
    });

    if (Number.isFinite(video.duration) && video.duration > 0.4) {
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        video.onseeked = done;
        window.setTimeout(done, 1200);
        try {
          video.currentTime = Math.min(0.4, video.duration * 0.15);
        } catch {
          resolve();
        }
      });
    }

    return drawThumbnailToCanvas(video, video.videoWidth || 420, video.videoHeight || 236);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function saveCustomWallpaperMedia(file: File): Promise<CustomWallpaperMediaMeta> {
  const kind = detectCustomMediaKind(file);
  if (!kind) {
    throw new Error("Unsupported file type");
  }
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error("File exceeds 50MB limit");
  }

  const thumbnailDataUrl =
    kind === "video" ? await createVideoThumbnail(file) : await createImageThumbnail(file);

  const record: StoredMediaRecord = {
    id: createId(),
    name: file.name.replace(/\.[^.]+$/u, "").slice(0, 48) || "Custom Wallpaper",
    kind,
    mimeType: file.type || (kind === "video" ? "video/mp4" : "image/jpeg"),
    sizeBytes: file.size,
    thumbnailDataUrl,
    createdAt: Date.now(),
    blob: file,
  };

  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
  });

  const cached = URL.createObjectURL(file);
  objectUrlCache.set(record.id, cached);

  const { blob: _blob, ...meta } = record;
  return meta;
}

export async function listCustomWallpaperMedia(): Promise<CustomWallpaperMediaMeta[]> {
  try {
    const db = await openMediaDb();
    return await new Promise<CustomWallpaperMediaMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredMediaRecord[] | undefined) ?? [];
        const metas = records
          .map(({ blob: _blob, ...meta }) => meta)
          .sort((a, b) => b.createdAt - a.createdAt);
        resolve(metas);
      };
      req.onerror = () => reject(req.error ?? new Error("IndexedDB list failed"));
    });
  } catch {
    return [];
  }
}

export async function resolveCustomWallpaperObjectUrl(
  id: string,
): Promise<{ url: string; kind: CustomWallpaperMediaKind } | null> {
  try {
    const db = await openMediaDb();
    const record = await new Promise<StoredMediaRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredMediaRecord | undefined);
      req.onerror = () => reject(req.error ?? new Error("IndexedDB read failed"));
    });
    if (!record) return null;
    let url = objectUrlCache.get(id);
    if (!url) {
      url = URL.createObjectURL(record.blob);
      objectUrlCache.set(id, url);
    }
    return { url, kind: record.kind };
  } catch {
    return null;
  }
}

export async function deleteCustomWallpaperMedia(id: string): Promise<void> {
  const cached = objectUrlCache.get(id);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(id);
  }
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB delete failed"));
    });
  } catch {
    // ignore cleanup failures
  }
}
