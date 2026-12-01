-- 0391_rpt_reporting_facts
-- B12 continued 9 (FR-RPT-009, FR-RPT-010, ADR-0023, ADR-0108, A-417, A-418): the reporting schema's first facts.
--   rpt.sale_fact            PROJECTION: one row per completed sale (ORD's ord.pub_completed_sale): its branch,
--                            channel, Africa/Accra business date and gross total; the daily sales totals are its sums
--   rpt.stock_close          PROJECTION: the daily stock position taken once for a business date: when, and the last
--                            movement the database had recorded when it was taken (inv.pub_movement.recorded_at)
--   rpt.stock_position_fact  PROJECTION: that day's lines (rpt.md): location, product, stock unit, quantity, weight
--                            and value at cost as inventory values each line, age and days to expiry
--   rpt.refresh_sale_facts   the only writer of rpt.sale_fact: the rows of the orders and the business dates named
--                            (both null: every row) replaced by what ord.pub_completed_sale holds now, so the
--                            consumer, a redelivery and a rebuild write the same rows
--   rpt.put_stock_close      the only writer of a close: once per business date (a second take answers 0 and writes
--                            nothing), its lines with it
-- Rules held here:
--   * one fact per sale (the key) and per day, location, product and stock unit (uq_stock_position_fact);
--   * a gross total is never negative (platform.pesewas); a line's value is signed (a line below zero may carry one);
--   * nothing but the two functions writes a fact; the application roles and hk_report read them.
-- No now() in business SQL (ADR-0067): the refresh time is platform.app_now(), the close's time the caller's clock.
-- Data category: CONFIDENTIAL (DC-09): ids, totals and stock; no customer, contact or person.
-- Rollback: tested (`pnpm db:rollback`), always safe: the facts are projections, rebuilt from ORD's view (sales) or
-- taken again (today's stock close); the past closes are lost with the table, as A-418 records.

-- migrate:up
CREATE TABLE rpt.sale_fact (
  order_ref      uuid PRIMARY KEY,
  branch_id      uuid NOT NULL CONSTRAINT fk_sale_fact_branch REFERENCES mdm.branch (id) ON DELETE RESTRICT,
  channel        text NOT NULL,
  business_date  date NOT NULL,
  completed_at   timestamptz NOT NULL,
  gross_pesewas  platform.pesewas NOT NULL,
  refreshed_at   timestamptz NOT NULL
);
COMMENT ON TABLE rpt.sale_fact IS 'class=PROJECTION';
CREATE INDEX ix_sale_fact_day ON rpt.sale_fact (business_date, branch_id);

CREATE TABLE rpt.stock_close (
  as_of_date   date PRIMARY KEY,
  taken_at     timestamptz NOT NULL,
  ledger_mark  timestamptz NULL,
  line_count   integer NOT NULL CONSTRAINT ck_stock_close_lines CHECK (line_count >= 0)
);
COMMENT ON TABLE rpt.stock_close IS 'class=PROJECTION';

CREATE TABLE rpt.stock_position_fact (
  as_of_date         date NOT NULL CONSTRAINT fk_stock_position_fact_close REFERENCES rpt.stock_close (as_of_date) ON DELETE RESTRICT,
  branch_id          uuid NOT NULL CONSTRAINT fk_stock_position_fact_branch REFERENCES mdm.branch (id) ON DELETE RESTRICT,
  location_id        uuid NOT NULL CONSTRAINT fk_stock_position_fact_location REFERENCES mdm.location (id) ON DELETE RESTRICT,
  product_ref        uuid NOT NULL,
  stock_unit_ref     uuid NULL,
  on_hand_qty        numeric(14,3) NOT NULL,
  on_hand_weight_kg  numeric(12,3) NOT NULL,
  value_pesewas      bigint NOT NULL,
  age_days           integer NULL CONSTRAINT ck_stock_position_fact_age CHECK (age_days >= 0),
  days_to_expiry     integer NULL,
  CONSTRAINT uq_stock_position_fact UNIQUE NULLS NOT DISTINCT (as_of_date, location_id, product_ref, stock_unit_ref)
);
COMMENT ON TABLE rpt.stock_position_fact IS 'class=PROJECTION';
CREATE INDEX ix_stock_position_fact_branch ON rpt.stock_position_fact (as_of_date, branch_id);

CREATE FUNCTION rpt.refresh_sale_facts(p_order_ids uuid[], p_dates date[]) RETURNS integer
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = pg_catalog
AS $$
DECLARE
  everything boolean := p_order_ids IS NULL AND p_dates IS NULL;
  written integer;
BEGIN
  DELETE FROM rpt.sale_fact f
   WHERE everything OR f.order_ref = ANY (p_order_ids) OR f.business_date = ANY (p_dates);
  INSERT INTO rpt.sale_fact (order_ref, branch_id, channel, business_date, completed_at, gross_pesewas, refreshed_at)
  SELECT s.order_id, s.branch_id, s.channel, s.business_date, s.completed_at, s.gross_pesewas, platform.app_now()
    FROM ord.pub_completed_sale s
   WHERE everything OR s.order_id = ANY (p_order_ids) OR s.business_date = ANY (p_dates);
  GET DIAGNOSTICS written = ROW_COUNT;
  RETURN written;
END
$$;

CREATE FUNCTION rpt.put_stock_close(p_date date, p_taken_at timestamptz, p_mark timestamptz, p_lines jsonb) RETURNS integer
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = pg_catalog
AS $$
DECLARE
  written integer;
BEGIN
  INSERT INTO rpt.stock_close (as_of_date, taken_at, ledger_mark, line_count)
  VALUES (p_date, p_taken_at, p_mark, jsonb_array_length(p_lines))
  ON CONFLICT (as_of_date) DO NOTHING;
  IF NOT FOUND THEN
    RETURN 0;
  END IF;
  INSERT INTO rpt.stock_position_fact (as_of_date, branch_id, location_id, product_ref, stock_unit_ref, on_hand_qty, on_hand_weight_kg,
                                       value_pesewas, age_days, days_to_expiry)
  SELECT p_date, l.branch_id, l.location_id, l.product_ref, l.stock_unit_ref, l.on_hand_qty, l.on_hand_weight_kg, l.value_pesewas,
         l.age_days, l.days_to_expiry
    FROM jsonb_to_recordset(p_lines) AS l (branch_id uuid, location_id uuid, product_ref uuid, stock_unit_ref uuid, on_hand_qty numeric,
                                           on_hand_weight_kg numeric, value_pesewas bigint, age_days integer, days_to_expiry integer);
  GET DIAGNOSTICS written = ROW_COUNT;
  RETURN written;
END
$$;

REVOKE ALL ON rpt.sale_fact, rpt.stock_close, rpt.stock_position_fact FROM PUBLIC;
GRANT SELECT ON rpt.sale_fact, rpt.stock_close, rpt.stock_position_fact TO hk_app, hk_worker, hk_report;
REVOKE ALL ON FUNCTION rpt.refresh_sale_facts(uuid[], date[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION rpt.put_stock_close(date, timestamptz, timestamptz, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION rpt.refresh_sale_facts(uuid[], date[]) TO hk_app, hk_worker;
GRANT EXECUTE ON FUNCTION rpt.put_stock_close(date, timestamptz, timestamptz, jsonb) TO hk_app, hk_worker;

-- migrate:down
DROP FUNCTION rpt.put_stock_close(date, timestamptz, timestamptz, jsonb);
DROP FUNCTION rpt.refresh_sale_facts(uuid[], date[]);
DROP TABLE rpt.stock_position_fact;
DROP TABLE rpt.stock_close;
DROP TABLE rpt.sale_fact;
