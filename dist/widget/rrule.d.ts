export interface When {
    rrule: string;
    timeZone: string;
}
/** A schedule fires at most every 5 minutes. */
export declare const MIN_GAP_MS: number;
export interface ScheduleTimes {
    /** The schedule's times after `ms`, in order; it ends when the rule does, or ten years on without a time. */
    after(ms: number): Generator<number>;
}
/** How often a rule runs at its coarsest, as its FREQ and INTERVAL say, for words a client writes; a Plain refusal as scheduleTimes. */
export declare function cadence(rrule: string): {
    freq: string;
    interval: number;
};
/** The times of `when` for a schedule saved at `savedAt`; a Plain refusal when the rule is not one the engine reads. */
export declare function scheduleTimes(when: When, savedAt: number): ScheduleTimes;
/**
 * Refuses, in plain words, a schedule the engine cannot read, one with no time after `now`, and one that runs more
 * often than every 5 minutes anywhere in its next thousand times within ten years of `now`.
 */
export declare function checkSchedule(when: When, now: number): void;
