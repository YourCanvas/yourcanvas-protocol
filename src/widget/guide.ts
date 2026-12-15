import { readFileSync } from "node:fs";
import { MAX_GROUPS } from "./steps.ts";
import { SIZES } from "./grid.ts";
import { MAX_CASES } from "./cases.ts";
import { HEADER } from "./tiles.ts";
import { BUTTON, KIND_LINES, KINDS, LOCALS, MAX_PARTS } from "./blocks.ts";
import { RECIPES } from "./recipes.ts";
import { MAX_DEPTH, MAX_LEAVES } from "./values.ts";
import { PLACE_WORDS, SETTING_KINDS, SETTING_LINES } from "./settings.ts";
import { TASK_SCHEMA } from "./tasks.ts";

const example = (folder: string, file: string) => readFileSync(new URL(`../../examples/${folder}/${file}`, import.meta.url), "utf8").trim();

/** The designer's recipes, each its file in examples/recipes/ without its sample, with its line and its smallest size. */
export const RECIPE_EXAMPLES: Array<{ name: string; line: string; smallest: string; text: string }> = Object.entries(RECIPES).map(([name, { line, smallest }]) => {
  const { sample: _s, ...tile } = JSON.parse(example("recipes", `${name}.json`));
  return { name, line, smallest, text: JSON.stringify(tile) };
});

/** The guide's examples beside the recipes, each a tile as its file in examples/tiles/ has it, with the line before it: what no recipe shows. */
export const TILE_EXAMPLES: Array<{ file: string; line: string; text: string }> = [
  { file: "on-this-day.json", line: "One message from AI, for a one question run whose prompt asks for one sentence of at most 80 characters:" },
  { file: "incidents.json", line: "A status page's incidents as a table, its state by the title as cases, red on that cell only while open:" },
  { file: "umbrella.json", line: "A text widget with a condition: its own words around a value, and a reminder only when the forecast says rain, for a fixed run that reads the forecast:" },
  { file: "reply.json", line: "A button that replies to the newest mail from a client, for an agent run by hand that reads it, writes the reply, asks for the mail's reply action and sets { subject, from } in its result:" },
].map((e) => ({ ...e, text: example("tiles", e.file) }));

/** Three options on one read, as `options` of propose_task takes them, with the fixed run they stand on (examples/options/). */
export const OPTION_EXAMPLE = example("options", "waiting.json");

/** The guide's examples of a fixed run with a list step, each its steps and its tile as its file in examples/steps/ has them. */
export const STEP_EXAMPLES: Array<{ file: string; line: string; text: string }> = [
  { file: "headlines.json", line: "Three feeds as one list, newest first, without the sponsored items, each with the feed it came from:" },
  { file: "weekend.json", line: "The weekend's weather per day, the high, the low and the rain, from a forecast per hour:" },
  { file: "status.json", line: "Each status page's newest post, with \"up\", \"maintenance\" or \"incident\" at its end by the post's title, as cases:" },
  { file: "fuel.json", line: "The petrol price over two weeks as a line, oldest first, from a read that gives the newest first; the number above it is the last point's:" },
  { file: "rain-days.json", line: "The rain per day as bars, a sum per day of a forecast per hour:" },
  { file: "week.json", line: "The week's weather, the highest temperature on each day, a dry day in the accent, from a forecast per hour:" },
].map((e) => ({ ...e, text: example("steps", e.file) }));

const LOOKS: Record<(typeof SIZES)[number], string> = { small: "one unit, a small square", wide: "two units wide, one high", tall: "one unit wide, two high", square: "two by two units", large: "three by three units" };
const sizes = SIZES.map((size) => `- ${size}: ${LOOKS[size]}.`).join("\n");

const { ai, each, total } = TASK_SCHEMA.definitions;
const quoted = (names: string[]) => names.map((n) => JSON.stringify(n)).join(" | ");
const totalsOf = (keys: string[]) => `{ ${quoted(keys.filter((k) => total.properties[k].type === "string"))}: <field> } or { "count": true }`;

