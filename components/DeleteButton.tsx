"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function DeleteButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (!confirm(`"${name}" silinsin mi? Discord'daki mesaj kalıcı olarak silinecek.`)) return;
    setBusy(true);
    const res = await fetch(`/api/places/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      alert("Silinemedi");
      return;
    }
    router.refresh();
  }

  return (
    <button onClick={onClick} disabled={busy} className="text-red-600 hover:underline disabled:opacity-50">
      {busy ? "Siliniyor..." : "Sil"}
    </button>
  );
}
