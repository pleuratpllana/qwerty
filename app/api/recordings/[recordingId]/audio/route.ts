import { getAuthenticatedSupabase } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ recordingId: string }> },
) {
  const identity = await getAuthenticatedSupabase(request);
  if (!identity) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (identity.isGuest) return Response.json({ error: "Guest recordings are temporary." }, { status: 403 });

  const { recordingId } = await params;
  const { data: recording, error } = await identity.supabase
    .from("recordings")
    .select("output_object_path")
    .eq("id", recordingId)
    .maybeSingle();
  if (error || !recording) return Response.json({ error: "Recording not found." }, { status: 404 });

  const { data: file, error: downloadError } = await identity.supabase.storage
    .from("replylark-recordings")
    .download(recording.output_object_path);
  if (downloadError || !file) return Response.json({ error: "Could not load this recording." }, { status: 404 });

  return new Response(await file.arrayBuffer(), {
    headers: {
      "Content-Type": file.type || "audio/wav",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
