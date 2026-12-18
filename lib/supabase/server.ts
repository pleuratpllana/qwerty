import "server-only";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

export type AuthenticatedSupabase = {
  supabase: SupabaseClient;
  user: User;
  isGuest: boolean;
};

export async function getAuthenticatedSupabase(
  request: Request,
): Promise<AuthenticatedSupabase | null> {
  const authorization = request.headers.get("authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = process.env.SUPABASE_URL;
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;

  if (!accessToken || !url || !publicKey) return null;

  const authClient = createClient(url, publicKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await authClient.auth.getUser(accessToken);
  if (error || !data.user) return null;

  const supabase = createClient(url, publicKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });

  return {
    supabase,
    user: data.user,
    isGuest: data.user.is_anonymous === true,
  };
}
