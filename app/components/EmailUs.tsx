import { CONTACT_EMAIL } from "@/lib/contact";

/** "Questions? Email us." On the home page, landing pages and order form. */
export default function EmailUs({ lead = "Still have a question?" }: { lead?: string }) {
  return (
    <p className="email-us">
      {lead} Email us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
    </p>
  );
}
