import { getAuthenticatedSupabase } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ conversationId: string }> },
) {
  const identity = await getAuthenticatedSupabase(request);
  if (!identity) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (identity.isGuest) return Response.json({ error: "Guest conversations are temporary." }, { status: 403 });

  const { conversationId } = await params;
  const { data: conversation, error: conversationError } = await identity.supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .maybeSingle();
  if (conversationError) return Response.json({ error: "Could not open this conversation." }, { status: 500 });
  if (!conversation) return Response.json({ error: "That conversation was not found." }, { status: 404 });

  const { data: recordings, error } = await identity.supabase
    .from("recordings")
    .select("id, user_text, assistant_text, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) return Response.json({ error: "Could not open this conversation." }, { status: 500 });

  const messages = (recordings ?? []).flatMap((recording) => [
    { role: "user", content: recording.user_text },
    {
      role: "assistant",
      content: recording.assistant_text,
      audioSrc: `/api/recordings/${recording.id}/audio`,
      recordingId: recording.id,
    },
  ]);

  return Response.json({ messages }, { headers: { "Cache-Control": "private, no-store" } });
}
