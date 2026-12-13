-- Existing phone-based records are retained and receive a non-login legacy identifier.
ALTER TABLE "User" ALTER COLUMN "phone" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN "employeeCode" TEXT;
ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT;
ALTER TABLE "User" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "refreshTokenHash" TEXT;

UPDATE "User" SET "employeeCode" = 'LEGACY-' || "id" WHERE "employeeCode" IS NULL;
ALTER TABLE "User" ALTER COLUMN "employeeCode" SET NOT NULL;
CREATE UNIQUE INDEX "User_employeeCode_key" ON "User"("employeeCode");
