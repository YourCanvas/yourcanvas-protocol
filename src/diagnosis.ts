export const MARKS = { key: "[key]", name: "[name]", address: "[address]" } as const;
export type Mark = keyof typeof MARKS;

/** The marks as they stand in scrubbed text, for a reader that wants to show them apart. */
export const MARK_PATTERN = /\[(?:key|name|address)\]/g;

/** The lines of each log a diagnosis holds: its last 200. */
export const DIAGNOSIS_LINES = 200;

/** A longer line is cut, so that no line makes the scrub slow. */
export const LINE_CHARS = 2000;

/** What feedback may hold: its text in characters, its diagnosis in characters, and the whole request in bytes. */
export const FEEDBACK = { textChars: 5000, diagnosisChars: 60_000, bodyBytes: 64 * 1024 } as const;

const KEY = MARKS.key;
const NAME = MARKS.name;
const ADDRESS = MARKS.address;

const SECRET_WORDS = "password|passwd|pwd|passphrase|secret|client_secret|token|access_token|refresh_token|id_token|device_code|user_code|api[_-]?key|apikey|key|code|pin|otp|connectKey|session|sessionid|sid|auth|signature|sig";
const LOOPBACK = new Set(["127.0.0.1", "0.0.0.0", "::1", "::", "localhost"]);
const OURS = /^(?:[a-z0-9-]+\.)*yourcanvas\.ai$/i;
const CONNECT = /^(?:[a-z0-9-]+|\[name\])(\.connect\.yourcanvas\.ai)$/i;
const LAN = /\.(?:local|lan|home|internal|localdomain|intranet|home\.arpa)$/i;

function isIPv4(text: string): boolean {
  const parts = text.split(".");
  return parts.length === 4 && parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255);
}

