import { createBrowserClient } from "@supabase/ssr";

declare global { interface Window { __SB__?: { url: string; key: string } } }

export const supabaseBrowser = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || window.__SB__?.url || "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || window.__SB__?.key || "";
  return createBrowserClient(url, key);
};
