import assert from "node:assert/strict";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { resolveSettings } from "../src/widget/settings.ts";
import { catalogFrom, chosen, flowsOf, listed, stepsAgainst } from "../src/widget/steps.ts";
import { parseTask, timesOf, type ListStep, type Step } from "../src/widget/tasks.ts";
import { parseTile, tileAgainst } from "../src/widget/tiles.ts";

const NOW = Date.parse("2026-12-08T12:00:00Z");
const [CERTS, MAIL] = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"];
const ACCOUNTS = [
  { id: CERTS, source: "certificates", name: "Certificates", settings: {} },
  { id: MAIL, source: "webmail", name: "test mailbox", settings: {} },
];
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const time = { type: "string", format: "date-time" };
const OPERATIONS = [
  { source: "certificates", id: "certificates.list", title: "Certificates", effect: "read", input: object({ domain: { type: "string" } }), output: object({ items: { type: "array", items: object({ notBefore: time, notAfter: time }) } }) },
  { source: "certificates", id: "count.read", title: "A count", effect: "read", input: object({ n: { type: "number" } }), output: object({ n: { type: "number" } }) },
  { source: "webmail", id: "mail.send", title: "Send a mail", effect: "action", input: object({ to: { type: "string" }, body: { type: "string" } }, []), output: object({ id: { type: "string" } }) },
];
const catalog = catalogFrom(ACCOUNTS, OPERATIONS);

const domains = (value: string[], max?: number) => ({ kind: "list", label: "Domains", value, ...(max ? { max } : {}) });
const reads = (over: Record<string, unknown> = {}) => ({ id: "reads", account: CERTS, operation: "certificates.list", input: { domain: { $item: "value" } }, each: { $setting: "domains", limit: 5 }, ...over });
const newest = { id: "newest", list: { from: [{ $from: "reads", items: "output.items", carry: ["item"] }], group: { by: "item" }, totals: { ends: { max: "notAfter" } }, orderBy: { field: "ends", dir: "asc" }, limit: 10 } };
const task = (steps: object[], settings: Record<string, unknown> = { domains: domains(["fietsfabriek.com", "studiomeer.org"], 5) }) =>
  ({ name: "Certificates", kind: "fixed run", accounts: [CERTS, MAIL], when: { rrule: "FREQ=HOURLY", timeZone: "Europe/Amsterdam" }, what: { steps }, settings });

function save(given: unknown): string {
  try {
    const wrong = stepsAgainst(parseTask(given, NOW), catalog);
    return wrong ? `This task cannot be saved. ${wrong}` : "saved";
  } catch (error) {
    if (error instanceof Plain) return error.message;
    throw error;
  }
}

test("a read runs once per text of a list setting, and a list step merges what each gave, carrying the text", () => {
  assert.equal(save(task([reads(), newest])), "saved");
  const step = resolveSettings([reads({ each: { $setting: "domains", limit: 1 } })], { domains: { value: ["fietsfabriek.com", "studiomeer.org"] } })[0] as Step;
  assert.deepEqual(step.each, { $setting: "domains", limit: 1, values: ["fietsfabriek.com", "studiomeer.org"] }, "the setting's texts put in before a run");
  assert.deepEqual(chosen((step.each as { values: string[] }).values, step.each!), [{ key: "fietsfabriek.com", item: { value: "fietsfabriek.com" } }]);
  const at = (iso: string) => `${iso}T00:00:00Z`;
  const outputs = new Map<string, unknown>([["reads", [
    { item: "fietsfabriek.com", output: { items: [{ notBefore: at("2026-09-01"), notAfter: at("2026-12-01") }, { notBefore: at("2026-11-20"), notAfter: at("2027-02-18") }] } },
    { item: "studiomeer.org", output: { items: [{ notBefore: at("2026-10-01"), notAfter: at("2026-12-20") }] } },
  ]]]);
  assert.deepEqual(listed(newest as ListStep, outputs, { now: NOW, timeZone: "UTC" }).items, [
    { key: "studiomeer.org", ends: at("2026-12-20") },
    { key: "fietsfabriek.com", ends: at("2027-02-18") },
  ]);
  const tile = parseTile({ task: "Certificates", view: { type: "repeat", items: { $from: "newest", path: "items" }, item: { type: "row", children: [{ type: "text", role: "title", value: { $item: "key" } }, { type: "text", role: "meta", value: { $item: "ends", as: "relative" } }] } } });
  assert.equal(tileAgainst(tile, parseTask(task([reads(), newest]), NOW), catalog), undefined);
  const wrong = parseTile({ task: "Certificates", view: { type: "repeat", items: { $from: "newest", path: "items" }, item: { type: "text", role: "title", value: { $item: "domain" } } } });
  assert.match(tileAgainst(wrong, parseTask(task([reads(), newest]), NOW), catalog)!, /takes "domain" of each item, which the list does not give/);
  const all = { id: "all", list: { from: [{ $from: "reads", items: "output.items", carry: ["item"] }], orderBy: { field: "notAfter", dir: "asc" }, limit: 10 } };
  assert.equal(save(task([reads(), all])), "saved");
  assert.deepEqual((listed(all as ListStep, outputs, { now: NOW, timeZone: "UTC" }).items as Array<{ item: string }>).map((i) => i.item), ["fietsfabriek.com", "studiomeer.org", "fietsfabriek.com"]);
});

