CREATE TABLE "tribute_images" (
	"id" text PRIMARY KEY NOT NULL,
	"tribute_id" text NOT NULL,
	"url" text,
	"image" "bytea",
	"alt" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tributes" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"flowers" text DEFAULT '' NOT NULL,
	"published" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tributes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "tribute_images" ADD CONSTRAINT "tribute_images_tribute_id_tributes_id_fk" FOREIGN KEY ("tribute_id") REFERENCES "public"."tributes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tribute_images_tribute_idx" ON "tribute_images" USING btree ("tribute_id","sort_order");