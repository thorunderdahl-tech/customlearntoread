import { NextRequest, NextResponse } from "next/server";
import { del, list } from "@vercel/blob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Print files waiting for a printer to pick them up. Sign-in is checked by middleware (/api/admin/*).
// Only names that start with "print-" show here or can be deleted here, never a family's finished book.
const PREFIX = "books/print-";
const OURS = /^books\/print-[a-z0-9-]{20,74}\.pdf$/;

export async function GET() {
  const { blobs } = await list({ prefix: PREFIX, limit: 200 });
  return NextResponse.json({ files: blobs.map((b) => ({ path: b.pathname, url: b.url, size: b.size, at: b.uploadedAt })) });
}

export async function DELETE(req: NextRequest) {
  const { path } = (await req.json().catch(() => ({}))) as { path?: string };
  if (!path || !OURS.test(path)) return NextResponse.json({ error: "Not a print file" }, { status: 400 });
  const { blobs } = await list({ prefix: path, limit: 1 });
  if (blobs[0]?.pathname === path) await del(blobs[0].url);
  return NextResponse.json({ ok: true });
}
