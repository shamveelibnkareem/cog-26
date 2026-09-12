import { createBrowserClient } from '@supabase/ssr'
import { SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://vsoeijxwqqiilhiwsgdf.supabase.co'
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_S8SqrnwrIgJa-EheFs6UmA_cdf1Ec8C'

  if (typeof window === 'undefined') {
    return createBrowserClient(url, key)
  }

  if (!client) {
    client = createBrowserClient(url, key)
  }

  return client
}

