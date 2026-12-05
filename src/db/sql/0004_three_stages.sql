-- Three stages only (owner, 2026-12-05): تم التسجيل (في الطريق) → خروج من أم قصر → تم التسليم.
-- A one-time data fix. It lives here, not in ./drizzle, because drizzle runs every migration in one transaction and
-- Postgres refuses the enum value 'exited' (added by 0008) before that transaction commits. The comment on the type
-- marks it done, so later deploys skip it.
DO $$
BEGIN
    IF obj_description('container_status'::regtype, 'pg_type') IS NOT DISTINCT FROM 'three_stages_v1' THEN
        RETURN;
    END IF;

    -- 1. «وصول إلى أم قصر» is gone: containers waiting there go back to «تم التسجيل · في الطريق» (owner's choice).
    INSERT INTO container_status_history (container_id, from_status, to_status, changed_on, note, is_backward)
    SELECT id, 'arrived', 'on_the_way', CURRENT_DATE, 'أُرجعت تلقائياً: أُلغيت مرحلة «وصول إلى أم قصر»', true
    FROM containers WHERE status = 'arrived';
    UPDATE containers SET status = 'on_the_way', arrived_on = NULL, status_changed_at = now(), updated_at = now()
    WHERE status = 'arrived';

    -- 2. No delivery without expenses: delivered containers with none go back to «خروج من أم قصر».
    CREATE TEMP TABLE cc_undeliver ON COMMIT DROP AS
    SELECT c.id FROM containers c
    WHERE c.status = 'delivered'
      AND NOT EXISTS (
        SELECT 1 FROM container_charges cc
        WHERE cc.container_id = c.id AND cc.cancelled_at IS NULL AND cc.superseded_by IS NULL
      );
    INSERT INTO container_status_history (container_id, from_status, to_status, changed_on, note, is_backward)
    SELECT id, 'delivered', 'exited', CURRENT_DATE, 'أُرجعت تلقائياً: لا تُسلَّم الحاوية بدون مصاريف', true
    FROM cc_undeliver;
    UPDATE containers c
    SET status = 'exited', exited_on = COALESCE(c.exited_on, c.delivered_on), delivered_on = NULL,
        status_changed_at = now(), updated_at = now()
    WHERE c.id IN (SELECT id FROM cc_undeliver);

    COMMENT ON TYPE container_status IS 'three_stages_v1';
END
$$;
