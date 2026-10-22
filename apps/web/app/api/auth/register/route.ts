import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, validatePassword } from "@vw/auth";
import { prisma, type Prisma } from "@vw/db";
import { isDemoDeployment } from "@/lib/env";

export const runtime = "nodejs";

const body = z.object({
  name: z.string().trim().min(2).max(120),
  organisation: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(256)
});

export async function POST(request: Request) {
  if (isDemoDeployment()) {
    return NextResponse.json(
      { title: "Demo mode", status: 503, detail: "Account creation is unavailable in the public demo. Open the demo workspace instead." },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ title: "Validation failed", status: 422, detail: "Enter a name, organisation, valid email and a password of at least 12 characters." }, { status: 422 });
  }

  const passwordProblem = await validatePassword(parsed.data.password);
  if (passwordProblem) {
    return NextResponse.json({ title: "Password rejected", status: 422, detail: passwordProblem.message }, { status: 422 });
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (existing) {
    return NextResponse.json({ title: "Account unavailable", status: 409, detail: "An account with that email already exists. Sign in or use another email address." }, { status: 409 });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const organisation = await tx.organisation.create({ data: { name: parsed.data.organisation } });
    const employer = await tx.employer.create({ data: { organisationId: organisation.id, legalName: parsed.data.organisation } });
    const user = await tx.user.create({ data: { name: parsed.data.name, email: parsed.data.email, passwordHash } });
    await tx.membership.create({ data: { userId: user.id, organisationId: organisation.id, employerId: employer.id, role: "owner" } });
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
