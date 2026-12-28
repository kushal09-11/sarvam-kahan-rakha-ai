/** A number people can call: 3 to 15 digits, with spaces and dashes, and + only at the start. */
export function isPhone(s: string): boolean {
  const n = s.replace(/\D/g, '').length;
  return /^\+?[0-9 -]+$/.test(s) && n >= 3 && n <= 15;
}
export const telLink = (s: string) => `tel:${s.replace(/[^0-9+]/g, '')}`;