test("a list step takes each read's output whole as an item: a site with no certificate still has its row", () => {
  const rows = { id: "rows", list: { from: [{ $from: "reads", items: "output.items", carry: ["item"] }, { $from: "reads", items: "output", carry: ["item"] }], group: { by: "item" }, totals: { ends: { max: "notAfter" } }, orderBy: { field: "ends", dir: "asc" }, limit: 10 } };
  assert.equal(save(task([reads(), rows])), "saved");
  const outputs = new Map<string, unknown>([["reads", [
    { item: "fietsfabriek.com", output: { items: [{ notBefore: "2026-11-20T00:00:00Z", notAfter: "2027-02-18T00:00:00Z" }] } },
    { item: "typo.example", output: { items: [] } },
  ]]]);
  assert.deepEqual(listed(rows as ListStep, outputs, { now: NOW, timeZone: "UTC" }).items, [{ key: "fietsfabriek.com", ends: "2027-02-18T00:00:00Z" }, { key: "typo.example", ends: null }]);
  const profiles = { id: "all", list: { from: [{ $from: "n", items: "output", carry: ["item"] }], limit: 5 } };
  const counts = { id: "n", account: CERTS, operation: "count.read", input: { n: 1, label: { $item: "value" } }, each: { $setting: "domains", limit: 5 } };
  assert.equal(save(task([{ ...counts, input: { n: 1 } , each: undefined }, profiles])), 'This task cannot be saved. The list step "all" takes the list at "output" of the step "n", which A count on Certificates does not give as a list.', "a read without each gives no list of outputs");
  assert.deepEqual(listed(profiles as ListStep, new Map([["n", [{ item: "a", output: { n: 1 } }, { item: "b", output: { n: 2 } }]]]), { now: NOW, timeZone: "UTC" }).items, [{ item: "a", n: 1 }, { item: "b", n: 2 }]);
  assert.throws(() => listed({ id: "x", list: { from: [{ $from: "r", items: "data" }], limit: 5 } }, new Map([["r", { data: { a: 1 } }]]), { now: NOW, timeZone: "UTC" }), /gave no list at "data"/);
});

test("an each over a setting is refused in words: no list, another setting, another item, another type, a step that refers into it", () => {
  assert.equal(save(task([reads({ each: { $setting: "region", limit: 5 } }), newest])), 'This task cannot be saved. what.steps[0].each.$setting takes the setting "region", which is not one of its settings.');
  assert.equal(save(task([reads(), newest], { domains: { kind: "text", label: "Domain", value: "x.org" } })), 'This task cannot be saved. what.steps[0].each.$setting takes the setting "domains", a text, and takes only a list there.');
  assert.equal(save(task([reads({ each: { $setting: "domains", limit: 5, items: "x" } }), newest])), 'This task cannot be saved. what.steps[0].each is { "$setting": "<a list setting\'s name>", "limit": <1 to 10> } and nothing else.');
  assert.equal(save(task([reads({ each: { $setting: "domains", limit: 11 } }), newest], { domains: domains([], 11) })), "This task cannot be saved. what.steps[0].each.limit must be at most 10.");
  assert.equal(save(task([reads({ input: { domain: { $item: "name" } } }), newest])), 'This task cannot be saved. what.steps[0].input.domain takes "$item" of a list setting\'s text, which is { "$item": "value" }.');
  assert.equal(save(task([{ id: "n", account: CERTS, operation: "count.read", input: { n: { $item: "value" } }, each: { $setting: "domains", limit: 5 } }])),
    'This task cannot be saved. The step "n" puts a text of the list setting "domains" at "n", which A count on Certificates takes as another type.');
  assert.equal(save(task([reads(), { id: "again", account: CERTS, operation: "certificates.list", input: { domain: { $from: "reads", path: "item" } } }])),
    'This task cannot be saved. what.steps[1].input.domain.$from refers to the step "reads", which runs once per item: only a list step takes its output, a list of { item, output }.');
  assert.equal(save(task([reads(), { id: "bad", list: { from: [{ $from: "reads", items: "items" }], limit: 5 } }])),
    'This task cannot be saved. The list step "bad" takes the list at "items" of the step "reads", which Certificates on Certificates does not give as a list.');
  const tile = parseTile({ task: "Certificates", view: { type: "repeat", items: { $from: "reads", path: "items" }, item: { type: "text", role: "title", value: { $item: "item" } } } });
  assert.match(tileAgainst(tile, parseTask(task([reads(), newest]), NOW), catalog)!, /runs once per item: a tile cannot take its output/);
});

