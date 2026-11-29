import { createClient } from '@supabase/supabase-js';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const configured = Boolean(url && key);
// Only the public anon key is used in the browser. Row Level Security protects the data.
export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-anon-key');
