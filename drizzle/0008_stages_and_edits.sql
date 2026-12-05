ALTER TYPE "public"."container_status" ADD VALUE 'exited' BEFORE 'delivered';--> statement-breakpoint
ALTER TYPE "public"."entry_type" ADD VALUE 'revision';--> statement-breakpoint
ALTER TABLE "container_charges" ADD COLUMN "superseded_by" uuid;--> statement-breakpoint
ALTER TABLE "container_charges" ADD COLUMN "superseded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "exited_on" date;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN "superseded_by" uuid;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN "superseded_at" timestamp with time zone;