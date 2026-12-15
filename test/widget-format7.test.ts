import assert from "node:assert/strict";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { parseTask } from "../src/widget/tasks.ts";
import { seventh } from "../src/widget/format.ts";
import { FORMAT, parseWidget, widgetAgainst, widgetFormatOf, widgetTask } from "../src/widget/widgets.ts";

const NOW = Date.parse("2026-12-08T09:00:00Z");
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const time = { type: "string", format: "date-time" };
const OPERATIONS = [
  { source: "certificates", id: "certificates.list", title: "Certificates of a domain", effect: "read", sends: "x", input: object({ domain: { type: "string", minLength: 3 } }), output: object({ items: { type: "array", items: object({ notBefore: time, notAfter: time }) } }) },
  { source: "status-page", id: "status.now", title: "A status page now", effect: "read", sends: "x", input: object({ page: { type: "string", pattern: "^https://[^/]+$" } }), output: object({ state: { type: "string" } }) },
  { source: "savings-rate", id: "rate.months", title: "The savings rate", effect: "read", sends: "x", input: object({ country: { type: "string", enum: COUNTRIES() } }), output: object({ rate: { type: "number" } }) },
];
const CATALOGUE = ["certificates", "status-page", "savings-rate"].map((id) => ({ id, name: id, kind: "open" as const, operations: OPERATIONS.filter((o) => o.source === id).map((o) => ({ id: o.id, title: o.title, effect: "read" as const })), added: true }));
const ACCOUNTS = CATALOGUE.map((c) => ({ id: `acc-${c.id}`, source: c.id, name: c.name, kind: "open", settings: {} }));
function COUNTRIES() {
  return ["AT", "BE", "BG", "CY", "DE", "EE", "FI", "FR", "HR", "IE", "IT", "LT", "LU", "LV", "NL", "SI", "SK", "U2"];
}

function refusal(work: () => unknown): string {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Plain)) throw error;
    return error.message.replace(/^This widget file cannot be used\. /, "");
  }
  assert.fail("it was accepted");
}
const check = (w: unknown) => widgetAgainst(parseWidget(w, NOW), OPERATIONS, NOW, CATALOGUE);
const no = (w: unknown) => refusal(() => check(w));
const make = (w: unknown, making: { answers?: Record<string, unknown>; settings?: Record<string, unknown> }, source: string) =>
  widgetTask(parseWidget(w, NOW), { answers: making.answers ?? {}, ...(making.settings ? { settings: making.settings } : {}), accounts: { [source]: `acc-${source}` }, timeZone: "Europe/Amsterdam" }, ACCOUNTS, OPERATIONS, []);

const at = (day: string) => `${day}T00:00:00Z`;
const certificates = (change: (w: any) => void = () => {}) => {
  const w: any = {
    format: 7, id: "certificates", version: 1, group: "work", wall: "valley-cloud", name: "Certificates", line: "When the HTTPS certificate of each site you list runs out.", taskName: "Certificates",
    when: { rrule: "FREQ=HOURLY;INTERVAL=6" },
    settings: { domains: { kind: "list", label: "Sites", max: 10, sample: ["fietsfabriek.com", "studiomeer.org"] } },
    steps: [
      { id: "reads", source: "certificates", operation: "certificates.list", input: { domain: { $item: "value" } }, each: { $setting: "domains", limit: 10 } },
      { id: "ends", list: { from: [{ $from: "reads", items: "output.items", carry: ["item"] }], group: { by: "item" }, totals: { ends: { max: "notAfter" } }, orderBy: { field: "ends", dir: "asc" }, limit: 10 } },
    ],
    tile: { label: "Certificates", view: { type: "repeat", items: { $from: "ends", path: "items" }, empty: "No sites yet", item: { type: "row", children: [{ type: "text", role: "title", value: { $item: "key" }, grow: true }, { type: "text", role: "meta", value: { $item: "ends", as: "relative" } }] } } },
    sample: { reads: [
      { item: "fietsfabriek.com", output: { items: [{ notBefore: at("2026-09-01"), notAfter: at("2026-12-01") }, { notBefore: at("2026-11-20"), notAfter: at("2027-02-18") }] } },
      { item: "studiomeer.org", output: { items: [{ notBefore: at("2026-10-01"), notAfter: at("2026-12-20") }] } },
    ] },
  };
  change(w);
  return w;
};

