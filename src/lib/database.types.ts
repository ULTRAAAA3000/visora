/**
 * Hand-written types mirroring supabase/migrations/*.sql. Keep these in
 * sync manually when the schema changes (no `supabase gen types` step
 * wired into CI yet — see README).
 *
 * Two things matter here, both discovered the hard way:
 *
 * 1. Insert/Update are explicit object literals (not derived via
 *    `Partial<Row> & Pick<...>`) — supabase-js's generic constraint
 *    resolution doesn't reliably simplify intersection types through its
 *    conditional-type chain, and silently collapses to `never` on every
 *    `.insert()`/`.update()` call if you do.
 *
 * 2. Row/Insert/Update use `type` aliases, not `interface`. Interfaces
 *    break the same constraint resolution (declaration-merging semantics
 *    interact badly with supabase-js's deeply nested conditional Schema
 *    type) even though they're structurally identical to the equivalent
 *    `type` alias. This is the same shape `supabase gen types typescript`
 *    generates, for the same reason.
 */

export type Profile = {
  id: string;
  email: string;
  api_key: string;
  plan_tier: 'free' | 'starter' | 'pro' | 'agency';
  monthly_quota: number;
  usage_this_month: number;
  credit_balance: number;
  credits: number;
  subscription_plan: 'free' | 'growth' | 'scale';
  prepaid_status: 'active' | 'expired';
  credits_reset_at: string | null;
  onboarding_completed_at: string | null;
  paddle_customer_id: string | null;
  paddle_subscription_id: string | null;
  subscription_status: string | null;
  plan_renews_at: string | null;
  is_admin: boolean;
  webhook_url: string | null;
  webhook_secret: string | null;
  watermark_logo_key: string | null;
  watermark_enabled: boolean;
  created_at: string;
};

export type Template = {
  id: string;
  user_id: string | null;
  is_preset: boolean;
  tier: 'free' | 'growth' | 'scale';
  title: string;
  category: string;
  html_body: string;
  default_variables: Record<string, string>;
  width: number;
  height: number;
  preview_image_url: string | null;
  created_at: string;
};

export type RenderLog = {
  id: string;
  user_id: string;
  template_id: string;
  render_time_ms: number;
  status_code: number;
  image_url: string | null;
  data: Record<string, string> | null;
  created_at: string;
};

export type ContactMessageRow = {
  id: string;
  name: string | null;
  email: string;
  subject: string | null;
  message: string;
  status: string;
  created_at: string;
};

export type PageViewRow = {
  id: string;
  path: string;
  referrer: string | null;
  country: string | null;
  created_at: string;
};

export type TemplateGalleryEntry = {
  id: string;
  tier: 'free' | 'growth' | 'scale';
  title: string;
  category: string;
  width: number;
  height: number;
  preview_image_url: string | null;
  created_at: string;
};

export type BlockedIpRange = {
  id: number;
  cidr: string;
  reason: string | null;
  created_at: string;
};

export type SignupAttempt = {
  id: number;
  ip_address: string;
  email: string | null;
  blocked: boolean;
  block_reason: string | null;
  created_at: string;
};

export type SecuritySettingsRow = {
  id: true;
  max_signup_attempts_per_ip: number;
  signup_window_hours: number;
  max_login_failures_per_account: number;
  login_lockout_window_minutes: number;
  updated_at: string;
};

export type CreditPackage = {
  id: string;
  name: string;
  credits: number;
  price_usd: number;
  is_active: boolean;
};

