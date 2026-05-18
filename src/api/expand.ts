/**
 * Auto-expands a celebrity's connections from Wikidata.
 * When you add "Aaron Rodgers" as a connection, this pulls his known
 * teammates, collaborators, etc. and upserts them into the graph.
 */

import { supabase } from '../lib/supabase'
import { getTeammates, getCollaborators } from './wikidata'
import type { GraphNode, GraphEdge, RelationshipType } from '../types/graph'

export interface ExpandResult {
  nodesAdded: number
  edgesAdded: number
}

export interface ExpandProgress {
  phase: string
  count: number
}

async function upsertPersonToDB(
  wikidataId: string,
  name: string,
  imageUrl: string | undefined,
  type: 'celebrity' | 'public',
): Promise<string | null> {
  const { data, error } = await supabase
    .from('people')
    .upsert(
      { name, wikidata_id: wikidataId, image_url: imageUrl ?? null, type },
      { onConflict: 'wikidata_id' },
    )
    .select('id')
    .single()
  if (error || !data) return null
  return data.id as string
}

async function upsertConnectionToDB(
  personAId: string,
  personBId: string,
  relationship: RelationshipType,
  label: string,
): Promise<string | null> {
  // Canonical order: smaller id first so we avoid duplicates
  const [aId, bId] = personAId < personBId
    ? [personAId, personBId]
    : [personBId, personAId]

  const { data, error } = await supabase
    .from('connections')
    .upsert(
      {
        person_a_id:  aId,
        person_b_id:  bId,
        relationship,
        label,
        verified:     true,   // Wikidata connections are auto-verified
        created_by:   null,
      },
      { onConflict: 'person_a_id,person_b_id' },
    )
    .select('id')
    .single()
  if (error || !data) return null
  return data.id as string
}

export async function expandCelebrity(
  wikidataId: string,
  dbPersonId: string,
  _name: string,
  onProgress?: (p: ExpandProgress) => void,
): Promise<{
  nodes: GraphNode[]
  edges: GraphEdge[]
  result: ExpandResult
}> {
  const newNodes: GraphNode[] = []
  const newEdges: GraphEdge[] = []
  let nodesAdded = 0
  let edgesAdded = 0

  // Fetch teammates and collaborators in parallel
  onProgress?.({ phase: 'Fetching connections from Wikidata…', count: 0 })
  const [teammates, collaborators] = await Promise.allSettled([
    getTeammates(wikidataId),
    getCollaborators(wikidataId),
  ])

  const teammateList = teammates.status === 'fulfilled' ? teammates.value : []
  const collaboratorList = collaborators.status === 'fulfilled' ? collaborators.value : []

  // Deduplicate by wikidata id
  const seen = new Set<string>()
  const allConnections: { person: (typeof teammateList)[0]; rel: RelationshipType; label: string }[] = []

  for (const p of teammateList) {
    if (!seen.has(p.id)) { seen.add(p.id); allConnections.push({ person: p, rel: 'teammate', label: 'Teammates' }) }
  }
  for (const p of collaboratorList) {
    if (!seen.has(p.id)) { seen.add(p.id); allConnections.push({ person: p, rel: 'collaborator', label: 'Collaborators' }) }
  }

  onProgress?.({ phase: `Found ${allConnections.length} connections, saving…`, count: 0 })

  // Batch upsert — process in chunks of 5 to avoid rate limits
  const CHUNK = 5
  for (let i = 0; i < allConnections.length; i += CHUNK) {
    const chunk = allConnections.slice(i, i + CHUNK)
    await Promise.all(chunk.map(async ({ person, rel, label }) => {
      const targetDbId = await upsertPersonToDB(person.id, person.name, person.imageUrl, 'celebrity')
      if (!targetDbId) return

      const edgeId = await upsertConnectionToDB(dbPersonId, targetDbId, rel, label)
      if (!edgeId) return

      const node: GraphNode = {
        id: targetDbId,
        name: person.name,
        type: 'celebrity',
        imageUrl: person.imageUrl,
        wikidataId: person.id,
      }
      newNodes.push(node)
      nodesAdded++

      const edge: GraphEdge = {
        id: edgeId,
        source: dbPersonId,
        target: targetDbId,
        relationship: rel,
        label,
        verified: true,
      }
      newEdges.push(edge)
      edgesAdded++
    }))

    onProgress?.({ phase: `Saved ${Math.min(i + CHUNK, allConnections.length)} / ${allConnections.length}`, count: i + CHUNK })
  }

  return { nodes: newNodes, edges: newEdges, result: { nodesAdded, edgesAdded } }
}

/**
 * Given a celebrity already in the DB (by wikidata id), expand if we haven't yet.
 * Returns immediately if they already have connections.
 */
export async function maybeExpandCelebrity(
  wikidataId: string,
  dbPersonId: string,
  name: string,
  onProgress?: (p: ExpandProgress) => void,
): Promise<ExpandResult> {
  // Check if they already have connections in DB
  const { count } = await supabase
    .from('connections')
    .select('id', { count: 'exact', head: true })
    .or(`person_a_id.eq.${dbPersonId},person_b_id.eq.${dbPersonId}`)

  if ((count ?? 0) > 0) return { nodesAdded: 0, edgesAdded: 0 }

  const { result } = await expandCelebrity(wikidataId, dbPersonId, name, onProgress)
  return result
}
