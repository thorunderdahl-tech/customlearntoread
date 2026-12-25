import { Resend } from "resend";
import { emailDrafts, emailHtml } from "@/lib/orderEmails";

function field(label: string, value?: string) {
  if (!value || !value.trim()) return "";
  return `<tr><td style="padding:6px 12px;font-weight:700;background:#f3eadb;border:1px solid #eadccb;vertical-align:top">${label}</td><td style="padding:6px 12px;border:1px solid #eadccb;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`;
}
export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function buildOrderEmail(meta: Record<string, string>, opts: { orderType: string; amount: string; stripeId: string }) {
  const rows = [
    field("Product", meta.product_name),
    field("Add-ons", meta.add_ons),
    field("Order type", opts.orderType),
    field("Amount", opts.amount),
    field("Stripe ID", opts.stripeId),
    field("Parent name", meta.parent_name),
    field("Parent email", meta.parent_email),
    field("Child name", meta.child_name),
    field("Age", meta.child_age),
    field("Reading level", meta.reading_level),
    field("Parent read-along", meta.parent_read_along),
    field("Pronouns", meta.pronouns),
    field("Hair", meta.hair),
    field("Eyes", meta.eyes),
    field("Skin tone", meta.skin_tone),
    field("Glasses / accessories", meta.glasses),
    field("Clothing", meta.clothing),
    field("Look notes", meta.look_notes),
    field("Theme 1", meta.theme_1),
    field("Theme 2", meta.theme_2),
    field("Theme 3", meta.theme_3),
    field("Lesson", meta.lesson),
    field("Special details", meta.special_details),
    field("Shipping address", meta.shipping_address),
    field("Other notes", meta.other_notes),
    field("Gift message", meta.gift_message),
    field("Which one is the child", meta.photo_note),
    field("Wants to see two pictures first", meta.preview_first),
    (meta.photos || "").trim() ? `<tr><td style="padding:6px 12px;font-weight:700;background:#f3eadb;border:1px solid #eadccb;vertical-align:top">Child reference photos</td><td style="padding:6px 12px;border:1px solid #eadccb">${meta.photos.split(/\s+/).filter(Boolean).map((u: string) => `<a href="${escapeHtml(u)}" target="_blank" rel="noopener" style="display:inline-block;margin:4px 6px 0 0"><img src="${escapeHtml(u)}" alt="Child reference photo" style="max-width:140px;max-height:140px;border-radius:8px;border:1px solid #eadccb" /></a>`).join("")}</td></tr>` : "",
    (meta.theme_photos || "").trim() ? `<tr><td style="padding:6px 12px;font-weight:700;background:#f3eadb;border:1px solid #eadccb;vertical-align:top">Theme reference photos</td><td style="padding:6px 12px;border:1px solid #eadccb">${meta.theme_photos.split(/\s+/).filter(Boolean).map((u: string) => `<a href="${escapeHtml(u)}" target="_blank" rel="noopener" style="display:inline-block;margin:4px 6px 0 0"><img src="${escapeHtml(u)}" alt="Theme reference photo" style="max-width:140px;max-height:140px;border-radius:8px;border:1px solid #eadccb" /></a>`).join("")}</td></tr>` : "",
  ].filter(Boolean).join("");
  return `<div style="font-family:Inter,system-ui,sans-serif;max-width:680px"><h2 style="font-size:22px;margin:0 0 12px">New order - ${escapeHtml(meta.product_name || "Custom book")}</h2><p style="color:#46536a;margin:0 0 18px">${opts.stripeId ? "Paid through Stripe." : "Placed with a free code. Nothing was charged."}</p><table style="border-collapse:collapse;width:100%;font-size:14px">${rows}</table></div>`;
}

/** The two emails every new order sends: one to us, one to the family. Each stands alone, so one failing
 * never blocks the other. The Airtable row is the lasting record either way. */
export async function sendNewOrderEmails(meta: Record<string, string>, opts: { orderType: string; amount: string; stripeId: string }): Promise<{ owner: boolean; family: boolean }> {
  const done = { owner: false, family: false };
  const key = process.env.RESEND_API_KEY;
  const owners = (process.env.OWNER_EMAIL || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!key || !owners.length) {
    console.warn("RESEND_API_KEY / OWNER_EMAIL not configured - skipping order emails");
    return done;
  }
  const from = process.env.FROM_EMAIL || "orders@customlearntoread.com";
  const resend = new Resend(key);
  try {
    const { error } = await resend.emails.send({
      from, to: owners, reply_to: meta.parent_email || undefined,
      subject: `New order: ${meta.child_name || "custom book"} (${meta.product_name || ""})${opts.stripeId ? "" : ", free code"}`,
      html: buildOrderEmail(meta, opts),
    });
    done.owner = !error;
    if (error) console.error("owner order email failed", error.message);
  } catch (e) {
    console.error("owner order email failed", (e as Error)?.message);
  }
  if (meta.parent_email) {
    const d = emailDrafts({ "Child name": meta.child_name, "Parent name": meta.parent_name, Product: meta.product_name, "Preview first": meta.preview_first, "Add-ons": meta.add_ons })[0];
    try {
      const { error } = await resend.emails.send({ from, to: meta.parent_email, reply_to: owners, subject: d.subject, html: emailHtml(d.body), text: d.body });
      done.family = !error;
      if (error) console.error("customer confirmation email failed", error.message);
    } catch (e) {
      console.error("customer confirmation email failed", (e as Error)?.message);
    }
  }
  return done;
}