test("an each over a setting counts the list's texts, up to its limit; a text from the person is no flow from a site", () => {
  const send = (limit: number) => ({ id: "send", account: MAIL, operation: "mail.send", input: { to: { $item: "value" }, body: "Your certificate" }, each: { $setting: "people", limit } });
  const people = (n: number, max = 10) => ({ people: domains([...Array(n).keys()].map((i) => `p${i}@example.org`), max) });
  assert.equal(save(task([send(10)], people(7))), "This task cannot be saved. Its steps may ask for 7 actions in one run, each waiting for your approval, and a run asks for at most 5: lower a limit of \"each\".");
  assert.equal(save(task([send(10)], people(3))), "saved");
  assert.equal(timesOf(resolveSettings([send(10)], { people: { value: people(3).people.value } })[0] as Step), 3);
  assert.equal(timesOf(resolveSettings([send(2)], { people: { value: people(3).people.value } })[0] as Step), 2);
  assert.equal(save(task([send(2)], people(3, 2))), "This task cannot be saved. what.settings.people.value is a list of at most 2 texts.".replace("what.settings", "settings"));
  assert.equal(save(task([send(10)], people(0))), "saved");
  const once = (i: number) => ({ id: `once${i}`, account: MAIL, operation: "mail.send", input: { to: "me@example.org" } });
  assert.equal(save(task([send(10), ...[1, 2, 3, 4, 5].map(once)], people(0))), "saved");
  assert.match(save(task([send(10), ...[1, 2, 3, 4, 5].map(once)], people(1))), /may ask for 6 actions in one run/);
  assert.deepEqual(chosen([], { $setting: "people", limit: 10 }), []);
  assert.deepEqual(flowsOf(parseTask(task([send(10)], people(3)), NOW)), [], "the address is the person's own setting, not what a site gave");
  const all = { id: "all", list: { from: [{ $from: "reads", items: "output.items", carry: ["item"] }], limit: 10 } };
  const tell = { id: "tell", account: MAIL, operation: "mail.send", input: { to: "me@example.org", body: { $item: "item" } }, each: { $from: "all", items: "items", limit: 2 } };
  assert.deepEqual(flowsOf(parseTask(task([reads(), all, tell]), NOW)).map((f) => [f.from.account, f.to.input]), [[CERTS, "body"]]);
  assert.deepEqual(listed(all as ListStep, new Map([["reads", [{ item: "fietsfabriek.com", output: { items: [{ item: "the site's own text", notAfter: "x" }] } }]]]), { now: NOW, timeZone: "UTC" }).items,
    [{ item: "the site's own text", notAfter: "x" }], "the read's own field wins over the carried one");
  const grouped = { id: "all", list: { from: [{ $from: "reads", items: "output.items", carry: ["item"] }], group: { by: "item" }, limit: 10 } };
  assert.deepEqual(flowsOf(parseTask(task([reads(), grouped, { ...tell, input: { to: "me@example.org", body: { $item: "key" } } }]), NOW)).map((f) => [f.from.account, f.to.input]), [[CERTS, "body"]]);
  const told = flowsOf(parseTask(task([reads(), all, { ...tell, input: { to: "me@example.org", body: { $item: "notAfter" } } }]), NOW));
  assert.deepEqual(told.map((f) => [f.from.account, f.from.path, f.to.input]), [[CERTS, "items[].notAfter", "body"]], "what the site gave flows");
});
