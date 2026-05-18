import { useState } from 'react'
import { WebGraph } from '../components/WebGraph'
import { NodeCard } from '../components/NodeCard'
import { PathDisplay } from '../components/PathDisplay'
import { SearchBar } from '../components/SearchBar'
import { AddConnectionModal } from '../components/AddConnectionModal'
import { useGraphStore } from '../store/graphStore'
import { useGraphData } from '../hooks/useGraphData'
import type { GraphNode, PathResult } from '../types/graph'
import type { WikidataPerson } from '../types/graph'
import { getPersonInfo } from '../api/wikidata'
import { supabase } from '../lib/supabase'

export function Home() {
  const {
    selectedNode, setSelectedNode, edges,
    findPath, clearPath, myPersonId, setMyPersonId,
    upsertNode, nodes,
  } = useGraphStore()

  const [pathResult, setPathResult]         = useState<PathResult | null>(null)
  const [showAddModal, setShowAddModal]     = useState(false)
  const [showTargetSearch, setShowTargetSearch] = useState(false)
  const [searching, setSearching]           = useState(false)

  // Load graph data from Supabase
  useGraphData(myPersonId)

  const hasProfile = !!myPersonId

  async function handleFindPath(target: GraphNode) {
    if (!myPersonId) return
    setShowTargetSearch(false)
    const result = findPath(myPersonId, target.id)
    setPathResult(result)
    if (!result) {
      setPathResult({ nodes: [nodes.find(n => n.id === myPersonId)!, target], edges: [], length: -1 })
    }
  }

  async function handleTargetSelect(person: WikidataPerson) {
    setSearching(true)
    try {
      let existingNode = nodes.find(n => n.wikidataId === person.id)
      if (!existingNode) {
        const info = await getPersonInfo(person.id)
        const { data } = await supabase
          .from('people')
          .upsert({ name: person.name, wikidata_id: person.id, image_url: info?.imageUrl ?? null, type: 'celebrity' }, { onConflict: 'wikidata_id' })
          .select()
          .single()
        if (data) {
          existingNode = { id: data.id as string, name: person.name, type: 'celebrity', wikidataId: person.id, imageUrl: info?.imageUrl }
          upsertNode(existingNode)
        }
      }
      if (existingNode) {
        const result = findPath(myPersonId!, existingNode.id)
        setPathResult(result ?? { nodes: [nodes.find(n => n.id === myPersonId)!, existingNode], edges: [], length: -1 })
      }
    } finally {
      setSearching(false)
      setShowTargetSearch(false)
    }
  }

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {/* Full-screen graph */}
      <WebGraph
        onNodeClick={(node) => {
          setSelectedNode(node)
          setPathResult(null)
          clearPath()
        }}
      />

      {/* Top bar */}
      <div style={{
        position: 'absolute', top: 12, left: 12, right: 12,
        display: 'flex', alignItems: 'center', gap: 8, zIndex: 50,
        flexWrap: 'nowrap',
      }}>
        <div style={{
          background: '#0e1018', border: '1px solid #1e2130',
          borderRadius: 12, padding: '8px 16px',
          display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0,
        }}>
          <span style={{ fontSize: 16, fontWeight: 900, color: '#f3f4f6', letterSpacing: -0.5 }}>
            6°
          </span>
          <span style={{ fontSize: 11, color: '#5a6480', fontWeight: 700, letterSpacing: 1 }}>
            DEGREES
          </span>
        </div>

        {hasProfile && (
          <>
            <button
              onClick={() => setShowTargetSearch(v => !v)}
              style={{
                padding: '8px 14px',
                background: '#141720',
                border: '1px solid #1e2130', borderRadius: 10,
                color: '#9ca3af', fontWeight: 600, fontSize: 13,
                whiteSpace: 'nowrap',
              }}
            >
              🔍 Find Path
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              style={{
                padding: '8px 14px',
                background: '#6366f1',
                border: 'none', borderRadius: 10,
                color: '#fff', fontWeight: 700, fontSize: 13,
                whiteSpace: 'nowrap',
              }}
            >
              + Add Connection
            </button>
          </>
        )}

        {!hasProfile && (
          <SetupProfile onDone={setMyPersonId} />
        )}
      </div>

      {/* Target search drawer */}
      {showTargetSearch && (
        <div style={{
          position: 'absolute', top: 58, left: 12,
          width: 320, zIndex: 150,
          background: '#0e1018', border: '1px solid #1e2130',
          borderRadius: 12, padding: 14,
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
        }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#5a6480', marginBottom: 8, letterSpacing: 1, textTransform: 'uppercase' }}>
            Who are you separated from?
          </div>
          <SearchBar
            placeholder="Search for any person…"
            onSelect={handleTargetSelect}
          />
          {searching && (
            <div style={{ marginTop: 10, color: '#5a6480', fontSize: 12 }}>Computing path…</div>
          )}
        </div>
      )}

      {/* Node detail card */}
      {selectedNode && !pathResult && (
        <NodeCard
          node={selectedNode}
          edges={edges}
          onFindPath={handleFindPath}
          onClose={() => setSelectedNode(null)}
        />
      )}

      {/* Path result */}
      {pathResult && (
        <PathDisplay
          path={pathResult}
          onClose={() => { setPathResult(null); clearPath() }}
        />
      )}

      {/* Add connection modal */}
      {showAddModal && (
        <AddConnectionModal onClose={() => setShowAddModal(false)} />
      )}

      {/* Stats badge */}
      <div style={{
        position: 'absolute', bottom: 16, right: 16,
        background: '#0e1018', border: '1px solid #1e2130',
        borderRadius: 10, padding: '8px 14px', fontSize: 11,
        color: '#5a6480', zIndex: 50,
      }}>
        {nodes.length} people · {edges.length} connections
      </div>
    </div>
  )
}

// ── Quick profile setup component ──────────────────────────────────

interface SetupProfileProps {
  onDone: (id: string) => void
}

function SetupProfile({ onDone }: SetupProfileProps) {
  const { upsertNode } = useGraphStore()
  const [name, setName]     = useState('')
  const [open, setOpen]     = useState(false)
  const [saving, setSaving] = useState(false)

  async function create() {
    if (!name.trim()) return
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      await supabase.auth.signInAnonymously()
    }
    const { data } = await supabase.from('people').insert({
      name: name.trim(),
      type: 'user',
      user_id: (await supabase.auth.getUser()).data.user?.id,
    }).select().single()
    if (data) {
      const node = { id: data.id as string, name: name.trim(), type: 'user' as const }
      upsertNode(node)
      onDone(data.id as string)
    }
    setSaving(false)
    setOpen(false)
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        style={{
          padding: '8px 16px', background: '#6366f1',
          border: 'none', borderRadius: 10,
          color: '#fff', fontWeight: 700, fontSize: 13,
        }}
      >
        Set up my profile
      </button>
    )
  }

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <input
        autoFocus
        value={name}
        onChange={e => setName(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && create()}
        placeholder="Your full name"
        style={{
          padding: '8px 12px', background: '#141720',
          border: '1px solid #6366f1', borderRadius: 10,
          color: '#f3f4f6', outline: 'none', width: 180,
        }}
      />
      <button
        onClick={create}
        disabled={saving || !name.trim()}
        style={{
          padding: '8px 14px', background: '#6366f1',
          border: 'none', borderRadius: 10,
          color: '#fff', fontWeight: 700, fontSize: 13,
          opacity: saving ? 0.7 : 1,
        }}
      >
        {saving ? '…' : 'Go'}
      </button>
    </div>
  )
}
