import { useState } from 'react'
import type { GraphNode, RelationshipType } from '../types/graph'
import { supabase } from '../lib/supabase'
import { useGraphStore } from '../store/graphStore'
import { SearchBar } from './SearchBar'
import { getPersonInfo } from '../api/wikidata'
import { expandCelebrity } from '../api/expand'
import type { WikidataPerson } from '../types/graph'

interface Props {
  onClose: () => void
}

const RELATIONSHIPS: { value: RelationshipType; label: string; emoji: string }[] = [
  { value: 'friend',       label: 'Friend',        emoji: '🤝' },
  { value: 'family',       label: 'Family',         emoji: '👨‍👩‍👦' },
  { value: 'teammate',     label: 'Teammate',       emoji: '🏈' },
  { value: 'coworker',     label: 'Coworker',       emoji: '💼' },
  { value: 'classmate',    label: 'Classmate',      emoji: '🎓' },
  { value: 'collaborator', label: 'Collaborator',   emoji: '🎵' },
  { value: 'coached',      label: 'Coached by',     emoji: '🏋️' },
  { value: 'other',        label: 'Other',          emoji: '🔗' },
]

export function AddConnectionModal({ onClose }: Props) {
  const { myPersonId, upsertNode, upsertEdge } = useGraphStore()
  const [selectedPerson, setSelectedPerson]     = useState<WikidataPerson | null>(null)
  const [relationship, setRelationship]         = useState<RelationshipType>('friend')
  const [customLabel, setCustomLabel]           = useState('')
  const [proofUrl, setProofUrl]                 = useState('')
  const [saving, setSaving]                     = useState(false)
  const [expandProgress, setExpandProgress]     = useState<string | null>(null)
  const [error, setError]                       = useState<string | null>(null)

  async function handleSave() {
    if (!selectedPerson || !myPersonId) return
    setSaving(true)
    setError(null)

    try {
      // Upsert the target person into DB
      const { data: personData, error: personErr } = await supabase
        .from('people')
        .upsert({ name: selectedPerson.name, wikidata_id: selectedPerson.id, image_url: selectedPerson.imageUrl ?? null, type: 'public' }, { onConflict: 'wikidata_id' })
        .select()
        .single()

      if (personErr || !personData) throw new Error(personErr?.message ?? 'Failed to save person')

      const targetId = personData.id as string
      const label = customLabel.trim() || (RELATIONSHIPS.find(r => r.value === relationship)?.label ?? relationship)

      // Insert connection request (pending verification)
      const { error: connErr } = await supabase.from('connection_requests').insert({
        from_person_id: myPersonId,
        to_person_id:   targetId,
        relationship,
        label,
        message: proofUrl.trim() || null,
      })
      if (connErr) throw new Error(connErr.message)

      // Optimistically add to graph
      const node: GraphNode = {
        id: targetId,
        name: selectedPerson.name,
        type: 'public',
        imageUrl: selectedPerson.imageUrl,
        wikidataId: selectedPerson.id,
      }
      upsertNode(node)
      upsertEdge({
        id: `${myPersonId}-${targetId}`,
        source: myPersonId,
        target: targetId,
        relationship,
        label,
        verified: false,
        proofUrl: proofUrl.trim() || undefined,
      })

      // Auto-expand this person's Wikidata network in the background
      if (selectedPerson.id) {
        setExpandProgress('Fetching connections from Wikidata…')
        try {
          const { nodes: expandedNodes, edges: expandedEdges } = await expandCelebrity(
            selectedPerson.id,
            targetId,
            selectedPerson.name,
            (p) => setExpandProgress(p.phase),
          )
          expandedNodes.forEach(n => upsertNode(n))
          expandedEdges.forEach(e => upsertEdge(e))
        } catch {
          // Expansion is best-effort, don't block the save
        }
      }

      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
      setExpandProgress(null)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 500,
    }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div style={{
        background: '#0e1018', border: '1px solid #1e2130', borderRadius: 16,
        padding: 24, width: 400, maxWidth: '90vw',
        boxShadow: '0 16px 48px rgba(0,0,0,0.6)',
      }}>
        <h2 style={{ margin: '0 0 16px', color: '#f3f4f6', fontSize: 18, fontWeight: 700 }}>
          Add Connection
        </h2>

        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: '#5a6480', letterSpacing: 1, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
            Person
          </label>
          <SearchBar
            placeholder="Search Wikidata…"
            onSelect={async (p) => {
              setSelectedPerson(p)
              if (!p.imageUrl && p.id) {
                const info = await getPersonInfo(p.id)
                if (info?.imageUrl) setSelectedPerson({ ...p, imageUrl: info.imageUrl })
              }
            }}
          />
          {selectedPerson && (
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: '#141720', borderRadius: 8 }}>
              {selectedPerson.imageUrl && (
                <img src={selectedPerson.imageUrl} alt="" style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }} />
              )}
              <div>
                <div style={{ color: '#f3f4f6', fontWeight: 600, fontSize: 13 }}>{selectedPerson.name}</div>
                {selectedPerson.description && (
                  <div style={{ color: '#5a6480', fontSize: 11 }}>{selectedPerson.description}</div>
                )}
              </div>
            </div>
          )}
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: '#5a6480', letterSpacing: 1, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
            Relationship
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {RELATIONSHIPS.map(r => (
              <button
                key={r.value}
                onClick={() => setRelationship(r.value)}
                style={{
                  padding: '6px 12px', borderRadius: 8, fontSize: 12,
                  background: relationship === r.value ? '#6366f1' : '#141720',
                  border: `1px solid ${relationship === r.value ? '#6366f1' : '#1e2130'}`,
                  color: relationship === r.value ? '#fff' : '#9ca3af',
                  fontWeight: relationship === r.value ? 700 : 400,
                }}
              >
                {r.emoji} {r.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: '#5a6480', letterSpacing: 1, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
            Custom label (optional)
          </label>
          <input
            value={customLabel}
            onChange={e => setCustomLabel(e.target.value)}
            placeholder="e.g. Played together at Cal 2002-2004"
            style={{
              width: '100%', padding: '9px 12px', background: '#141720',
              border: '1px solid #1e2130', borderRadius: 8, color: '#f3f4f6', outline: 'none',
            }}
          />
        </div>

        <div style={{ marginBottom: 18 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: '#5a6480', letterSpacing: 1, textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
            Proof URL (optional — article, post, etc.)
          </label>
          <input
            value={proofUrl}
            onChange={e => setProofUrl(e.target.value)}
            placeholder="https://..."
            style={{
              width: '100%', padding: '9px 12px', background: '#141720',
              border: '1px solid #1e2130', borderRadius: 8, color: '#f3f4f6', outline: 'none',
            }}
          />
        </div>

        {error && (
          <div style={{ color: '#ef4444', fontSize: 12, marginBottom: 12 }}>{error}</div>
        )}

        {expandProgress && (
          <div style={{
            fontSize: 11, color: '#6366f1', marginBottom: 12,
            padding: '8px 12px', background: 'rgba(99,102,241,0.1)',
            borderRadius: 8, border: '1px solid rgba(99,102,241,0.2)',
          }}>
            🔗 {expandProgress}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onClose}
            disabled={saving}
            style={{
              flex: 1, padding: '10px 0',
              background: '#141720', border: '1px solid #1e2130', borderRadius: 10,
              color: '#9ca3af', fontWeight: 600, fontSize: 14,
              opacity: saving ? 0.5 : 1,
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!selectedPerson || saving}
            style={{
              flex: 2, padding: '10px 0',
              background: !selectedPerson ? '#374151' : '#6366f1',
              border: 'none', borderRadius: 10,
              color: '#fff', fontWeight: 700, fontSize: 14,
              opacity: saving ? 0.7 : 1,
            }}
          >
            {expandProgress ? expandProgress.slice(0, 30) + '…' : saving ? 'Saving…' : 'Add Connection'}
          </button>
        </div>
      </div>
    </div>
  )
}
