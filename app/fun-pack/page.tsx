import { mayPrint } from "@/lib/auth";
import { FUN_PACK, money } from "@/lib/products";
import FunPack from "./FunPack";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Printable reading fun pack",
  description: "A reading certificate, bookmarks and a reading path with your child's name and favorite things. Print it at home.",
};

export default async function FunPackPage({ searchParams }: { searchParams: { o?: string; k?: string } }) {
  return <FunPack paid={await mayPrint(searchParams)} price={money(FUN_PACK.priceCents)} note={FUN_PACK.note || ""} />;
}
