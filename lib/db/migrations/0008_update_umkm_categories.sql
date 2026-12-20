ALTER TABLE "tenants" ALTER COLUMN "business_category" SET DATA TYPE text;--> statement-breakpoint
UPDATE "tenants"
SET "business_category" = 'industri-digital'
WHERE "business_category" = 'industri';--> statement-breakpoint
DROP TYPE IF EXISTS "public"."business_category";--> statement-breakpoint
CREATE TYPE "public"."business_category" AS ENUM('kuliner', 'kerajinan', 'industri-digital', 'jasa', 'bisnis-digital');--> statement-breakpoint
ALTER TABLE "tenants" ALTER COLUMN "cluster" SET DATA TYPE text;--> statement-breakpoint
UPDATE "tenants"
SET "cluster" = CASE "cluster"
  WHEN 'Kriya & Kreatif' THEN 'Kerajinan'
  WHEN 'Teknologi & Karier' THEN 'Bisnis Digital'
  WHEN 'UMKM Binaan' THEN 'Jasa'
  WHEN 'Sponsor & Mitra' THEN 'Industri Digital'
  ELSE "cluster"
END
WHERE "cluster" IS NOT NULL;--> statement-breakpoint
UPDATE "tenants"
SET "cluster" = CASE "business_category"
  WHEN 'kuliner' THEN 'Kuliner'
  WHEN 'kerajinan' THEN 'Kerajinan'
  WHEN 'industri-digital' THEN 'Industri Digital'
  WHEN 'jasa' THEN 'Jasa'
  WHEN 'bisnis-digital' THEN 'Bisnis Digital'
  ELSE "cluster"
END
WHERE "cluster" IS NULL AND "business_category" IS NOT NULL;--> statement-breakpoint
UPDATE "tenants"
SET "business_category" = CASE "cluster"
  WHEN 'Kuliner' THEN 'kuliner'
  WHEN 'Kerajinan' THEN 'kerajinan'
  WHEN 'Industri Digital' THEN 'industri-digital'
  WHEN 'Jasa' THEN 'jasa'
  WHEN 'Bisnis Digital' THEN 'bisnis-digital'
  ELSE "business_category"
END
WHERE "business_category" IS NULL AND "cluster" IS NOT NULL;--> statement-breakpoint
DROP TYPE IF EXISTS "public"."cluster";--> statement-breakpoint
CREATE TYPE "public"."cluster" AS ENUM('Kuliner', 'Kerajinan', 'Industri Digital', 'Jasa', 'Bisnis Digital');--> statement-breakpoint
ALTER TABLE "tenants" ALTER COLUMN "business_category" SET DATA TYPE "public"."business_category" USING "business_category"::"public"."business_category";--> statement-breakpoint
ALTER TABLE "tenants" ALTER COLUMN "cluster" SET DATA TYPE "public"."cluster" USING "cluster"::"public"."cluster";

