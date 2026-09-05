-- CreateEnum
CREATE TYPE "OrgType" AS ENUM ('employer', 'bureau');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('owner', 'admin', 'payroll_operator', 'approver', 'read_only', 'employee');

-- CreateEnum
CREATE TYPE "Nation" AS ENUM ('england_and_wales', 'scotland', 'northern_ireland');

-- CreateEnum
CREATE TYPE "EmploymentStatus" AS ENUM ('pending', 'active', 'left');

-- CreateEnum
CREATE TYPE "ContractType" AS ENUM ('permanent', 'fixed_term', 'casual', 'zero_hours', 'agency', 'apprentice');

-- CreateEnum
CREATE TYPE "SponsorRating" AS ENUM ('A', 'B');

-- CreateEnum
CREATE TYPE "KeyPersonnelRole" AS ENUM ('authorising_officer', 'key_contact', 'level1_user', 'level2_user');

-- CreateEnum
CREATE TYPE "SponsorRoute" AS ENUM ('skilled_worker', 'health_and_care', 'global_business_mobility', 'temporary_worker', 'scale_up', 'other');

-- CreateEnum
CREATE TYPE "RtwMethod" AS ENUM ('manual_document', 'online_share_code', 'idsp_digital');

-- CreateEnum
CREATE TYPE "StatutoryExcuse" AS ENUM ('none', 'indefinite', 'time_limited');

-- CreateEnum
CREATE TYPE "AbsenceType" AS ENUM ('sickness', 'maternity', 'paternity', 'adoption', 'shared_parental', 'parental_bereavement', 'unpaid_parental', 'compassionate', 'jury_service', 'unauthorised', 'other');

-- CreateEnum
CREATE TYPE "ObligationStatus" AS ENUM ('open', 'in_progress', 'discharged', 'waived');

-- CreateEnum
CREATE TYPE "ObligationSeverity" AS ENUM ('blocking', 'critical', 'warning', 'informational');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('trialing', 'active', 'past_due', 'unpaid', 'canceled', 'incomplete', 'paused');

-- CreateEnum
CREATE TYPE "PaymentMethodKind" AS ENUM ('card', 'bacs_debit', 'invoice');

-- CreateEnum
CREATE TYPE "AccessLevel" AS ENUM ('full', 'read_only', 'suspended');

