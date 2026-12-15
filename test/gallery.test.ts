import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { loadPackage } from "@yourcanvas/protocol/format";
import { scheduleTimes } from "@yourcanvas/protocol/widget/rrule";
import { parseWidget, widgetAgainst } from "@yourcanvas/protocol/widget";

const fixtures = path.join(import.meta.dirname, "fixtures");
const NOW = Date.parse("2026-11-28T09:00:00Z");

test("the test sources load, and the widget files check against their reads, with the package alone", () => {
  const sources = readdirSync(path.join(fixtures, "sources")).map((id) => loadPackage(path.join(fixtures, "sources", id)));
  assert.ok(sources.length >= 6);
  const operations = sources.flatMap((pkg) => pkg.operations.map((o) => ({
    source: pkg.source.id, id: o.id, title: o.manifest.title, effect: (o.manifest as { effect?: string }).effect ?? "read", input: o.manifest.input, output: o.manifest.output,
  })));
  for (const file of readdirSync(path.join(fixtures, "widgets"))) {
    const widget = parseWidget(JSON.parse(readFileSync(path.join(fixtures, "widgets", file), "utf8")), NOW);
    const derived = widgetAgainst(widget, operations, NOW);
    assert.ok(derived.sources.every((s) => s.checked === "in full"), file);
    const [first] = scheduleTimes({ rrule: widget.when.rrule, timeZone: "UTC" }, NOW).after(NOW);
    assert.ok(first! > NOW, file);
  }
});

test("the gallery's list read as a home and a device read it: per widget the first file of a format this package reads, as it is, with where it stands; newer-only counted, at most 200 (V21)", async () => {
  const { filesOf, MAX_WIDGETS } = await import("@yourcanvas/protocol/widget/gallery");
  const { FORMAT } = await import("@yourcanvas/protocol/widget/format");
  const file = (id: string, format: number) => ({ format, id, version: 1 });
  const index = {
    format: 2, serial: 3,
    widgets: [
      { id: "a", files: [file("a", FORMAT + 1), file("a", FORMAT)] },
      { id: "b", files: [file("b", FORMAT + 1)] },
      { id: "a", files: [file("a", FORMAT)] },
      { id: "c", files: [file("other", FORMAT)] },
      { id: "d", files: [file("d", FORMAT)] },
      "no entry",
    ],
  };
  const { files, newer, total } = filesOf(index);
  assert.deepEqual(files.map((f) => [f.id, f.at, f.file.format]), [["a", 1, FORMAT], ["d", 0, FORMAT]]);
  assert.equal(newer, 1);
  assert.equal(total, 6);
  assert.deepEqual(filesOf(null), { files: [], newer: 0, total: 0 });
  const many = { widgets: Array.from({ length: MAX_WIDGETS + 5 }, (_, n) => ({ id: `w${n}`, files: [file(`w${n}`, FORMAT)] })) };
  assert.equal(filesOf(many).files.length, MAX_WIDGETS);
});
