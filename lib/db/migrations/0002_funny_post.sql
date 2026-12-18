DROP TABLE "event_transactions" CASCADE;--> statement-breakpoint
ALTER TABLE "tenant_transactions" ADD COLUMN "cancel_reason" text;--> statement-breakpoint
DROP TYPE "public"."event_category";