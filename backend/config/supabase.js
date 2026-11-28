import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(process.env.REELZ_SUPABASE_URL, process.env.REELZ_SUPABASE_ANON_KEY);
