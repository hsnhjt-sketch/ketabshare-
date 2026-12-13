CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');
CREATE TYPE "ListingType" AS ENUM ('GIFT', 'LEND', 'SALE');
CREATE TYPE "BookCondition" AS ENUM ('NEW', 'LIKE_NEW', 'GOOD', 'ACCEPTABLE');
CREATE TYPE "ListingStatus" AS ENUM ('DRAFT', 'ACTIVE', 'RESERVED', 'COMPLETED', 'ARCHIVED');
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED');
CREATE TYPE "LoanStatus" AS ENUM ('ACTIVE', 'RETURNED', 'OVERDUE', 'DISPUTED');
CREATE TYPE "VerificationType" AS ENUM ('PHONE', 'IDENTITY');
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED');

CREATE TABLE "User" (
  "id" TEXT NOT NULL, "phone" TEXT NOT NULL, "displayName" TEXT, "avatarUrl" TEXT, "bio" TEXT,
  "province" TEXT, "city" TEXT, "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Category" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "slug" TEXT NOT NULL, "parentId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Book" (
  "id" TEXT NOT NULL, "isbn" TEXT, "title" TEXT NOT NULL, "subtitle" TEXT, "authorName" TEXT,
  "publisher" TEXT, "publishedYear" INTEGER, "language" TEXT NOT NULL DEFAULT 'fa',
  "description" TEXT, "coverUrl" TEXT, "categoryId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Book_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Listing" (
  "id" TEXT NOT NULL, "ownerId" TEXT NOT NULL, "bookId" TEXT NOT NULL, "type" "ListingType" NOT NULL,
  "condition" "BookCondition" NOT NULL DEFAULT 'GOOD', "status" "ListingStatus" NOT NULL DEFAULT 'DRAFT',
  "description" TEXT, "price" DECIMAL(12,2), "province" TEXT, "city" TEXT, "availableFrom" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ListingRequest" (
  "id" TEXT NOT NULL, "listingId" TEXT NOT NULL, "requesterId" TEXT NOT NULL,
  "status" "RequestStatus" NOT NULL DEFAULT 'PENDING', "message" TEXT, "requestedTo" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ListingRequest_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Loan" (
  "id" TEXT NOT NULL, "requestId" TEXT NOT NULL, "lenderId" TEXT NOT NULL, "borrowerId" TEXT NOT NULL,
  "status" "LoanStatus" NOT NULL DEFAULT 'ACTIVE', "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dueAt" TIMESTAMP(3), "returnedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Loan_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Verification" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "type" "VerificationType" NOT NULL,
  "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING', "provider" TEXT, "reference" TEXT,
  "verifiedAt" TIMESTAMP(3), "metadata" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");
CREATE UNIQUE INDEX "Book_isbn_key" ON "Book"("isbn");
CREATE UNIQUE INDEX "ListingRequest_listingId_requesterId_key" ON "ListingRequest"("listingId", "requesterId");
CREATE UNIQUE INDEX "Loan_requestId_key" ON "Loan"("requestId");
CREATE INDEX "User_province_city_idx" ON "User"("province", "city");
CREATE INDEX "User_status_idx" ON "User"("status");
CREATE INDEX "Category_parentId_idx" ON "Category"("parentId");
CREATE INDEX "Book_title_idx" ON "Book"("title");
CREATE INDEX "Book_authorName_idx" ON "Book"("authorName");
CREATE INDEX "Book_categoryId_idx" ON "Book"("categoryId");
CREATE INDEX "Listing_ownerId_status_idx" ON "Listing"("ownerId", "status");
CREATE INDEX "Listing_bookId_status_idx" ON "Listing"("bookId", "status");
CREATE INDEX "Listing_type_status_province_city_idx" ON "Listing"("type", "status", "province", "city");
CREATE INDEX "ListingRequest_requesterId_status_idx" ON "ListingRequest"("requesterId", "status");
CREATE INDEX "ListingRequest_listingId_status_idx" ON "ListingRequest"("listingId", "status");
CREATE INDEX "Loan_lenderId_status_idx" ON "Loan"("lenderId", "status");
CREATE INDEX "Loan_borrowerId_status_idx" ON "Loan"("borrowerId", "status");
CREATE INDEX "Loan_dueAt_status_idx" ON "Loan"("dueAt", "status");
CREATE INDEX "Verification_userId_type_status_idx" ON "Verification"("userId", "type", "status");

ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Book" ADD CONSTRAINT "Book_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ListingRequest" ADD CONSTRAINT "ListingRequest_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ListingRequest" ADD CONSTRAINT "ListingRequest_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ListingRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_lenderId_fkey" FOREIGN KEY ("lenderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_borrowerId_fkey" FOREIGN KEY ("borrowerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Verification" ADD CONSTRAINT "Verification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
