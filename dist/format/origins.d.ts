/** A name that may stand for a secret: never a query key of an MCP address, nor a place an account's name is read from. */
export declare const SECRET_NAME: RegExp;
/**
 * Why an MCP server's address may hold a secret, or undefined when it holds none: a user or password, or a query
 * parameter whose name may carry a key or token (`?token=`). A key goes on the app's own screen, never in an address.
 */
export declare function secretInAddress(address: string): "user" | "query" | undefined;
/** The suffix of a narrow pattern `https://*.<suffix>` (source format 14), or undefined for any other entry. */
export declare const patternSuffix: (entry: string) => string | undefined;
/**
 * True when `origin` is an entry of the list: the same scheme, host and port. A narrow pattern `https://*.<suffix>`
 * holds an https origin on its default port whose host is exactly one label more than the suffix: never a host with a
 * further dot, never the bare suffix. A host that ends in a dot, or holds a `*`, is on none.
 */
export declare function onList(list: Iterable<string>, origin: string): boolean;