-- CreateTable
CREATE TABLE "Organisation" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "OrgType" NOT NULL DEFAULT 'employer',
    "countryCode" TEXT NOT NULL DEFAULT 'GB',
    "vatNumber" TEXT,
    "vatNumberVerified" BOOLEAN NOT NULL DEFAULT false,
    "isBusiness" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organisation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT,
    "mfaSecret" TEXT,
    "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
    "mfaEnrolledAt" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecoveryCode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecoveryCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "organisationId" TEXT,
    "mfaSatisfied" BOOLEAN NOT NULL DEFAULT false,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "employerId" TEXT,
    "role" "Role" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employer" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "tradingName" TEXT,
    "companyNumber" TEXT,
    "addressLine1" TEXT,
    "addressLine2" TEXT,
    "city" TEXT,
    "postcode" TEXT,
    "nation" "Nation" NOT NULL DEFAULT 'england_and_wales',
    "payeReference" TEXT,
    "accountsOfficeReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Employer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "payrollId" TEXT NOT NULL,
    "forename" TEXT NOT NULL,
    "middleNames" TEXT,
    "surname" TEXT NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "addressLine1" TEXT,
    "addressLine2" TEXT,
    "city" TEXT,
    "postcode" TEXT,
    "nation" "Nation" NOT NULL DEFAULT 'england_and_wales',
    "employmentStartDate" DATE NOT NULL,
    "continuousServiceDate" DATE NOT NULL,
    "leavingDate" DATE,
    "leavingReason" TEXT,
    "status" "EmploymentStatus" NOT NULL DEFAULT 'active',
    "jobTitle" TEXT NOT NULL,
    "contractType" "ContractType" NOT NULL DEFAULT 'permanent',
    "contractedHoursPerWeek" DECIMAL(5,2) NOT NULL,
    "annualSalaryPence" INTEGER NOT NULL,
    "workLocation" TEXT NOT NULL,
    "statementOfParticularsIssuedOn" DATE,
    "ninoEncrypted" BYTEA,
    "ninoKeyId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SponsorLicence" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "licenceNumber" TEXT NOT NULL,
    "routes" TEXT[],
    "rating" "SponsorRating" NOT NULL DEFAULT 'A',
    "grantedOn" DATE NOT NULL,
    "expiresOn" DATE NOT NULL,
    "cosAllocation" INTEGER NOT NULL DEFAULT 0,
    "cosUsed" INTEGER NOT NULL DEFAULT 0,
    "allocationYearEndsOn" DATE NOT NULL,
    "actionPlanStatus" TEXT,

    CONSTRAINT "SponsorLicence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KeyPersonnel" (
    "id" TEXT NOT NULL,
    "sponsorLicenceId" TEXT NOT NULL,
    "role" "KeyPersonnelRole" NOT NULL,
    "personName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "appointedOn" DATE NOT NULL,
    "endedOn" DATE,

    CONSTRAINT "KeyPersonnel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SponsoredWorker" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "sponsorLicenceId" TEXT NOT NULL,
    "route" "SponsorRoute" NOT NULL,
    "cosReference" TEXT NOT NULL,
    "cosJobTitle" TEXT NOT NULL,
    "cosSocCode" TEXT NOT NULL,
    "cosSalaryPence" INTEGER NOT NULL,
    "cosHoursPerWeek" DECIMAL(5,2) NOT NULL,
    "cosWorkLocation" TEXT NOT NULL,
    "cosAssignedOn" DATE NOT NULL,
    "cosExpiresOn" DATE,
    "permissionGrantedOn" DATE NOT NULL,
    "permissionExpiresOn" DATE NOT NULL,
    "contactDetailsVerifiedOn" DATE,

    CONSTRAINT "SponsoredWorker_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RightToWorkCheck" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "method" "RtwMethod" NOT NULL,
    "performedOn" DATE NOT NULL,
    "performedByUserId" TEXT NOT NULL,
    "listType" TEXT,
    "outcome" TEXT NOT NULL,
    "statusExpiresOn" DATE,
    "shareCodeLast4" TEXT,
    "excuse" "StatutoryExcuse" NOT NULL,
    "excuseExpiresOn" DATE,
    "followUpDueOn" DATE,
    "retainUntil" DATE,
    "evidenceKeys" TEXT[],
    "supersededById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RightToWorkCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImmigrationDocument" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "documentNumberEncrypted" BYTEA,
    "documentKeyId" TEXT,
    "issuedOn" DATE,
    "expiresOn" DATE,
    "r2Key" TEXT NOT NULL,
    "uploadedByUserId" TEXT NOT NULL,
    "supersededById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImmigrationDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Absence" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "type" "AbsenceType" NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "isAuthorised" BOOLEAN NOT NULL DEFAULT true,
    "workingDays" INTEGER NOT NULL,
    "notes" TEXT,
    "createdObligationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Absence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Obligation" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "employeeId" TEXT,
    "ruleId" TEXT NOT NULL,
    "severity" "ObligationSeverity" NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdOn" DATE NOT NULL,
    "dueOn" DATE NOT NULL,
    "workingDaysAllowed" INTEGER,
    "status" "ObligationStatus" NOT NULL DEFAULT 'open',
    "smsReference" TEXT,
    "dischargedOn" DATE,
    "dischargedByUserId" TEXT,
    "waivedReason" TEXT,
    "trace" JSONB NOT NULL,
    "rulesVersion" TEXT NOT NULL,
    "triggeredByEntityType" TEXT,
    "triggeredByEntityId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Obligation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "planKey" TEXT NOT NULL,
    "stripeCustomerId" TEXT NOT NULL,
    "stripeSubscriptionId" TEXT NOT NULL,
    "stripeMeteredItemId" TEXT,
    "status" "SubscriptionStatus" NOT NULL,
    "paymentMethod" "PaymentMethodKind" NOT NULL DEFAULT 'card',
    "bacsMandateStatus" TEXT,
    "currentPeriodStart" TIMESTAMP(3) NOT NULL,
    "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "firstFailedPaymentOn" DATE,
    "accessLevel" "AccessLevel" NOT NULL DEFAULT 'full',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageRecord" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "unit" TEXT NOT NULL,
    "billableUnits" INTEGER NOT NULL,
    "peakInPeriod" INTEGER NOT NULL,
    "everActiveInPeriod" INTEGER NOT NULL,
    "unitIds" TEXT[],
    "reportedToStripeAt" TIMESTAMP(3),
    "idempotencyKey" TEXT NOT NULL,

    CONSTRAINT "UsageRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "stripeInvoiceId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "invoiceDate" DATE NOT NULL,
    "taxPointDate" DATE NOT NULL,
    "netPence" INTEGER NOT NULL,
    "vatRateBasisPoints" INTEGER NOT NULL,
    "vatPence" INTEGER NOT NULL,
    "grossPence" INTEGER NOT NULL,
    "reverseCharge" BOOLEAN NOT NULL DEFAULT false,
    "invoiceNote" TEXT,
    "supplierVatNumber" TEXT,
    "customerName" TEXT NOT NULL,
    "customerAddress" TEXT NOT NULL,
    "customerVatNumber" TEXT,
    "status" TEXT NOT NULL,
    "paidAt" TIMESTAMP(3),
    "pdfR2Key" TEXT,
    "retainUntil" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcessedWebhookEvent" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT,
    "type" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessedWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WatchedSource" (
    "id" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "criticality" TEXT NOT NULL,
    "pollCadenceMinutes" INTEGER NOT NULL,
    "govukContentId" TEXT,
    "lastPublicUpdatedAt" TIMESTAMP(3),
    "lastContentHash" TEXT,
    "lastPolledAt" TIMESTAMP(3),
    "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "WatchedSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChangeDetection" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "severity" TEXT NOT NULL,
    "changeNote" TEXT,
    "diffR2Key" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',

    CONSTRAINT "ChangeDetection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChangeProposal" (
    "id" TEXT NOT NULL,
    "detectionId" TEXT NOT NULL,
    "proposedPatch" JSONB NOT NULL,
    "impactAnalysis" JSONB NOT NULL,
    "draftChangelog" TEXT NOT NULL,
    "draftedBy" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "secondApproverUserId" TEXT,
    "secondApprovedAt" TIMESTAMP(3),
    "rejectedReason" TEXT,

    CONSTRAINT "ChangeProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RuleVersion" (
    "id" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "payloadR2Key" TEXT NOT NULL,
    "approvalId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RuleVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "employerId" TEXT,
    "actorUserId" TEXT,
    "actorIp" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "RecoveryCode_userId_usedAt_idx" ON "RecoveryCode"("userId", "usedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "Membership_organisationId_idx" ON "Membership"("organisationId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_organisationId_employerId_key" ON "Membership"("userId", "organisationId", "employerId");

-- CreateIndex
CREATE INDEX "Employer_organisationId_idx" ON "Employer"("organisationId");

-- CreateIndex
CREATE INDEX "Employee_employerId_status_idx" ON "Employee"("employerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_employerId_payrollId_key" ON "Employee"("employerId", "payrollId");

-- CreateIndex
CREATE INDEX "SponsorLicence_employerId_idx" ON "SponsorLicence"("employerId");

-- CreateIndex
CREATE INDEX "KeyPersonnel_sponsorLicenceId_idx" ON "KeyPersonnel"("sponsorLicenceId");

-- CreateIndex
CREATE UNIQUE INDEX "SponsoredWorker_employeeId_key" ON "SponsoredWorker"("employeeId");

-- CreateIndex
CREATE INDEX "SponsoredWorker_sponsorLicenceId_idx" ON "SponsoredWorker"("sponsorLicenceId");

-- CreateIndex
CREATE INDEX "RightToWorkCheck_employeeId_performedOn_idx" ON "RightToWorkCheck"("employeeId", "performedOn");

-- CreateIndex
CREATE INDEX "ImmigrationDocument_employeeId_documentType_idx" ON "ImmigrationDocument"("employeeId", "documentType");

-- CreateIndex
CREATE INDEX "Absence_employeeId_startDate_idx" ON "Absence"("employeeId", "startDate");

-- CreateIndex
CREATE INDEX "Obligation_employerId_status_dueOn_idx" ON "Obligation"("employerId", "status", "dueOn");

-- CreateIndex
CREATE INDEX "Obligation_employeeId_idx" ON "Obligation"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_stripeSubscriptionId_key" ON "Subscription"("stripeSubscriptionId");

-- CreateIndex
CREATE INDEX "Subscription_organisationId_idx" ON "Subscription"("organisationId");

-- CreateIndex
CREATE UNIQUE INDEX "UsageRecord_idempotencyKey_key" ON "UsageRecord"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "UsageRecord_subscriptionId_periodStart_unit_key" ON "UsageRecord"("subscriptionId", "periodStart", "unit");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_stripeInvoiceId_key" ON "Invoice"("stripeInvoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "Invoice_organisationId_invoiceDate_idx" ON "Invoice"("organisationId", "invoiceDate");

-- CreateIndex
CREATE UNIQUE INDEX "WatchedSource_path_key" ON "WatchedSource"("path");

-- CreateIndex
CREATE INDEX "ChangeDetection_sourceId_detectedAt_idx" ON "ChangeDetection"("sourceId", "detectedAt");

-- CreateIndex
CREATE INDEX "RuleVersion_domain_effectiveFrom_idx" ON "RuleVersion"("domain", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "RuleVersion_domain_version_key" ON "RuleVersion"("domain", "version");

-- CreateIndex
CREATE INDEX "AuditEvent_organisationId_occurredAt_idx" ON "AuditEvent"("organisationId", "occurredAt");

-- AddForeignKey
ALTER TABLE "RecoveryCode" ADD CONSTRAINT "RecoveryCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "Employer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employer" ADD CONSTRAINT "Employer_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "Employer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SponsorLicence" ADD CONSTRAINT "SponsorLicence_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "Employer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KeyPersonnel" ADD CONSTRAINT "KeyPersonnel_sponsorLicenceId_fkey" FOREIGN KEY ("sponsorLicenceId") REFERENCES "SponsorLicence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SponsoredWorker" ADD CONSTRAINT "SponsoredWorker_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SponsoredWorker" ADD CONSTRAINT "SponsoredWorker_sponsorLicenceId_fkey" FOREIGN KEY ("sponsorLicenceId") REFERENCES "SponsorLicence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RightToWorkCheck" ADD CONSTRAINT "RightToWorkCheck_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImmigrationDocument" ADD CONSTRAINT "ImmigrationDocument_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Absence" ADD CONSTRAINT "Absence_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Obligation" ADD CONSTRAINT "Obligation_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "Employer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Obligation" ADD CONSTRAINT "Obligation_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcessedWebhookEvent" ADD CONSTRAINT "ProcessedWebhookEvent_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChangeDetection" ADD CONSTRAINT "ChangeDetection_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "WatchedSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChangeProposal" ADD CONSTRAINT "ChangeProposal_detectionId_fkey" FOREIGN KEY ("detectionId") REFERENCES "ChangeDetection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "Employer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

