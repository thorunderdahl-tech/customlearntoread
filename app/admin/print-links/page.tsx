import PrintLinks from "./PrintLinks";

export const dynamic = "force-dynamic";
export const metadata = { title: "Print links | Admin", robots: { index: false, follow: false } };

export default function Page() {
  return <PrintLinks />;
}
