import { readFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";

type NotInternet = "this-machine" | "elsewhere";

type Family = "ipv4" | "ipv6";
// One block list per kind and family: a list that holds IPv6 ranges matches an IPv4 address as ::ffff:a.b.c.d, which
// ::/3 holds.
const lists: Record<NotInternet, Record<Family, net.BlockList>> = {
  "this-machine": { ipv4: new net.BlockList(), ipv6: new net.BlockList() },
  elsewhere: { ipv4: new net.BlockList(), ipv6: new net.BlockList() },
};
for (const line of readFileSync(path.join(import.meta.dirname, "..", "data", "not-internet.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [range = "", kind] = line.trim().split(/\s+/);
  const [address = "", prefix] = range.split("/");
  if (kind !== "this-machine" && kind !== "elsewhere") throw new Error(`data/not-internet.txt: ${line} has no kind`);
  const family = net.isIPv6(address) ? "ipv6" : "ipv4";
  lists[kind][family].addSubnet(address, Number(prefix), family);
}

/** An IPv6 address as its 16 bytes, or undefined. */
export function v6Bytes(ip: string): number[] | undefined {
  let text = ip.toLowerCase();
  const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(text)?.[1];
  if (dotted) {
    if (!net.isIPv4(dotted)) return undefined;
    const [a, b, c, d] = dotted.split(".").map(Number) as [number, number, number, number];
    text = `${text.slice(0, -dotted.length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head = "", tail] = text.split("::");
  const groups = (s: string) => (s ? s.split(":") : []);
  const front = groups(head);
  const back = tail === undefined ? [] : groups(tail);
  const fill = tail === undefined ? 0 : 8 - front.length - back.length;
  const all = [...front, ...Array(fill).fill("0"), ...back];
  if (all.length !== 8 || all.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return undefined;
  return all.flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255]);
}

/** The IPv4 address an IPv6 one writes (mapped ::ffff:a.b.c.d or compatible ::a.b.c.d), or undefined. */
export function asIPv4(ip: string): string | undefined {
  if (!net.isIPv6(ip)) return undefined;
  const bytes = v6Bytes(ip);
  if (!bytes || !bytes.slice(0, 10).every((b) => b === 0)) return undefined;
  const mapped = bytes[10] === 0xff && bytes[11] === 0xff;
  const compatible = bytes[10] === 0 && bytes[11] === 0;
  return mapped || compatible ? bytes.slice(12).join(".") : undefined;
}

/**
 * What `ip` is when it is not on the internet, or undefined when it is. An IPv4 address written in IPv6 counts as
 * that IPv4 address; what is not an address counts as this machine.
 */
export function notInternet(ip: string): NotInternet | undefined {
  const v4 = asIPv4(ip) ?? (net.isIPv4(ip) ? ip : undefined);
  const family: Family | undefined = v4 ? "ipv4" : net.isIPv6(ip) ? "ipv6" : undefined;
  if (!family) return "this-machine";
  const address = v4 ?? ip;
  try {
    if (lists["this-machine"][family].check(address, family)) return "this-machine";
    return lists.elsewhere[family].check(address, family) ? "elsewhere" : undefined;
  } catch {
    return "this-machine";
  }
}
