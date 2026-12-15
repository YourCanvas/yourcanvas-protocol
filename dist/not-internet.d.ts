type NotInternet = "this-machine" | "elsewhere";
/** An IPv6 address as its 16 bytes, or undefined. */
export declare function v6Bytes(ip: string): number[] | undefined;
/** The IPv4 address an IPv6 one writes (mapped ::ffff:a.b.c.d or compatible ::a.b.c.d), or undefined. */
export declare function asIPv4(ip: string): string | undefined;
/**
 * What `ip` is when it is not on the internet, or undefined when it is. An IPv4 address written in IPv6 counts as
 * that IPv4 address; what is not an address counts as this machine.
 */
export declare function notInternet(ip: string): NotInternet | undefined;
export {};
