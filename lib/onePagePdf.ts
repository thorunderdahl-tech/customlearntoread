/** A one-page US letter PDF holding a single JPEG that fills the page. */
export function onePagePdf(jpg: Uint8Array, w: number, h: number): Blob {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], at: number[] = [];
  let size = 0;
  const add = (x: string | Uint8Array) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n: number, body: string) => { at[n] = size; add(`${n} 0 obj\n${body}`); };
  const draw = "q 612 0 0 792 0 0 cm /I Do Q";
  add("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
  obj(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /I 5 0 R >> >> /Contents 4 0 R >>\nendobj\n");
  obj(4, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream\nendobj\n`);
  obj(5, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
  add(jpg);
  add("\nendstream\nendobj\n");
  const xref = size;
  add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => `${String(at[n]).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}
