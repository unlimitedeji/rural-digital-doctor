import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { secureSessionStorage } from './secureSession';
import type { Database } from '@/types/database';

// Public values: the publishable key is designed to ship inside the app.
export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://nspcfsujugrfagievcos.supabase.co';
export const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_bnMzjZ_CBHD5biOsdP6GXg_JLTcXh8q';

// Typed with the database's real shape, so a wrong table, column or function name fails the build.
export const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
  auth: {
    // Encrypted at rest; the key is in the phone's secure hardware store.
    storage: secureSessionStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // PKCE: sign-in and reset links carry a one-time code that only works on the phone that asked for it,
    // so a link someone else sends cannot sign this phone into their account.
    flowType: 'pkce',
  },
});
