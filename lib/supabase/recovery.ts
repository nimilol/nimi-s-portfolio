"use client";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/** Implicit-flow client used only for password resets, so the emailed link works on any device. */
let client: ReturnType<typeof createClient> | null = null;
export function recoveryClient() {
  if (!client)
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { flowType: "implicit", persistSession: true, detectSessionInUrl: true, storageKey: "nimi-recovery" },
    });
  return client;
}
