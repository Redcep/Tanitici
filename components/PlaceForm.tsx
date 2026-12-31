"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { LIMITS } from "@/lib/config";

export type ExistingMedia = { id: string; url: string };

export type PlaceFormInitial = {
  id: string;
  name: string;
  summary: string | null;
  description: string | null;
  history: string | null;
  videoUrl: string | null;
  coords: string;
  visitInfo: string;
  images: ExistingMedia[];
  audios: ExistingMedia[];
  video: ExistingMedia | null;
};

type Props = { initial?: PlaceFormInitial; maxMb: number };

const { maxImages: MAX_IMAGES, maxAudio: MAX_AUDIO } = LIMITS;
const input =
  "w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500";

export default function PlaceForm({ initial, maxMb }: Props) {
  const router = useRouter();

  const [v, setV] = useState({
    name: initial?.name ?? "",
    summary: initial?.summary ?? "",
    description: initial?.description ?? "",
    history: initial?.history ?? "",
    videoUrl: initial?.videoUrl ?? "",
    coords: initial?.coords ?? "",
    visitInfo: initial?.visitInfo ?? "",
  });

  const [images, setImages] = useState<ExistingMedia[]>(initial?.images ?? []);
  const [audios, setAudios] = useState<ExistingMedia[]>(initial?.audios ?? []);
  const [video, setVideo] = useState<ExistingMedia | null>(initial?.video ?? null);
  const [removeIds, setRemoveIds] = useState<string[]>([]);

  const [newImages, setNewImages] = useState<File[]>([]);
  const [newAudios, setNewAudios] = useState<File[]>([]);
  const [newVideo, setNewVideo] = useState<File | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const previews = useMemo(() => newImages.map((f) => URL.createObjectURL(f)), [newImages]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const onText = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  function removeExisting(m: ExistingMedia, kind: "image" | "audio" | "video") {
    setRemoveIds((prev) => [...prev, m.id]);
    if (kind === "image") setImages((prev) => prev.filter((x) => x.id !== m.id));
    if (kind === "audio") setAudios((prev) => prev.filter((x) => x.id !== m.id));
    if (kind === "video") setVideo(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (images.length + newImages.length > MAX_IMAGES) {
      setError(`En fazla ${MAX_IMAGES} fotoğraf ekleyebilirsiniz`);
      return;
    }
    if (audios.length + newAudios.length > MAX_AUDIO) {
      setError(`En fazla ${MAX_AUDIO} ses kaydı ekleyebilirsiniz`);
      return;
    }
    const tooBig = [...newImages, ...newAudios, newVideo].find(
      (f): f is File => !!f && f.size > maxMb * 1024 * 1024
    );
    if (tooBig) {
      setError(`"${tooBig.name}" ${maxMb} MB sınırını aşıyor. Büyük videolar için YouTube/Vimeo linki kullanın.`);
      return;
    }

    run(async () => {
      const fd = new FormData();
      Object.entries(v).forEach(([k, val]) => fd.append(k, val));
      fd.append("removeIds", JSON.stringify(removeIds));
      newImages.forEach((f) => fd.append("images", f));
      newAudios.forEach((f) => fd.append("audio", f));
      if (newVideo) fd.append("video", newVideo);

      const id = initial?.id;
      const res = await fetch(id ? `/api/places/${id}` : "/api/places", {
        method: id ? "PUT" : "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Kaydedilemedi");

      if (id) {
        window.location.reload(); // yeni medyalar listede görünsün
      } else {
        router.push(`/admin/${data.id}`);
      }
    });
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6 rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-xl font-semibold">{initial ? "Mekanı Düzenle" : "Yeni Mekan"}</h2>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Mekan adı *</span>
        <input name="name" value={v.name} onChange={onText} required maxLength={100} className={input} />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Kısa özet</span>
        <input name="summary" value={v.summary} onChange={onText} className={input} />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Genel açıklama</span>
        <textarea name="description" rows={5} value={v.description} onChange={onText} className={input} />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Tarihi / kültürel bilgiler</span>
        <textarea name="history" rows={5} value={v.history} onChange={onText} className={input} />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Koordinat (Google Earth için)</span>
        <input name="coords" value={v.coords} onChange={onText} placeholder="39.9255, 32.8663" className={input} />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Ziyaret bilgileri (saat, ücret, adres, iletişim)</span>
        <textarea name="visitInfo" rows={3} value={v.visitInfo} onChange={onText} className={input} />
      </label>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          Görseller ({images.length + newImages.length}/{MAX_IMAGES})
        </legend>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []);
            setNewImages((prev) => [...prev, ...picked]);
            e.target.value = "";
          }}
        />
        <div className="grid grid-cols-3 gap-3">
          {images.map((img) => (
            <div key={img.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="h-24 w-full rounded-lg object-cover" />
              <button
                type="button"
                onClick={() => removeExisting(img, "image")}
                className="absolute right-1 top-1 rounded bg-black/60 px-2 text-xs text-white"
              >
                Sil
              </button>
            </div>
          ))}
          {previews.map((src, i) => (
            <div key={src} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-24 w-full rounded-lg object-cover opacity-80 ring-2 ring-indigo-400" />
              <button
                type="button"
                onClick={() => setNewImages((prev) => prev.filter((_, j) => j !== i))}
                className="absolute right-1 top-1 rounded bg-black/60 px-2 text-xs text-white"
              >
                Vazgeç
              </button>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          Sesli rehber ({audios.length + newAudios.length}/{MAX_AUDIO}; MP3, WAV, M4A, OGG)
        </legend>
        {audios.map((a) => (
          <div key={a.id} className="flex items-center gap-3">
            <audio controls preload="none" src={a.url} className="w-full" />
            <button type="button" onClick={() => removeExisting(a, "audio")} className="text-sm text-red-600">Kaldır</button>
          </div>
        ))}
        <input
          type="file"
          multiple
          accept="audio/mpeg,audio/wav,audio/mp4,audio/x-m4a,audio/ogg"
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []);
            setNewAudios((prev) => [...prev, ...picked]);
            e.target.value = "";
          }}
        />
        {newAudios.map((f, i) => (
          <p key={i} className="text-xs text-slate-500">
            {f.name}{" "}
            <button type="button" onClick={() => setNewAudios((p) => p.filter((_, j) => j !== i))} className="text-red-600">Vazgeç</button>
          </p>
        ))}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Tanıtım videosu</legend>
        <input
          name="videoUrl"
          value={v.videoUrl}
          onChange={onText}
          placeholder="YouTube / Vimeo linki (önerilir)"
          className={input}
        />
        <p className="text-xs text-slate-500">
          Veya MP4 yükleyin (en fazla {maxMb} MB). Büyük videolar için link kullanın.
        </p>
        {video && (
          <div className="flex items-center gap-3">
            <video controls src={video.url} className="w-full rounded-lg" />
            <button type="button" onClick={() => removeExisting(video, "video")} className="text-sm text-red-600">
              Kaldır
            </button>
          </div>
        )}
        <input
          type="file"
          accept="video/mp4"
          onChange={(e) => setNewVideo(e.target.files?.[0] ?? null)}
        />
        {newVideo && <p className="text-xs text-slate-500">Seçildi: {newVideo.name}</p>}
      </fieldset>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        disabled={busy}
        className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white disabled:opacity-50"
      >
        {busy ? "Discord'a kaydediliyor..." : "Kaydet"}
      </button>
    </form>
  );
}