function isIPv6(text: string): boolean {
  const bare = text.replace(/%[\w.-]+$/, "");
  if (!/^[0-9a-f:.]+$/i.test(bare) || !bare.includes(":")) return false;
  const tail = /(\d{1,3}(?:\.\d{1,3}){3})$/.exec(bare)?.[1];
  if (tail && !isIPv4(tail)) return false;
  const body = tail ? `${bare.slice(0, -tail.length)}0:0` : bare;
  const halves = body.split("::");
  if (halves.length > 2) return false;
  const groups = (s: string) => (s ? s.split(":") : []);
  const all = halves.flatMap(groups);
  if (!all.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return false;
  return halves.length === 2 ? all.length < 8 : all.length === 8;
}

function host(name: string): string {
  const bare = /^\[(.*)\]$/.exec(name)?.[1] ?? name;
  if (LOOPBACK.has(bare.toLowerCase())) return name;
  if (isIPv4(bare) || isIPv6(bare)) return ADDRESS;
  const connect = CONNECT.exec(bare);
  if (connect) return `${NAME}${connect[1]}`;
  if (OURS.test(bare)) return name;
  return ADDRESS;
}

function url(whole: string): string {
  const m = /^([a-z][a-z0-9+.-]*:\/\/)([^/?#\s]*)([^?#\s]*)(\?[^#\s]*)?(#\S*)?$/i.exec(whole);
  if (!m) return whole;
  const [, scheme, authority = "", path = "", query, fragment] = m;
  const at = authority.lastIndexOf("@");
  const user = at === -1 ? "" : `${KEY}@`;
  const hostPort = authority.slice(at + 1);
  const port = /^(.*?)(:\d{1,5})?$/.exec(hostPort)!;
  return `${scheme}${user}${host(port[1]!)}${port[2] ?? ""}${path}${query ? `?${KEY}` : ""}${fragment ? `#${KEY}` : ""}`;
}

function looksLikeKey(run: string): boolean {
  return run.split("/").some((part) => part.length >= 20 && /[A-Z]/.test(part) && /[a-z]/.test(part) && /\d/.test(part));
}

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * `text` with every key, name and address replaced by `[key]`, `[name]` or `[address]`: what the patterns find, and
 * each of `names` (a device's, a home's, a host's own) wherever it stands. Scrubbing again changes nothing.
 */
export function scrub(text: string, { names = [] }: { names?: readonly string[] } = {}): string {
  const known = [...new Set(names.map((n) => n.trim()).filter((n) => n.length >= 3))].sort((a, b) => b.length - a.length);
  return text
    .replace(/-----BEGIN [A-Z0-9 ]+-----[\s\S]*?(?:-----END [A-Z0-9 ]+-----|$)/g, KEY)
    .split("\n")
    .map((line) => scrubLine(line.length > LINE_CHARS ? `${line.slice(0, LINE_CHARS)}…` : line, known))
    .join("\n");
}

function scrubLine(line: string, known: readonly string[]): string {
  let out = line;
  out = out.replace(/\b(Bearer|Basic|Digest|Negotiate|Token)\s+[A-Za-z0-9._~+/=-]{6,}/g, `$1 ${KEY}`);
  out = out.replace(/\b((?:Proxy-)?Authorization|(?:Set-)?Cookie|X-Api-Key)(["']?\s*[:=]\s*)(?!\[key\])\S[^\n]*/gi, `$1$2${KEY}`);
  out = out.replace(/\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}(?:\.[A-Za-z0-9_-]*)?/g, KEY);
  out = out.replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>`]+/gi, (whole) => {
    let end = whole.length;
    while (end > 0 && /[.,;:!?)\]]/.test(whole[end - 1]!) && !(whole[end - 1] === "]" && /\[(?:key|name|address)$/.test(whole.slice(0, end - 1)))) end--;
    return url(whole.slice(0, end)) + whole.slice(end);
  });
  out = out.replace(new RegExp(`(["']?)\\b(${SECRET_WORDS})\\1(\\s*[=:]\\s*)("[^"]*"|'[^']*'|(?!\\[key\\])[^\\s&,;"'<>)]+)`, "gi"), (_, q: string, word: string, sep: string, value: string) => {
    const quote = value.startsWith('"') ? '"' : value.startsWith("'") ? "'" : "";
    return `${q}${word}${q}${sep}${quote}${KEY}${quote}`;
  });
  out = out.replace(/\b[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,}\b/g, ADDRESS);
  out = out.replace(/(\/(?:Users|home)\/)(?!Shared\b|\[name\])[^/\s"'`:;,)]+/g, `$1${NAME}`);
  out = out.replace(/\b([A-Za-z]:[\\/]+(?:Users|Documents and Settings)[\\/]+)(?!Public\b|\[name\])(?:[^\\/"'`:;,)\n]+?(?=[\\/])|[^\\/\s"'`:;,)]+)/gi, `$1${NAME}`);
  out = out.replace(/\b[a-z0-9-]+(\.connect\.yourcanvas\.ai)\b/gi, `${NAME}$1`);
  out = out.replace(/(?<![\w.-])[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:local|lan|home|internal|localdomain|intranet|home\.arpa)\b(?![\w-])/gi, (h) => (LAN.test(h) ? ADDRESS : h));
  out = out.replace(/(?<![\w.:])\d{1,3}(?:\.\d{1,3}){3}(?!\w|\.\d)/g, (ip) => (isIPv4(ip) && !LOOPBACK.has(ip) ? ADDRESS : ip));
  out = out.replace(/\[([0-9a-f:.]+(?:%[\w.-]+)?)\]/gi, (whole, ip: string) => (isIPv6(ip) && !LOOPBACK.has(ip) ? ADDRESS : whole));
  out = out.replace(/(?<![\w:.[])((?:[0-9a-f]{0,4}:){2,7}(?:[0-9a-f]{0,4}|\d{1,3}(?:\.\d{1,3}){3})(?:%[\w.-]+)?)(?![\w:])/gi, (whole, ip: string) => {
    if (!isIPv6(ip) || LOOPBACK.has(ip)) return whole;
    if (!ip.includes("::") && ip.split(":").length < 8) return whole;
    return ADDRESS;
  });
  out = out.replace(/(?<![A-Za-z0-9_+/=-])[A-Za-z0-9_+/-]{32,}={0,2}(?![A-Za-z0-9_+/=-])/g, (run) => (looksLikeKey(run) ? KEY : run));
  out = out.replace(/(?<![0-9a-f])[0-9a-f]{40,}(?![0-9a-f])/gi, KEY);
  out = out.replace(/“[^”\n]+”/g, (q) => (q === `“${NAME}”` ? q : `“${NAME}”`));
  out = out.replace(/([:,]\s|\bdevice\s)[^():,;\n]+? \(([0-9a-f]{32})\)/g, `$1${NAME} ($2)`);
  out = out.replace(/(\bthe name |\bname of this home \(|\bConnect certificate for )(?!\[name\]|(?:of|points|is|was)\b)[a-z0-9-]+(?![\w.-])/g, `$1${NAME}`);
  out = out.replace(/\b(the account|the MCP server) (?!(?:service|is|was|has|of|and|that|it|on|for|to)\b|\[name\])[A-Za-z0-9][\w.@+-]*/g, `$1 ${NAME}`);
  for (const name of known) out = out.replace(new RegExp(`(?<![\\w])${escaped(name)}(?![\\w])`, "gi"), NAME);
  return out;
}

/** `lines` scrubbed together, so a key across lines goes whole, and the last `count` of them. */
export function scrubLines(lines: readonly string[], options: { names?: readonly string[] } = {}, count = DIAGNOSIS_LINES): string[] {
  return scrub(lines.join("\n"), options).split("\n").slice(-count);
}
