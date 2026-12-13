-- AI template generation (POST /api/v1/ai/template).
--
-- One row per generation request. Used for three things:
--   1. per-user daily limit (count rows since 00:00 UTC),
--   2. a global daily ceiling on real model calls (rows where used_ai),
--   3. a cache: an identical prompt reuses the stored spec instead of
--      calling the model again (prompt_hash -> spec).
--
-- Only the Worker (service role) reads or writes this table, so RLS is
-- enabled with no policies: anon/authenticated clients see nothing.
CREATE TABLE IF NOT EXISTS public.ai_generations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  prompt_hash TEXT NOT NULL,
  spec JSONB,
  used_ai BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_generations_user_time
  ON public.ai_generations (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_generations_hash_time
  ON public.ai_generations (prompt_hash, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_generations_ai_time
  ON public.ai_generations (created_at DESC) WHERE used_ai;

ALTER TABLE public.ai_generations ENABLE ROW LEVEL SECURITY;
