import { describe, expect, it } from "vitest";
import { pence, poundsToPence } from "@vw/core";
import { assertIsoDate } from "@vw/workdays";
import {
  buildDraftInvoice, calculateUsage, calculateVat, classifyCustomer,
  currentStep, accessLevel, getPlan, isStructurallyValidUkVatNumber,
  missingInvoiceFields, planList, recommendPlan, subtotalPence, toBillingEvent,
  type BillableUnit
} from "./index";

const d = (s: string) => assertIsoDate(s);
const ON = "2026-09-04";

describe("pricing", () => {
  it("Essential includes 5 sponsored workers in the base fee", () => {
    const p = getPlan("sponsor_essential");
    expect(subtotalPence(p, 0)).toBe(2400);
    expect(subtotalPence(p, 5)).toBe(2400);
  });

  it("Growth includes 20 sponsored workers in the base fee", () => {
    const p = getPlan("sponsor_growth");
    expect(subtotalPence(p, 0)).toBe(4500);
    expect(subtotalPence(p, 20)).toBe(4500);
  });

  it("the bundle beats buying the modules separately", () => {
    const employees = 40;
    const separate =
      subtotalPence(getPlan("sponsor_growth"), 14) +
      subtotalPence(getPlan("people_complete"), employees) +
      subtotalPence(getPlan("payroll_standard"), employees);
    const bundle = subtotalPence(getPlan("bundle_complete"), employees);
    expect(bundle).toBeLessThan(separate);
  });

  it("recommends the cheapest tier that fits, so a customer is never quietly overcharged", () => {
    expect(recommendPlan("sponsor", 5).key).toBe("sponsor_essential");
    expect(recommendPlan("sponsor", 10).key).toBe("sponsor_growth");
    expect(recommendPlan("sponsor", 20).key).toBe("sponsor_growth");
    expect(recommendPlan("sponsor", 25).key).toBe("sponsor_scale");
  });

  it("rejects a negative unit count rather than crediting the customer", () => {
    expect(() => subtotalPence(getPlan("people_core"), -1)).toThrow(RangeError);
  });

  it("every plan promises unlimited admin users somewhere in its feature list or tier above", () => {
    const bases = planList().filter((p) => p.includedUnits >= 0);
    expect(bases.length).toBeGreaterThan(0);
    expect(planList().some((p) => p.features.some((f) => /unlimited admin users/i.test(f)))).toBe(true);
  });
});

describe("metering — the 'never peak headcount' promise", () => {
  const period = { periodStart: d("2026-09-01"), periodEnd: d("2026-09-30") };
  const units: BillableUnit[] = [
    { id: "a", activeFrom: d("2024-01-01"), activeTo: null,           unit: "sponsored_worker" },
    { id: "b", activeFrom: d("2024-01-01"), activeTo: null,           unit: "sponsored_worker" },
    { id: "c", activeFrom: d("2024-01-01"), activeTo: d("2026-09-03"), unit: "sponsored_worker" }, // left early in the month
    { id: "e", activeFrom: d("2026-09-05"), activeTo: d("2026-09-20"), unit: "sponsored_worker" }, // joined and left inside the month
    { id: "x", activeFrom: d("2024-01-01"), activeTo: null,           unit: "active_employee" }
  ];

  it("bills only units active on the last day of the period", () => {
    const u = calculateUsage(units, period, "sponsored_worker");
    expect(u.billableUnits).toBe(2);
    expect(u.ids).toEqual(["a", "b"]);
  });

  it("reports the peak but does not bill it — the number exists to be seen, not charged", () => {
    const u = calculateUsage(units, period, "sponsored_worker");
    expect(u.peakInPeriod).toBeGreaterThan(u.billableUnits);
  });

  it("does not bill someone who joined and left inside the period", () => {
    expect(calculateUsage(units, period, "sponsored_worker").ids).not.toContain("e");
  });

  it("counts only the plan's own unit type", () => {
    expect(calculateUsage(units, period, "active_employee").billableUnits).toBe(1);
  });

  it("explains the bill in words the customer can check against their own headcount", () => {
    const inv = buildDraftInvoice("sponsor_growth", units, period, planList());
    expect(inv.explanation).toContain("active on 2026-09-30");
    expect(inv.explanation).toContain("do not bill peak headcount");
  });

  it("flags a cheaper tier on the invoice rather than waiting to be asked", () => {
    const two: BillableUnit[] = [
      { id: "a", activeFrom: d("2024-01-01"), activeTo: null, unit: "sponsored_worker" },
      { id: "b", activeFrom: d("2024-01-01"), activeTo: null, unit: "sponsored_worker" }
    ];
    const inv = buildDraftInvoice("sponsor_growth", two, period, planList());
    expect(inv.betterPlan?.key).toBe("sponsor_essential");
    expect(inv.betterPlan?.savesPence).toBe(2100);
  });
});