/** The guide, as an assistant reads it in its instructions: taste first, then the language of values, then examples. */
export const TILE_GUIDE = `# Making a tile (the person calls it a widget)

A widget answers one question at a glance: "how many?", "who waits?", "what is next?". It is a small tree of building
blocks bound to the task's result, which the app draws in the look of the person's canvas with its own type, spacing
and colours. You choose the blocks and their roles and tones, bind them to the data and write a few words; never a
colour, a size in pixels, a font, HTML or markdown. Every block, role, tone, unit and size you may choose is in the
schema of \`propose_task\`: this guide is about choosing well. Say "widget" to the person.

## Three options that really differ
When the person asks for a widget, offer three options (\`options\` of \`propose_task\`): one read, three trees, each a
different job with a different main block, and a why in the person's words that names the job.
- Something to do: the people or items themselves, each to open, with the ask strip when the task acts.
- A glance: one number (a figure), with what changed or who is first.
- Another arrangement: by urgency (a list step that orders them), over time (a timeline, a spark), or as a chart (bars).
Never one tree in three styles, three sizes or three colours. When they say "not quite", offer three others along
the same axes, turned the way their words point ("shorter", "only clients", "by day"). A clear ask ("just the
number") gets three options too: three ways to show it. A text widget is the one exception: one tile. The example under Examples is three options on one read.

## The main block
| The question | Main block | Recipe |
|---|---|---|
| How much, how many, now | a text of role figure, with a delta and a spark under it | figure |
| What is new | a repeat of titles on two or three lines, who and how it does in the meta | feed, media |
| Who waits on me | a repeat of avatars and names, the days in a badge, the ask strip under it | people |
| Is it working | a dot and a head line on top, each service with its dot | status |
| What is next | a timeline: the time in front, what is past greyed | timeline |
| How it goes | a figure over bars (by hour, by day) or a spark (a price over weeks) | forecast |
| Side by side | a repeat in columns, each a kicker, a head and a delta | compare |
| Rows of several values | a table of two to four columns, the last of low priority | (an example below) |
| Things to tick off | checks, one per item | checklist |
| Several things at once | a column of parts, each small, the most urgent first | morning |
| Your own words | a text widget | note |
A widget may combine two of these (a number above a short list), never four.

## Taste
- One loud thing: one figure or display line per widget, and titles in the role title. The rest is meta, quiet.
- Tone only what matters: bad for what is really wrong, hi for the one thing that matters now. A condition few items
  meet; when every row is hi, none is. Most blocks have no tone.
- Titles take two or three lines (\`lines\`), so the first words need not carry it; meta one line.
- Lists fill their room (\`fill\`) and count the rest: \`more\` in the person's words with {n} ("{n} more waiting").
  Order the list in the read or a list step so the first items are the ones that matter; give \`limit\` only for a
  short list on purpose.
- Faces, pictures and a second meta line are of low \`priority\`: they go first when the widget is small.
- Name the parts a person may want to hide with a \`slot\` ("Faces", "Days waiting"): Customise makes each a switch.
- A picture only from a field the read gives as one (a post's several: \`pictures\`); never an app photo as filler.
- The header: \`label\`, one to three words in the person's language ("Inbox", "Rain"), at most ${HEADER.label}
  characters; \`sub\` only to tell two such widgets apart (the account, the place), at most ${HEADER.sub}; \`foot\` a quiet
  line most widgets do without, at most ${HEADER.foot}. The app adds the source's mark and how fresh it is: never write
  a source, a date or "updated".
- Bind every value with what it is (\`as\`, a \`unit\`, a \`currency\`); the app writes it in the person's language. Text
  from a site stays text.

## Sizes
"size" beside the tile is one of these; the person may make it any size from one unit to four each way later.
${sizes}
Choose the smallest size at which it shows its job, never below its recipe's smallest: one number small; a list
tall or wide (square when its rows need the room); bars or a line wide; several parts square or large. On a phone
a widget is two units wide at most.

## Empty, and opening
- Every list has \`empty\` words that say what it means, as good news where it is: "Nobody waits on you", "No rain
  today". A figure of 0 is an answer too: give it no tone then.
- A list of things with more to read opens: \`"tap": "open"\` on the item, and \`detail\` beside the view.
  \`detail.view\` is what the widget opened shows (else the view with every item); \`detail.open\` is a read of one of
  the task's accounts run when an item is tapped (a mail's text, a post with its comments): { "read": { "account",
  "operation", "input"?: { <input>: <a value, or { "$item": <a path in the item> }> } }, "view" }, its view showing the
  item with "$item" and what the read gave with "$open". Never an action.
- A chat opened is a \`thread\` in \`detail.open.view\`, the newest at the bottom; a quoted post is a \`quote\`.
- A list a condition filters shows what it left out: a list step with the opposite "where" and { "count": true } as
  total; under the list a quiet meta "Hidden (<total>)" in the person's words that opens (\`detail.view\` lists them
  too), when the total is above 0. An agent run keeps a "hidden" list in its result's JSON.

## Look before you propose
\`preview_widget\` draws what you would propose with the person's data, at its size on a computer and a phone, and says
what is wrong: a text cut short, a part left out, a list with no room, room left empty, a field empty in every item,
a chart of zeros. Fix what it finds and look again; never propose while it finds a text cut. Ask for its pictures
when you can see.

## Values
A value is fixed words, a number as it is, or bound to the data:
- { "$from": <a fixed run's step id>, "path": <dotted path in its output>, "as"? }; { "$result": <dotted path in
  { markdown, json }>, "as"? } for one question or an agent run; { "$item": <dotted path> } in a list's item and a
  chart's point.
- "as": ${KINDS.map((kind) => `${kind} (${KIND_LINES[kind]})`).join(", ")}. A number or an amount may say "decimals" (0 to 4),
  always that many: three for an electricity price per kWh ("€0.231"), so a column of them lines up. An amount's
  "currency" may be where the data has it ({ "$item": "currency" }); "minor": true when the data counts cents (1099).
- "first" or "last" beside a path to a list: that field of its first or last item ({ "$from": "fuel", "path": "days",
  "last": "price", "as": "amount", "currency": "EUR" }); in a "when" or cases' "on" too. "limit" beside "last": the
  last of the first so many, the last point of a chart with that limit.
- { "count": { "$from", "path", "where"? } }: how many items, only those that meet a condition.
- { "local": one of ${LOCALS.join(", ")} }: what the app writes from the person's device.
A text has "value" (one) or "parts" (at most ${MAX_PARTS}: words and values in one line, such as
[{ "$item": "company" }, " · ", { "$item": "subject" }]).

## Conditions
One language for a tone, "when", a count's "where" and a list step's "where". A test is { "field": <dotted path>, and
one of these }; combine with all, any and not, at most ${MAX_DEPTH} levels deep and ${MAX_LEAVES} tests in one rule.
A list of conditions means all of them. Never an expression ("price > 5").

| Test | Holds when the field | Example |
|---|---|---|
| equals | is this value | { "field": "status", "equals": "down" } |
| in | is one of these values | { "field": "region", "in": ["zuid", "heel Nederland"] } |
| above, below | is a number above or below this one | { "field": "score", "above": 100 }, { "field": "price", "below": 2 } |
| contains | holds this text, in any case | { "field": "title", "contains": "outage" } |
| matches | matches a pattern; case counts unless "flags": "i" | { "field": "title", "matches": "^Investigating" } |
| after, before | is a time after or before now, moved by "days" | { "field": "end", "after": "now" }, { "field": "start", "before": "now", "days": 7 } |
| day | is a time on that day | { "field": "start", "day": "today" } (or "tomorrow") |
| weekday | is a time on one of these days | { "field": "at", "weekday": ["sat", "sun"] } |
| all | meets every one of these | { "all": [{ "field": "score", "above": 100 }, { "field": "comments", "above": 10 }] } |
| any | meets at least one of these | { "any": [{ "field": "title", "contains": "outage" }, { "field": "title", "contains": "down" }] } |
| not | does not meet this one | { "not": { "field": "title", "matches": "^Resolved" } } |

A pattern has characters, ., classes such as [a-z], \\d \\w \\s, ^ and $, groups, a|b, and * + ? {n,m}; no
backreference or lookaround; in JSON a backslash is written twice. On a block's own value a condition has no "field".
A time is judged when the task runs, a day in the person's time zone.

## Words by condition: cases
{ "cases": { "on": <the value to test>, "when": [{ "is": <a condition without "field">, "value": <words or a value> }],
"otherwise": <the same; "" shows nothing> } }: the first case that holds, at most ${MAX_CASES}, no cases inside cases.
"up" or "incident" by a status post's title: { "cases": { "on": { "$item": "title" }, "when": [{ "is": { "matches":
"^Resolved" }, "value": "up" }], "otherwise": "incident" } }.

## A list step: combine, filter, group, sort, keep the first few
A fixed run may have a step { "id", "list": { ... } } after its reads: it reads nothing and uses no AI. In this order:
- from: [{ "$from": <step id>, "items": <dotted path to its list>, "tag"?: { <field>: <words> }, "carry"?: [<field of an
  outer item>, or { "field", "as" }] }]: their items become one list; "tag" says where each came from; a path through a
  list goes into each of its items, "carry" keeps an outer field on each, "as" under a name the items have not (a
  list's "name" on cards that have their own: { "field": "name", "as": "listName" }).
- where: conditions every item it keeps meets.
- group: { "by": <field>, "per"?: "day" }: one item per value or per day, { "key", <its totals> }, at most ${MAX_GROUPS}.
- totals: { <name>: ${totalsOf(Object.keys(total.properties))} }: per group, or over all
  beside them (bind { "$from": <step id>, "path": "totals.<name>" }).
- orderBy: { "field", "dir": "asc" or "desc" }; after a group by "key" or a total.
- limit: how many it keeps, 1 to 50.
Its output is { "items" }: { "$from": <its id>, "path": "items" }.
A read may run once per item: "each" on it, ${each.description}

## Settings the person changes
What a person may want to change later (the senders to follow, words to leave out, how many days back, a region) is
a setting of the task ("settings": { <name>: { "kind", "label", "value", ... } }: ${SETTING_KINDS.map((kind) => `${kind} (${SETTING_LINES[kind]})`).join(", ")}),
never a fixed value in a step. A read takes one as { "$setting": <name> }, words for a
search as { "$query": ["in:inbox", { "setting": "senders", "prefix": " from:(", "join": " OR ", "suffix": ")",
"quote": true }] }; a list step's condition as "equals", "contains" (a list: any of them) or "in". A condition or a
piece whose setting is empty is left out. A tile's words may name a setting, so they follow a change: {<name>} (a text
or a number), {<name>.label} (a choice's label), ${PLACE_WORDS.map((w) => `{<name>.${w}}`).join(", ")} (a place's). To change only settings of a widget the person has, propose the new values
alone, never the whole task again.

## With or without AI
- A fixed run when the values are in a read as they are: most widgets.
- A fixed run with a list step to combine, filter, sort, count, add up per day or per value, or keep the first few.
- A fixed run with cases for words by a value. Never a one question task for that.
- AI per item (a label, a line, a number): "ai" on a list step; only new items are asked. "gives" is ${ai.properties.gives.description}.
  With a label and a text, a list step after it filters on "ai.label"; each left-out item shows its reason
  ({ "$item": "ai.text" }), a kept one its draft. Text tight: ~120 characters for a reason, ~600 for a draft.
- One question when the widget needs a selection or a summary in words no condition can make: for one message a text
  with { "$result": "markdown" } and a prompt that asks for one sentence of at most 80 characters; for a list a prompt
  that asks for JSON only ({ "items": [{ "who", "line" }] }) and a repeat over { "$result": "json.items" }.
- An agent run only when what to read next depends on what was read; it puts the values a widget shows in its
  result's JSON.

## A text widget
The person's own words with values in them, "kind": "text": no header, no detail, nothing that acts; a view of texts
whose parts are words, values and local values ({ "local": one of ${LOCALS.join(", ")} }). A value
another widget on the canvas shows is the person's to put in, with Edit text, never yours. A text widget with only
words and local values has no task. Every canvas comes with one, the greeting: change a text widget on the canvas they
see with \`change_text_widget\` (\`list_text_widgets\` shows its view), never by proposing a new one.
Words and local values change it at once; a value, a count or cases come with the task that reads them, for the
person's yes.

## Acting: a button or an approval strip
A widget acts only through its task's own action, and the person approves every time, on the app's own approval,
which shows exactly what will be sent, unless they put that action on Without asking. A widget never approves.
- button: runs the task by hand ("Reply", "Post the stand-up"), at most ${BUTTON} characters, never the approval's own
  words; the task asks for its action and the approval opens. "tap": "run" on a block does the same.
- ask: the strip shown while the task waits for the person's approval ("Send Eva your reply about the rollout plan").
  It opens the app's own approval, where the person approves; never the widget or the chat.
- Both need a task that asks for an action. A widget for the gallery only reads: it has neither.
- aside (tileGiven): a private action the person runs on one item.

## Typing in a widget
A text field, only in \`detail.open.view\`: { "type": "input", "name", "label", "for", "value"?, "lines"?, "most"? }.
- for "action": the aside's input takes its text as { "$input": <name> } ("body" of a reply saved as a draft, verb
  "Save draft"); "value" starts it, such as the AI's draft { "$item": "ai.text" }. The app's approval shows the text.
- for "ai": the person asks the AI step again about this item ("shorter"); the opened list comes from that step.
Offer both when a widget acts on an item: the draft to edit, and a one-line ask under it.

## Examples
Recipes: trees at the designer's level to start from, each with its smallest size. Bend them to the person's data.

${RECIPE_EXAMPLES.map((e) => `${e.name} (smallest ${e.smallest}): ${e.line}\n\n${e.text}`).join("\n\n")}

Three options on one read: a fixed run that keeps the mails waiting on an answer, longest first, and three widgets on
it, each another job.

${OPTION_EXAMPLE}

Fixed runs with a list step, each its steps and its tile; the accounts in brackets are the person's own.

${STEP_EXAMPLES.map((e) => `${e.line}\n\n${e.text}`).join("\n\n")}

What no recipe shows; their steps "incidents" and "forecast" read a feed's items.list and the weather's forecast.hours.

${TILE_EXAMPLES.map((e) => `${e.line}\n\n${e.text}`).join("\n\n")}
`;
