import assert from "node:assert/strict";
import { test } from "node:test";
import { displayApproval } from "../src/approval.ts";
import { canonical } from "../src/canonical.ts";
import { sha256hex } from "../src/signing.ts";
import { readShared, SOURCE_FORMAT, sourceFormatOf } from "../src/bundle.ts";
import { loadPackageFiles } from "../src/format/load.ts";
import { INTERFACES, interfaceProblem } from "../src/format/interfaces.ts";
import { FORMAT, parseWidget, widgetAgainst, widgetFormatOf, widgetTask } from "../src/widget/widgets.ts";

function jsonBuf(v: unknown): Buffer {
  return Buffer.from(`${JSON.stringify(v, null, 2)}\n`, "utf8");
}

function imapFiles() {
  const source = {
    id: "imap",
    name: "Mail (IMAP)",
    kind: "imap",
    category: "mail",
    about: "Read, search and send mail over IMAP and SMTP.",
    via: "IMAP and SMTP",
    implements: ["mail"],
    settings: {
      type: "object",
      required: ["imapHost", "imapPort", "smtpHost", "smtpPort"],
      additionalProperties: false,
      properties: {
        imapHost: { type: "string", minLength: 1 },
        imapPort: { type: "integer", enum: [993] },
        smtpHost: { type: "string", minLength: 1 },
        smtpPort: { type: "integer", enum: [465, 587] },
      },
    },
    presets: [
      {
        id: "fastmail",
        name: "Fastmail",
        domains: ["fastmail.com"],
        imap: { host: "imap.fastmail.com", port: 993 },
        smtp: { host: "smtp.fastmail.com", port: 465 },
        auth: { kind: "password", appPassword: true, help: "https://www.fastmail.help/hc/en-us/articles/360058752854-App-passwords" },
        autoSavesSent: true,
      },
    ],
  };
  const files = new Map<string, Buffer>([["source.json", jsonBuf(source)]]);
  for (const op of INTERFACES.mail.operations) {
    files.set(
      `operations/${op.id}.json`,
      jsonBuf({
        id: op.id,
        title: op.title,
        description: op.title,
        effect: op.effect,
        command: op.id,
        input: op.input,
        output: op.output,
      }),
    );
  }
  return files;
}

test("kind: imap package loads, validates implements: ['mail'], and formats at 21", () => {
  assert.ok(SOURCE_FORMAT >= 22);
  const pkg = loadPackageFiles(imapFiles());
  assert.equal(pkg.kind, "imap");
  assert.equal(sourceFormatOf(pkg), 21);
  assert.equal(pkg.operations.length, 6);
  assert.equal(pkg.settingsProblem({ imapHost: "mail.example.com", imapPort: 993, smtpHost: "mail.example.com", smtpPort: 465 }), undefined);
  assert.ok(pkg.settingsProblem({ imapHost: "mail.example.com", imapPort: 143, smtpHost: "mail.example.com", smtpPort: 465 }));

  const broken = imapFiles();
  broken.delete("operations/mail.open.json");
  assert.throws(() => loadPackageFiles(broken), /implements-contract/);

  const shared = Buffer.from(JSON.stringify({
    format: 21,
    id: "imap",
    files: Object.fromEntries([...imapFiles()].map(([k, v]) => [k, v.toString("base64")])),
  }));
  assert.throws(() => readShared(shared), /IMAP mail source/);
});

test("approval display validates host and optional imapHost for mail actions", async () => {
  const input = { to: "a@example.com", subject: "Hi", text: "Hello" };
  const inputBytes = new TextEncoder().encode(canonical(input));
  const inputSha256 = await sha256hex(inputBytes);
  const base = {
    account: { id: "a1", source: "imap", name: "me@example.com" },
    digest: "d1",
    engine: "e1",
    expiresAt: "2026-12-10T22:00:00.000Z",
    inputSha256,
    nonce: "n1",
    operation: "mail.send",
    host: "smtp.example.com:465",
    imapHost: "imap.example.com:993",
  };
  const ok = await displayApproval(new TextEncoder().encode(canonical(base)), inputBytes);
  assert.equal(ok.ok, true);

  const badImap = await displayApproval(new TextEncoder().encode(canonical({ ...base, imapHost: "not a host" })), inputBytes);
  assert.equal(badImap.ok, false);

  const { host: _h, ...noHost } = base;
  const missingPrimary = await displayApproval(new TextEncoder().encode(canonical(noHost)), inputBytes);
  assert.equal(missingPrimary.ok, false);
});