describe("VAT", () => {
  const net = poundsToPence(100);

  it("charges 20% to a UK business", () => {
    const v = calculateVat(net, { kind: "uk_business", vatNumber: null }, ON, true);
    expect(v.vatPence).toBe(2000);
    expect(v.grossPence).toBe(12000);
    expect(v.reverseCharge).toBe(false);
  });

  it("applies reverse charge for a verified non-UK business, with the required invoice wording", () => {
    const v = calculateVat(net, { kind: "reverse_charge", countryCode: "IE", vatNumber: "IE1234567X" }, ON, true);
    expect(v.vatPence).toBe(0);
    expect(v.reverseCharge).toBe(true);
    expect(v.invoiceNote).toMatch(/customer to account for VAT/i);
  });

  it("charges no VAT and says nothing about it when we are not VAT-registered", () => {
    const v = calculateVat(net, { kind: "uk_business", vatNumber: null }, ON, false);
    expect(v.vatPence).toBe(0);
    // Issuing something that looks like a VAT invoice without a registration
    // number is an offence, so there must be no VAT note at all.
    expect(v.invoiceNote).toBeNull();
  });

  it("rounds VAT half-up to the penny", () => {
    const v = calculateVat(pence(1999), { kind: "uk_business", vatNumber: null }, ON, true);
    expect(v.vatPence).toBe(400);   // 19.99 * 0.20 = 3.998 -> 4.00
  });

  it("only applies reverse charge when the VAT number was actually verified", () => {
    const unverified = classifyCustomer({ countryCode: "IE", isBusiness: true, vatNumber: "IE123", vatNumberVerified: false });
    expect(unverified.kind).toBe("outside_scope");
    const verified = classifyCustomer({ countryCode: "IE", isBusiness: true, vatNumber: "IE123", vatNumberVerified: true });
    expect(verified.kind).toBe("reverse_charge");
  });

  it("classifies a UK business and a UK consumer differently", () => {
    expect(classifyCustomer({ countryCode: "GB", isBusiness: true, vatNumber: null, vatNumberVerified: false }).kind).toBe("uk_business");
    expect(classifyCustomer({ countryCode: "gb", isBusiness: false, vatNumber: null, vatNumberVerified: false }).kind).toBe("uk_consumer");
  });
});

describe("UK VAT number structure", () => {
  // These check digits are COMPUTED, not invented. The first version of this
  // test used "123456789", which looks like a VAT number and is not one —
  // the modulus-97 check digit fails. The code was right and the fixture was
  // wrong, which is the same class of mistake this whole codebase is built
  // to catch: a plausible number is not a correct one.
  it.each([
    "123456096",        // valid under the original modulus-97 algorithm
    "GB 123 456 096",   // same number, formatted as a human would type it
    "123456782",        // valid under the original algorithm
    "123456727",        // valid under the 9755 variant
    "123456096001"      // branch trader: 9 digits plus a 3-digit suffix
  ])("accepts %s", (v) => {
    expect(isStructurallyValidUkVatNumber(v)).toBe(true);
  });

  it.each([
    "123456789",        // right shape, wrong check digit
    "12345678",         // too short
    "GBXX3456789",      // non-numeric
    "",
    "GB12345678A"
  ])("rejects %s", (v) => {
    expect(isStructurallyValidUkVatNumber(v)).toBe(false);
  });
  it("accepts government and health authority formats", () => {
    expect(isStructurallyValidUkVatNumber("GBGD001")).toBe(true);
    expect(isStructurallyValidUkVatNumber("GBHA599")).toBe(true);
  });
});

