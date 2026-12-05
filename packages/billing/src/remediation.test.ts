import { describe, expect, it } from "vitest";
import type Stripe from "stripe";
import {
  APPROVED_LAUNCH_PLAN_KEYS,
  UnapprovedPlanError,
  approvedLaunchPlans,
  createCheckoutSession,
  extractMeteredItemId,
  isApprovedLaunchPlan,
  toBillingEvent,
  validateConfiguredPrices,
  validateStripeKeyEnvironment
} from "./index";

describe("approved launch plan allowlist & metering extraction", () => {
  it("allows only commercially launched sponsor plans", () => {
    expect(APPROVED_LAUNCH_PLAN_KEYS).toEqual([
      "sponsor_essential",
      "sponsor_growth",
      "sponsor_scale"
    ]);
    expect(approvedLaunchPlans().map((p) => p.key)).toEqual([
      "sponsor_essential",
      "sponsor_growth",
      "sponsor_scale"
    ]);
    expect(isApprovedLaunchPlan("sponsor_growth")).toBe(true);
    expect(isApprovedLaunchPlan("people_core")).toBe(false);
    expect(isApprovedLaunchPlan("payroll_starter")).toBe(false);
    expect(isApprovedLaunchPlan("bundle_complete")).toBe(false);
  });

  it("rejects roadmap plans at checkout before invoking Stripe", async () => {
    await expect(
      createCheckoutSession({
        organisationId: "org_1",
        planKey: "people_core",
        customerEmail: "owner@example.test",
        stripeCustomerId: null,
        successUrl: "https://example.test/ok",
        cancelUrl: "https://example.test/cancel"
      })
    ).rejects.toBeInstanceOf(UnapprovedPlanError);
  });

  it("validates required base and metered Stripe price identifiers", () => {
    expect(
      validateConfiguredPrices("sponsor_scale", {
        STRIPE_PRICE_SPONSOR_SCALE_BASE: "price_base_123"
      })
    ).toEqual(["STRIPE_PRICE_SPONSOR_SCALE_METERED"]);

    expect(
      validateConfiguredPrices("sponsor_scale", {
        STRIPE_PRICE_SPONSOR_SCALE_BASE: "price_base_123",
        STRIPE_PRICE_SPONSOR_SCALE_METERED: "price_metered_456"
      })
    ).toEqual([]);
  });

  it("extracts metered subscription item ID from subscription items and webhook events", () => {
    const items = [
      {
        id: "si_base_1",
        price: { id: "price_base_1", recurring: { usage_type: "licensed" } }
      },
      {
        id: "si_metered_2",
        price: { id: "price_metered_2", recurring: { usage_type: "metered" } }
      }
    ] as unknown as Stripe.SubscriptionItem[];

    expect(extractMeteredItemId(items)).toBe("si_metered_2");

    const event = {
      id: "evt_sub_updated",
      type: "customer.subscription.updated",
      data: {
        object: {
          id: "sub_123",
          customer: "cus_123",
          status: "active",
          current_period_start: 1796000000,
          current_period_end: 1798600000,
          cancel_at_period_end: false,
          metadata: { organisationId: "org_1", planKey: "sponsor_scale" },
          items: { data: items }
        }
      }
    } as unknown as Stripe.Event;

    const parsed = toBillingEvent(event);
    expect(parsed.type).toBe("subscription_updated");
    if (parsed.type === "subscription_updated") {
      expect(parsed.meteredItemId).toBe("si_metered_2");
      expect(parsed.organisationId).toBe("org_1");
      expect(parsed.planKey).toBe("sponsor_scale");
    }
  });

  it("enforces Stripe test-mode rules across preview, zero-cost, and strict production", () => {
    // Vercel Preview allows test keys even when NODE_ENV=production
    expect(() =>
      validateStripeKeyEnvironment("sk_test_preview", {
        NODE_ENV: "production",
        VERCEL_ENV: "preview"
      })
    ).not.toThrow();

    // Test-mode lock permits sk_test_ and rejects sk_live_ even if NODE_ENV=production
    expect(() =>
      validateStripeKeyEnvironment("sk_test_zerocost", {
        NODE_ENV: "production",
        STRIPE_TEST_MODE_ONLY: "true"
      })
    ).not.toThrow();
    expect(() =>
      validateStripeKeyEnvironment("sk_live_testonly", {
        NODE_ENV: "production",
        STRIPE_TEST_MODE_ONLY: "true"
      })
    ).toThrow(/LIVE key is blocked/i);

    // Strict production continues to reject sk_test_
    expect(() =>
      validateStripeKeyEnvironment("sk_test_wrong", {
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        STRIPE_TEST_MODE_ONLY: "false"
      })
    ).toThrow(/TEST key is configured in production/i);

    // Non-production rejects sk_live_
    expect(() =>
      validateStripeKeyEnvironment("sk_live_testonly", {
        NODE_ENV: "development"
      })
    ).toThrow(/LIVE key is configured outside production/i);
  });
});