test("format 7 is the format now: a read once per text of a list setting, its sites merged by a list step", () => {
  assert.equal(FORMAT, 16);
  const derived = check(certificates());
  assert.deepEqual(derived.reads, [{ source: "certificates", operation: "certificates.list", title: "Certificates of a domain" }]);
  assert.deepEqual(derived.fixedInputs, [], "the text each runs for is no fixed input");
  const { task } = make(certificates(), { settings: { domains: ["bakkerijvos.nl", "fietsfabriek.com", "studiomeer.org"] } }, "certificates");
  assert.deepEqual((task.what.steps[0] as { each?: unknown }).each, { $setting: "domains", limit: 10 });
  assert.deepEqual(task.settings?.domains?.value, ["bakkerijvos.nl", "fietsfabriek.com", "studiomeer.org"]);
  parseTask(task, NOW);
  assert.throws(() => make(certificates(), { settings: { domains: ["fietsfabriek.com", "x"] } }, "certificates"), /"x" does not fit steps\[0\]\.input\.domain: .*fewer than 3 characters/);
  assert.equal(no(certificates((w) => (w.settings.domains = { kind: "text", label: "Site", sample: "fietsfabriek.com" }))), 'steps[0].each.$setting takes the setting "domains", a text, and takes only a list there.');
  assert.equal(no(certificates((w) => (w.steps[0].input.domain = { $item: "name" }))), 'steps[0].input.domain.$item must be "value".');
  assert.equal(no(certificates((w) => (w.steps[0].input.domain = "fietsfabriek.com"))), 'steps[0] runs once per text of the setting "domains", and its input takes none: put { "$item": "value" } where the text goes.');
  assert.equal(no(certificates((w) => delete w.steps[0].each)), "settings.domains is a setting no step takes.");
  assert.match(no(certificates((w) => (w.sample.reads = []))), /^sample does not fit the tile: it gives no value for tile\.view\.items/);
});

test("a file with a read's each is of format 7: one of format 6 is refused, and one of format 6 without it is read as it is", () => {
  assert.equal(widgetFormatOf(certificates()), 7);
  assert.equal(seventh(certificates()), "steps.0.each");
  assert.equal(seventh(certificates((w) => delete w.steps[0].each)), "steps.0.input.domain.$item");
  assert.equal(no(certificates((w) => (w.format = 6))), "It is of format 6, which has no steps.0.each.");
  const six = { ...certificates(), format: 6, settings: { domain: { kind: "text", label: "Site", sample: "fietsfabriek.com" } }, steps: [{ id: "reads", source: "certificates", operation: "certificates.list", input: { domain: { $setting: "domain" } } }], tile: { label: "Certificates", view: { type: "text", role: "title", value: { $from: "reads", path: "items", last: "notAfter", as: "relative" } } }, sample: { reads: { items: [{ notBefore: at("2026-09-01"), notAfter: at("2026-12-01") }] } } };
  assert.equal(widgetFormatOf(six), 6);
  assert.equal(parseWidget(six, NOW).format, 16);
  check(six);
});

test("a widget is written in format 7 only when it uses what format 7 added; every other stays 6, what Your Canvas 0.0.36 reads", () => {
  assert.equal(widgetFormatOf(certificates()), 7, "a read's each");
  assert.equal(widgetFormatOf(certificates((w) => (delete w.steps[0].each, w.steps.splice(1)))), 7, "the text each runs for");
  const plain = { ...certificates(), settings: { domain: { kind: "text", label: "Site", sample: "fietsfabriek.com" } }, steps: [{ id: "reads", source: "certificates", operation: "certificates.list", input: { domain: { $setting: "domain" } } }] };
  assert.equal(widgetFormatOf(plain), 6, "settings are format 6's");
  assert.equal(widgetFormatOf({ ...plain, settings: undefined, steps: [{ id: "reads", source: "certificates", operation: "certificates.list", input: { domain: "x.org" } }] }), 6, "never older than 6");
  const choice = (n: number) => ({ ...plain, settings: { c: { kind: "choice", label: "C", options: [...Array(n).keys()].map((i) => ({ value: `v${i}`, label: `V${i}` })), default: "v0" } } });
  assert.deepEqual([widgetFormatOf(choice(12)), widgetFormatOf(choice(13))], [6, 7]);
  assert.equal(widgetFormatOf({ ...plain, asks: { page: { kind: "address", label: "Page", sample: { value: "https://x.org" } } }, steps: [{ id: "s", source: "status-page", operation: "status.now", settings: { page: { $ask: "page", field: "origin" } } }] }), 7, "an address's origin");
  assert.equal(widgetFormatOf({ ...plain, asks: { page: { kind: "address", label: "Page", sample: { value: "https://x.org" } } }, steps: [{ id: "s", source: "status-page", operation: "status.now", settings: { page: { $ask: "page", field: "host" } } }] }), 6);
});