export type SubscriptionPlan = {
  id: 'growth' | 'scale';
  name: string;
  credits: number;
  price_usd: number;
  duration_days: number;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          email: string;
          api_key: string;
          plan_tier?: Profile['plan_tier'];
          monthly_quota?: number;
          usage_this_month?: number;
          credit_balance?: number;
          credits?: number;
          subscription_plan?: Profile['subscription_plan'];
          prepaid_status?: Profile['prepaid_status'];
          credits_reset_at?: string | null;
          onboarding_completed_at?: string | null;
          paddle_customer_id?: string | null;
          paddle_subscription_id?: string | null;
          subscription_status?: string | null;
          plan_renews_at?: string | null;
          is_admin?: boolean;
          webhook_url?: string | null;
          webhook_secret?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          api_key?: string;
          plan_tier?: Profile['plan_tier'];
          monthly_quota?: number;
          usage_this_month?: number;
          credit_balance?: number;
          credits?: number;
          subscription_plan?: Profile['subscription_plan'];
          prepaid_status?: Profile['prepaid_status'];
          credits_reset_at?: string | null;
          onboarding_completed_at?: string | null;
          paddle_customer_id?: string | null;
          paddle_subscription_id?: string | null;
          subscription_status?: string | null;
          plan_renews_at?: string | null;
          is_admin?: boolean;
          webhook_url?: string | null;
          webhook_secret?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      templates: {
        Row: Template;
        Insert: {
          id?: string;
          user_id?: string | null;
          is_preset?: boolean;
          tier?: Template['tier'];
          title: string;
          category: string;
          html_body: string;
          default_variables?: Record<string, string>;
          width?: number;
          height?: number;
          preview_image_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          is_preset?: boolean;
          tier?: Template['tier'];
          title?: string;
          category?: string;
          html_body?: string;
          default_variables?: Record<string, string>;
          width?: number;
          height?: number;
          preview_image_url?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      render_logs: {
        Row: RenderLog;
        Insert: {
          id?: string;
          user_id: string;
          template_id: string;
          render_time_ms: number;
          status_code: number;
          image_url?: string | null;
          data?: Record<string, string> | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          template_id?: string;
          render_time_ms?: number;
          status_code?: number;
          image_url?: string | null;
          data?: Record<string, string> | null;
          created_at?: string;
        };
        Relationships: [];
      };
      contact_messages: {
        Row: ContactMessageRow;
        Insert: {
          id?: string;
          name?: string | null;
          email: string;
          subject?: string | null;
          message: string;
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string | null;
          email?: string;
          subject?: string | null;
          message?: string;
          status?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      page_views: {
        Row: PageViewRow;
        Insert: {
          id?: string;
          path: string;
          referrer?: string | null;
          country?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          path?: string;
          referrer?: string | null;
          country?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      blocked_ip_ranges: {
        Row: BlockedIpRange;
        Insert: {
          id?: number;
          cidr: string;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          cidr?: string;
          reason?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      signup_attempts: {
        Row: SignupAttempt;
        Insert: {
          id?: number;
          ip_address: string;
          email?: string | null;
          blocked?: boolean;
          block_reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          ip_address?: string;
          email?: string | null;
          blocked?: boolean;
          block_reason?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      security_settings: {
        Row: SecuritySettingsRow;
        Insert: {
          id?: true;
          max_signup_attempts_per_ip?: number;
          signup_window_hours?: number;
          max_login_failures_per_account?: number;
          login_lockout_window_minutes?: number;
          updated_at?: string;
        };
        Update: {
          id?: true;
          max_signup_attempts_per_ip?: number;
          signup_window_hours?: number;
          max_login_failures_per_account?: number;
          login_lockout_window_minutes?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      credit_packages: {
        Row: CreditPackage;
        // Written only via the migration seed / manually in Supabase —
        // the frontend only ever reads these (public SELECT policy).
        Insert: {
          id: string;
          name: string;
          credits: number;
          price_usd: number;
          is_active?: boolean;
        };
        Update: {
          id?: string;
          name?: string;
          credits?: number;
          price_usd?: number;
          is_active?: boolean;
        };
        Relationships: [];
      };
      subscription_plans: {
        Row: SubscriptionPlan;
        Insert: {
          id: SubscriptionPlan['id'] | 'free';
          name: string;
          credits: number;
          price_usd?: number;
          duration_days?: number | null;
        };
        Update: {
          id?: SubscriptionPlan['id'] | 'free';
          name?: string;
          credits?: number;
          price_usd?: number;
          duration_days?: number | null;
        };
        Relationships: [];
      };
    };
    Views: {
      template_gallery: {
        Row: TemplateGalleryEntry;
        Relationships: [];
      };
    };
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      email_exists: {
        Args: { check_email: string };
        Returns: boolean;
      };
      admin_get_auth_audit_log: {
        Args: { result_limit?: number };
        Returns: {
          id: string;
          action: string | null;
          email: string | null;
          ip_address: string | null;
          created_at: string;
        }[];
      };
      admin_activate_subscription: {
        Args: { p_user_id: string; p_plan: string; p_duration_days?: number };
        Returns: {
          credits: number;
          subscription_plan: string;
          credits_reset_at: string | null;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
