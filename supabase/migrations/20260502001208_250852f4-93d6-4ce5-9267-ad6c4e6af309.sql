-- Add quiz_attempts column to summaries to persist quiz scores history.
ALTER TABLE public.summaries
ADD COLUMN IF NOT EXISTS quiz_attempts jsonb NOT NULL DEFAULT '[]'::jsonb;