import { z } from "zod";
import immigration202609 from "./data/immigration/2026-09.json" with { type: "json" };
import employment202609 from "./data/employment/2026-09.json" with { type: "json" };
import billing202609 from "./data/billing/2026-09.json" with { type: "json" };
import {
  billingRules, employmentRules, immigrationRules,
  type BillingRules, type EmploymentRules, type ImmigrationRules
} from "./schema.js";

export * from "./schema.js";

export class RulesError extends Error {
  constructor(readonly code: "INVALID_RULESET" | "NO_RULESET_IN_FORCE", message: string) {
    super(message);
    this.name = "RulesError";
  }
}

function parseAll<S extends z.ZodTypeAny>(schema: S, raws: unknown[], domain: string): z.infer<S>[] {
  return raws.map((raw, i) => {
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      // A rule file missing a source URL or a verification date fails the
      // build. This is the mechanical enforcement of "no statutory value
      // from memory" — it cannot be forgotten or skipped under deadline.
      throw new RulesError(
        "INVALID_RULESET",
        `${domain} rule set #${i} is invalid:\n${parsed.error.issues
          .map((iss) => `  ${iss.path.join(".")}: ${iss.message}`)
          .join("\n")}`
      );
    }
    return parsed.data;
  });
}

const IMMIGRATION = parseAll(immigrationRules, [immigration202609], "immigration");
const EMPLOYMENT = parseAll(employmentRules, [employment202609], "employment");
const BILLING = parseAll(billingRules, [billing202609], "billing");

/**
 * Select the rule set in force on `on`.
 *
 * Activation is by EFFECTIVE DATE, never deploy date. A rate effective
 * 6 April applies from 6 April regardless of when it shipped, and a record
 * created last year is still evaluated against the rules that were in force
 * when it was created. This is what makes historic decisions reproducible.
 */
function inForce<T extends { effectiveFrom: string; effectiveTo: string | null; version: string }>(
  sets: T[], on: string, domain: string
): T {
  const matches = sets
    .filter((s) => s.effectiveFrom <= on && (s.effectiveTo === null || s.effectiveTo >= on))
    .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1));
  const found = matches[0];
  if (!found) {
    throw new RulesError(
      "NO_RULESET_IN_FORCE",
      `No ${domain} rule set in force on ${on}. Loaded versions: ${sets.map((s) => s.version).join(", ")}`
    );
  }
  return found;
}

export const getImmigrationRules = (on: string): ImmigrationRules => inForce(IMMIGRATION, on, "immigration");
export const getEmploymentRules = (on: string): EmploymentRules => inForce(EMPLOYMENT, on, "employment");
export const getBillingRules = (on: string): BillingRules => inForce(BILLING, on, "billing");

/** Every loaded version, for the "as at" stamp and the audit trail. */
export function loadedVersions(): Array<{ domain: string; version: string; effectiveFrom: string }> {
  return [...IMMIGRATION, ...EMPLOYMENT, ...BILLING].map((r) => ({
    domain: r.domain, version: r.version, effectiveFrom: r.effectiveFrom
  }));
}
