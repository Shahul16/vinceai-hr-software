/** The four UK nations keep different bank holiday calendars. A deadline
 *  computed on the wrong calendar is wrong by up to several days, so the
 *  nation is always explicit — there is no default. */
export type Nation = "england-and-wales" | "scotland" | "northern-ireland";

/** An ISO calendar date, `YYYY-MM-DD`. Branded so a plain string cannot
 *  be passed where a validated date is required. */
export type IsoDate = string & { readonly __brand: "IsoDate" };

export class WorkdayError extends Error {
  constructor(
    readonly code: "INVALID_DATE" | "OUT_OF_COVERAGE" | "INVALID_COUNT",
    message: string
  ) {
    super(message);
    this.name = "WorkdayError";
  }
}
