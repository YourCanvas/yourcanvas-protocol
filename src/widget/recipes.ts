/** A widget's named sizes, smallest first (contracts/interface.json, `$defs.grid`). */
export type SizeName = "small" | "wide" | "tall" | "square" | "large";

/** The designer's recipes, each with what it is for, its smallest size and its example (examples/recipes/<name>.json). */
export const RECIPES: Record<string, { line: string; smallest: SizeName }> = {
  figure: { line: "One number that matters, with what changed and its line: a price, a count, a temperature.", smallest: "small" },
  feed: { line: "Posts or stories with who wrote them, the title whole on up to three lines, and how they do.", smallest: "tall" },
  people: { line: "People with their face, what they wait for and since when; with the strip to approve a reply.", smallest: "wide" },
  status: { line: "A summary line on top, then each service with a dot: up, slow or down.", smallest: "tall" },
  checklist: { line: "Lines to tick off, kept on the device.", smallest: "small" },
  compare: { line: "A few numbers side by side, each with its name and how it moved.", smallest: "wide" },
  note: { line: "Words of your own with a value in them: a reminder, a greeting.", smallest: "wide" },
  media: { line: "Posts with their picture beside the title, and their points and comments.", smallest: "square" },
  forecast: { line: "A number and a line of words, with bars over the coming hours.", smallest: "wide" },
  timeline: { line: "Moments in order with their time in front: releases, appointments; the past greyed.", smallest: "tall" },
  morning: { line: "Several things at once: when to leave with how far along, and the day's agenda.", smallest: "square" },
};
