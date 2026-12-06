import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getEmbedUrl } from "@/lib/media";
import { getPlace } from "@/lib/place-service";

// Discord CDN linkleri süreli olduğundan her istekte mesaj yeniden çekilir
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

// generateMetadata ve sayfa aynı isteği iki kez yapmasın diye
const loadPlace = cache(getPlace);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const place = await loadPlace(id);
  if (!place) return { title: "Mekan bulunamadı" };
  return { title: place.data.name, description: place.data.summary ?? undefined };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

export default async function VisitorPage({ params }: Props) {
  const { id } = await params;
  const place = await loadPlace(id);
  if (!place) notFound();

  const d = place.data;
  const embed = d.videoUrl ? getEmbedUrl(d.videoUrl) : null;
  const videoSrc = place.video?.url ?? null;
  const heroImage = place.images[0];

  return (
    <main className="min-h-screen bg-stone-50 text-slate-800">
      <header className="relative flex min-h-[320px] items-end overflow-hidden bg-slate-900 text-white md:h-[55vh]">
        {heroImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={heroImage.url} alt={d.name} className="absolute inset-0 h-full w-full object-cover opacity-60" />
        )}
        <div className="relative mx-auto w-full max-w-4xl p-6 pb-10">
          <h1 className="text-4xl font-bold md:text-5xl">{d.name}</h1>
          {d.summary && <p className="mt-3 text-lg text-slate-200">{d.summary}</p>}
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-14 px-4 py-12">
        {d.description && (
          <Section title="Hakkında">
            <p className="whitespace-pre-line leading-relaxed">{d.description}</p>
          </Section>
        )}

        {d.history && (
          <Section title="Tarihçe ve Kültür">
            <p className="whitespace-pre-line leading-relaxed">{d.history}</p>
          </Section>
        )}

        {place.images.length > 0 && (
          <Section title="Galeri">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {place.images.map((img) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={img.id}
                  src={img.url}
                  alt={d.name}
                  loading="lazy"
                  className="aspect-square w-full rounded-xl object-cover"
                />
              ))}
            </div>
          </Section>
        )}

        {place.audio && (
          <Section title="Sesli Rehber">
            <audio controls src={place.audio.url} className="w-full" />
          </Section>
        )}

        {(embed || videoSrc) && (
          <Section title="Tanıtım Videosu">
            {embed ? (
              <iframe
                src={embed}
                title={`${d.name} tanıtım videosu`}
                allowFullScreen
                className="aspect-video w-full rounded-xl"
              />
            ) : (
              <video controls src={videoSrc!} className="w-full rounded-xl" />
            )}
          </Section>
        )}
      </div>
    </main>
  );
}
