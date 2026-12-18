import { getAuthenticatedSupabase } from "@/lib/supabase/server";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ recordingId: string }> },
) {
  const identity = await getAuthenticatedSupabase(request);
  if (!identity) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (identity.isGuest) return Response.json({ error: "Guest recordings are temporary." }, { status: 403 });

  const { recordingId } = await params;
  const { data: recording, error } = await identity.supabase
    .from("recordings")
    .select("input_object_path, output_object_path")
    .eq("id", recordingId)
    .maybeSingle();
  if (error || !recording) return Response.json({ error: "Recording not found." }, { status: 404 });

  const { error: storageError } = await identity.supabase.storage
    .from("replylark-recordings")
    .remove([recording.input_object_path, recording.output_object_path]);
  if (storageError) return Response.json({ error: "Could not remove the saved audio." }, { status: 500 });

  const { error: deleteError } = await identity.supabase.from("recordings").delete().eq("id", recordingId);
  if (deleteError) return Response.json({ error: "Could not delete this recording." }, { status: 500 });
  return Response.json({ deleted: true });
}
