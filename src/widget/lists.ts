import { Plain } from "./errors.ts";
import { carryOf, type Carry, type Each, type EachFrom, type ListStep, type Total } from "./tasks.ts";
import { asTime, at, dayIn, looseCanonical as canonical, meets, type When } from "./values.ts";

function orderOf(dir: "asc" | "desc") {
  const ISO = /^\d{4}-\d{2}-\d{2}/;
  return (a: unknown, b: unknown) => {
    if (a === undefined || b === undefined) return a === b ? 0 : a === undefined ? 1 : -1;
    const times = typeof a === "string" && typeof b === "string" && ISO.test(a) && ISO.test(b) && !Number.isNaN(asTime(a)) && !Number.isNaN(asTime(b));
    const n = typeof a === "number" && typeof b === "number" ? a - b : times ? asTime(a) - asTime(b) : String(a).localeCompare(String(b));
    return dir === "asc" ? n : -n;
  };
}

/**
 * The items an `each` runs for: those that meet its `where`, ordered by its `orderBy`, the first `limit`, each with its
 * key. Over a list setting: its first `limit` texts, each the item `{ value: <the text> }` with the text as its key.
 */
export function chosen(list: unknown[], each: Each): Array<{ key: unknown; item: unknown }> {
  if (!Object.hasOwn(each, "$from")) return list.slice(0, each.limit).map((text) => ({ key: text, item: { value: text } }));
  const { where, orderBy, limit } = each as EachFrom;
  const items = list.map((item, index) => {
    const id = at(item, "id");
    return { key: typeof id === "string" || (typeof id === "number" && Number.isFinite(id)) ? id : index, item };
  }).filter(({ item }) => !where || meets(item, where));
  if (orderBy) {
    const { field, dir } = orderBy;
    const order = orderOf(dir);
    items.sort((x, y) => order(at(x.item, field), at(y.item, field)));
  }
  return items.slice(0, limit);
}

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);

function itemsAt(value: unknown, path: string, carry: Carry[]): Array<{ item: unknown; carried: Record<string, unknown> }> | undefined {
  let nodes: Array<{ v: unknown; carried: Record<string, unknown> }> = [{ v: value, carried: {} }];
  const into = () => {
    nodes = nodes.flatMap((n) => (Array.isArray(n.v) ? n.v.map((v) => ({ v, carried: n.carried })) : [n])).map((n) => {
      if (!isObject(n.v)) return n;
      const carried = { ...n.carried };
      for (const { field, as } of carry) if (Object.hasOwn(n.v, field) && n.v[field] !== undefined) carried[as] = n.v[field];
      return { v: n.v, carried };
    });
  };
  let missing = false;
  for (const key of path.split(".")) {
    into();
    const has = nodes.filter((n) => isObject(n.v) && Object.hasOwn(n.v, key));
    missing ||= has.length < nodes.length;
    nodes = has.map((n) => ({ v: (n.v as Record<string, unknown>)[key], carried: n.carried }));
  }
  const lists = nodes.filter((n) => Array.isArray(n.v));
  if (Array.isArray(value) && lists.length === 0 && !missing && nodes.length > 0 && nodes.every((n) => isObject(n.v))) return nodes.map((n) => ({ item: n.v, carried: n.carried }));
  if (lists.length === 0 && (missing || nodes.length > 0)) return undefined;
  return lists.flatMap((n) => (n.v as unknown[]).map((item) => ({ item, carried: n.carried })));
}

/** The most items a list step takes from its lists, and the most groups it makes: what is past them is left out. */
export const MAX_LIST_ITEMS = 5000;
export const MAX_GROUPS = 200;

function totalOf(items: unknown[], total: Total): unknown {
  if ("count" in total) return items.length;
  const [kind, field] = Object.entries(total)[0] as [string, string];
  const values = items.map((item) => at(item, field)).filter((v) => v !== undefined && v !== null);
  const numbers = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (kind === "sum" || kind === "average") {
    if (numbers.length === 0) return null;
    const sum = numbers.reduce((a, b) => a + b, 0);
    return kind === "sum" ? sum : sum / numbers.length;
  }
  const most = kind === "max";
  if (numbers.length > 0) return most ? Math.max(...numbers) : Math.min(...numbers);
  const times = values.filter((v): v is string => typeof v === "string" && !Number.isNaN(asTime(v)));
  if (times.length === 0) return null;
  return times.reduce((a, b) => ((asTime(b) > asTime(a)) === most ? b : a));
}

/**
 * Runs a list step on the outputs of the steps before it, with no AI and no call. A Plain naming the list when a step
 * gave none at its path; an empty list is a list.
 */
export function listed(step: ListStep, outputs: ReadonlyMap<string, unknown>, when: When): { items: unknown[]; totals?: Record<string, unknown> } {
  const { from, where, group, totals, orderBy, limit } = step.list;
  let items = from.flatMap((list) => {
    const got = itemsAt(outputs.get(list.$from), list.items, (list.carry ?? []).map(carryOf));
    if (!got) throw new Plain(`the step ${JSON.stringify(list.$from)} gave no list at "${list.items}"`);
    return got.map(({ item, carried }) => (isObject(item) ? { ...carried, ...item, ...list.tag } : item));
  }).slice(0, MAX_LIST_ITEMS);
  items = items.filter((item) => meets(item, where ?? [], when));
  let out: Record<string, unknown> | undefined;
  if (group) {
    const groups = new Map<string, { key: unknown; items: unknown[] }>();
    for (const item of items) {
      const value = at(item, group.by);
      const key = group.per === "day" ? dayIn(value, when.timeZone)?.date : value === undefined ? null : value;
      if (key === undefined || (key !== null && typeof key === "object")) continue;
      const id = canonical(key);
      if (!groups.has(id) && groups.size >= MAX_GROUPS) continue;
      if (!groups.has(id)) groups.set(id, { key, items: [] });
      groups.get(id)!.items.push(item);
    }
    items = [...groups.values()].map((g) => ({ key: g.key, ...Object.fromEntries(Object.entries(totals ?? {}).map(([name, total]) => [name, totalOf(g.items, total)])) }));
  } else if (totals) out = Object.fromEntries(Object.entries(totals).map(([name, total]) => [name, totalOf(items, total)]));
  if (orderBy) {
    const order = orderOf(orderBy.dir);
    items = items.map((item, i) => ({ item, i })).sort((x, y) => order(at(x.item, orderBy.field), at(y.item, orderBy.field)) || x.i - y.i).map((x) => x.item);
  }
  return { items: items.slice(0, limit), ...(out ? { totals: out } : {}) };
}

