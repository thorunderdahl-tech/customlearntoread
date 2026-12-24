const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function trackingLink(v: unknown): string {
  try {
    const u = new URL(String(v || "").trim());
    return u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}

export function shippedEmail(childName: string, tracking: string): string {
  const child = esc(childName.trim());
  const whose = child ? `${child}&rsquo;s book` : "Your book";
  return `<div style="background:#fff8ed;padding:32px 16px;font-family:Inter,system-ui,-apple-system,sans-serif;color:#2f2a24"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;padding:36px 32px;border:1px solid #f0e7d8">
<h1 style="font-family:Georgia,'Times New Roman',serif;font-size:26px;margin:0 0 14px">${whose} is on its way</h1>
<p style="font-size:15px;line-height:1.6;margin:0 0 16px">It left the printer and is headed to you.${tracking ? "" : " We'll reply here with tracking if you'd like it."}</p>
${tracking ? `<p style="text-align:center;margin:24px 0"><a href="${esc(tracking)}" style="background:#2f2a24;color:#fff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:999px;display:inline-block">Track the package</a></p>` : ""}
<p style="font-size:15px;line-height:1.6;margin:0 0 16px"><strong>For the first read:</strong> let ${child || "your reader"} go slowly and sound out each word. The last four pages have words to practice and something to talk about together.</p>
<p style="font-size:14px;line-height:1.6;color:#6b6257;margin:0 0 16px">If anything isn't right when it arrives, reply to this email and we'll fix it. We delete the photos you sent two weeks after your book arrives.</p>
<p style="font-size:14px;color:#6b6257;margin:0">Happy reading,<br>The Custom Learn to Read family</p></div></div>`;
}
