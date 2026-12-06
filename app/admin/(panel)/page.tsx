import Link from "next/link";
import DeleteButton from "@/components/DeleteButton";
import { listPlaces } from "@/lib/place-service";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const places = await listPlaces();

  return (
    <main className="mx-auto max-w-5xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Mekanlar</h1>
        <Link href="/admin/yeni" className="rounded-lg bg-indigo-600 px-4 py-2 text-white">
          + Yeni Mekan
        </Link>
      </div>

      <div className="divide-y rounded-2xl bg-white shadow-sm">
        {places.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="font-medium">{p.name}</p>
              <p className="text-xs text-slate-500">Mesaj ID: {p.id}</p>
            </div>
            <div className="flex gap-4 text-sm">
              <Link href={`/m/${p.id}`} target="_blank" className="text-slate-600 hover:underline">
                Görüntüle
              </Link>
              <Link href={`/admin/${p.id}`} className="text-indigo-600 hover:underline">
                Düzenle / QR
              </Link>
              <DeleteButton id={p.id} name={p.name} />
            </div>
          </div>
        ))}
        {places.length === 0 && <p className="p-6 text-slate-500">Henüz mekan eklenmemiş.</p>}
      </div>
    </main>
  );
}
