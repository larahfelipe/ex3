CREATE TABLE "invitations" (
    "id" TEXT NOT NULL,
    "codeDigest" TEXT NOT NULL,
    "codeHint" TEXT NOT NULL,
    "issuedById" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "usedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "invitations_codeDigest_key" ON "invitations"("codeDigest");

CREATE UNIQUE INDEX "invitations_usedById_key" ON "invitations"("usedById");

CREATE INDEX "invitations_issuedById_idx" ON "invitations"("issuedById");

ALTER TABLE "invitations" ADD CONSTRAINT "invitations_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "invitations" ADD CONSTRAINT "invitations_usedById_fkey" FOREIGN KEY ("usedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
