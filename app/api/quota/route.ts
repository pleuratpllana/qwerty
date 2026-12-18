import { getAuthenticatedSupabase } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const identity = await getAuthenticatedSupabase(request);
  if (!identity) return Response.json({ error: "Authentication required." }, { status: 401 });

  const { data, error } = await identity.supabase.rpc("get_daily_recording_quota");
  if (error) {
    console.error("Daily recording quota lookup failed.", error.message);
    return Response.json({ error: "Recording limits are not available yet. Apply the Supabase database migration." }, { status: 503 });
  }

  const quota = Array.isArray(data) ? data[0] : data;
  return Response.json({ quota }, { headers: { "Cache-Control": "private, no-store" } });
}
