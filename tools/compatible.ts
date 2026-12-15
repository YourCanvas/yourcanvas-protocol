type Schema = any;

export interface Contracts {
  openapi: Schema;
  assistantInterface: Schema;
  protocol: number;
  oldest: number;
}

interface Rooted {
  schema: Schema;
  root: Schema;
}

interface Part {
  input?: Rooted;
  output?: Rooted;
  open?: boolean;
  required?: string[];
  params?: Map<string, Rooted>;
  core: boolean;
}

export interface Break {
  what: string;
  how: "gone" | "changed";
  why?: string;
  core: boolean;
}

const jsonOf = (content: Schema) => content?.["application/json"]?.schema;

function parts({ openapi, assistantInterface }: Contracts): Map<string, Part> {
  const all = new Map<string, Part>();
  const at = (schema: Schema, root: Schema): Rooted | undefined => (schema === undefined ? undefined : { schema, root });
  for (const [name, c] of Object.entries<Schema>(assistantInterface.commands ?? {})) all.set(`command ${name}`, { input: at(c.input, assistantInterface), output: at(c.output, assistantInterface), core: false });
  for (const [type, e] of Object.entries<Schema>(assistantInterface.events ?? {})) all.set(`assistant event ${type}`, { output: at(e.data, assistantInterface), core: false });
  for (const [route, operations] of Object.entries<Schema>(openapi.paths ?? {})) {
    for (const [method, op] of Object.entries<Schema>(operations)) {
      if (method === "parameters") continue;
      const ok = Object.entries<Schema>(op.responses ?? {}).find(([status]) => /^2\d\d$/.test(status))?.[1];
      const answer = ok?.$ref ? openapi.components?.responses?.[ok.$ref.split("/").pop()] : ok;
      const byPlace = new Map<string, Schema>();
      for (const p of [...(operations.parameters ?? []), ...(op.parameters ?? [])]) {
        const found = p.$ref ? openapi.components?.parameters?.[p.$ref.split("/").pop()] : p;
        if (found) byPlace.set(`${found.in} ${found.name}`, found);
      }
      const parameters = [...byPlace.values()];
      const required = parameters.filter((p: Schema) => p.required).map((p: Schema) => `${p.in} ${p.name}`);
      const params = new Map<string, Rooted>(parameters.filter((p: Schema) => p.schema).map((p: Schema) => [`${p.in} ${p.name}`, { schema: p.schema, root: openapi }]));
      all.set(`route ${method.toUpperCase()} ${route}`, {
        input: at(jsonOf(op.requestBody?.content), openapi), output: at(jsonOf(answer?.content), openapi),
        open: (op.security ?? openapi.security ?? []).length === 0, required, params, core: false,
      });
    }
  }
  for (const [type, e] of Object.entries<Schema>(openapi["x-events"] ?? {})) all.set(`connection event ${type}`, { output: at(e.schema, openapi), core: false });
  for (const [route, operations] of Object.entries<Schema>(openapi["x-supervisor"]?.paths ?? {})) {
    for (const [method, op] of Object.entries<Schema>(operations)) {
      all.set(`supervisor ${method.toUpperCase()} ${route}`, { open: (op.security ?? openapi.security ?? []).length === 0, core: op["x-core"] === true });
    }
  }
  return all;
}

function resolve({ schema, root }: Rooted, seen: Set<string>): Schema {
  while (schema && typeof schema === "object" && typeof schema.$ref === "string" && schema.$ref.startsWith("#/")) {
    if (seen.has(schema.$ref)) return {};
    seen.add(schema.$ref);
    schema = schema.$ref.slice(2).split("/").reduce((at: Schema, key: string) => at?.[key.replace(/~1/g, "/").replace(/~0/g, "~")], root);
  }
  if (schema && typeof schema === "object" && Array.isArray(schema.allOf)) {
    const merged: Schema = { ...schema, allOf: undefined, properties: { ...schema.properties }, required: [...(schema.required ?? [])] };
    for (const member of schema.allOf) {
      const m = resolve({ schema: member, root }, seen);
      Object.assign(merged.properties, m.properties);
      merged.required.push(...(m.required ?? []));
      merged.type ??= m.type;
      if (m.additionalProperties === false) merged.additionalProperties = false;
    }
    return merged;
  }
  return schema === true || schema === undefined ? {} : schema;
}

