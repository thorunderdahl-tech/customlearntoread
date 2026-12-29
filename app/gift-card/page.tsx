import { mayPrint } from "@/lib/auth";
import { FUN_PACK, money } from "@/lib/products";
import GiftCard from "./GiftCard";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Printable gift card",
  description: "A card to print and hand over while we make their book. It comes in the fun pack.",
};

export default async function GiftCardPage({ searchParams }: { searchParams: { o?: string; k?: string } }) {
  return <GiftCard paid={await mayPrint(searchParams)} price={money(FUN_PACK.priceCents)} note={FUN_PACK.note || ""} />;
}
