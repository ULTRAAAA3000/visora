-- CRITICAL SECURITY FIX: every SECURITY DEFINER function added in
-- migrations 0026/0032/0033 (get_profile_for_api_key, consume_credits,
-- activate_subscription, add_credit_addon, generate_invoice_reference)
-- was created without revoking Postgres's default EXECUTE grant to
-- PUBLIC. In Supabase, `anon` and `authenticated` are both members of
-- PUBLIC — meaning any logged-in user could call
--   supabase.rpc('activate_subscription', { p_user_id: '<their own id>', p_plan: 'scale', p_duration_days: 36500 })
-- directly from browser devtools and grant themselves a free Scale
-- plan (or free credits, via add_credit_addon) with zero payment.
-- SECURITY DEFINER makes this worse, not better: it means the function
-- runs with the elevated privileges of whoever created it, bypassing
-- RLS entirely, regardless of who calls it.
--
-- Also relevant: 0034 (Smart Watermark) and 0035 (this fix's own
-- prerequisite) both had to DROP+CREATE get_profile_for_api_key to
-- change its return columns — a fresh CREATE FUNCTION always resets
-- grants to Postgres's default (PUBLIC again), so this revoke has to
-- run *after* both of those, not bundled into either, or it would be
-- silently undone the next time that function's shape changes.
--
-- This revokes execute from PUBLIC on all of them and grants it back
-- only to service_role (what the Worker authenticates as) — so they're
-- reachable only via the Worker's own endpoints, never directly from a
-- browser session. The admin panel needs to activate/change a user's
-- plan without going through the Worker's ADMIN_API_SECRET (which must
-- never be embedded in frontend code), so it gets its own narrow
-- wrapper that checks the *calling* user is an admin via auth.uid() —
-- safe to expose to `authenticated` because the check happens inside
-- the function itself, using the real session, not a client-supplied flag.

REVOKE EXECUTE ON FUNCTION public.get_profile_for_api_key(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.consume_credits(UUID, INT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.activate_subscription(UUID, TEXT, INT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.add_credit_addon(UUID, INT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.generate_invoice_reference() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_profile_for_api_key(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_credits(UUID, INT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.activate_subscription(UUID, TEXT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.add_credit_addon(UUID, INT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.generate_invoice_reference() TO service_role;

-- Narrow admin-panel entry point: same effect as activate_subscription,
-- but self-checks that the caller is an admin (via their own Supabase
-- session) instead of trusting a service-role context. Safe to grant
-- to `authenticated` because of that internal check — a non-admin
-- calling this gets an exception, not a free plan.
CREATE OR REPLACE FUNCTION public.admin_activate_subscription(p_user_id UUID, p_plan TEXT, p_duration_days INT DEFAULT 30)
RETURNS TABLE (credits INT, subscription_plan TEXT, credits_reset_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY SELECT * FROM public.activate_subscription(p_user_id, p_plan, p_duration_days);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_activate_subscription(UUID, TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_activate_subscription(UUID, TEXT, INT) TO authenticated;

-- Second, related hole: 0016's "Users can update own profile" RLS
-- policy only constrains `is_admin` in its WITH CHECK — it says
-- nothing about `credits`, `subscription_plan`, etc. RLS governs which
-- *rows* a role can touch, not which *columns* within an allowed row,
-- so as-is, any authenticated user could directly call
--   supabase.from('profiles').update({ credits: 999999, subscription_plan: 'scale' }).eq('id', <their own id>)
-- and it would pass RLS cleanly (auth.uid() = id is true) even after
-- the RPC lockdown above. Column-level privileges are the right tool
-- here — they apply regardless of RLS, so it doesn't matter that
-- admins are also `authenticated`; the RPCs above (executing as the
-- function owner, not as the calling role) remain unaffected.
--
-- Deliberately excludes `is_admin`: that column's self-update is
-- already handled by the WITH CHECK, and admins legitimately update
-- *other* users' is_admin via a direct .update() in AdminUsers.tsx —
-- revoking it at the column level would break that.
--
-- Built as a dynamic per-column loop rather than a single REVOKE
-- UPDATE (col1, col2, ...) statement: Postgres has no "IF EXISTS" for
-- column-level privileges, and REVOKE on a nonexistent column errors
-- out the whole statement (and, since this file runs as one implicit
-- transaction, would silently roll back everything else in it too).
-- Some of these columns come from migration 0015 (Paddle) specifically
-- — if that migration was never applied on this database, a flat
-- REVOKE UPDATE (paddle_customer_id, ...) fails with "column ... does
-- not exist" before touching anything. This skips whatever isn't there.
DO $$
DECLARE
  col TEXT;
  cols TEXT[] := ARRAY[
    'credits', 'subscription_plan', 'prepaid_status', 'credits_reset_at',
    'monthly_quota', 'usage_this_month', 'credit_balance', 'plan_tier',
    'paddle_customer_id', 'paddle_subscription_id', 'subscription_status', 'plan_renews_at'
  ];
BEGIN
  FOREACH col IN ARRAY cols LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = col
    ) THEN
      EXECUTE format('REVOKE UPDATE (%I) ON public.profiles FROM authenticated', col);
    END IF;
  END LOOP;
END $$;
