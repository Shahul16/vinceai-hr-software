import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, resolveSession } from "@vw/auth";
import { roleRequiresMfa } from "@vw/auth";
import { prisma, type TenantContext } from "@vw/db";
import { getTenantContext } from "./session";

/**
 * The single entry point for "who is making this request?".
 *
 * Everything about authorisation flows from here. The previous version of
 * the API routes read an `x-demo-user-id` header, which meant anyone could
 * impersonate anyone by setting a header — that is now gone, and CI has a
 * rule to stop it coming back.
 */

export type AuthFailure =
  | { kind: "unauthenticated" }
  | { kind: "mfa_required" }
  | { kind: "no_membership" };

export type AuthOutcome =
  | { ok: true; ctx: TenantContext; sessionId: string }
  | { ok: false; failure: AuthFailure };

export async function currentContext(organisationId?: string): Promise<AuthOutcome> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return { ok: false, failure: { kind: "unauthenticated" } };

  const session = await resolveSession(token);
  if (!session) return { ok: false, failure: { kind: "unauthenticated" } };

  let ctx: TenantContext;
  try {
    ctx = await getTenantContext(session.userId, organisationId ?? session.organisationId ?? undefined);
  } catch {
    return { ok: false, failure: { kind: "no_membership" } };
  }

  // A privileged role must have actually completed the second factor in THIS
  // session — not merely have MFA enabled on the account. Otherwise a stolen
  // password alone would be enough to discharge a reporting duty.
  if (roleRequiresMfa(ctx.role) && !session.mfaSatisfied) {
    return { ok: false, failure: { kind: "mfa_required" } };
  }

  return { ok: true, ctx, sessionId: session.sessionId };
}

/** RFC 9457 Problem Details, so every failure looks the same to a client. */
export function authProblem(failure: AuthFailure): NextResponse {
  switch (failure.kind) {
    case "unauthenticated":
      return NextResponse.json(
        { type: "https://api.vinceworkforce.co.uk/errors/unauthenticated", title: "Not signed in", status: 401 },
        { status: 401 }
      );
    case "mfa_required":
      return NextResponse.json(
        {
          type: "https://api.vinceworkforce.co.uk/errors/mfa-required",
          title: "Two-factor authentication required",
          status: 403,
          detail: "This action needs a second factor. Sign in again and enter your authenticator code."
        },
        { status: 403 }
      );
    case "no_membership":
      // Not 403: a user with no membership should not learn that the
      // organisation exists.
      return NextResponse.json(
        { type: "https://api.vinceworkforce.co.uk/errors/not-found", title: "Not found", status: 404 },
        { status: 404 }
      );
  }
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "unknown";
}

/** Roles permitted to change data. Read-only users can see everything in
 *  scope and change nothing — including during a billing dunning freeze. */
export function assertCanWrite(ctx: TenantContext): NextResponse | null {
  if (["owner", "admin", "payroll_operator"].includes(ctx.role)) return null;
  return NextResponse.json(
    {
      type: "https://api.vinceworkforce.co.uk/errors/read-only",
      title: "Read-only access",
      status: 403,
      detail: "Your role can view this record but not change it."
    },
    { status: 403 }
  );
}

export function assertCanManageBilling(ctx: TenantContext): NextResponse | null {
  if (["owner", "admin"].includes(ctx.role)) return null;
  return NextResponse.json(
    {
      type: "https://api.vinceworkforce.co.uk/errors/billing-forbidden",
      title: "Billing access required",
      status: 403,
      detail: "Only organisation owners and administrators can manage billing."
    },
    { status: 403 }
  );
}

export async function organisationOf(ctx: TenantContext) {
  return prisma.organisation.findUnique({ where: { id: ctx.organisationId } });
}
