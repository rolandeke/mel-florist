CREATE TABLE "instagram_account" (
	"id" text PRIMARY KEY NOT NULL,
	"access_token" text,
	"seed_token_hash" text,
	"token_refreshed_at" timestamp with time zone,
	"ig_user_id" text,
	"username" text,
	"synced_at" timestamp with time zone,
	"last_error" text
);
--> statement-breakpoint
CREATE TABLE "instagram_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"permalink" text NOT NULL,
	"caption" text,
	"media_type" text NOT NULL,
	"posted_at" timestamp with time zone NOT NULL,
	"image" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "instagram_posts_posted_idx" ON "instagram_posts" USING btree ("posted_at");