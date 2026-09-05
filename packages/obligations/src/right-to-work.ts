import { getImmigrationRules } from "@vw/rules";
import { assertIsoDate, type IsoDate } from "@vw/workdays";

/**
 * Right to work assessment — PURE, and it lives here rather than in the web
 * app for the same reason every other rule does: it decides what statutory
 * excuse an employer holds, and that decision must be deterministic,
 * testable without a database, and reproducible years later.
 *
 * The product's position, which the UI copy must match: we record what the
 * employer DID. We never assert that someone has the right to work, and we
 * never judge whether a check was performed correctly — that is the
 * employer's statutory duty and, where it turns on judgement, a question for
 * an immigration adviser.
 *
 * What we do add is the arithmetic they get wrong: which excuse the check
 * produces, when it expires, when the follow-up is due, and how long the
 * evidence must be kept.
 */

export type RtwMethod = "manual_document" | "online_share_code" | "idsp_digital";

export interface RtwInput {
  method: RtwMethod;
  performedOn: IsoDate;
  outcome: "confirmed" | "not_confirmed";
  /** List A gives an indefinite excuse; List B a time-limited one. */
  listType: "A" | "B" | null;
  statusExpiresOn: IsoDate | null;
  shareCodeLast4: string | null;
  evidenceKeys: string[];
}

export interface RtwAssessment {
  excuse: "none" | "indefinite" | "time_limited";
  excuseExpiresOn: IsoDate | null;
  followUpDueOn: IsoDate | null;
  retainUntil: IsoDate | null;
  warnings: string[];
}

export function assessRightToWorkCheck(
  input: RtwInput,
  employmentStartDate: IsoDate,
  leavingDate: IsoDate | null,
  on: IsoDate
): RtwAssessment {
  const rules = getImmigrationRules(on);
  const warnings: string[] = [];

  if (input.outcome !== "confirmed") {
    return { excuse: "none", excuseExpiresOn: null, followUpDueOn: null, retainUntil: null, warnings };
  }

  // A check performed after employment began does not give a statutory
  // excuse for the period before it. Worth saying plainly — this is the
  // single most common and most expensive right-to-work mistake.
  if (input.performedOn > employmentStartDate) {
    warnings.push(
      `This check was carried out on ${input.performedOn}, after employment began on ${employmentStartDate}. ` +
      "A statutory excuse only covers employment from the date of a correct check onwards, not before it."
    );
  }

  const timeLimited = input.listType === "B" || input.statusExpiresOn !== null;

  if (timeLimited && !input.statusExpiresOn) {
    warnings.push(
      "A time-limited check needs the date the person's permission expires, so the follow-up can be scheduled."
    );
  }

  // Retention runs from the END of employment, so it is only knowable once
  // someone leaves. Until then it stays open.
  let retainUntil: IsoDate | null = null;
  if (leavingDate) {
    const years = rules.rightToWorkRetentionYearsAfterEmployment.value;
    const d = new Date(`${leavingDate}T00:00:00Z`);
    d.setUTCFullYear(d.getUTCFullYear() + years);
    retainUntil = assertIsoDate(d.toISOString().slice(0, 10));
  }

  return {
    excuse: timeLimited ? "time_limited" : "indefinite",
    excuseExpiresOn: timeLimited ? input.statusExpiresOn : null,
    followUpDueOn: timeLimited ? input.statusExpiresOn : null,
    retainUntil,
    warnings
  };
}
