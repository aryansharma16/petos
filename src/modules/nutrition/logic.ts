/** Units, stock and calories for food. Pure, so the server, the browser and tests share it. */

export const AMOUNT_UNITS = { kg: "kg", g: "g", l: "litres", ml: "ml", pieces: "pieces" } as const;
export type AmountUnit = keyof typeof AMOUNT_UNITS;

/** What amounts are stored in: grams, millilitres or pieces (cans, sachets, scoops). */
export type Measure = "g" | "ml" | "piece";

const BASE: Record<AmountUnit, [Measure, number]> = { kg: ["g", 1000], g: ["g", 1], l: ["ml", 1000], ml: ["ml", 1], pieces: ["piece", 1] };

export const measureOf = (unit: AmountUnit) => BASE[unit][0];

/** "1.5" kg becomes 1500 g. Kept to two decimals, so half a can stays half a can. */
export function toBase(amount: string, unit: AmountUnit) {
  const [measure, factor] = BASE[unit];
  return { measure, amount: Math.round(Number(amount) * factor * 100) / 100 };
}

const number = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value);

/** "11.4 kg", "850 g", "1.2 l", "3 pieces". */
export function formatAmount(amount: number, measure: Measure) {
  if (measure === "piece") return `${number(amount)} ${amount === 1 ? "piece" : "pieces"}`;
  const big = measure === "g" ? "kg" : "l";
  return Math.abs(amount) >= 1000 ? `${number(amount / 1000)} ${big}` : `${number(amount)} ${measure}`;
}

/** Back into a form: the larger unit when it reads better. */
export function toInput(amount: number, measure: Measure): { amount: string; unit: AmountUnit } {
  if (measure === "piece") return { amount: String(amount), unit: "pieces" };
  if (amount >= 1000) return { amount: String(amount / 1000), unit: measure === "g" ? "kg" : "l" };
  return { amount: String(amount), unit: measure };
}

/** "07:30, 18:00" or "7:30 18:00" as sorted, unique times. Null when any part isn't a time. */
export function parseTimes(text: string): string[] | null {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  const times = parts.map((part) => {
    const match = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/.exec(part);
    return match ? `${match[1].padStart(2, "0")}:${match[2]}` : null;
  });
  if (times.includes(null)) return null;
  return [...new Set(times as string[])].sort();
}

/** "7:30 AM" style labels are left to the browser; this is the plain 24-hour form. */
export const formatTimes = (times: string[]) => times.join(", ");

export type StockStatus = "OUT" | "LOW" | "OK";

export const STOCK_LABELS: Record<StockStatus, string> = { OUT: "Out of stock", LOW: "Reorder soon", OK: "In stock" };

/** How a food's stock stands, from what is left, the warning level, and how fast plans use it. */
export function stockOf(food: { stock: number; lowAt: number | null }, dailyUse: number) {
  const daysLeft = dailyUse > 0 ? Math.floor(food.stock / dailyUse) : null;
  let status: StockStatus = "OK";
  if (food.stock <= 0) status = "OUT";
  else if ((food.lowAt !== null && food.stock <= food.lowAt) || (daysLeft !== null && daysLeft <= 7)) status = "LOW";
  return { daysLeft, status };
}

/** Calories a day from a food's energy (per 100 g, per 100 ml, or per piece) and the amount eaten a day. */
export function caloriesPerDay(kcal: number | null, measure: Measure, dailyAmount: number) {
  if (kcal === null || dailyAmount <= 0) return null;
  return Math.round(measure === "piece" ? kcal * dailyAmount : (kcal * dailyAmount) / 100);
}
