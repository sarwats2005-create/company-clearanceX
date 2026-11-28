-- New money rules (owner's request 2026-11-28): only the main vault and the dollar vault; the Umm Qasr
-- partnership is a normal company again (no vault of its own). The owner said the containers and money
-- entered so far were test data and may be wiped; traders, companies, lists and settings stay.
-- A restore point is saved first (when the restore functions exist), so nothing is lost for good.
DO $$
BEGIN
    IF to_regprocedure('cc_create_restore_point(text, restore_point_kind, uuid)') IS NOT NULL
       AND EXISTS (SELECT 1 FROM "containers" UNION ALL SELECT 1 FROM "journal_entries") THEN
        PERFORM cc_create_restore_point('قبل قواعد المال الجديدة', 'before_reset', NULL);
    END IF;
END $$;--> statement-breakpoint
TRUNCATE "containers", "container_shares", "container_status_history", "accounts", "journal_entries",
         "journal_lines", "entry_containers", "container_charges", "container_charge_allocations";--> statement-breakpoint
UPDATE "receipt_sequences" SET "next_number" = 1;--> statement-breakpoint
DELETE FROM "vaults" WHERE "party_id" IS NOT NULL;--> statement-breakpoint
UPDATE "vaults" SET "is_active" = false WHERE "kind" NOT IN ('main', 'usd');--> statement-breakpoint
ALTER TABLE "vaults" DROP CONSTRAINT "vaults_party_id_parties_id_fk";--> statement-breakpoint
DROP INDEX "parties_one_branch_uq";--> statement-breakpoint
ALTER TABLE "parties" DROP COLUMN "is_branch";--> statement-breakpoint
ALTER TABLE "vaults" DROP COLUMN "party_id";
