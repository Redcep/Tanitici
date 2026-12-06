import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect("/admin/login");

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex items-center justify-between bg-white px-6 py-4 shadow-sm">
        <Link href="/admin" className="font-bold">Mekan Paneli</Link>
        <a href="/api/admin/logout" className="text-sm text-slate-600 hover:text-red-600">
          Çıkış
        </a>
      </header>
      {children}
    </div>
  );
}