function typesOf(s: Schema): Set<string> | undefined {
  const of = (v: unknown) => (v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v);
  if (s.const !== undefined) return new Set([of(s.const)]);
  if (Array.isArray(s.enum)) return new Set(s.enum.map(of));
  if (s.type !== undefined) return new Set([s.type].flat());
  return undefined;
}

const among = (a: string, types: Set<string>) => types.has(a) || (a === "integer" && types.has("number"));

function altName(s: Schema): string {
  if (typeof s.$ref === "string") return s.$ref;
  for (const [field, p] of Object.entries<Schema>(s.properties ?? {})) if (p?.const !== undefined) return `${field}=${p.const}`;
  return [...(typesOf(s) ?? ["any"])].sort().join("|");
}

const LIMITS: Array<[string, "max" | "min"]> = [["maxLength", "max"], ["minLength", "min"], ["maximum", "max"], ["minimum", "min"], ["maxItems", "max"], ["minItems", "min"]];

function differences(was: Rooted, now: Rooted, isOutput: boolean, at = "", within = new Set<string>()): string[] {
  const key = `${isOutput}|${JSON.stringify(was.schema)}|${JSON.stringify(now.schema)}`;
  if (within.has(key)) return [];
  within.add(key);
  try {
    return compared(was, now, isOutput, at, within);
  } finally {
    within.delete(key);
  }
}

function compared(was: Rooted, now: Rooted, isOutput: boolean, at: string, seen: Set<string>): string[] {
  const a = resolve(was, new Set());
  const b = resolve(now, new Set());
  const here = at || "it";
  if (a.$ref !== undefined || b.$ref !== undefined) return a.$ref === b.$ref ? [] : [`${here} is another schema (${a.$ref ?? "its own"} → ${b.$ref ?? "its own"})`];
  const alts = (s: Schema): Schema[] | undefined => s.oneOf ?? s.anyOf;
  if (alts(a) || alts(b)) {
    const old = (alts(a) ?? [a]).map((schema: Schema) => resolve({ schema, root: was.root }, new Set()));
    const next = (alts(b) ?? [b]).map((schema: Schema) => resolve({ schema, root: now.root }, new Set()));
    const out: string[] = [];
    for (const o of old) {
      const named = next.filter((n: Schema) => altName(n) === altName(o))
        .map((n: Schema) => differences({ schema: o, root: was.root }, { schema: n, root: now.root }, true, `${at}(${altName(o)})`, seen));
      if (isOutput) {
        if (named.length && named.every((d: string[]) => d.length)) out.push(...named.reduce((x: string[], y: string[]) => (y.length < x.length ? y : x)));
      } else if (!next.some((n: Schema) => differences({ schema: o, root: was.root }, { schema: n, root: now.root }, false, at, seen).length === 0)) out.push(`${here} no longer takes ${altName(o)}`);
    }
    if (isOutput) {
      const isRef = (x: Schema) => typeof x.$ref === "string";
      const types = old.filter((o: Schema) => !isRef(o)).map(typesOf);
      const anyType = types.includes(undefined);
      const was = new Set<string>([...types.flatMap((t: Set<string> | undefined) => [...(t ?? [])]), ...old.filter(isRef).map(altName)]);
      for (const n of next) {
        const t = typesOf(n);
        if (altName(n).includes("=") || was.has(altName(n))) continue;
        if (!isRef(n) && (anyType || (t && [...t].every((x) => among(x, was))))) continue;
        out.push(`${here} may be ${altName(n)} now, was ${[...was].join(" or ")}`);
      }
    }
    return out;
  }
  const out: string[] = [];
  const [ta, tb] = [typesOf(a), typesOf(b)];
  const [from, to] = isOutput ? [tb, ta] : [ta, tb];
  if (to && (!from || [...from].some((t) => !among(t, to)))) out.push(`${here} is ${[...(tb ?? ["any type"])].join(" or ")}, was ${[...(ta ?? ["any type"])].join(" or ")}`);
  if (isOutput && a.const !== undefined && b.const !== a.const) out.push(`${here} is ${JSON.stringify(b.const)}, was ${JSON.stringify(a.const)}`);
  if (!isOutput && (b.const !== undefined || b.enum)) {
    const takes = b.const !== undefined ? [b.const] : b.enum;
    const took = a.const !== undefined ? [a.const] : a.enum;
    const lost = took?.filter((v: unknown) => !takes.includes(v));
    if (!lost) out.push(`${here} takes only ${takes.map((v: unknown) => JSON.stringify(v)).join(", ")} now`);
    else if (lost.length) out.push(`${here} no longer takes ${lost.map((v: unknown) => JSON.stringify(v)).join(", ")}`);
  }
  if (!isOutput) {
    for (const [limit, kind] of LIMITS) {
      if (b[limit] === undefined || a[limit] === b[limit]) continue;
      if (a[limit] === undefined || (kind === "max" ? b[limit] < a[limit] : b[limit] > a[limit])) out.push(`${here} has ${limit} ${b[limit]}, was ${a[limit] ?? "none"}`);
    }
    if (b.pattern !== undefined && b.pattern !== a.pattern) out.push(`${here} has another pattern`);
  }
  const [pa, pb] = [a.properties ?? {}, b.properties ?? {}];
  const [ra, rb] = [new Set<string>(a.required ?? []), new Set<string>(b.required ?? [])];
  if (isOutput) {
    for (const field of ra) if (!rb.has(field)) out.push(`${at}.${field} is no longer always said`);
  } else {
    for (const field of rb) if (!ra.has(field)) out.push(`${at}.${field} is required`);
    for (const field of Object.keys(pa)) if (!(field in pb) && b.additionalProperties === false) out.push(`${at}.${field} is no longer taken`);
    if (b.additionalProperties === false && a.additionalProperties !== false && typesOf(a)?.has("object") !== false) out.push(`${here} takes no other fields now`);
  }
  for (const field of Object.keys(pa)) {
    if (field in pb) out.push(...differences({ schema: pa[field], root: was.root }, { schema: pb[field], root: now.root }, isOutput, `${at}.${field}`, seen));
  }
  for (const nested of ["items", "additionalProperties"] as const) {
    if (typeof a[nested] === "object" && typeof b[nested] === "object") {
      out.push(...differences({ schema: a[nested], root: was.root }, { schema: b[nested], root: now.root }, isOutput, `${at}${nested === "items" ? "[]" : ".*"}`, seen));
    }
  }
  return out;
}

