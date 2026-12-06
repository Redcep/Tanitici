import PlaceForm from "@/components/PlaceForm";
import { getConfig } from "@/lib/config";

export default function NewPlacePage() {
  const { maxUploadMb } = getConfig();
  return (
    <main className="mx-auto max-w-3xl p-6">
      <PlaceForm maxMb={maxUploadMb} />
    </main>
  );
}
