// Barcodes of packaged products: EAN-13, EAN-8, UPC-A and UPC-E (GTIN family).
// off.db keeps 8 or 13 digits, because Open Food Facts stores a UPC-A as an EAN-13
// with a leading zero; an own product may hold the code exactly as typed.

export type BarcodeKind = 'ean13' | 'ean8' | 'upc_a' | 'upc_e' | 'manual';

/** The kinds the scanner is set to read (expo-camera's names); the rest count as typed. */
export const SCANNED_KINDS = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

export function kindOfScan(type: string): BarcodeKind {
  return (SCANNED_KINDS as readonly string[]).includes(type) ? (type as BarcodeKind) : 'manual';
}

export function cleanBarcode(text: string): string {
  return text.replace(/\D/g, '');
}

/** GTIN check digit: weights 3 and 1 from the right, excluding the check digit itself. */
function checkDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const digit = Number(body[body.length - 1 - i]);
    sum += i % 2 === 0 ? digit * 3 : digit;
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidGtin(code: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return false;
  return checkDigit(code.slice(0, -1)) === Number(code[code.length - 1]);
}

/**
 * A code the app accepts: a GTIN with its check digit, or a UPC-E, whose check digit is
 * the one of its UPC-A form (so the EAN-8 rule rejects most of them).
 */
export function isValidBarcode(code: string): boolean {
  return isValidGtin(code) || expandUpcE(code) !== null;
}

/**
 * How an own product keeps its code: a GTIN-14 that starts with 0 is the same product as
 * its 13 digits, which is what the scanner reads and Open Food Facts stores.
 */
export function canonicalBarcode(code: string): string {
  return code.length === 14 && code.startsWith('0') ? code.slice(1) : code;
}

/** The UPC-A form of a UPC-E code (number system 0 or 1), or null if it is not one. */
export function expandUpcE(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [system, d1, d2, d3, d4, d5, d6, check] = code;
  const body =
    d6 <= '2'
      ? `${system}${d1}${d2}${d6}0000${d3}${d4}${d5}`
      : d6 === '3'
        ? `${system}${d1}${d2}${d3}00000${d4}${d5}`
        : d6 === '4'
          ? `${system}${d1}${d2}${d3}${d4}00000${d5}`
          : `${system}${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  const upcA = `${body}${check}`;
  return isValidGtin(upcA) ? upcA : null;
}

/** The forms to look for, in order, so a code is found however it was stored. */
export function barcodeCandidates(code: string, kind: BarcodeKind = 'manual'): string[] {
  const digits = code.length === 14 && code.startsWith('0') ? code.slice(1) : code;
  const candidates = [digits];
  if (digits.length === 12) candidates.push(`0${digits}`);
  if (digits.length === 13 && digits.startsWith('0')) candidates.push(digits.slice(1));
  if (digits.length === 8 && (kind === 'upc_e' || kind === 'manual')) {
    const upcA = expandUpcE(digits);
    if (upcA !== null) candidates.push(upcA, `0${upcA}`);
  }
  return candidates;
}
