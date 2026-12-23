CREATE SEQUENCE IF NOT EXISTS public.issue_to_unload_seq;
GRANT USAGE, SELECT ON SEQUENCE public.issue_to_unload_seq TO authenticated, service_role;

ALTER TABLE public.paddy_intakes
  ADD COLUMN IF NOT EXISTS issue_number bigint NOT NULL DEFAULT nextval('public.issue_to_unload_seq');

CREATE UNIQUE INDEX IF NOT EXISTS paddy_intakes_issue_number_key ON public.paddy_intakes (issue_number);

-- Reserves the next Issue to Unload number for a New Paddy Intake box; a number is never handed out twice.
CREATE OR REPLACE FUNCTION public.next_issue_to_unload_number()
RETURNS bigint
LANGUAGE sql
SET search_path TO 'public'
AS $$
  SELECT nextval('public.issue_to_unload_seq')
$$;
REVOKE ALL ON FUNCTION public.next_issue_to_unload_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.next_issue_to_unload_number() TO authenticated, service_role;