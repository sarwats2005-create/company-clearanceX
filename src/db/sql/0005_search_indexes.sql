-- Expression indexes that match the search queries in src/db/search.ts and src/features/*/queries.ts.
-- Idempotent: runs on every start after the other SQL files.
-- Names are searched with folded() (translate + lower), and phone/container codes with compact()
-- (uppercase, separators removed). Plain column trigram indexes cannot serve those expressions.

CREATE INDEX IF NOT EXISTS traders_name_folded_trgm_idx
    ON traders USING gin ((translate(lower(coalesce(name, '')), 'أإآٱةىؤئ', 'ااااهيوي')) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS parties_name_folded_trgm_idx
    ON parties USING gin ((translate(lower(coalesce(name, '')), 'أإآٱةىؤئ', 'ااااهيوي')) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS traders_phone_folded_trgm_idx
    ON traders USING gin ((translate(lower(coalesce(phone, '')), 'أإآٱةىؤئ', 'ااااهيوي')) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS traders_phone_compact_trgm_idx
    ON traders USING gin ((regexp_replace(upper(coalesce(phone, '')), '[[:space:]_./()+-]', '', 'g')) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS containers_bl_compact_trgm_idx
    ON containers USING gin ((regexp_replace(upper(coalesce(bill_of_lading_number, '')), '[[:space:]_./()+-]', '', 'g')) gin_trgm_ops);
