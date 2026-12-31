import { notFound } from "next/navigation";
import PlaceForm from "@/components/PlaceForm";
import QrCustomizer from "@/components/QrCustomizer";
import { getConfig } from "@/lib/config";
import { getPlace } from "@/lib/place-service";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function EditPlacePage({ params }: Props) {
  const { id } = await params;
  const place = await getPlace(id);
  if (!place) notFound();

  const { siteUrl, maxUploadMb } = getConfig();
  const d = place.data;

  return (
    <main className="grid gap-8 p-6 lg:grid-cols-[1fr_380px]">
      <PlaceForm
        maxMb={maxUploadMb}
        initial={{
          id,
          name: d.name,
          summary: d.summary,
          description: d.description,
          history: d.history,
          videoUrl: d.videoUrl,
          images: place.images.map((i) => ({ id: i.id, url: i.url })),
          audios: place.audios.map((a) => ({ id: a.id, url: a.url })),
          coords: d.coords ?? "",
          visitInfo: d.visitInfo ?? "",
          video: place.video ? { id: place.video.id, url: place.video.url } : null,
        }}
      />
      <div className="lg:sticky lg:top-6 lg:self-start">
        <QrCustomizer
          placeId={id}
          url={`${siteUrl}/m/${id}`}
          initial={d.qr}
          logoUrl={place.logo?.url ?? null}
        />
      </div>
    </main>
  );
}
