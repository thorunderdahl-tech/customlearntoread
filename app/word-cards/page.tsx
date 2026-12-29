import { mayPrint } from "@/lib/auth";
import { GO_FISH, money } from "@/lib/products";
import WordCards from "./WordCards";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Go Fish cards from their book",
  description: "Cards to print, made from the words in your child's own book.",
};

export default async function WordCardsPage({ searchParams }: { searchParams: { o?: string; k?: string } }) {
  return <WordCards paid={await mayPrint(searchParams)} price={money(GO_FISH.priceCents)} note={GO_FISH.note || ""} />;
}