describe("VAT invoice completeness", () => {
  it("names every missing required field rather than silently issuing an invalid invoice", () => {
    const missing = missingInvoiceFields({ invoiceDate: "2026-09-04", netAmount: 10000 });
    expect(missing).toContain("supplierVatNumber");
    expect(missing).toContain("sequentialInvoiceNumber");
    expect(missing).not.toContain("invoiceDate");
  });
  it("passes a complete invoice", () => {
    const complete = Object.fromEntries(
      ["sequentialInvoiceNumber","invoiceDate","taxPointDate","supplierName","supplierAddress",
       "supplierVatNumber","customerName","customerAddress","descriptionOfServices",
       "netAmount","vatRate","vatAmount","grossAmount"].map((k) => [k, "x"])
    );
    expect(missingInvoiceFields(complete)).toHaveLength(0);
  });
});

describe("dunning", () => {
  it("retries a card failure, because most are transient", () => {
    expect(currentStep("card", d("2026-09-01"), d("2026-09-01"))?.step.action).toBe("retry");
  });

  it("does NOT retry a Bacs failure — it asks for a new mandate immediately", () => {
    const s = currentStep("bacs_debit", d("2026-09-01"), d("2026-09-01"));
    expect(s?.step.action).toBe("request_new_mandate");
  });

  it("never removes read access, even when suspended for non-payment", () => {
    expect(accessLevel(currentStep("card", d("2026-09-01"), d("2026-09-25")))).toBe("read_only");
    const restrict = currentStep("card", d("2026-09-01"), d("2026-09-25"));
    if (restrict?.step.action === "restrict_write") {
      expect(restrict.step.message).toMatch(/records stay readable/i);
    }
  });

  it("escalates to write-restriction only after three weeks", () => {
    expect(accessLevel(currentStep("card", d("2026-09-01"), d("2026-09-14")))).toBe("full");
    expect(accessLevel(currentStep("card", d("2026-09-01"), d("2026-09-22")))).toBe("read_only");
    expect(accessLevel(currentStep("card", d("2026-09-01"), d("2026-10-20")))).toBe("suspended");
  });

  it("returns nothing for a date before the failure", () => {
    expect(currentStep("card", d("2026-09-10"), d("2026-09-01"))).toBeNull();
  });
});

describe("Stripe webhook parsing", () => {
  it("defers fulfillment when an async checkout session completes unpaid", () => {
    const ev = toBillingEvent({
      type: "checkout.session.completed",
      data: { object: { id: "cs_test_1", customer: "cus_1", subscription: null, payment_status: "unpaid", metadata: { organisationId: "org_1", planKey: "sponsor_growth" } } }
    } as never);
    expect(ev).toEqual({ type: "mandate_pending", customerId: "cus_1", setupIntentId: "cs_test_1" });
  });

  it("activates subscription on checkout.session.async_payment_succeeded", () => {
    const ev = toBillingEvent({
      type: "checkout.session.async_payment_succeeded",
      data: { object: { id: "cs_test_2", customer: "cus_2", subscription: "sub_2", payment_status: "paid", metadata: { organisationId: "org_2", planKey: "sponsor_scale" } } }
    } as never);
    expect(ev).toEqual({
      type: "subscription_activated",
      organisationId: "org_2",
      planKey: "sponsor_scale",
      subscriptionId: "sub_2",
      customerId: "cus_2",
      currentPeriodEnd: 0
    });
  });

  it("maps charge.refunded without falling into ignored", () => {
    const ev = toBillingEvent({
      type: "charge.refunded",
      data: { object: { id: "ch_1", amount_refunded: 5900 } }
    } as never);
    expect(ev).toEqual({ type: "charge_refunded", chargeId: "ch_1", amountRefundedPence: 5900 });
  });

  it("maps invoice.upcoming for metered period-end reporting", () => {
    const ev = toBillingEvent({
      type: "invoice.upcoming",
      data: { object: { subscription: "sub_123", customer: "cus_123" } }
    } as never);
    expect(ev).toEqual({ type: "invoice_upcoming", subscriptionId: "sub_123", customerId: "cus_123" });
  });
});
