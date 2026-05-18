import { createClient } from '@supabase/supabase-js'

const url  = (import.meta.env.VITE_SUPABASE_URL  as string | undefined) ?? 'https://placeholder.supabase.co'
const key  = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? 'placeholder'

export const supabase = createClient(url, key)

// ── DB row types ────────────────────────────────────────────────────

export interface DbPerson {
  id: string
  name: string
  image_url: string | null
  wikidata_id: string | null
  spotify_id: string | null
  type: 'user' | 'celebrity' | 'public'
  bio: string | null
  user_id: string | null
  created_at: string
}

export interface DbConnection {
  id: string
  person_a_id: string
  person_b_id: string
  relationship: string
  label: string
  verified: boolean
  proof_url: string | null
  created_by: string | null
  created_at: string
}

export interface DbConnectionRequest {
  id: string
  from_person_id: string
  to_person_id: string
  relationship: string
  label: string
  message: string | null
  status: 'pending' | 'accepted' | 'declined'
  created_at: string
}

export type DbProfile = {
  id: string
  person_id: string | null
  username: string | null
  avatar_url: string | null
}
