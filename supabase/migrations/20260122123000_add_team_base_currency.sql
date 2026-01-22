ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS base_currency TEXT;

UPDATE public.teams
  SET base_currency = 'USD'
  WHERE base_currency IS NULL;

ALTER TABLE public.teams
  ALTER COLUMN base_currency SET NOT NULL,
  ALTER COLUMN base_currency SET DEFAULT 'USD';