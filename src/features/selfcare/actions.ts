import { db } from "@/database/db";
import type { Product, Slot } from "@/types/schema";

const keyOf = (p: string, date: string, slot: Slot) => `${p}:${date}:${slot}`;
/** Ticks or unticks products for one morning or evening. */
export async function markProducts(products: Product[], date: string, slot: Slot, on: boolean): Promise<void> {
  if (on) await db.productUses.bulkPut(products.map((p) => ({ id: keyOf(p.id, date, slot), productId: p.id, date, slot, createdAt: Date.now() })));
  else await db.productUses.bulkDelete(products.map((p) => keyOf(p.id, date, slot)));
}
