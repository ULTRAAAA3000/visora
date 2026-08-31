-- Paddle is being removed entirely — Visora runs its own payment
-- infrastructure (bank transfer via Monobank, direct on-chain crypto),
-- no merchant of record. worker/src/lib/billing.ts (the Paddle webhook
-- handler), src/lib/paddle.ts, and the AdminBilling admin page are
-- already deleted from the codebase as of this migration; this drops
-- the columns nothing reads anymore.
--
-- Safe to drop outright rather than soft-deprecate: the templates RLS
-- policy that used to reference plan_tier (0004/0007) was already
-- fully replaced in 0032/0035 to gate on subscription_plan/
-- prepaid_status instead, and no other active policy, view, or
-- function touches any of these eight columns (confirmed by grepping
-- every migration for non-comment usage before writing this one).
--
-- plan_tier/monthly_quota/usage_this_month/credit_balance predate
-- Paddle (0001/0025) but are equally dead now that credits/
-- subscription_plan/prepaid_status/credits_reset_at (0032) are the
-- only things render-gating and the dashboard actually read.
ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS plan_tier,
  DROP COLUMN IF EXISTS monthly_quota,
  DROP COLUMN IF EXISTS usage_this_month,
  DROP COLUMN IF EXISTS credit_balance,
  DROP COLUMN IF EXISTS paddle_customer_id,
  DROP COLUMN IF EXISTS paddle_subscription_id,
  DROP COLUMN IF EXISTS subscription_status,
  DROP COLUMN IF EXISTS plan_renews_at;
