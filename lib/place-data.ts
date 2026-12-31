// Mekan verisinin şekli, JSON kodlama/çözme ve form ayrıştırma. Tarayıcıda da kullanılabilir.
import type { OutgoingFile } from "./discord";
import { AppError } from "./errors";
import { LIMITS } from "./config";

export const MARKER = "mekan-discord";
export const HEADER = "🏛️ ";

export const DOT_STYLES = [
  "square",
  "dots",
  "rounded",
  "extra-rounded",
  "classy",
  "classy-rounded",
] as const;
export type DotStyle = (typeof DOT_STYLES)[number];

export type QrSettings = {
  dotsColor: string;
  backgroundColor: string;
  dotsStyle: DotStyle;
};

export const DEFAULT_QR: QrSettings = {
  dotsColor: "#1e293b",
  backgroundColor: "#ffffff",
  dotsStyle: "rounded",
};

// Discord'da mesaj JSON'u: mekan metinleri ve QR ayarları
export type PlaceData = {
  app: typeof MARKER;
  v: 1;
  name: string;
  summary: string | null;
  description: string | null;
  history: string | null;
  videoUrl: string | null;
  coords?: string | null;    // "enlem,boylam"
  visitInfo?: string | null;
  extra?: string[];          // ek medya mesajlarının ID'leri
  qr: QrSettings;
};

export type PlaceFields = Pick<PlaceData, "name" | "summary" | "description" | "history" | "videoUrl" | "coords" | "visitInfo">;

export type MediaRole = "image" | "audio" | "video" | "logo";
export type Role = MediaRole | "data";

// Dosya adının başındaki rol, medyanın ne olduğunu belirler (ör. "image-<uuid>.jpg")
export const MEDIA_RULES: Record<MediaRole, Record<string, string>> = {
  image: { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" },
  logo: { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" },
  audio: { "audio/mpeg": ".mp3", "audio/wav": ".wav", "audio/x-wav": ".wav", "audio/mp4": ".m4a", "audio/x-m4a": ".m4a", "audio/ogg": ".ogg" },
  video: { "video/mp4": ".mp4" },
};

export type UploadedFile = { role: MediaRole; type: string; data: Buffer };

export function roleOf(filename: string): Role | null {
  if (filename === "data.json") return "data";
  const m = /^(image|audio|video|logo)-/.exec(filename);
  return m ? (m[1] as MediaRole) : null;
}

export function extFor(role: MediaRole, type: string): string {
  return MEDIA_RULES[role][type];
}

export function isPlaceData(x: unknown): x is PlaceData {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return o.app === MARKER && typeof o.name === "string";
}

// Mesaj içeriğine göm: "🏛️ Ad\n```json\n{...}\n```". Sığmazsa data.json eki kullanılır.
export function encodePlace(data: PlaceData): { content: string; dataFile: OutgoingFile | null } {
  const header = `${HEADER}${data.name.slice(0, 100)}`;
  const json = JSON.stringify(data);
  const inline = `${header}\n\`\`\`json\n${json}\n\`\`\``;

  if (inline.length <= 1900 && !json.includes("```")) {
    return { content: inline, dataFile: null };
  }
  return {
    content: header,
    dataFile: { filename: "data.json", type: "application/json", data: Buffer.from(json, "utf8") },
  };
}

export function extractInlineData(content: string): PlaceData | null {
  const m = /```json\n([\s\S]*?)\n```/.exec(content);
  if (!m) return null;
  try {
    const parsed = JSON.parse(m[1]);
    return isPlaceData(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function sanitizeQr(raw: unknown): QrSettings {
  const o = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const hex = (v: unknown, fallback: string) =>
    typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  return {
    dotsColor: hex(o.dotsColor, DEFAULT_QR.dotsColor),
    backgroundColor: hex(o.backgroundColor, DEFAULT_QR.backgroundColor),
    dotsStyle: DOT_STYLES.includes(o.dotsStyle as DotStyle)
      ? (o.dotsStyle as DotStyle)
      : DEFAULT_QR.dotsStyle,
  };
}

const str = (v: FormDataEntryValue | null) =>
  typeof v === "string" && v.trim() ? v.trim() : null;

function parseCoords(v: string | null): string | null {
  if (!v) return null;
  const m = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(v);
  if (!m || Math.abs(+m[1]) > 90 || Math.abs(+m[2]) > 180) {
    throw new AppError("Koordinat \"39.9255, 32.8663\" biçiminde olmalı");
  }
  return `${m[1]},${m[2]}`;
}

export function parseFields(form: FormData): PlaceFields {
  const name = str(form.get("name"));
  if (!name) throw new AppError("Mekan adı zorunlu");
  if (name.length > 100) throw new AppError("Mekan adı en fazla 100 karakter olabilir");

  const fields = {
    name,
    summary: str(form.get("summary")),
    description: str(form.get("description")),
    history: str(form.get("history")),
    videoUrl: str(form.get("videoUrl")),
    coords: parseCoords(str(form.get("coords"))),
    visitInfo: str(form.get("visitInfo")),
  };

  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === "string" && value.length > LIMITS.maxTextLength) {
      throw new AppError(`${key} en fazla ${LIMITS.maxTextLength} karakter olabilir`);
    }
  }
  if (fields.videoUrl && !/^https?:\/\//i.test(fields.videoUrl)) {
    throw new AppError("Video linki http:// veya https:// ile başlamalı");
  }
  return fields;
}

export function parseRemoveIds(form: FormData): string[] {
  try {
    const v = JSON.parse(String(form.get("removeIds") ?? "[]"));
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function newPlaceData(fields: PlaceFields): PlaceData {
  return { app: MARKER, v: 1, ...fields, qr: DEFAULT_QR };
}
