-- Settings switches
ALTER TABLE public.mill_settings
  ADD COLUMN IF NOT EXISTS alert_variety_mismatch boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS alert_process_mismatch boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS alert_process_done_mismatch boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS alert_route_departure boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS first_dry_matters boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS time_check_dry boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS time_check_boil boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS time_check_steam boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS time_tolerance_dry_min integer NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS time_tolerance_boil_min integer NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS time_tolerance_steam_min integer NOT NULL DEFAULT 15;

-- Processes
CREATE TABLE public.mill_processes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  process_key text NOT NULL UNIQUE CHECK (length(trim(process_key)) > 0),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  aliases text[] NOT NULL DEFAULT '{}'::text[],
  route jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(route) = 'array'),
  route_times jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(route_times) = 'array'),
  first_dry_optional boolean NOT NULL DEFAULT false,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mill_processes TO authenticated;
GRANT ALL ON public.mill_processes TO service_role;
ALTER TABLE public.mill_processes ENABLE ROW LEVEL SECURITY;
CREATE POLICY mill_processes_read_staff ON public.mill_processes
  FOR SELECT TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY mill_processes_insert_settings_tab ON public.mill_processes
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_tab_permissions p
    WHERE p.user_id = (SELECT auth.uid()) AND p.tab_path = '/settings'));
CREATE POLICY mill_processes_update_settings_tab ON public.mill_processes
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_tab_permissions p
    WHERE p.user_id = (SELECT auth.uid()) AND p.tab_path = '/settings'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_tab_permissions p
    WHERE p.user_id = (SELECT auth.uid()) AND p.tab_path = '/settings'));
CREATE POLICY mill_processes_delete_settings_tab ON public.mill_processes
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_tab_permissions p
    WHERE p.user_id = (SELECT auth.uid()) AND p.tab_path = '/settings'));

-- "Half-Boiled", "half_boiled" and " half  boiled " are the same text.
CREATE OR REPLACE FUNCTION public.mill_process_token(p_value text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT regexp_replace(lower(trim(COALESCE(p_value, ''))), '[\s\-_]+', ' ', 'g'); $$;

-- How many records carry each process. A new column that stores a process must be added here.
CREATE OR REPLACE FUNCTION public.mill_process_usage()
RETURNS TABLE(process_key text, record_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  WITH stored AS (
    SELECT process AS v FROM public.paddy_batches
    UNION ALL SELECT process FROM public.paddy_issued_for_production
    UNION ALL SELECT process FROM public.plant_batches
    UNION ALL SELECT process FROM public.dried_plant_batches
    UNION ALL SELECT process FROM public.cooked_plant_batches
    UNION ALL SELECT process FROM public.cooker_plant_batches
    UNION ALL SELECT process FROM public.cooker_operations
    UNION ALL SELECT source_process FROM public.cooker_operations
    UNION ALL SELECT process FROM public.drying_events
    UNION ALL SELECT process FROM public.mill_transfers
    UNION ALL SELECT process FROM public.polishing_runs
    UNION ALL SELECT process FROM public.production_runs
    UNION ALL SELECT process FROM public.rice_batches
    UNION ALL SELECT loading_process FROM public.storage_places
  ),
  tokens AS (
    SELECT public.mill_process_token(part) AS token
    FROM stored, LATERAL regexp_split_to_table(stored.v, ',') AS part
    WHERE stored.v IS NOT NULL AND trim(part) <> ''
  ),
  counted AS (
    SELECT token, replace(token, ' ', '') AS compact, count(*) AS n FROM tokens GROUP BY token
  )
  SELECT p.process_key,
         COALESCE((
           SELECT sum(c.n) FROM counted AS c
           WHERE c.compact IN (
             SELECT replace(public.mill_process_token(x), ' ', '')
             FROM unnest(ARRAY[p.process_key, p.name] || p.aliases) AS x)
         ), 0)::bigint
  FROM public.mill_processes AS p;
$$;
REVOKE ALL ON FUNCTION public.mill_process_usage() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mill_process_usage() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.mill_process_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mill_process_token(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mill_processes_guard_in_use()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_count bigint;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.process_key IS DISTINCT FROM OLD.process_key THEN
    RAISE EXCEPTION 'The saved value of a process never changes.' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' OR NEW.name IS DISTINCT FROM OLD.name THEN
    SELECT u.record_count INTO v_count FROM public.mill_process_usage() AS u WHERE u.process_key = OLD.process_key;
    IF COALESCE(v_count, 0) > 0 THEN
      RAISE EXCEPTION 'This process has records against it, so it cannot be renamed or deleted.' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.mill_processes_guard_in_use() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER mill_processes_guard_in_use
  BEFORE UPDATE OR DELETE ON public.mill_processes
  FOR EACH ROW EXECUTE FUNCTION public.mill_processes_guard_in_use();

-- Allowed destinations per kind of container
CREATE TABLE public.transfer_destination_rules (
  source_type text PRIMARY KEY,
  destination_types text[] NOT NULL DEFAULT '{}'::text[],
  excluded_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transfer_destination_rules TO authenticated;
GRANT ALL ON public.transfer_destination_rules TO service_role;
ALTER TABLE public.transfer_destination_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY transfer_rules_read_staff ON public.transfer_destination_rules
  FOR SELECT TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY transfer_rules_insert_settings_tab ON public.transfer_destination_rules
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_tab_permissions p
    WHERE p.user_id = (SELECT auth.uid()) AND p.tab_path = '/settings'));
CREATE POLICY transfer_rules_update_settings_tab ON public.transfer_destination_rules
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_tab_permissions p
    WHERE p.user_id = (SELECT auth.uid()) AND p.tab_path = '/settings'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_tab_permissions p
    WHERE p.user_id = (SELECT auth.uid()) AND p.tab_path = '/settings'));
