import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { fail } from "@/lib/http";
import { sanitizeQr } from "@/lib/place-data";
import { parseMediaForm } from "@/lib/uploads";
import { updateQr } from "@/lib/place-service";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  try {
    const { id } = await params;
    const form = await req.formData();

    let raw: unknown = {};
    try {
      raw = JSON.parse(String(form.get("settings") ?? "{}"));
    } catch {
      raw = {};
    }

    const qr = sanitizeQr(raw);
    const logo = (await parseMediaForm(form, ["logo"]))[0] ?? null;
    const removeLogo = form.get("removeLogo") === "1";

    await updateQr(id, qr, logo, removeLogo);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
