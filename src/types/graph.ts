export type NodeType = 'user' | 'celebrity' | 'public'
export type RelationshipType =
  | 'teammate'
  | 'friend'
  | 'family'
  | 'coworker'
  | 'collaborator'
  | 'featured'
  | 'interviewed'
  | 'classmate'
  | 'coached'
  | 'managed'
  | 'other'

export interface GraphNode {
  id: string
  name: string
  type: NodeType
  imageUrl?: string
  wikidataId?: string
  spotifyId?: string
  bio?: string
  // injected by force graph at runtime
  x?: number
  y?: number
  vx?: number
  vy?: number
  fx?: number | null
  fy?: number | null
}

export interface GraphEdge {
  id: string
  source: string | GraphNode
  target: string | GraphNode
  relationship: RelationshipType
  label: string
  verified: boolean
  proofUrl?: string
}

export interface GraphData {
  nodes: GraphNode[]
  links: GraphEdge[]
}

export interface PathResult {
  nodes: GraphNode[]
  edges: GraphEdge[]
  length: number
}

export interface WikidataPerson {
  id: string
  name: string
  imageUrl?: string
  description?: string
}
