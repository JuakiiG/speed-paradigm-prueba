import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types";

// Every data function receives the client from its caller, so tests can pass users with and without a session.
export type AppSupabaseClient = SupabaseClient<Database>;

// Minimal shapes returned to the UI. Never whole rows.
export type SessionDto = { userId: string };
export type ShopDto = { id: string; name: string };