CREATE POLICY transfer_rules_delete_settings_tab ON public.transfer_destination_rules
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_tab_permissions p
    WHERE p.user_id = (SELECT auth.uid()) AND p.tab_path = '/settings'));

-- Warnings that staff went past
CREATE TABLE public.grain_mismatch_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL,
  created_by_name text NOT NULL DEFAULT '',
  movement text NOT NULL,
  destination_place_id uuid REFERENCES public.storage_places(id) ON DELETE SET NULL,
  destination_name text NOT NULL,
  kinds text[] NOT NULL DEFAULT '{}'::text[],
  inside text[] NOT NULL DEFAULT '{}'::text[],
  incoming text[] NOT NULL DEFAULT '{}'::text[],
  notified boolean NOT NULL DEFAULT false
);
CREATE INDEX grain_mismatch_events_created_at_idx ON public.grain_mismatch_events (created_at DESC);
CREATE INDEX grain_mismatch_events_destination_idx ON public.grain_mismatch_events (destination_place_id);
GRANT SELECT, INSERT ON public.grain_mismatch_events TO authenticated;
GRANT ALL ON public.grain_mismatch_events TO service_role;
ALTER TABLE public.grain_mismatch_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY grain_mismatch_events_read_staff ON public.grain_mismatch_events
  FOR SELECT TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY grain_mismatch_events_insert_staff ON public.grain_mismatch_events
  FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND (SELECT public.is_staff((SELECT auth.uid()))));

CREATE TABLE public.route_departure_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL,
  created_by_name text NOT NULL DEFAULT '',
  batch_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  next_step text NOT NULL,
  notices text[] NOT NULL DEFAULT '{}'::text[],
  muted boolean NOT NULL DEFAULT false,
  notified boolean NOT NULL DEFAULT false
);
CREATE INDEX route_departure_events_created_at_idx ON public.route_departure_events (created_at DESC);
CREATE INDEX route_departure_events_batch_ids_idx ON public.route_departure_events USING gin (batch_ids);
GRANT SELECT, INSERT ON public.route_departure_events TO authenticated;
GRANT ALL ON public.route_departure_events TO service_role;
ALTER TABLE public.route_departure_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY route_departure_events_read_staff ON public.route_departure_events
  FOR SELECT TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE POLICY route_departure_events_insert_staff ON public.route_departure_events
  FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND (SELECT public.is_staff((SELECT auth.uid()))));

