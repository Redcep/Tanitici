// Mekan CRUD işlemleri. Tüm veri Discord kanalındaki mesajlarda tutulur.
import { randomUUID } from "crypto";
import { getConfig, LIMITS } from "./config";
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
  type Role,
  type UploadedFile,
} from "./place-data";

export type Media = { id: string; filename: string; url: string; role: MediaRole };

export type PlaceView = {
  id: string;
  data: PlaceData;
  message: DiscordMessage;
  images: Media[];
  audios: Media[];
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

const EXTRA_CONTENT = "📎 ek medya";
const isGallery = (role: Role | null) => role === "image" || role === "audio";

async function loadExtras(ids: string[] = []): Promise<DiscordMessage[]> {
  const msgs = await Promise.all(ids.map(fetchMessage));
  return msgs.filter((m): m is DiscordMessage => m !== null);
}

const toOutgoing = (f: UploadedFile): OutgoingFile => ({
  filename: `${f.role}-${randomUUID()}${extFor(f.role, f.type)}`,
  type: f.type,
  data: f.data,
});

// Dosyaları mesaj sınırlarına göre gruplar (en fazla 10 dosya ve toplam boyut)
function batches(files: UploadedFile[]): UploadedFile[][] {
  const max = getConfig().maxUploadBytes;
  const out: UploadedFile[][] = [];
  let size = 0;
  for (const f of files) {
    const last = out[out.length - 1];
    if (!last || last.length >= LIMITS.maxAttachments || size + f.data.length > max) {
      out.push([f]);
      size = f.data.length;
    } else {
      last.push(f);
      size += f.data.length;
    }
  }
  return out;
}

// Yalnızca bu uygulamanın (botun) mesajlarını kabul eder
export async function getPlace(id: string): Promise<PlaceView | null> {
  if (!MESSAGE_ID.test(id)) return null;

  const msg = await fetchMessage(id);
  if (!msg) return null;
  if (msg.author.id !== (await getBotUserId())) return null;

  const data = await readData(msg);
  if (!data) return null;

  const extras = await loadExtras(data.extra);
  const media = [msg, ...extras].flatMap((m) => m.attachments).map(toMedia).filter((m): m is Media => m !== null);
  return {
    id,
    data,
    message: msg,
    images: media.filter((m) => m.role === "image"),
    audios: media.filter((m) => m.role === "audio"),
    video: media.find((m) => m.role === "video") ?? null,
    logo: media.find((m) => m.role === "logo") ?? null,
  };
}

export async function listPlaces(): Promise<{ id: string; name: string }[]> {
  const msgs = await listBotMessages(3000);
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
  const extras = await loadExtras(data.extra);

  const keep = existing.filter((a) => {
    const role = roleOf(a.filename);
    if (!role || role === "data") return false;      // eski data.json her zaman yenilenir
    if (removed.has(a.id)) return false;             // kullanıcı kaldırdı
    if (!isGallery(role) && newRoles.has(role)) return false; // video/logo yenisiyle değişir
    return true;
  });
  const extraPlan = extras.map((m) => ({ m, left: m.attachments.filter((a) => !removed.has(a.id)) }));

  const all = [...keep, ...extraPlan.flatMap((e) => e.left)];
  const count = (role: Role) =>
    all.filter((a) => roleOf(a.filename) === role).length + files.filter((f) => f.role === role).length;
  if (count("image") > LIMITS.maxImages) {
    throw new AppError(`En fazla ${LIMITS.maxImages} fotoğraf ekleyebilirsiniz`);
  }
  if (count("audio") > LIMITS.maxAudio) {
    throw new AppError(`En fazla ${LIMITS.maxAudio} ses kaydı ekleyebilirsiniz`);
  }

  const created: string[] = [];
  let id: string;
  try {
    for (const group of batches(files.filter((f) => isGallery(f.role)))) {
      created.push((await createMessage(EXTRA_CONTENT, group.map(toOutgoing))).id);
    }
    const extra = [...extraPlan.filter((e) => e.left.length).map((e) => e.m.id), ...created];
    const { content, dataFile } = encodePlace({ ...data, extra });
    const outgoing = files.filter((f) => !isGallery(f.role)).map(toOutgoing);
    if (dataFile) outgoing.push(dataFile);
    if (keep.length + outgoing.length > LIMITS.maxAttachments) {
      throw new AppError("Ana mesajda yer kalmadı; bazı eski medyaları kaldırın");
    }
    const msg = current
      ? await editMessage(current.id, content, keep.map((a) => a.id), outgoing)
      : await createMessage(content, outgoing);
    id = msg.id;
  } catch (e) {
    await Promise.allSettled(created.map(deleteMessage)); // yarım kalan yüklemeyi temizle
    throw e;
  }

  // Kaldırılan medyalar ana mesaj kaydedildikten sonra silinir
  for (const { m, left } of extraPlan) {
    if (!left.length) await deleteMessage(m.id);
    else if (left.length < m.attachments.length) await editMessage(m.id, EXTRA_CONTENT, left.map((a) => a.id), []);
  }
  return id;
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
  for (const extraId of place.data.extra ?? []) await deleteMessage(extraId);
  await deleteMessage(id);
}
