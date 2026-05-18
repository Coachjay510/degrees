import { create } from 'zustand'
import Graph from 'graphology'
import { bidirectional } from 'graphology-shortest-path/unweighted'
import type { GraphNode, GraphEdge, PathResult } from '../types/graph'

interface GraphStore {
  nodes: GraphNode[]
  edges: GraphEdge[]
  selectedNode: GraphNode | null
  highlightedPath: string[]          // node ids in current path
  highlightedEdgeIds: Set<string>    // edge ids in current path
  myPersonId: string | null

  setMyPersonId: (id: string | null) => void
  setNodes: (nodes: GraphNode[]) => void
  setEdges: (edges: GraphEdge[]) => void
  upsertNode: (node: GraphNode) => void
  upsertEdge: (edge: GraphEdge) => void
  setSelectedNode: (node: GraphNode | null) => void
  findPath: (fromId: string, toId: string) => PathResult | null
  clearPath: () => void
}

function nodeId(n: string | GraphNode): string {
  return typeof n === 'string' ? n : n.id
}

export const useGraphStore = create<GraphStore>((set, get) => ({
  nodes: [],
  edges: [],
  selectedNode: null,
  highlightedPath: [],
  highlightedEdgeIds: new Set(),
  myPersonId: null,

  setMyPersonId: (id) => set({ myPersonId: id }),

  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),

  upsertNode: (node) => set((s) => {
    const exists = s.nodes.find(n => n.id === node.id)
    return exists
      ? { nodes: s.nodes.map(n => n.id === node.id ? { ...n, ...node } : n) }
      : { nodes: [...s.nodes, node] }
  }),

  upsertEdge: (edge) => set((s) => {
    const exists = s.edges.find(e => e.id === edge.id)
    return exists
      ? { edges: s.edges.map(e => e.id === edge.id ? { ...e, ...edge } : e) }
      : { edges: [...s.edges, edge] }
  }),

  setSelectedNode: (node) => set({ selectedNode: node }),

  findPath: (fromId, toId) => {
    const { nodes, edges } = get()
    const g = new Graph({ multi: false, type: 'undirected' })

    nodes.forEach(n => g.addNode(n.id))
    edges.forEach(e => {
      const a = nodeId(e.source)
      const b = nodeId(e.target)
      if (g.hasNode(a) && g.hasNode(b) && !g.hasEdge(a, b)) {
        g.addEdge(a, b, { edgeId: e.id })
      }
    })

    const path = bidirectional(g, fromId, toId)
    if (!path) return null

    const pathNodes = path.map(id => nodes.find(n => n.id === id)!).filter(Boolean)
    const pathEdgeIds = new Set<string>()
    const pathEdges: GraphEdge[] = []

    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i]
      const b = path[i + 1]
      const edge = edges.find(e => {
        const s = nodeId(e.source)
        const t = nodeId(e.target)
        return (s === a && t === b) || (s === b && t === a)
      })
      if (edge) {
        pathEdgeIds.add(edge.id)
        pathEdges.push(edge)
      }
    }

    set({ highlightedPath: path, highlightedEdgeIds: pathEdgeIds })
    return { nodes: pathNodes, edges: pathEdges, length: path.length - 1 }
  },

  clearPath: () => set({ highlightedPath: [], highlightedEdgeIds: new Set() }),
}))
