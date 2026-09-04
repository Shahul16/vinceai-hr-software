import { z } from "zod";

/**
 * Every statutory value in this system carries provenance. A value with no
 * source URL and no verification date cannot be loaded — which is the
 * mechanical enforcement of the rule that nobody, human or agent, writes a
 * statutory value from memory.
 */
export const sourcedValue = <T extends z.ZodTypeAny>(inner: T) =>
  z.object({
    value: inner,
    sourceUrl: z.string().url(),
    verifiedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    verifiedBy: z.string().min(1),
    note: z.string().optional()
  });

export type Sourced<T> = { value: T; sourceUrl: string; verifiedOn: string; verifiedBy: string; note?: string };

export const ruleSetMeta = z.object({
  domain: z.enum(["immigration", "employment", "payroll", "billing"]),
  version: z.string().min(1),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  approvedBy: z.array(z.string()).min(1),
  approvedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

export const immigrationRules = ruleSetMeta.extend({
  domain: z.literal("immigration"),
  ukviReportingWorkingDays: sourcedValue(z.number().int().positive()),
  absenceReportThresholdWorkingDays: sourcedValue(z.number().int().positive()),
  rightToWorkRetentionYearsAfterEmployment: sourcedValue(z.number().int().positive()),
  sponsorRecordRetentionYearsAfterEmployment: sourcedValue(z.number().int().positive()),
  civilPenaltyFirstBreachPence: sourcedValue(z.number().int().positive()),
  civilPenaltyRepeatBreachPence: sourcedValue(z.number().int().positive()),
  licenceRevocationCurtailmentDays: sourcedValue(z.number().int().positive()),
  contactDetailsReverificationMonths: sourcedValue(z.number().int().positive()),
  alertLeadDays: z.object({
    passportExpiry: z.array(z.number().int()),
    permissionExpiry: z.array(z.number().int()),
    rightToWorkFollowUp: z.array(z.number().int()),
    cosExpiry: z.array(z.number().int()),
    reportingDutyWorkingDays: z.array(z.number().int()),
    licenceExpiry: z.array(z.number().int())
  })
});

export const employmentRules = ruleSetMeta.extend({
  domain: z.literal("employment"),
  statementOfParticularsDueDays: sourcedValue(z.number().int().min(0)),
  tribunalTimeLimitMonths: sourcedValue(z.number().int().positive()),
  unfairDismissalQualifyingMonths: sourcedValue(z.number().int().min(0)),
  statutorySickPayWeeklyPence: sourcedValue(z.number().int().positive()),
  nationalMinimumWageHourlyPence: z.object({
    age21AndOver: sourcedValue(z.number().int().positive()),
    age18to20: sourcedValue(z.number().int().positive()),
    under18: sourcedValue(z.number().int().positive()),
    apprentice: sourcedValue(z.number().int().positive())
  }),
  statutoryHolidayWeeks: sourcedValue(z.number().positive())
});

export const billingRules = ruleSetMeta.extend({
  domain: z.literal("billing"),
  ukVatRateBasisPoints: sourcedValue(z.number().int().min(0).max(10000)),
  vatRegistrationThresholdPence: sourcedValue(z.number().int().positive()),
  vatInvoiceRetentionYears: sourcedValue(z.number().int().positive()),
  bacsAdvanceNoticeWorkingDays: sourcedValue(z.number().int().positive()),
  consumerPriceNoticeDays: sourcedValue(z.number().int().positive())
});

export type ImmigrationRules = z.infer<typeof immigrationRules>;
export type EmploymentRules = z.infer<typeof employmentRules>;
export type BillingRules = z.infer<typeof billingRules>;
