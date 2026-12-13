import { type ReactNode, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';

export default function AdminRoute({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const location = useLocation();

  // Checked independently from AuthContext's cached `profile` — that
  // object is only fetched once per session (on login), so granting
  // is_admin via SQL after the session already exists wouldn't be
  // reflected without a full logout/login. A fresh RPC call on every
  // visit to /admin sidesteps that staleness entirely.
  //
  // The result is keyed by the user id it was checked for. The old
  // version used a separate `checking` flag that the first effect run
  // (session still null while auth initialises) set to false — so the
  // very first render after the session arrived saw checking=false and
  // isAdmin=null and bounced real admins to /dashboard before the RPC
  // even started. Comparing ids makes "not checked yet for this user"
  // impossible to mistake for "checked and not an admin".
  const userId = session?.user.id ?? null;
  const [result, setResult] = useState<{ userId: string; isAdmin: boolean } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (cancelled) return;
      if (error) console.error('is_admin check failed', error);
      setResult({ userId, isAdmin: !error && Boolean(data) });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const checking = Boolean(userId) && result?.userId !== userId;
  const isAdmin = result?.userId === userId && result.isAdmin;

  if (loading || checking) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <p className="text-gray-400 text-sm">Loading…</p>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Bounce non-admins to the regular dashboard rather than a distinct
  // "forbidden" page — doesn't confirm/deny that /admin is even an
  // admin-only route to someone poking at it.
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
