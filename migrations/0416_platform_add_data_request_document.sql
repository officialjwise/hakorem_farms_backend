-- 0416_platform_add_data_request_document
-- B13 continued 5 (FR-AUD-009, ADR-0011, ADR-0121): AUD's business document.
--   DATA_SUBJECT_REQUEST  a person's request to see, correct or delete their personal data (Act 843 sections 32, 33
--                         and 35), numbered DSR-<branch>-<year>-<n> at the branch farm-wide records are kept at
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`). A type that documents were registered under is kept, and says so.

-- migrate:up
INSERT INTO platform.document_type (code, owner_module, name, is_numbered, series_prefix) VALUES
  ('DATA_SUBJECT_REQUEST', 'aud', 'Data-subject request', true, 'DSR')
ON CONFLICT (code) DO NOTHING;

-- migrate:down
DO $$
BEGIN
  DELETE FROM platform.document_type WHERE code = 'DATA_SUBJECT_REQUEST';
EXCEPTION WHEN foreign_key_violation THEN
  RAISE NOTICE 'platform.document_type DATA_SUBJECT_REQUEST is kept: documents were registered under it';
END
$$;
