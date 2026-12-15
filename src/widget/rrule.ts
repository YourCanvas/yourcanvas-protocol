// The RRULE of RFC 5545, read in its time zone, DTSTART the start of the day the schedule was saved on. A local time
// the clock skips runs after the gap, one it passes twice runs the first time (RFC 5545 3.3.5).
import { Plain } from "./errors.ts";

export interface When {
  rrule: string;
  timeZone: string;
}

/** A schedule fires at most every 5 minutes. */
export const MIN_GAP_MS = 5 * 60_000;

const FREQS = ["MINUTELY", "HOURLY", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;
type Freq = (typeof FREQS)[number];
/** In Temporal's order: dayOfWeek 1 is Monday. */
const DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const READS = ["FREQ", "INTERVAL", "UNTIL", "BYMONTH", "BYMONTHDAY", "BYDAY", "BYHOUR", "BYMINUTE", "WKST"];
const YEAR_MS = 366 * 24 * 3_600_000;
const HORIZON_MS = 10 * YEAR_MS;

interface Rule {
  freq: Freq;
  interval: number;
  until?: number;
  byMonth?: number[];
  byMonthDay?: number[];
  byDay?: Array<{ day: number; n?: number }>;
  byHour?: number[];
  byMinute?: number[];
  wkst: number;
}

const wrong = (words: string) => new Plain(words);
const listed = (items: string[]) => `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const apart = (ms: number) => (ms < 60_000 ? `${ms / 1000} second${ms === 1000 ? "" : "s"}` : `${ms / 60_000} minute${ms === 60_000 ? "" : "s"}`);
const sortedUnique = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);

function zoneOf(timeZone: string): string {
  try {
    return Temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(timeZone).timeZoneId;
  } catch {
    throw wrong("when.timeZone is not a time zone the engine knows; use one such as Europe/Amsterdam.");
  }
}

function numbers(name: string, value: string, min: number, max: number, fromEnd = false): number[] {
  const out = value.split(",").map((v) => (/^[+-]?\d{1,3}$/.test(v) ? Number(v) : NaN));
  if (out.some((n) => !((n >= min && n <= max) || (fromEnd && n >= -max && n <= -1)))) {
    throw wrong(`when.rrule has ${name}=${value}: ${name} takes whole numbers from ${min} to ${max}${fromEnd ? `, or from -${max} to -1 counted from the end` : ""}.`);
  }
  return sortedUnique(out);
}

function until(value: string, zone: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/i.exec(value);
  try {
    if (!m) throw new RangeError();
    const [year, month, day] = [m[1], m[2], m[3]].map(Number);
    if (m[4] === undefined) {
      return Temporal.PlainDate.from({ year, month, day }, { overflow: "reject" }).add({ days: 1 }).toZonedDateTime(zone).epochMilliseconds - 1;
    }
    const [hour, minute, second] = [m[4], m[5], m[6]].map(Number);
    const local = Temporal.PlainDateTime.from({ year, month, day, hour, minute, second }, { overflow: "reject" });
    return (m[7] ? local.toZonedDateTime("UTC") : local.toZonedDateTime(zone)).epochMilliseconds;
  } catch {
    throw wrong(`when.rrule has UNTIL=${value}: UNTIL takes a date, 20261231, or a time, 20261231T070000Z.`);
  }
}

function parseRule(text: string, zone: string): Rule {
  const parts = new Map<string, string>();
  for (const part of text.trim().replace(/^RRULE:/i, "").split(";")) {
    if (part === "") continue;
    const m = /^([A-Za-z-]+)=([^=:\s]*)$/.exec(part);
    if (!m) throw wrong("when.rrule is not an RRULE such as FREQ=DAILY;BYHOUR=7;BYMINUTE=0.");
    const name = m[1].toUpperCase();
    if (parts.has(name)) throw wrong(`when.rrule has ${name} twice.`);
    parts.set(name, m[2]);
  }
  const other = [...parts.keys()].find((name) => !READS.includes(name));
  const intervalText = parts.get("INTERVAL") ?? "1";
  if (!/^\d{1,4}$/.test(intervalText) || Number(intervalText) < 1) {
    throw wrong(`when.rrule has INTERVAL=${intervalText}: INTERVAL takes a whole number of at least 1.`);
  }
  const interval = Number(intervalText);
  const freqText = parts.get("FREQ")?.toUpperCase();
  if (freqText === "SECONDLY") {
    if (interval * 1000 < MIN_GAP_MS) throw wrong(`A schedule may run at most every 5 minutes; this one runs ${apart(interval * 1000)} apart.`);
    throw wrong("when.rrule has FREQ=SECONDLY, which the engine does not read: use FREQ=MINUTELY.");
  }
  if (other) throw wrong(`when.rrule has ${other}, which the engine does not read. It reads ${listed(READS)}.`);
  if (!FREQS.includes(freqText as Freq)) throw wrong(`when.rrule needs FREQ: ${FREQS.slice(0, -1).join(", ")} or ${FREQS.at(-1)}.`);
  const freq = freqText as Freq;

  const rule: Rule = { freq, interval, wkst: 1 };
  const get = (name: string) => parts.get(name)?.toUpperCase();
  if (get("UNTIL") !== undefined) rule.until = until(parts.get("UNTIL")!, zone);
  if (get("BYMONTH") !== undefined) rule.byMonth = numbers("BYMONTH", get("BYMONTH")!, 1, 12);
  if (get("BYMONTHDAY") !== undefined) {
    if (freq === "WEEKLY") throw wrong("when.rrule has BYMONTHDAY, which does not go with FREQ=WEEKLY.");
    rule.byMonthDay = numbers("BYMONTHDAY", get("BYMONTHDAY")!, 1, 31, true);
  }
  if (get("BYHOUR") !== undefined) rule.byHour = numbers("BYHOUR", get("BYHOUR")!, 0, 23);
  if (get("BYMINUTE") !== undefined) rule.byMinute = numbers("BYMINUTE", get("BYMINUTE")!, 0, 59);
  if (get("WKST") !== undefined) {
    const day = DAYS.indexOf(get("WKST")!);
    if (day < 0) throw wrong(`when.rrule has WKST=${parts.get("WKST")}: WKST takes one day, such as MO.`);
    rule.wkst = day + 1;
  }
  if (get("BYDAY") !== undefined) {
    const value = parts.get("BYDAY")!;
    rule.byDay = value.toUpperCase().split(",").map((item) => {
      const m = /^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/.exec(item);
      const n = m?.[1] === undefined ? undefined : Number(m[1]);
      if (!m || n === 0 || (n !== undefined && Math.abs(n) > 53)) {
        throw wrong(`when.rrule has BYDAY=${value}: BYDAY takes days such as MO,WE,FR, or with FREQ=MONTHLY or YEARLY a number before a day, such as 1MO or -1FR.`);
      }
      if (n !== undefined && freq !== "MONTHLY" && freq !== "YEARLY") {
        throw wrong(`when.rrule has BYDAY=${value}: a number before a day goes only with FREQ=MONTHLY or YEARLY.`);
      }
      return { day: DAYS.indexOf(m[2]) + 1, ...(n === undefined ? {} : { n }) };
    });
  }
  return rule;
}

interface Period {
  start: number;
  times: number[];
  next: number;
}

function expander(rule: Rule, anchor: Temporal.ZonedDateTime) {
  const zone = anchor.timeZoneId;
  const anchorMs = anchor.epochMilliseconds;
  const anchorDate = anchor.toPlainDate();
  const startOf = (date: Temporal.PlainDate) => date.toZonedDateTime(zone).epochMilliseconds;
  const weekStart = (date: Temporal.PlainDate) => date.subtract({ days: (date.dayOfWeek - rule.wkst + 7) % 7 });
  const step = rule.interval * (rule.freq === "MINUTELY" ? 60_000 : 3_600_000);

  const monthDayOk = (date: Temporal.PlainDate) =>
    !rule.byMonthDay || rule.byMonthDay.some((d) => date.day === (d > 0 ? d : date.daysInMonth + 1 + d));
  const dayOk = (date: Temporal.PlainDate, scope: "month" | "year") => {
    if (!rule.byDay) return true;
    const [at, length] = scope === "month" ? [date.day, date.daysInMonth] : [date.dayOfYear, date.daysInYear];
    return rule.byDay.some(({ day, n }) =>
      day === date.dayOfWeek && (n === undefined || n === Math.floor((at - 1) / 7) + 1 || n === -(Math.floor((length - at) / 7) + 1)));
  };
  const dateOk = (date: Temporal.PlainDate) => (!rule.byMonth || rule.byMonth.includes(date.month)) && monthDayOk(date) && dayOk(date, "month");

  const timesOn = (dates: Temporal.PlainDate[]) => sortedUnique(dates.flatMap((date) =>
    (rule.byHour ?? [anchor.hour]).flatMap((hour) => (rule.byMinute ?? [anchor.minute]).map((minute) =>
      Temporal.ZonedDateTime.from({ year: date.year, month: date.month, day: date.day, hour, minute, timeZone: zone }, { disambiguation: "compatible" })
        .epochMilliseconds))));

  const daysOf = (month: Temporal.PlainYearMonth, scope: "month" | "year") => {
    const last = month.daysInMonth;
    const days = rule.byMonthDay
      ? sortedUnique(rule.byMonthDay.map((d) => (d > 0 ? d : last + 1 + d)))
      : rule.byDay ? Array.from({ length: last }, (_, i) => i + 1) : [anchorDate.day];
    return days.filter((d) => d >= 1 && d <= last).map((day) => month.toPlainDate({ day })).filter((date) => dayOk(date, scope));
  };

  function period(k: number): Period {
    switch (rule.freq) {
      case "MINUTELY":
      case "HOURLY": {
        const at = anchorMs + k * step;
        const local = Temporal.Instant.fromEpochMilliseconds(at).toZonedDateTimeISO(zone);
        const first = (ms: number) => Math.max(k + 1, Math.ceil((ms - anchorMs) / step));
        if (!dateOk(local.toPlainDate())) return { start: at, times: [], next: first(startOf(local.toPlainDate().add({ days: 1 }))) };
        if (rule.byHour && !rule.byHour.includes(local.hour)) {
          return { start: at, times: [], next: first(local.round({ smallestUnit: "hour", roundingMode: "floor" }).add({ hours: 1 }).epochMilliseconds) };
        }
        if (rule.freq === "MINUTELY") return { start: at, times: !rule.byMinute || rule.byMinute.includes(local.minute) ? [at] : [], next: k + 1 };
        return { start: at, times: sortedUnique((rule.byMinute ?? [anchor.minute]).map((m) => at + (m - local.minute) * 60_000)), next: k + 1 };
      }
      case "DAILY": {
        const date = anchorDate.add({ days: k * rule.interval });
        return { start: startOf(date), times: dateOk(date) ? timesOn([date]) : [], next: k + 1 };
      }
      case "WEEKLY": {
        const from = weekStart(anchorDate).add({ weeks: k * rule.interval });
        const days = rule.byDay?.map((d) => d.day) ?? [anchorDate.dayOfWeek];
        const dates = Array.from({ length: 7 }, (_, i) => from.add({ days: i }))
          .filter((date) => days.includes(date.dayOfWeek) && (!rule.byMonth || rule.byMonth.includes(date.month)));
        return { start: startOf(from), times: timesOn(dates), next: k + 1 };
      }
      case "MONTHLY": {
        const month = anchorDate.toPlainYearMonth().add({ months: k * rule.interval });
        const dates = !rule.byMonth || rule.byMonth.includes(month.month) ? daysOf(month, "month") : [];
        return { start: startOf(month.toPlainDate({ day: 1 })), times: timesOn(dates), next: k + 1 };
      }
      case "YEARLY": {
        const year = anchorDate.year + k * rule.interval;
        const month = (m: number) => Temporal.PlainYearMonth.from({ year, month: m });
        let dates: Temporal.PlainDate[];
        if (rule.byMonth) {
          dates = rule.byMonth.flatMap((m) => daysOf(month(m), "month"));
        } else if (rule.byMonthDay || rule.byDay) {
          const all = Array.from({ length: 12 }, (_, i) => month(i + 1));
          dates = rule.byMonthDay
            ? all.flatMap((m) => daysOf(m, "year"))
            : all.flatMap((m) => Array.from({ length: m.daysInMonth }, (_, i) => m.toPlainDate({ day: i + 1 }))).filter((date) => dayOk(date, "year"));
        } else {
          dates = daysOf(month(anchorDate.month), "month");
        }
        return { start: startOf(Temporal.PlainDate.from({ year, month: 1, day: 1 })), times: timesOn(dates), next: k + 1 };
      }
    }
  }

  function firstPeriod(ms: number): number {
    if (ms <= anchorMs) return 0;
    if (rule.freq === "MINUTELY" || rule.freq === "HOURLY") return Math.floor((ms - anchorMs) / step);
    const date = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone).toPlainDate();
    const steps = {
      DAILY: () => anchorDate.until(date, { largestUnit: "days" }).days,
      WEEKLY: () => weekStart(anchorDate).until(weekStart(date), { largestUnit: "days" }).days / 7,
      MONTHLY: () => (date.year - anchorDate.year) * 12 + date.month - anchorDate.month,
      YEARLY: () => date.year - anchorDate.year,
    }[rule.freq]();
    return Math.max(0, Math.floor(steps / rule.interval) - 1);
  }

  return function* after(ms: number): Generator<number> {
    const horizon = Math.max(ms, anchorMs) + HORIZON_MS;
    let last = -Infinity;
    for (let k = firstPeriod(ms); ;) {
      const { start, times, next } = period(k);
      if (start > horizon || (rule.until !== undefined && start > rule.until)) return;
      for (const time of times) {
        if (rule.until !== undefined && time > rule.until) return;
        if (time > ms && time >= anchorMs && time > last) {
          last = time;
          yield time;
        }
      }
      k = next;
    }
  };
}

export interface ScheduleTimes {
  /** The schedule's times after `ms`, in order; it ends when the rule does, or ten years on without a time. */
  after(ms: number): Generator<number>;
}

/** How often a rule runs at its coarsest, as its FREQ and INTERVAL say, for words a client writes; a Plain refusal as scheduleTimes. */
export function cadence(rrule: string): { freq: string; interval: number } {
  const { freq, interval } = parseRule(rrule, "UTC");
  return { freq: freq.toLowerCase(), interval };
}

/** The times of `when` for a schedule saved at `savedAt`; a Plain refusal when the rule is not one the engine reads. */
export function scheduleTimes(when: When, savedAt: number): ScheduleTimes {
  const zone = zoneOf(when.timeZone);
  const rule = parseRule(when.rrule, zone);
  const anchor = Temporal.Instant.fromEpochMilliseconds(savedAt).toZonedDateTimeISO(zone).startOfDay();
  return { after: expander(rule, anchor) };
}

/**
 * Refuses, in plain words, a schedule the engine cannot read, one with no time after `now`, and one that runs more
 * often than every 5 minutes anywhere in its next thousand times within ten years of `now`.
 */
export function checkSchedule(when: When, now: number): void {
  let previous: number | undefined;
  let count = 0;
  for (const time of scheduleTimes(when, now).after(now)) {
    if (previous !== undefined && time - previous < MIN_GAP_MS) {
      throw wrong(`A schedule may run at most every 5 minutes; this one runs ${apart(time - previous)} apart.`);
    }
    previous = time;
    if (++count >= 1000) break;
  }
  if (count === 0) throw wrong("when.rrule gives no time after now.");
}
