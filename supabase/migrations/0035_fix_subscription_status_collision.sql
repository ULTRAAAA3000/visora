-- Fixes a real bug from 0032 (prepaid_subscriptions): `profiles.
-- subscription_status` already existed (0015 — mirrors Paddle's raw
-- status verbatim: 'trialing', 'active', 'canceled', 'paused', etc, no
-- CHECK constraint). 0032's `ADD COLUMN IF NOT EXISTS
-- subscription_status ...` was therefore a silent no-op — the column
-- already existed, so neither its CHECK nor its DEFAULT ever applied
-- — and every function/policy 0032 added was actually reading and
-- writing Paddle's own column under a completely different assumed
-- value space. Two independent systems sharing one column, whichever
-- wrote last winning. This gives the prepaid model its own
-- distinctly-named column and repoints everything at it instead.
--
-- Runs after 0034 (Smart Watermark), which already had to
-- DROP+CREATE get_profile_for_api_key to add watermark_logo_key/
-- watermark_enabled to its return shape — that version is the
-- baseline this migration builds on, so the watermark columns are
-- preserved here rather than dropped.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS prepaid_status TEXT NOT NULL DEFAULT 'active'
    CHECK (prepaid_status IN ('active', 'expired'));

-- Best-effort recovery only: if the buggy 0032/0034 code already ran
-- against a profile before this shipped, `subscription_status` may
-- have been overwritten with 'active'/'expired' in place of its real
-- Paddle value — there's no way to recover the original from here. Any
-- Paddle-subscribed account that looks wrong after this needs a fresh
-- webhook replay or a manual profiles fix.
UPDATE public.profiles SET prepaid_status = subscription_status
  WHERE subscription_status IN ('active', 'expired');

DROP FUNCTION IF EXISTS public.get_profile_for_api_key(TEXT);

CREATE FUNCTION public.get_profile_for_api_key(p_api_key TEXT)
RETURNS TABLE (
  id UUID,
  email TEXT,
  credits INT,
  subscription_plan TEXT,
  prepaid_status TEXT,
  webhook_url TEXT,
  webhook_secret TEXT,
  watermark_logo_key TEXT,
  watermark_enabled BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
  v_old_credits INT;
BEGIN
  SELECT p.id, p.credits INTO v_id, v_old_credits FROM public.profiles p WHERE p.api_key = p_api_key;
  IF v_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.profiles p
  SET subscription_plan = 'free',
      prepaid_status = 'expired',
      credits = 500,
      credits_reset_at = NULL
  WHERE p.id = v_id
    AND p.subscription_plan <> 'free'
    AND p.credits_reset_at IS NOT NULL
    AND p.credits_reset_at < now();

  IF FOUND THEN
    INSERT INTO public.credit_transactions (user_id, type, amount, balance_after, reference)
    VALUES (v_id, 'expiry_reset', 500 - v_old_credits, 500, 'Subscription expired (30-day prepaid period elapsed)');
  END IF;

  RETURN QUERY
    SELECT p.id, p.email, p.credits, p.subscription_plan, p.prepaid_status, p.webhook_url, p.webhook_secret,
           p.watermark_logo_key, p.watermark_enabled
    FROM public.profiles p WHERE p.id = v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.activate_subscription(p_user_id UUID, p_plan TEXT, p_duration_days INT DEFAULT 30)
RETURNS TABLE (credits INT, subscription_plan TEXT, credits_reset_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan_credits INT;
BEGIN
  SELECT sp.credits INTO v_plan_credits FROM public.subscription_plans sp WHERE sp.id = p_plan;
  IF v_plan_credits IS NULL THEN
    RAISE EXCEPTION 'Unknown subscription plan: %', p_plan;
  END IF;

  UPDATE public.profiles p
  SET subscription_plan = p_plan,
      prepaid_status = 'active',
      credits = v_plan_credits,
      credits_reset_at = CASE WHEN p_plan = 'free' THEN NULL ELSE now() + make_interval(days => p_duration_days) END
  WHERE p.id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No profile with id %', p_user_id;
  END IF;

  INSERT INTO public.credit_transactions (user_id, type, amount, balance_after, reference)
  VALUES (p_user_id, 'subscription_activation', v_plan_credits, v_plan_credits, p_plan);

  RETURN QUERY SELECT p.credits, p.subscription_plan, p.credits_reset_at FROM public.profiles p WHERE p.id = p_user_id;
END;
$$;

-- Same fix in the templates RLS policy (0032 gated on subscription_status).
DROP POLICY IF EXISTS "Anyone can read own templates or unlocked presets" ON public.templates;

CREATE POLICY "Anyone can read own templates or unlocked presets"
  ON public.templates FOR SELECT
  USING (
    auth.uid() = user_id
    OR (
      is_preset = TRUE
      AND (
        tier = 'free'
        OR (
          tier = 'growth'
          AND EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.subscription_plan IN ('growth', 'scale') AND p.prepaid_status = 'active'
          )
        )
        OR (
          tier = 'scale'
          AND EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.subscription_plan = 'scale' AND p.prepaid_status = 'active'
          )
        )
      )
    )
  );
