import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { fail } from "@/lib/http";
import { parseFields, parseRemoveIds } from "@/lib/place-data";
import { parseMediaForm } from "@/lib/uploads";
import { deletePlace, updatePlace } from "@/lib/place-service";

type Ctx = { params: Promise<{ id: string }> };

// Güncelleme: Discord'daki mevcut mesaj aynı ID ile düzenlenir
export async function PUT(req: Request, { params }: Ctx) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  try {
    const { id } = await params;
    const form = await req.formData();
    const fields = parseFields(form);
    const removeIds = parseRemoveIds(form);
    const files = await parseMediaForm(form);
    await updatePlace(id, fields, removeIds, files);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

// Silme: Discord mesajı tamamen silinir
export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  try {
    const { id } = await params;
    await deletePlace(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
