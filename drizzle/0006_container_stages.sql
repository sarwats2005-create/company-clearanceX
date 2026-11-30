ALTER TABLE "charge_types" ADD COLUMN "before_arrival" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Sea freight (أجور نقل بحري) is known early and may be entered while the container is on the way.
UPDATE "charge_types" SET "before_arrival" = true WHERE "name" LIKE '%نقل بحري%' OR "name" LIKE '%النقل البحري%';--> statement-breakpoint
-- No more "confirmed" stage: every container is on the way as soon as it is registered (owner, 2026-11-30).
INSERT INTO "container_status_history" ("container_id", "from_status", "to_status", "changed_on", "note")
SELECT "id", 'confirmed', 'on_the_way', "registered_on", 'نُقلت تلقائياً: كل حاوية مسجّلة تكون في الطريق'
FROM "containers" WHERE "status" = 'confirmed';--> statement-breakpoint
UPDATE "containers" SET "status" = 'on_the_way', "status_changed_at" = now() WHERE "status" = 'confirmed';
