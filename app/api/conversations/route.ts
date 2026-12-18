import { getAuthenticatedSupabase } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const identity = await getAuthenticatedSupabase(request);
  if (!identity) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (identity.isGuest) return Response.json({ conversations: [] });

  const { data: conversations, error } = await identity.supabase
    .from("conversations")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false });
  if (error) {
    console.error("Conversation list failed.", error.message);
    return Response.json({ error: "Could not load your conversations." }, { status: 500 });
  }

  const ids = (conversations ?? []).map((conversation) => conversation.id);
  const { data: recordings, error: recordingsError } = ids.length
    ? await identity.supabase.from("recordings").select("conversation_id").in("conversation_id", ids)
    : { data: [], error: null };
  if (recordingsError) {
    console.error("Conversation counts failed.", recordingsError.message);
    return Response.json({ error: "Could not load your conversations." }, { status: 500 });
  }

  const counts = new Map<string, number>();
  for (const recording of recordings ?? []) {
    counts.set(recording.conversation_id, (counts.get(recording.conversation_id) ?? 0) + 1);
  }

  return Response.json({
    conversations: (conversations ?? []).map((conversation) => ({
      ...conversation,
      recording_count: counts.get(conversation.id) ?? 0,
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(request: Request) {
  const identity = await getAuthenticatedSupabase(request);
  if (!identity) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (identity.isGuest) return Response.json({ error: "Guest conversations are temporary." }, { status: 403 });

  const body = await request.json().catch(() => null) as { conversationId?: unknown } | null;
  const conversationId = typeof body?.conversationId === "string" ? body.conversationId : "";
  if (!conversationId) return Response.json({ error: "Choose a conversation to delete." }, { status: 400 });

  const { data: recordings, error: recordingsError } = await identity.supabase
    .from("recordings")
    .select("input_object_path, output_object_path")
    .eq("conversation_id", conversationId);
  if (recordingsError) return Response.json({ error: "Could not delete this conversation." }, { status: 500 });

  const paths = (recordings ?? []).flatMap((recording) => [recording.input_object_path, recording.output_object_path]);
  if (paths.length) {
    const { error } = await identity.supabase.storage.from("replylark-recordings").remove(paths);
    if (error) {
      console.error("Recording storage cleanup failed.", error.message);
      return Response.json({ error: "Could not remove the saved audio. Please try again." }, { status: 500 });
    }
  }

  const { data: deleted, error: deleteError } = await identity.supabase
    .from("conversations")
    .delete()
    .eq("id", conversationId)
    .select("id");
  if (deleteError) return Response.json({ error: "Could not delete this conversation." }, { status: 500 });
  if (!deleted?.length) return Response.json({ error: "That conversation was not found." }, { status: 404 });

  return Response.json({ deleted: true });
}
