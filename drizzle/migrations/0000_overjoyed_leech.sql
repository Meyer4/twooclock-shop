CREATE TABLE "files" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "key" text NOT NULL,
        "owner_id" uuid,
        "name" text NOT NULL,
        "size" bigint NOT NULL,
        "content_type" text,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        CONSTRAINT "files_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "products" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "slug" text NOT NULL,
        "collection" text NOT NULL,
        "name" text NOT NULL,
        "subtitle" text,
        "price_cents" bigint NOT NULL,
        "currency" text DEFAULT 'MWK' NOT NULL,
        "description" text,
        "image_url" text,
        "colors" text DEFAULT '[]' NOT NULL,
        "sizes" text DEFAULT '[]' NOT NULL,
        "gender" text,
        "style" text,
        "sold_out" boolean DEFAULT false NOT NULL,
        "featured" boolean DEFAULT false NOT NULL,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        CONSTRAINT "products_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "settings" (
        "id" text PRIMARY KEY DEFAULT 'main' NOT NULL,
        "shop_name" text NOT NULL,
        "tagline" text,
        "city" text,
        "address" text,
        "phone" text,
        "whatsapp_shoes" text,
        "whatsapp_watches" text,
        "whatsapp_accessories" text,
        "email" text,
        "hours" text DEFAULT '[]' NOT NULL,
        "hours_confirmed" boolean DEFAULT false NOT NULL,
        "instagram" text,
        "instagram_watches" text,
        "tiktok" text,
        "facebook" text,
        "map_lat" text,
        "map_lng" text,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_posts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "platform" text DEFAULT 'instagram' NOT NULL,
        "image_url" text NOT NULL,
        "caption" text,
        "permalink" text,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "email" text NOT NULL,
        "password_hash" text,
        "name" text,
        "role" text DEFAULT 'user' NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "files_owner_idx" ON "files" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "files_created_idx" ON "files" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "products_collection_idx" ON "products" USING btree ("collection");--> statement-breakpoint
CREATE INDEX "products_sort_idx" ON "products" USING btree ("sort_order");--> statement-breakpoint
CREATE INDEX "social_posts_sort_idx" ON "social_posts" USING btree ("sort_order");
