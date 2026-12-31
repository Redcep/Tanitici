import Link from "next/link";
import { listPlaces } from "@/lib/place-service";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q ?? "";
  const needle = q.toLocaleLowerCase("tr");
  const places = (await listPlaces()).filter((p) => p.name.toLocaleLowerCase("tr").includes(needle));

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Mekanları Keşfedin</h1>
      <form>
        <input name="q" defaultValue={q} placeholder="Mekan ara ve Enter'a basın" aria-label="Mekan ara" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
      </form>
      <div className="grid gap-3 sm:grid-cols-2">
        {places.map((p) => (
          <Link key={p.id} href={`/m/${p.id}`} className="rounded-xl border border-slate-200 p-4 font-medium hover:border-indigo-500">
            {p.name}
          </Link>
        ))}
      </div>
      {places.length === 0 && <p className="text-slate-500">Mekan bulunamadı.</p>}
    </main>
  );
}
