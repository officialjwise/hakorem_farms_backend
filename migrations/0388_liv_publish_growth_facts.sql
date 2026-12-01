-- 0388_liv_publish_growth_facts
-- B12 continued 8 (FR-RPT-002, feed conversion as FR-LIV-016 states it, ADR-0011, ADR-0023, ADR-0106, A-414): what the
-- feed conversion report reads of LIV's records, on the reporting connection, to state each pen's and flock's feed and
-- gain as LIV's growth read does:
--   liv.pub_batch            each flock: its number, species, branch, lot and pen, when it started and closed
--   liv.pub_animal           each animal: its tag, species, branch, status and when that last changed
--   liv.pub_weighing         each weighing: the unit, kilograms per head and when
--   liv.pub_feed_allocation  each posted feed issue's head-day share per unit: the issue, its pen, day and quantity
-- No cost, owner, supplier or person: the report needs none.
-- Additive (lane rule): nothing of LIV's changes.
-- Data category: INTERNAL (DC-08).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW liv.pub_batch AS
SELECT b.id AS batch_id, b.batch_no, b.species_id, b.branch_id, b.stock_unit_id, b.location_id, b.started_on, b.closed_at
  FROM liv.batch b;

CREATE VIEW liv.pub_animal AS
SELECT a.stock_unit_id, a.tag_no, a.species_id, a.branch_id, a.status, a.status_changed_at
  FROM liv.animal a;

CREATE VIEW liv.pub_weighing AS
SELECT w.id AS weighing_id, w.stock_unit_id, w.branch_id, w.weight_kg, w.measured_at
  FROM liv.weight_record w;

CREATE VIEW liv.pub_feed_allocation AS
SELECT c.id AS feed_consumption_id, c.location_id, c.branch_id, c.consumed_on, c.qty, a.stock_unit_id, a.head_days
  FROM liv.feed_consumption c
  JOIN liv.feed_cost_allocation a ON a.feed_consumption_id = c.id
 WHERE c.status = 'POSTED';

GRANT SELECT ON liv.pub_batch, liv.pub_animal, liv.pub_weighing, liv.pub_feed_allocation TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW liv.pub_feed_allocation;
DROP VIEW liv.pub_weighing;
DROP VIEW liv.pub_animal;
DROP VIEW liv.pub_batch;
