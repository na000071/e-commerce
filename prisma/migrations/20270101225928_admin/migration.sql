/*
  Warnings:

  - Added the required column `status` to the `Refund` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Refund" ADD COLUMN     "status" "RefundStatus" NOT NULL;

-- CreateTable
CREATE TABLE "ProductImageFile" (
    "imageId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "ProductImageFile_pkey" PRIMARY KEY ("imageId")
);

-- AddForeignKey
ALTER TABLE "ProductImageFile" ADD CONSTRAINT "ProductImageFile_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "ProductImage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