test("widget format 12 (any: { mail: 'mail' }) validates and builds on any implementing account including imap with connection settings", () => {
  assert.equal(FORMAT, 16);
  const widget = {
    format: 12,
    id: "inbox-any",
    version: 1,
    group: "day",
    wall: "lake-mcdonald",
    name: "Your inbox",
    line: "Newest mails in your inbox.",
    taskName: "Inbox of {account.mail}",
    when: { rrule: "FREQ=MINUTELY;INTERVAL=15" },
    any: { mail: "mail" },
    steps: [{ id: "inbox", source: "mail", operation: "inbox.list" }],
    tile: {
      label: "Inbox",
      sub: "{account.mail}",
      view: {
        type: "repeat",
        items: { $from: "inbox", path: "items" },
        item: { type: "text", role: "title", value: { $item: "subject" } },
      },
      detail: {
        open: {
          read: { source: "mail", operation: "mail.open", input: { id: { $item: "id" } } },
          view: { type: "text", role: "body", value: { $open: "text" } },
        },
      },
      aside: {
        verb: "Archive",
        act: { source: "mail", operation: "mail.archive", input: { id: { $item: "id" }, subject: { $item: "subject" }, fromAddress: { $item: "fromAddress" } } },
        back: ["receivedAt"],
      },
    },
    sample: {
      inbox: {
        items: [{
          id: "1", from: "Ada", fromAddress: "ada@example.com", subject: "Hello",
          snippet: "Hi", receivedAt: "2026-12-10T10:00:00Z", unread: true, messages: 1, lastFromMe: false, picture: null,
        }],
      },
    },
  };
  const parsed = parseWidget(widget, Date.parse("2026-12-10T12:00:00Z"));
  assert.equal(widgetFormatOf(parsed), 12);

  const pkg = loadPackageFiles(imapFiles());
  const ops = pkg.operations.map((o) => ({ source: "imap", id: o.id, title: o.manifest.title, effect: o.manifest.effect, input: o.manifest.input, output: o.manifest.output }));
  const catalogue = [{
    id: "imap", name: "Mail (IMAP)", kind: "imap" as const, implements: ["mail"], added: true,
    operations: pkg.operations.map((o) => ({ id: o.id, title: o.manifest.title, effect: o.manifest.effect })),
  }];
  const derived = widgetAgainst(parsed, ops, Date.parse("2026-12-10T12:00:00Z"), catalogue);
  assert.equal(derived.sources[0]?.id, "mail");
  assert.equal(derived.sources[0]?.any, "mail");
  assert.deepEqual(derived.sources[0]?.matching, ["imap"]);

  const accounts = [{
    id: "acc-1", source: "imap", name: "ada@fastmail.com", kind: "imap",
    settings: { imapHost: "imap.fastmail.com", imapPort: 993, smtpHost: "smtp.fastmail.com", smtpPort: 465 },
  }];
  const made = widgetTask(parsed, { answers: {}, accounts: { mail: "acc-1" }, timeZone: "Europe/Amsterdam" }, accounts, ops, [], catalogue);
  assert.equal(made.task.name, "Inbox of ada@fastmail.com");
  assert.deepEqual(made.task.accounts, ["acc-1"]);
  assert.equal((made.task.what.steps[0] as { account: string }).account, "acc-1");
  assert.equal(made.tile.sub, "ada@fastmail.com");
  assert.equal(made.tile.detail.open.read.account, "acc-1");
  assert.equal(made.tile.aside.act.account, "acc-1");

  const wrongAcc = [{ id: "acc-2", source: "reddit", name: "u/ada", settings: {} }];
  assert.throws(
    () => widgetTask(parsed, { answers: {}, accounts: { mail: "acc-2" }, timeZone: "Europe/Amsterdam" }, wrongAcc, ops, [], catalogue),
    /does not implement mail/,
  );
});

