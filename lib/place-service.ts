// Mekan CRUD işlemleri. Tüm veri Discord kanalındaki mesajlarda tutulur.
import { randomUUID } from "crypto";
import { LIMITS } from "./config";
import {
  createMessage,
  deleteMessage,
  editMessage,
  fetchMessage,
  getBotUserId,
  listBotMessages,
  type DiscordAttachment,
  type DiscordMessage,
  type OutgoingFile,
} from "./discord";
import { AppError } from "./errors";
import {
  encodePlace,
  extFor,
  extractInlineData,
  HEADER,
  isPlaceData,
  newPlaceData,
  roleOf,
  type MediaRole,
  type PlaceData,
  type PlaceFields,
  type UploadedFile,
} from "./place-data";

export type Media = { id: string; filename: string; url: string; role: MediaRole };

export type PlaceView = {
  id: string;
  data: PlaceData;
  message: DiscordMessage;
  images: Media[];
  audio: Media | null;
  video: Media | null;
  logo: Media | null;
};

const MESSAGE_ID = /^\d{5,25}$/;

// Mesajın veri kısmını okur: önce data.json eki, yoksa içerikteki JSON bloğu
async function readData(msg: DiscordMessage): Promise<PlaceData | null> {
  const file = msg.attachments.find((a) => a.filename === "data.json");
  if (file) {
    const res = await fetch(file.url, { cache: "no-store" });
    if (!res.ok) return null;
    const parsed = await res.json().catch(() => null);
    return isPlaceData(parsed) ? parsed : null;
  }
  return extractInlineData(msg.content);
}

function toMedia(a: DiscordAttachment): Media | null {
  const role = roleOf(a.filename);
  if (!role || role === "data") return null;
  return { id: a.id, filename: a.filename, url: a.url, role };
}

// Yalnızca bu uygulamanın (botun) mesajlarını kabul eder
export async function getPlace(id: string): Promise<PlaceView | null> {
  if (!MESSAGE_ID.test(id)) return null;

  const msg = await fetchMessage(id);
  if (!msg) return null;
  if (msg.author.id !== (await getBotUserId())) return null;

  const data = await readData(msg);
  if (!data) return null;

  const media = msg.attachments.map(toMedia).filter((m): m is Media => m !== null);
  return {
    id,
    data,
    message: msg,
    images: media.filter((m) => m.role === "image"),
    audio: media.find((m) => m.role === "audio") ?? null,
    video: media.find((m) => m.role === "video") ?? null,
    logo: media.find((m) => m.role === "logo") ?? null,
  };
}

export async function listPlaces(): Promise<{ id: string; name: string }[]> {
  const msgs = await listBotMessages();
  return msgs
    .filter(
      (m) =>
        m.content.startsWith(HEADER) &&
        (m.content.includes("```json") || m.attachments.some((a) => a.filename === "data.json"))
    )
    .map((m) => ({ id: m.id, name: m.content.split("\n")[0].slice(HEADER.length) }));
}

export class NotFoundError extends AppError {
  constructor() {
    super("Mekan bulunamadı", 404);
  }
}

type WriteOpts = {
  data: PlaceData;
  current: DiscordMessage | null;
  removeIds: string[];
  files: UploadedFile[];
};

// Ortak yazma: yeni mesaj gönderir veya mevcut mesajı (aynı ID ile) günceller
async function writePlace({ data, current, removeIds, files }: WriteOpts): Promise<string> {
  const existing = current?.attachments ?? [];
  const removed = new Set(removeIds);
  const newRoles = new Set(files.map((f) => f.role));

  const keep = existing.filter((a) => {
    const role = roleOf(a.filename);
    if (!role || role === "data") return false;      // eski data.json her zaman yenilenir
    if (removed.has(a.id)) return false;             // kullanıcı kaldırdı
    if (role !== "image" && newRoles.has(role)) return false; // tekil medya yenisiyle değişir
    return true;
  });

  const keptImages = keep.filter((a) => roleOf(a.filename) === "image").length;
  const newImages = files.filter((f) => f.role === "image").length;
  if (keptImages + newImages > LIMITS.maxImages) {
    throw new AppError(`En fazla ${LIMITS.maxImages} fotoğraf ekleyebilirsiniz`);
  }

  const { content, dataFile } = encodePlace(data);
  const outgoing: OutgoingFile[] = files.map((f) => ({
    filename: `${f.role}-${randomUUID()}${extFor(f.role, f.type)}`,
    type: f.type,
    data: f.data,
  }));
  if (dataFile) outgoing.push(dataFile);

  if (keep.length + outgoing.length > LIMITS.maxAttachments) {
    throw new AppError("Discord mesaj başına en fazla 10 dosya kabul eder; bazı medyaları kaldırın");
  }

  if (current) {
    const msg = await editMessage(current.id, content, keep.map((a) => a.id), outgoing);
    return msg.id;
  }
  const msg = await createMessage(content, outgoing);
  return msg.id;
}

export async function createPlace(fields: PlaceFields, files: UploadedFile[]): Promise<string> {
  return writePlace({ data: newPlaceData(fields), current: null, removeIds: [], files });
}

export async function updatePlace(
  id: string,
  fields: PlaceFields,
  removeIds: string[],
  files: UploadedFile[]
): Promise<string> {
  const place = await getPlace(id);
  if (!place) throw new NotFoundError();
  return writePlace({
    data: { ...place.data, ...fields },
    current: place.message,
    removeIds,
    files,
  });
}

export async function updateQr(
  id: string,
  qr: PlaceData["qr"],
  logo: UploadedFile | null,
  removeLogo: boolean
): Promise<string> {
  const place = await getPlace(id);
  if (!place) throw new NotFoundError();

  const removeIds = removeLogo && place.logo ? [place.logo.id] : [];
  return writePlace({
    data: { ...place.data, qr },
    current: place.message,
    removeIds,
    files: logo ? [logo] : [],
  });
}

export async function deletePlace(id: string): Promise<void> {
  const place = await getPlace(id);
  if (!place) throw new NotFoundError();
  await deleteMessage(id);
}
