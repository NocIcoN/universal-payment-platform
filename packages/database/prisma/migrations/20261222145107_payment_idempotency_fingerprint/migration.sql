/*
  Warnings:

  - Added the required column `requestHash` to the `Payment` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "requestHash" VARCHAR(64) NOT NULL;
