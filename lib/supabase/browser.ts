import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const REMEMBER_SESSION_KEY = "replylark:remember-session";

let client: SupabaseClient | null = null;

function persistenceStorage(): Storage {
  return {
    get length() {
      return window.localStorage.length + window.sessionStorage.length;
    },
    clear() {
      window.localStorage.clear();
      window.sessionStorage.clear();
    },
    getItem(key) {
      const storage = window.localStorage.getItem(REMEMBER_SESSION_KEY) === "false"
        ? window.sessionStorage
        : window.localStorage;
      return storage.getItem(key);
    },
    key(index) {
      return window.localStorage.key(index) ?? window.sessionStorage.key(index);
    },
    removeItem(key) {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    },
    setItem(key, value) {
      const storage = window.localStorage.getItem(REMEMBER_SESSION_KEY) === "false"
        ? window.sessionStorage
        : window.localStorage;
      storage.setItem(key, value);
    },
  };
}

export function rememberSession(remember: boolean) {
  window.localStorage.setItem(REMEMBER_SESSION_KEY, String(remember));
}

export function createBrowserSupabaseClient(url: string, publicKey: string) {
  if (!url || !publicKey) return null;
  if (client) return client;

  client = createClient(url, publicKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true,
      storage: persistenceStorage(),
    },
  });

  return client;
}
