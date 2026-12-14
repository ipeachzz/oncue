import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ytlogepzecsjuikwleuq.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_GRzzgLKMJRQcsclzRFAcUg_zXoVutgP";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