test("a choice holds up to 30 options: the savings rate's country, from 13 on in format 7, from 21 on in format 11", () => {
  const savings = (options: number, format = 7) => ({
    format, id: "savings", version: 1, group: "money", wall: "denali", name: "Savings rate", line: "The savings rate in a euro country.", taskName: "Savings rate",
    when: { rrule: "FREQ=DAILY" },
    settings: { country: { kind: "choice", label: "Country", options: [...COUNTRIES(), ...[...Array(20).keys()].map((i) => `X${i}`)].slice(0, options).map((value) => ({ value, label: value })), default: "NL" } },
    steps: [{ id: "rate", source: "savings-rate", operation: "rate.months", input: { country: { $setting: "country" } } }],
    tile: { label: "Savings rate", sub: "{country.label}", view: { type: "text", role: "figure", value: { $from: "rate", path: "rate", as: "number" } } },
    sample: { rate: { rate: 1.42 } },
  });
  check(savings(18));
  assert.equal(widgetFormatOf(savings(18)), 7);
  assert.equal(widgetFormatOf(savings(12, 6)), 6, "12 options fit format 6");
  assert.equal(no(savings(18, 6)), "It is of format 6, which has no settings.country.options.");
  assert.equal(widgetFormatOf(savings(21, 11)), 11, "more than 20 from format 11 on");
  assert.equal(no(savings(21)), "It is of format 7, which has no settings.country.options.");
  assert.match(no(savings(31, 11)), /^settings\.country\.options holds at most 30\.$/);
  assert.match(no(savings(19)), /^steps\[0\]: .*country.*, with the setting "country" at "X0"\.$/);
});

test("an address's origin: a status page pasted with a path or a slash at the end reads the site's own address", () => {
  const status = (change: (w: any) => void = () => {}) => {
    const w: any = {
      format: 7, id: "status", version: 1, group: "work", wall: "denali", name: "Is it up?", line: "A status page now.", taskName: "Status of {page.host}",
      when: { rrule: "FREQ=HOURLY" },
      asks: { page: { kind: "address", label: "Status page", sample: { value: "https://status.example.com" } } },
      steps: [{ id: "now", source: "status-page", operation: "status.state", settings: { page: { $ask: "page", field: "origin" } } }],
      tile: { label: "{page.host}", view: { type: "text", role: "title", value: { $from: "now", path: "state", as: "text" } } },
      sample: { now: { state: "All systems go" } },
    };
    change(w);
    return w;
  };
  const operations = [...OPERATIONS, { source: "status-page", id: "status.state", title: "The status page's state", effect: "read", sends: "x", input: object({}), output: object({ state: { type: "string" } }) }];
  const catalogue = CATALOGUE.map((c) => (c.id === "status-page" ? { ...c, operations: [...c.operations, { id: "status.state", title: "The status page's state", effect: "read" as const }] } : c));
  const site = { id: "acc-status", source: "status-page", name: "status.example.com", kind: "open", settings: { page: "https://status.example.com" } };
  widgetAgainst(parseWidget(status(), NOW), operations, NOW, catalogue);
  for (const pasted of ["https://status.example.com/", "https://status.example.com/history?page=2", "https://status.example.com"]) {
    const { task } = widgetTask(parseWidget(status(), NOW), { answers: { page: pasted }, accounts: { "status-page": "acc-status" }, timeZone: "Europe/Amsterdam" }, [site], operations, []);
    assert.deepEqual(task.what.steps[0], { id: "now", account: "acc-status", operation: "status.state", input: {} }, pasted);
  }
  assert.equal(widgetFormatOf(status()), 7);
  assert.equal(no(status((w) => (w.format = 6))), "It is of format 6, which has no steps.0.settings.page.field.");
  assert.equal(no(status((w) => (w.tile.label = "{page.origin}"))), "tile.label has {page.origin}: an address gives {page.host} in words.");
  assert.equal(no(status((w) => (w.asks.page = { kind: "text", label: "Page", sample: { value: "x" } }))), 'steps[0].settings.page takes "origin" of the answer to "page", a text, which gives its value.');
});
