import { printKey } from "@/lib/auth";

/** An order's fields plus what its paid print links need. Server only: the key is made from the site's secret. */
export const withPrintKey = async (o: { id: string; fields: Record<string, any> }): Promise<Record<string, any>> =>
  ({ ...o.fields, "Order id": o.id, "Print key": o.id ? await printKey(o.id) : "" });
