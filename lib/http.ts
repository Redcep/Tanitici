import { NextResponse } from "next/server";
import { AppError } from "./errors";

export function fail(e: unknown) {
  const status = e instanceof AppError ? e.status : 500;
  const message = e instanceof Error ? e.message : "Beklenmeyen hata";
  return NextResponse.json({ error: message }, { status });
}
