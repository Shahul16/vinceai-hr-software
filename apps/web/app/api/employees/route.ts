import { NextResponse } from "next/server";
import { z } from "zod";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { isDemoDeployment } from "@/lib/env";
import { demoAddEmployee } from "@/lib/demo-store";

export const runtime = "nodejs";

const body = z.object({
  forename: z.string().trim().min(1).max(80),
  surname: z.string().trim().min(1).max(80),
  jobTitle: z.string().trim().min(1).max(120),
  workLocation: z.string().trim().min(1).max(120).default("London — Head Office"),
  nation: z.enum(["england-and-wales", "scotland", "northern-ireland"]).default("england-and-wales"),
  annualSalaryPounds: z.number().positive(),
  sponsored: z.boolean().default(false),
  cosReference: z.string().trim().max(40).optional(),
  cosSocCode: z.string().trim().max(12).optional(),
  permissionExpiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

export async function POST(req: Request) {
  if (!isDemoDeployment()) {
    const auth = await currentContext();
    if (!auth.ok) return authProblem(auth.failure);
    const denied = assertCanWrite(auth.ctx);
    if (denied) return denied;
    return NextResponse.json(
      { title: "Not enabled", status: 501, detail: "Employee creation via this route is enabled in interactive demo mode." },
      { status: 501 }
    );
  }

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, errors: parsed.error.issues },
      { status: 422 }
    );
  }

  const created = demoAddEmployee({
    forename: parsed.data.forename,
    surname: parsed.data.surname,
    jobTitle: parsed.data.jobTitle,
    workLocation: parsed.data.workLocation,
    nation: parsed.data.nation,
    annualSalaryPounds: parsed.data.annualSalaryPounds,
    sponsored: parsed.data.sponsored,
    ...(parsed.data.cosReference ? { cosReference: parsed.data.cosReference } : {}),
    ...(parsed.data.cosSocCode ? { cosSocCode: parsed.data.cosSocCode } : {}),
    ...(parsed.data.permissionExpiresOn ? { permissionExpiresOn: parsed.data.permissionExpiresOn } : {})
  });
  return NextResponse.json({ id: created.id, employee: created }, { status: 201 });
}