export function breaks(was: Contracts, now: Contracts): Break[] {
  const [before, after] = [parts(was), parts(now)];
  const out: Break[] = [];
  for (const [what, old] of before) {
    const next = after.get(what);
    if (!next) {
      out.push({ what, how: "gone", core: old.core });
      continue;
    }
    const why: string[] = [];
    if (old.core && !next.core) why.push("it is no longer core");
    if (old.open && !next.open) why.push("it is signed now");
    for (const p of next.required ?? []) if (!(old.required ?? []).includes(p)) why.push(`${p} is required`);
    for (const [p, schema] of old.params ?? []) {
      const now = next.params?.get(p);
      if (now) why.push(...differences(schema, now, false).map((w) => `${p}: ${w}`));
    }
    if (old.input && next.input) why.push(...differences(old.input, next.input, false).map((w) => `input: ${w}`));
    else if (!old.input && next.input) why.push("it takes a body now");
    if (old.output && next.output) why.push(...differences(old.output, next.output, true).map((w) => `answer: ${w}`));
    else if (old.output && !next.output) why.push("it no longer answers its JSON");
    if (why.length) out.push({ what, how: "changed", why: why.join("; "), core: old.core });
  }
  return out;
}

export function verdict(was: Contracts, now: Contracts): string[] {
  const out: string[] = [];
  if (now.oldest > now.protocol) out.push(`OLDEST_PROTOCOL ${now.oldest} is above PROTOCOL ${now.protocol}.`);
  if (now.protocol < was.protocol || now.oldest < was.oldest) out.push(`The numbers went down: ${was.oldest}–${was.protocol} before, ${now.oldest}–${now.protocol} now.`);
  for (const b of breaks(was, now)) {
    const said = `${b.what} is ${b.how}${b.why ? ` (${b.why})` : ""}`;
    if (b.core) out.push(`${said}: the core never goes or changes, at any number.`);
    else if (b.how === "gone" && now.oldest <= was.protocol) out.push(`${said}: raise OLDEST_PROTOCOL above ${was.protocol}.`);
    else if (b.how === "changed" && now.protocol <= was.protocol) out.push(`${said}: raise PROTOCOL above ${was.protocol}.`);
  }
  return out;
}

export function numbersOf(signing: string): { protocol: number; oldest: number } {
  const number = (name: string) => {
    const found = signing.match(new RegExp(`export const ${name} = (\\d+);`))?.[1];
    if (found === undefined) throw new Error(`src/signing.ts says no ${name}.`);
    return Number(found);
  };
  return { protocol: number("PROTOCOL"), oldest: number("OLDEST_PROTOCOL") };
}
