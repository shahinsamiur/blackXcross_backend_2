
-- Add profile fields to the existing users table
ALTER TABLE "users"
ADD COLUMN "username" TEXT,
ADD COLUMN "bio" TEXT,
ADD COLUMN "avatar" TEXT;

-- Create cases
CREATE TABLE "cases" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "cases_pkey" PRIMARY KEY ("id")
);

-- Create follows
CREATE TABLE "follows" (
    "id" TEXT NOT NULL,
    "followerId" TEXT NOT NULL,
    "followingId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "follows_pkey" PRIMARY KEY ("id")
);

-- Create theories
CREATE TABLE "theories" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "theories_pkey" PRIMARY KEY ("id")
);

-- Create indexes
CREATE UNIQUE INDEX "follows_followerId_followingId_key"
ON "follows"("followerId", "followingId");

CREATE UNIQUE INDEX "users_username_key"
ON "users"("username");

-- Add foreign keys
ALTER TABLE "cases"
ADD CONSTRAINT "cases_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "follows"
ADD CONSTRAINT "follows_followerId_fkey"
FOREIGN KEY ("followerId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "follows"
ADD CONSTRAINT "follows_followingId_fkey"
FOREIGN KEY ("followingId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "theories"
ADD CONSTRAINT "theories_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
