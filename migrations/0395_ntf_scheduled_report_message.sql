-- 0395_ntf_scheduled_report_message
-- B12 continued 9 (FR-RPT-006, FR-NTF-008, A-420): a scheduled report's file, made for one recipient, is announced to
-- that recipient in the console with a link to the run, where getReportRun gives the file as a five-minute link.
--   SCHEDULED_REPORT_READY  template, IN_APP, OPERATIONAL
--   rpt.ScheduledReportReady to it, the principal the event names (the run's own asker), in the console
-- A staff member's email address is not resolved by NTF yet (BL-135): the trigger names the console only.
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`) before the first message uses the template; afterwards forward fix only.

-- migrate:up
INSERT INTO ntf.template (id, code, channel, locale, category, subject, body, version_no, status, created_at, created_by, updated_at, updated_by) VALUES
  ('019a7c00-0000-7000-8000-000000000030', 'SCHEDULED_REPORT_READY', 'IN_APP', 'en-GH', 'OPERATIONAL', 'Scheduled report ready',
   'Your scheduled report {{reportName}} for {{covers}} is ready as {{format}}.', 1, 'ACTIVE',
   platform.app_now(), '01900000-0000-7000-8000-000000000001', platform.app_now(), '01900000-0000-7000-8000-000000000001');

INSERT INTO ntf.trigger_rule (id, event_type, template_code, recipient_kind, recipient_role_code, channels, created_at, created_by, updated_at, updated_by) VALUES
  ('019a7c01-0000-7000-8000-000000000030', 'rpt.ScheduledReportReady', 'SCHEDULED_REPORT_READY', 'PRINCIPAL_ON_EVENT', NULL, ARRAY['IN_APP'],
   platform.app_now(), '01900000-0000-7000-8000-000000000001', platform.app_now(), '01900000-0000-7000-8000-000000000001');

-- migrate:down
DELETE FROM ntf.trigger_rule WHERE id = '019a7c01-0000-7000-8000-000000000030';
DELETE FROM ntf.template WHERE id = '019a7c00-0000-7000-8000-000000000030';
