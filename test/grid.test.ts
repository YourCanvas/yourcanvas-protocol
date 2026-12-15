import assert from "node:assert/strict";
import { test } from "node:test";
import { BOUNDS, CELLS, COLUMNS, defaultSize, FORMS, GRID, hit, MOST, nearestSize, SIZES, sizeOf, sizeWrong, tidy, UNIT, wrongPlace, type Place } from "../src/widget/grid.ts";

test("five named sizes in units, each in every form in cells: a unit is two cells on wide, three on medium, four on a phone, never wider than the form", () => {
  assert.deepEqual(SIZES, ["small", "wide", "tall", "square", "large"]);
  assert.deepEqual([UNIT, MOST], [{ wide: 2, medium: 3, narrow: 4 }, 4]);
  assert.deepEqual(CELLS.small, { wide: { w: 2, h: 2 }, medium: { w: 3, h: 3 }, narrow: { w: 4, h: 4 } });
  assert.deepEqual(CELLS.square, { wide: { w: 4, h: 4 }, medium: { w: 6, h: 6 }, narrow: { w: 8, h: 8 } });
  assert.deepEqual(CELLS.large, { wide: { w: 6, h: 6 }, medium: { w: 9, h: 9 }, narrow: { w: 8, h: 12 } }, "on a phone as wide as the screen");
  for (const form of FORMS) for (const size of SIZES) assert.equal(sizeOf(form, CELLS[size][form]), size, `${size} on ${form}`);
  assert.equal(sizeOf("wide", { w: 3, h: 5 }), undefined, "a free size between them");
  assert.deepEqual(defaultSize("narrow"), { w: 8, h: 8 });
  assert.deepEqual(defaultSize("wide", "tall"), { w: 2, h: 4 });
  assert.deepEqual(BOUNDS("narrow"), { least: 4, wide: 8, high: 16 });
});

test("a place is any size from one unit to four in its form, inside the form; what is not is refused in words", () => {
  assert.equal(wrongPlace("wide", { x: 0, y: 0, w: 3, h: 7 }), undefined);
  assert.equal(wrongPlace("narrow", { x: 0, y: 0, w: 8, h: 16 }), undefined);
  for (const [form, p] of [["wide", { x: 0, y: 0, w: 8, h: 3 }], ["medium", { x: 0, y: 0, w: 12, h: 3 }], ["narrow", { x: 0, y: 0, w: 8, h: 4 }], ["medium", { x: 6, y: 0, w: 6, h: 6 }]] as const) {
    assert.equal(wrongPlace(form, p), undefined, `${form} ${JSON.stringify(p)}`);
  }
  assert.equal(wrongPlace("medium", { x: 0, y: 0, w: 2, h: 3 }), "A widget on medium is at least 3 by 3: one unit.");
  assert.equal(wrongPlace("wide", { x: 0, y: 0, w: 10, h: 2 }), "A widget on wide is at most 8 columns wide: 4 units, or the form.");
  assert.equal(wrongPlace("wide", { x: 0, y: 0, w: 2, h: 9 }), "A widget on wide is at most 8 rows high: 4 units.");
  assert.equal(wrongPlace("wide", { x: 12, y: 0, w: 6, h: 2 }), "A widget stands inside the 16 columns of wide: x + w is at most 16.");
  assert.equal(wrongPlace("wide", { x: 0, y: 799, w: 2, h: 2 }), "A widget stands inside the 800 rows: y + h is at most 800.");
  assert.equal(wrongPlace("wide", { x: 0.5, y: 0, w: 2, h: 2 }), "A place is whole cells: x, y, w and h.");
  assert.equal(sizeWrong("medium"), '"size" is one of small, wide, tall, square or large.');
  assert.equal(sizeWrong("square"), undefined);
});

test("a hand that lets go between sizes gets the nearest named one, and of two as near the larger", () => {
  assert.equal(nearestSize("wide", { w: 3, h: 2 }), "wide");
  assert.equal(nearestSize("wide", { w: 3, h: 3 }), "square");
  assert.equal(nearestSize("narrow", { w: 8, h: 5 }), "wide");
  assert.equal(COLUMNS.narrow, 8);
});

test("Tidy up: in reading order each to the first free spot, sizes kept, no two overlapping; the day keeps no area since it is a text widget", () => {
  const items: Array<[number, Place]> = [
    [1, { x: 8, y: 0, w: 4, h: 4 }],
    [2, { x: 0, y: 9, w: 2, h: 2 }],
    [3, { x: 6, y: 20, w: 4, h: 2 }],
    [4, { x: 12, y: 0, w: 2, h: 4 }],
  ];
  const tidied = tidy("wide", items);
  assert.deepEqual(Object.fromEntries(tidied), {
    1: { x: 0, y: 0, w: 4, h: 4 },
    4: { x: 4, y: 0, w: 2, h: 4 },
    2: { x: 6, y: 0, w: 2, h: 2 },
    3: { x: 8, y: 0, w: 4, h: 2 },
  });
  const all = [...tidied.values()];
  for (const p of all) assert.ok(all.every((q) => q === p || !hit(p, q)));
  assert.deepEqual(Object.fromEntries(tidy("wide", [[9, { x: 0, y: 0, w: 8, h: 3 }], [1, { x: 8, y: 6, w: 4, h: 4 }]])), { 9: { x: 0, y: 0, w: 8, h: 3 }, 1: { x: 8, y: 0, w: 4, h: 4 } });
  assert.deepEqual(tidy("narrow", [[5, { x: 4, y: 10, w: 4, h: 4 }]]).get(5), { x: 0, y: 0, w: 4, h: 4 });
});

test("the grid's numbers all in one, as a client draws with them, are the contract's", () => {
  assert.equal(GRID.columns, COLUMNS);
  assert.equal(GRID.unit, UNIT);
  assert.equal(Object.hasOwn(GRID, "day"), false);
});
