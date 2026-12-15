/**
 * An amount in a currency's smallest unit, as payment services write it (Stripe: 1099 is 10.99 EUR, 500 is 500 JPY),
 * as a number of the currency itself. One table: zero-decimal currencies count whole units, three-decimal ones
 * thousandths, every other currency hundredths, ISK and UGX too, which Stripe still writes with two decimals.
 */
const ZERO = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "VND", "VUV", "XAF", "XOF", "XPF"]);
const THREE = new Set(["BHD", "JOD", "KWD", "OMR", "TND"]);

export const CURRENCY = /^[A-Z]{3}$/;

/** The codes the device knows; a browser without the list takes any well-formed code. */
const KNOWN = typeof Intl.supportedValuesOf === "function" ? new Set(Intl.supportedValuesOf("currency")) : undefined;

export const currencyOf = (v: unknown): string | undefined => {
  const code = typeof v === "string" ? v.toUpperCase() : "";
  return (KNOWN ? KNOWN.has(code) : CURRENCY.test(code)) ? code : undefined;
};

export const fromMinor = (amount: number, currency: string): number => (ZERO.has(currency) ? amount : THREE.has(currency) ? amount / 1000 : amount / 100);