-- Kept for uploaded data; no screen reads it. Server only.
CREATE TABLE public.uploaded_rows_archive (
  archive_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_table text NOT NULL,
  row_data jsonb NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.uploaded_rows_archive TO service_role;
ALTER TABLE public.uploaded_rows_archive ENABLE ROW LEVEL SECURITY;

-- Batch history
CREATE OR REPLACE FUNCTION public.batch_history(p_batch_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'public'
AS $$
  SELECT COALESCE(jsonb_agg(s ORDER BY (s->>'depth')::int, s->>'started_at'), '[]'::jsonb)
  FROM public.batch_history_stages(p_batch_id, 0) AS s;
$$;

CREATE OR REPLACE FUNCTION public.batch_process_summary(p_batch_ids uuid[])
RETURNS TABLE(batch_id uuid, dry_seconds bigint, boil_seconds bigint, steam_seconds bigint)
LANGUAGE sql STABLE SET search_path TO 'public'
AS $$
  SELECT b.id, t.dry_seconds, t.boil_seconds, t.steam_seconds
  FROM (SELECT DISTINCT unnest(COALESCE(p_batch_ids, ARRAY[]::uuid[])) AS id) AS b
  CROSS JOIN LATERAL public.batch_process_seconds(b.id) AS t
  WHERE b.id IS NOT NULL;
$$;

-- A batch and everything it was made from. Same sources as batch_history_stages: change both together.
CREATE OR REPLACE FUNCTION public.batch_lineage_ids(p_batch_id uuid, p_depth integer DEFAULT 0)
RETURNS uuid[] LANGUAGE plpgsql STABLE SET search_path TO 'public'
AS $$
DECLARE
  v_sources uuid[] := ARRAY[]::uuid[];
  v_source uuid;
  v_operation uuid;
  v_ids uuid[];
BEGIN
  IF p_batch_id IS NULL OR p_depth > 8 THEN
    RETURN ARRAY[]::uuid[];
  END IF;
  v_ids := ARRAY[p_batch_id];

  IF EXISTS (SELECT 1 FROM public.dried_plant_batches AS d WHERE d.id = p_batch_id) THEN
    SELECT COALESCE(array_agg(DISTINCT COALESCE(s.plant_batch_id, s.dried_source_batch_id, s.cooked_plant_batch_id)), ARRAY[]::uuid[])
    INTO v_sources
    FROM public.dried_plant_batch_sources AS s
    WHERE s.dried_plant_batch_id = p_batch_id;
  ELSIF EXISTS (SELECT 1 FROM public.plant_batches AS pb WHERE pb.id = p_batch_id) THEN
    SELECT COALESCE(array_agg(DISTINCT a.source_batch_id), ARRAY[]::uuid[])
    INTO v_sources
    FROM public.plant_batch_source_allocations AS a
    WHERE a.plant_batch_id = p_batch_id AND a.source_batch_id IS NOT NULL;
  ELSE
    SELECT c.cooker_operation_id INTO v_operation
    FROM public.cooked_plant_batches AS c WHERE c.id = p_batch_id;
    IF v_operation IS NULL THEN
      SELECT c.cooker_operation_id INTO v_operation
      FROM public.cooker_plant_batches AS c WHERE c.id = p_batch_id;
    END IF;
    IF v_operation IS NULL THEN
      SELECT o.id INTO v_operation FROM public.cooker_operations AS o WHERE o.id = p_batch_id;
    END IF;
    IF v_operation IS NOT NULL THEN
      v_ids := v_ids || v_operation;
      SELECT COALESCE(array_agg(DISTINCT COALESCE(s.plant_batch_id, s.dried_plant_batch_id)), ARRAY[]::uuid[])
      INTO v_sources
      FROM public.cooker_operation_sources AS s
      WHERE s.cooker_operation_id = v_operation
        AND COALESCE(s.plant_batch_id, s.dried_plant_batch_id) IS NOT NULL;
    END IF;
  END IF;

  FOREACH v_source IN ARRAY v_sources
  LOOP
    CONTINUE WHEN v_source IS NULL OR v_source = p_batch_id;
    v_ids := v_ids || public.batch_lineage_ids(v_source, p_depth + 1);
  END LOOP;
  RETURN ARRAY(SELECT DISTINCT x FROM unnest(v_ids) AS x WHERE x IS NOT NULL);
END;
$$;

-- Which of these batches had their planned-route warnings turned off, at this stage or an earlier one.
CREATE OR REPLACE FUNCTION public.route_muted_batches(p_batch_ids uuid[])
RETURNS uuid[] LANGUAGE sql STABLE SET search_path TO 'public'
AS $$
  SELECT COALESCE(array_agg(b.id), ARRAY[]::uuid[])
  FROM (SELECT DISTINCT unnest(COALESCE(p_batch_ids, ARRAY[]::uuid[])) AS id) AS b
  WHERE b.id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.route_departure_events AS e
      WHERE e.muted AND e.batch_ids && public.batch_lineage_ids(b.id, 0));
$$;

REVOKE ALL ON FUNCTION public.batch_history(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.batch_process_summary(uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.batch_lineage_ids(uuid, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.route_muted_batches(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.batch_history(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.batch_process_summary(uuid[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.batch_lineage_ids(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.route_muted_batches(uuid[]) TO authenticated, service_role;