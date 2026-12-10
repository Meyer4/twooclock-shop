CREATE TABLE "admin_registry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"name" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login_at" timestamp with time zone,
	CONSTRAINT "admin_registry_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE INDEX "admin_registry_status_idx" ON "admin_registry" USING btree ("status");