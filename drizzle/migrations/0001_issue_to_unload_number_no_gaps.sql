-- Tells a New Paddy Intake box which Issue to Unload number comes next, without using it up.
CREATE OR REPLACE FUNCTION public.peek_issue_to_unload_number()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END FROM public.issue_to_unload_seq
$$;
REVOKE ALL ON FUNCTION public.peek_issue_to_unload_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.peek_issue_to_unload_number() TO authenticated, service_role;

-- A truck saved with the number its box showed moves the counter past that number.
CREATE OR REPLACE FUNCTION public.advance_issue_to_unload_seq()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_last bigint;
  v_called boolean;
BEGIN
  SELECT last_value, is_called INTO v_last, v_called FROM public.issue_to_unload_seq;
  IF NEW.issue_number IS NOT NULL AND (NOT v_called OR NEW.issue_number > v_last) THEN
    PERFORM setval('public.issue_to_unload_seq', NEW.issue_number, true);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.advance_issue_to_unload_seq() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS paddy_intakes_advance_issue_number ON public.paddy_intakes;
CREATE TRIGGER paddy_intakes_advance_issue_number
  AFTER INSERT ON public.paddy_intakes
  FOR EACH ROW EXECUTE FUNCTION public.advance_issue_to_unload_seq();

COMMENT ON FUNCTION public.next_issue_to_unload_number() IS 'DEPRECATED: replaced by peek_issue_to_unload_number; numbers are used up only when a truck is issued';

-- Numbers handed to boxes that were never issued are given back.
SELECT setval('public.issue_to_unload_seq', GREATEST((SELECT COALESCE(MAX(issue_number), 0) FROM public.paddy_intakes), 1), (SELECT COUNT(*) > 0 FROM public.paddy_intakes));