-- CreateEnum
CREATE TYPE "ContentVisibility" AS ENUM ('VISIBLE', 'HIDDEN');

-- AlterTable
ALTER TABLE "comments" ADD COLUMN     "visibility" "ContentVisibility" NOT NULL DEFAULT 'VISIBLE';

-- AlterTable
ALTER TABLE "theories" ADD COLUMN     "visibility" "ContentVisibility" NOT NULL DEFAULT 'VISIBLE';
