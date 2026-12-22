/** Checks a barcode number. The last digit is a check digit, so most typing mistakes are caught. */
export function normaliseBarcode(input: string): string | null {
  const d = input.replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(d.length)) return null;
  const digits = [...d].map(Number);
  const check = digits.pop()!;
  const total = digits.reverse().reduce((a, x, i) => a + x * (i % 2 === 0 ? 3 : 1), 0);
  if ((10 - (total % 10)) % 10 !== check) return null;
  // A 12-digit UPC is the same product as the 13-digit EAN with a zero in front.
  return d.length === 12 ? `0${d}` : d;
}
/** Small packages use a squashed 8-digit UPC-E code. This unfolds it to the full number. */
export function expandUpcE(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [s, a, b, c, d, e, f, check] = code;
  const body = f <= "2" ? `${a}${b}${f}0000${c}${d}${e}` : f === "3" ? `${a}${b}${c}00000${d}${e}` : f === "4" ? `${a}${b}${c}${d}00000${e}` : `${a}${b}${c}${d}${e}0000${f}`;
  return normaliseBarcode(`${s}${body}${check}`);
}
