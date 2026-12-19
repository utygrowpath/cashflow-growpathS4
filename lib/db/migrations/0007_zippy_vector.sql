ALTER TABLE "tenants" ADD COLUMN "username" text;--> statement-breakpoint
CREATE UNIQUE INDEX "tenants_username_unique" ON "tenants" USING btree ("username");