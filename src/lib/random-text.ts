import type { Charset } from "./schemas.ts";

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = LOWER.toUpperCase();
const DIGITS = "0123456789";
const SPECIAL = "!@#$%^&*()-_+=[]{}|;:'\",.<>/?";

export const CHARSET_CHARS: Record<Charset, string> = {
  alphabetLowerCase: LOWER,
  alphabetMixedCase: LOWER + UPPER,
  alphaNumeric: LOWER + UPPER + DIGITS,
  alphaNumericSpecial: LOWER + UPPER + DIGITS + SPECIAL,
};

export function randomText({ length, charset, random = Math.random }: { length: number; charset: Charset; random?: () => number }): string {
  const chars = CHARSET_CHARS[charset];
  let out = "";
  for (let i = 0; i < length; i++) out += chars.charAt(Math.floor(random() * chars.length));
  return out;
}
