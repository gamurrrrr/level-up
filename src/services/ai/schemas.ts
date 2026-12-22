/** What we accept back from an AI. Anything that does not fit is thrown away, never saved. */
import { z } from "zod";
const num = z.number().finite().min(0).max(5000);
export const mealReply = z.object({
  items: z.array(z.object({
    name: z.string().min(1).max(120), quantity: z.number().positive().max(100), serving: z.string().min(1).max(60), grams: num.nullable(),
    kcal: num, protein: num, carbs: num, fat: num, fibre: num.nullable(),
    groceryId: z.string().nullable(), note: z.string().max(200).nullable(),
  })).max(30),
  question: z.string().max(300).nullable(),
});
export type MealReply = z.infer<typeof mealReply>;
export const receiptReply = z.object({ items: z.array(z.object({ name: z.string().min(1).max(200), brand: z.string().max(100).nullable(), quantity: z.string().max(30).nullable() })).max(150) });
export type ReceiptReply = z.infer<typeof receiptReply>;
export const coachReply = z.object({ text: z.string().min(1).max(900) });
export const TASKS = { meal: mealReply, receipt: receiptReply, coach: coachReply } as const;
export type Task = keyof typeof TASKS;
