// Form-data dosyalarını doğrular ve belleğe alır. Discord'a gönderim place-service'te yapılır.
import { getConfig } from "./config";
import { AppError } from "./errors";
import { MEDIA_RULES, type MediaRole, type UploadedFile } from "./place-data";

const MB = 1024 * 1024;

export async function parseMediaForm(form: FormData, roles?: MediaRole[]): Promise<UploadedFile[]> {
  const { maxUploadBytes, maxUploadMb } = getConfig();
  const want = (r: MediaRole) => !roles || roles.includes(r);
  const out: UploadedFile[] = [];

  const add = async (value: FormDataEntryValue | null, role: MediaRole) => {
    if (!(value instanceof File) || value.size === 0) return;

    if (!MEDIA_RULES[role][value.type]) {
      throw new AppError(`Desteklenmeyen dosya türü: ${value.type || "bilinmiyor"} (${value.name})`);
    }
    if (value.size > maxUploadBytes) {
      const sizeMb = (value.size / MB).toFixed(1);
      throw new AppError(
        `"${value.name}" ${sizeMb} MB; Discord yükleme sınırı ${maxUploadMb} MB. ` +
          `Büyük videolar için YouTube/Vimeo linki kullanın.`
      );
    }
    out.push({ role, type: value.type, data: Buffer.from(await value.arrayBuffer()) });
  };

  if (want("image")) for (const v of form.getAll("images")) await add(v, "image");
  if (want("audio")) for (const v of form.getAll("audio")) await add(v, "audio");
  if (want("video")) await add(form.get("video"), "video");
  if (want("logo")) await add(form.get("logo"), "logo");

  return out;
}