test("interfaceProblem rejects incompatible input and output field types", () => {
  const base = INTERFACES.mail.operations.map((o) => ({
    id: o.id,
    effect: o.effect,
    input: structuredClone(o.input),
    output: structuredClone(o.output),
  }));
  assert.equal(interfaceProblem("mail", base), undefined);

  const badInput = structuredClone(base);
  const search = badInput.find((o) => o.id === "search.list")!;
  (search.input.properties as Record<string, unknown>).query = { type: "integer" };
  assert.match(interfaceProblem("mail", badInput) ?? "", /search\.list input\.query.*string/);

  const badOutput = structuredClone(base);
  const inbox = badOutput.find((o) => o.id === "inbox.list")!;
  (((inbox.output.properties as Record<string, any>).items.items.properties as Record<string, unknown>).unread) = { type: "string" };
  assert.match(interfaceProblem("mail", badOutput) ?? "", /inbox\.list output\.items\[\]\.unread.*boolean/);

  const badMax = structuredClone(base);
  ((badMax.find((o) => o.id === "inbox.list")!.input.properties as Record<string, any>).limit.maximum) = 10;
  assert.match(interfaceProblem("mail", badMax) ?? "", /maximum 10 is stricter/);

  const badEnum = structuredClone(base);
  ((badEnum.find((o) => o.id === "search.list")!.input.properties as Record<string, any>).query.enum) = ["inbox"];
  assert.match(interfaceProblem("mail", badEnum) ?? "", /enum\/const/);

  const badEmptyId = structuredClone(base);
  delete (((badEmptyId.find((o) => o.id === "inbox.list")!.output.properties as Record<string, any>).items.items.properties as Record<string, any>).id.minLength);
  assert.match(interfaceProblem("mail", badEmptyId) ?? "", /minLength >= 1/);

  const badReqLimit = structuredClone(base);
  badReqLimit.find((o) => o.id === "inbox.list")!.input.required = ["limit"];
  assert.match(interfaceProblem("mail", badReqLimit) ?? "", /required input limit/);

  const badPattern = structuredClone(base);
  ((badPattern.find((o) => o.id === "search.list")!.input.properties as Record<string, any>).query.pattern) = "^[0-9]+$";
  assert.match(interfaceProblem("mail", badPattern) ?? "", /unsupported schema keyword "pattern"/);

  const badExclMax = structuredClone(base);
  ((badExclMax.find((o) => o.id === "inbox.list")!.input.properties as Record<string, any>).limit.exclusiveMaximum) = 200;
  assert.match(interfaceProblem("mail", badExclMax) ?? "", /unsupported schema keyword "exclusiveMaximum"/);

  const badAllOf = structuredClone(base);
  (badAllOf.find((o) => o.id === "search.list")!.input as Record<string, any>).allOf = [{ required: ["limit"] }];
  assert.match(interfaceProblem("mail", badAllOf) ?? "", /unsupported schema keyword "allOf"/);
});

test("an OAuth mail preset raises the source's format to 22; its endpoints are https and its scopes tokens", () => {
  const files = imapFiles();
  const src = JSON.parse(files.get("source.json")!.toString("utf8"));
  src.presets.push({
    id: "outlook",
    name: "Outlook.com",
    domains: ["outlook.com", "hotmail.com"],
    imap: { host: "outlook.office365.com", port: 993 },
    smtp: { host: "smtp-mail.outlook.com", port: 587 },
    auth: {
      kind: "oauth",
      authorize: "https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize",
      token: "https://login.microsoftonline.com/consumers/oauth2/v2.0/token",
      clientId: "06da6681-d5fc-49d6-97dd-0a7bda591ac6",
      scopes: ["https://outlook.office.com/IMAP.AccessAsUser.All", "https://outlook.office.com/SMTP.Send", "offline_access", "openid", "email"],
    },
    autoSavesSent: true,
  });
  files.set("source.json", jsonBuf(src));
  const pkg = loadPackageFiles(files);
  assert.equal(sourceFormatOf(pkg), 22);

  for (const bad of [{ token: "http://login.example.com/token" }, { authorize: "https://login.example.com/a?x=1" }, { scopes: ["two words"] }, { scopes: [] }]) {
    const copy = structuredClone(src);
    Object.assign(copy.presets[1].auth, bad);
    files.set("source.json", jsonBuf(copy));
    assert.throws(() => loadPackageFiles(files), /imap-source|schema|must/, JSON.stringify(bad));
  }
});

test("saving a draft and forwarding (mail.draft, mail.forward) raise the source's format to 24; each is an action", () => {
  const action = (id: string, command: string, effect = "action") => jsonBuf({
    id, title: id, description: id, effect, command,
    input: { type: "object", additionalProperties: false, properties: { subject: { type: "string" } } },
    output: { type: "object" },
  });
  for (const command of ["mail.draft", "mail.forward"]) {
    const files = imapFiles();
    files.set(`operations/${command}.json`, action(command, command));
    assert.equal(sourceFormatOf(loadPackageFiles(files)), 24, command);
    files.set(`operations/${command}.json`, action(command, command, "read"));
    assert.throws(() => loadPackageFiles(files), /is an action, not a read/, `${command} as a read`);
  }
  const files = imapFiles();
  files.set("operations/mail.later.json", action("mail.later", "mail.later"));
  assert.throws(() => loadPackageFiles(files), /schema/, "a command the format does not name");
});
