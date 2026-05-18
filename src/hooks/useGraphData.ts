import { useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useGraphStore } from '../store/graphStore'
import type { GraphNode, GraphEdge, RelationshipType } from '../types/graph'
import type { DbPerson, DbConnection } from '../lib/supabase'

function dbPersonToNode(p: DbPerson): GraphNode {
  return {
    id: p.id,
    name: p.name,
    type: p.type,
    imageUrl: p.image_url ?? undefined,
    wikidataId: p.wikidata_id ?? undefined,
    spotifyId: p.spotify_id ?? undefined,
    bio: p.bio ?? undefined,
  }
}

function dbConnectionToEdge(c: DbConnection): GraphEdge {
  return {
    id: c.id,
    source: c.person_a_id,
    target: c.person_b_id,
    relationship: c.relationship as RelationshipType,
    label: c.label,
    verified: c.verified,
    proofUrl: c.proof_url ?? undefined,
  }
}

export function useGraphData(myPersonId: string | null) {
  const { setNodes, setEdges, upsertNode, upsertEdge } = useGraphStore()

  useEffect(() => {
    if (!myPersonId) return
    let mounted = true

    async function load() {
      // Load all people + all verified connections
      const [pRes, cRes] = await Promise.all([
        supabase.from('people').select('*'),
        supabase.from('connections').select('*').eq('verified', true),
      ])

      // Also load this user's unverified connections
      const { data: myConnData } = await supabase
        .from('connections')
        .select('*')
        .eq('created_by', (await supabase.auth.getUser()).data.user?.id ?? '')
        .eq('verified', false)

      if (!mounted) return

      const people = (pRes.data ?? []) as DbPerson[]
      const connections = [...(cRes.data ?? []), ...(myConnData ?? [])] as DbConnection[]

      setNodes(people.map(dbPersonToNode))
      setEdges(connections.map(dbConnectionToEdge))
    }

    load()

    // Realtime: watch for new connections
    const chan = supabase.channel('graph-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'people' },
        ({ new: n }) => upsertNode(dbPersonToNode(n as DbPerson)))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'people' },
        ({ new: n }) => upsertNode(dbPersonToNode(n as DbPerson)))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'connections' },
        ({ new: n }) => upsertEdge(dbConnectionToEdge(n as DbConnection)))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'connections' },
        ({ new: n }) => upsertEdge(dbConnectionToEdge(n as DbConnection)))
      .subscribe()

    return () => {
      mounted = false
      supabase.removeChannel(chan)
    }
  }, [myPersonId])
}
