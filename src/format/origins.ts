const parse = (address: string): URL | null => {
  const url = URL.parse(address);
  return url && !url.hostname.endsWith(".") ? url : null;
};

/** A name that may stand for a secret: never a query key of an MCP address, nor a place an account's name is read from. */
export const SECRET_NAME = /key|token|secret|auth|pass|sig|session|credential/i;

/**
 * Why an MCP server's address may hold a secret, or undefined when it holds none: a user or password, or a query
 * parameter whose name may carry a key or token (`?token=`). A key goes on the app's own screen, never in an address.
 */
export function secretInAddress(address: string): "user" | "query" | undefined {
  const url = URL.parse(address.trim());
  if (!url) return undefined;
  if (url.username || url.password) return "user";
  return [...url.searchParams.keys()].some((k) => SECRET_NAME.test(k)) ? "query" : undefined;
}

const PATTERN = /^https:\/\/\*\.([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/;

/** The suffix of a narrow pattern `https://*.<suffix>` (source format 14), or undefined for any other entry. */
export const patternSuffix = (entry: string): string | undefined => PATTERN.exec(entry)?.[1];

/**
 * True when `origin` is an entry of the list: the same scheme, host and port. A narrow pattern `https://*.<suffix>`
 * holds an https origin on its default port whose host is exactly one label more than the suffix: never a host with a
 * further dot, never the bare suffix. A host that ends in a dot, or holds a `*`, is on none.
 */
export function onList(list: Iterable<string>, origin: string): boolean {
  const url = parse(origin);
  if (!url || url.origin === "null" || url.hostname.includes("*")) return false;
  for (const entry of list) {
    const suffix = patternSuffix(entry);
    if (suffix === undefined ? parse(entry)?.origin === url.origin : underPattern(url, suffix)) return true;
  }
  return false;
}

function underPattern(url: URL, suffix: string): boolean {
  if (url.protocol !== "https:" || url.port !== "" || !url.hostname.endsWith(`.${suffix}`)) return false;
  const label = url.hostname.slice(0, -suffix.length - 1);
  return /^[a-z0-9-]+$/.test(label);
}
