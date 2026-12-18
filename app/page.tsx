import QwertyApp from "@/components/app/QwertyApp";
import { AuthProvider } from "@/components/auth/AuthProvider";

export default function HomePage() {
  const url = process.env.SUPABASE_URL ?? "";
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY ?? "";

  return (
    <AuthProvider url={url} publicKey={publicKey}>
      <QwertyApp />
    </AuthProvider>
  );
}
