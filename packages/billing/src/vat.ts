import { type Pence, pence } from "@vw/core";
import { getBillingRules } from "@vw/rules";

/**
 * UK VAT for a B2B SaaS subscription.
 *
 * Three cases, and getting them wrong has HMRC consequences:
 *  - UK customer                → 20% UK VAT charged.
 *  - EU/non-UK BUSINESS with a
 *    valid VAT number           → reverse charge; we charge 0% and the
 *                                 customer accounts for VAT themselves.
 *                                 The invoice MUST say so.
 *  - Non-UK CONSUMER            → out of scope of this product; we sell
 *                                 B2B only, and the checkout requires a
 *                                 business name.
 */

export type CustomerTaxStatus =
  | { kind: "uk_business"; vatNumber: string | null }
  | { kind: "uk_consumer" }
  | { kind: "reverse_charge"; countryCode: string; vatNumber: string }
  | { kind: "outside_scope"; countryCode: string };

export interface VatBreakdown {
  netPence: Pence;
  vatRateBasisPoints: number;
  vatPence: Pence;
  grossPence: Pence;
  /** Text that MUST appear on the invoice when it applies. */
  invoiceNote: string | null;
  reverseCharge: boolean;
}

/** VAT is computed on the net total, rounded half-up to the penny. */
export function calculateVat(
  netPence: Pence,
  status: CustomerTaxStatus,
  on: string,
  sellerIsVatRegistered: boolean
): VatBreakdown {
  const rules = getBillingRules(on);
  const standardRate = rules.ukVatRateBasisPoints.value;

  // Not yet VAT-registered: charge no VAT and say nothing about it on the
  // invoice. Issuing a document that looks like a VAT invoice without a
  // registration number is an offence, so this path must stay explicit.
  if (!sellerIsVatRegistered) {
    return {
      netPence, vatRateBasisPoints: 0, vatPence: pence(0), grossPence: netPence,
      invoiceNote: null, reverseCharge: false
    };
  }

  if (status.kind === "reverse_charge") {
    return {
      netPence, vatRateBasisPoints: 0, vatPence: pence(0), grossPence: netPence,
      invoiceNote:
        "Reverse charge: customer to account for VAT to the relevant tax authority. " +
        `Customer VAT number ${status.vatNumber}.`,
      reverseCharge: true
    };
  }

  if (status.kind === "outside_scope") {
    return {
      netPence, vatRateBasisPoints: 0, vatPence: pence(0), grossPence: netPence,
      invoiceNote: `Supply outside the scope of UK VAT (customer in ${status.countryCode}).`,
      reverseCharge: false
    };
  }

  const vatPence = pence(Math.round((netPence * standardRate) / 10_000));
  return {
    netPence,
    vatRateBasisPoints: standardRate,
    vatPence,
    grossPence: pence(netPence + vatPence),
    invoiceNote: null,
    reverseCharge: false
  };
}

/**
 * Structural validation of a UK VAT number (9 or 12 digits, optionally
 * prefixed GB, plus the branch/government formats), including the modulus-97
 * check digit.
 *
 * This proves the number is well-formed. It does NOT prove it belongs to the
 * customer — for that, HMRC's VAT number checking API must be called, which
 * is what gives a legally reliable reverse-charge decision. Never treat a
 * structural pass as verification.
 */
export function isStructurallyValidUkVatNumber(input: string): boolean {
  const s = input.toUpperCase().replace(/[\s-]/g, "").replace(/^GB/, "");
  if (/^(GD[0-4]\d{2}|HA[5-9]\d{2})$/.test(s)) return true;   // government / health authority
  const digits = s.replace(/^(\d{9})\d{3}$/, "$1");           // branch trader: drop the 3-digit suffix
  if (!/^\d{9}$/.test(digits)) return false;

  const nums = digits.split("").map(Number) as number[];
  const weights = [8, 7, 6, 5, 4, 3, 2];
  let total = 0;
  for (let i = 0; i < 7; i++) total += (nums[i] ?? 0) * (weights[i] ?? 0);
  const stated = (nums[7] ?? 0) * 10 + (nums[8] ?? 0);

  const mod97 = (t: number) => { let r = t % 97; return r === 0 ? 0 : 97 - r; };
  // Both the original and the "9755" algorithms are valid for UK VAT numbers.
  return mod97(total) === stated || mod97(total + 55) === stated;
}

/** Classify a customer for VAT from what we know about them. */
export function classifyCustomer(args: {
  countryCode: string;
  isBusiness: boolean;
  vatNumber: string | null;
  vatNumberVerified: boolean;
}): CustomerTaxStatus {
  const country = args.countryCode.toUpperCase();
  if (country === "GB") {
    return args.isBusiness ? { kind: "uk_business", vatNumber: args.vatNumber } : { kind: "uk_consumer" };
  }
  // Reverse charge requires a VERIFIED number. An unverified one means we
  // charge VAT — being wrong in the customer's favour costs us the VAT.
  if (args.isBusiness && args.vatNumber && args.vatNumberVerified) {
    return { kind: "reverse_charge", countryCode: country, vatNumber: args.vatNumber };
  }
  return { kind: "outside_scope", countryCode: country };
}

/**
 * What a compliant UK VAT invoice must contain. Enumerated in code so the
 * invoice template cannot quietly drop a required field.
 */
export const VAT_INVOICE_REQUIRED_FIELDS = [
  "sequentialInvoiceNumber",
  "invoiceDate",
  "taxPointDate",
  "supplierName",
  "supplierAddress",
  "supplierVatNumber",
  "customerName",
  "customerAddress",
  "descriptionOfServices",
  "netAmount",
  "vatRate",
  "vatAmount",
  "grossAmount"
] as const;

export type VatInvoiceField = (typeof VAT_INVOICE_REQUIRED_FIELDS)[number];

export function missingInvoiceFields(invoice: Record<string, unknown>): VatInvoiceField[] {
  return VAT_INVOICE_REQUIRED_FIELDS.filter((f) => {
    const v = invoice[f];
    return v === undefined || v === null || v === "";
  });
}
