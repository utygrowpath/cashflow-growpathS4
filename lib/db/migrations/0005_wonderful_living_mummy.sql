ALTER TABLE "tenants" ADD COLUMN "tenant_number" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "tenants_tenant_number_unique" ON "tenants" USING btree ("tenant_number");