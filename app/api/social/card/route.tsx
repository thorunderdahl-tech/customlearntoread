import { NextRequest, NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { cardOk } from "@/lib/marketing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Draws the picture for a post or ad: a few big words in the books' blue, red and yellow over a book
// cover or one of our drawings. Costs nothing per picture.
const COVERS = ["maya", "pip", "bo", "june"];
const ART = ["dinosaurs", "princesses", "space", "soccer", "football", "basketball", "baseball"];
const COLORS = ["#1f5fa8", "#cf3a2f", "#eea51b"];
const W = 1080, H = 1350;

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const headline = (q.get("h") || "").slice(0, 90), picture = q.get("p") || "maya";
  const cover = COVERS.includes(picture);
  if (!headline || (!cover && !ART.includes(picture))) return NextResponse.json({ error: "Unknown picture" }, { status: 404 });
  if (!(await cardOk(headline, picture, q.get("t")))) return NextResponse.json({ error: "This picture link isn't valid" }, { status: 403 });

  const root = process.cwd();
  const font = await fs.readFile(path.join(root, "assets/fonts/ChelseaMarket-Regular.ttf"));
  const file = path.join(root, "public/art", cover ? `${picture === "maya" ? "charlotte" : picture}-front-c.webp` : `art-${picture}.webp`);
  const art = `data:image/jpeg;base64,${(await sharp(file).resize({ width: 800 }).flatten({ background: "#fff" }).jpeg({ quality: 92 }).toBuffer()).toString("base64")}`;
  const words = headline.split(/\s+/);
  const size = headline.length <= 22 ? 138 : headline.length <= 36 ? 116 : headline.length <= 52 ? 98 : 82;

  // Longer words leave less room, so the cover shrinks until the faces show.
  const lines = Math.ceil((headline.length * size * 0.62) / 930);
  const coverH = Math.min(927, Math.round((H - 104 - 70 - 50 - lines * size * 1.12) * 1.14)), coverW = Math.round((coverH * 800) / 1236);

  const img = new ImageResponse(
    (
      <div style={{ width: W, height: H, background: "#fff", display: "flex", flexDirection: "column", alignItems: "center", fontFamily: "Title", paddingTop: 70, position: "relative", overflow: "hidden" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", width: 960, columnGap: size * 0.3, fontSize: size, lineHeight: 1.12 }}>
          {words.map((w, i) => <span key={i} style={{ color: COLORS[i % 3] }}>{w}</span>)}
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: cover ? "flex-start" : "center", justifyContent: "center", width: W, paddingTop: cover ? 50 : 0, overflow: "hidden" }}>
          {cover
            ? <img src={art} width={coverW} height={coverH} style={{ transform: "rotate(-3deg)", borderRadius: 10, boxShadow: "0 18px 50px rgba(0,0,0,.28)" }} />
            : <img src={art} width={760} height={760} />}
        </div>
        <div style={{ position: "absolute", bottom: 0, left: 0, width: W, height: 104, background: "#1f5fa8", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44 }}>customlearntoread.com</div>
      </div>
    ),
    { width: W, height: H, fonts: [{ name: "Title", data: font, style: "normal", weight: 400 }] },
  );
  const jpg = await sharp(Buffer.from(await img.arrayBuffer())).flatten({ background: "#fff" }).jpeg({ quality: 90 }).toBuffer();
  return new NextResponse(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
}
