import type { GraphNode, GraphEdge } from '../types/graph'
import { useGraphStore } from '../store/graphStore'

interface Props {
  node: GraphNode
  edges: GraphEdge[]
  onFindPath?: (node: GraphNode) => void
  onClose: () => void
}

function nodeId(n: string | GraphNode): string {
  return typeof n === 'string' ? n : n.id
}

const REL_LABELS: Record<string, string> = {
  teammate:     '🏈 Teammate',
  friend:       '🤝 Friend',
  family:       '👨‍👩‍👦 Family',
  coworker:     '💼 Coworker',
  collaborator: '🎵 Collaborator',
  featured:     '🎤 Featured',
  interviewed:  '📰 Interviewed',
  classmate:    '🎓 Classmate',
  coached:      '🏋️ Coached',
  managed:      '📋 Managed',
  other:        '🔗 Connected',
}

export function NodeCard({ node, edges, onFindPath, onClose }: Props) {
  const { nodes, myPersonId } = useGraphStore()

  const connections = edges.filter(e => {
    const s = nodeId(e.source)
    const t = nodeId(e.target)
    return s === node.id || t === node.id
  })

  function getOtherNode(edge: GraphEdge): GraphNode | undefined {
    const otherId = nodeId(edge.source) === node.id
      ? nodeId(edge.target)
      : nodeId(edge.source)
    return nodes.find(n => n.id === otherId)
  }

  const badgeColor =
    node.type === 'user' ? '#6366f1' :
    node.type === 'celebrity' ? '#f59e0b' : '#374151'

  const isMe = node.id === myPersonId

  return (
    <div style={{
      position: 'absolute',
      top: 16, right: 16,
      width: 280,
      background: '#0e1018',
      border: '1px solid #1e2130',
      borderRadius: 12,
      overflow: 'hidden',
      boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
      zIndex: 100,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 14px 12px' }}>
        {node.imageUrl ? (
          <img
            src={node.imageUrl}
            alt={node.name}
            style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: `2px solid ${badgeColor}` }}
          />
        ) : (
          <div style={{
            width: 48, height: 48, borderRadius: '50%',
            background: badgeColor, display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 18, fontWeight: 700, color: '#fff',
          }}>
            {node.name.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, color: '#f3f4f6', fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {node.name}
          </div>
          <div style={{
            fontSize: 10, fontWeight: 700, letterSpacing: 1,
            color: badgeColor, textTransform: 'uppercase', marginTop: 2,
          }}>
            {isMe ? 'You' : node.type}
          </div>
        </div>
        <button
          onClick={onClose}
          style={{ background: 'none', border: 'none', color: '#5a6480', fontSize: 18, padding: 4, lineHeight: 1 }}
        >
          ×
        </button>
      </div>

      {/* Bio */}
      {node.bio && (
        <div style={{ padding: '0 14px 12px', fontSize: 12, color: '#6b7280', lineHeight: 1.5 }}>
          {node.bio}
        </div>
      )}

      {/* Connections list */}
      {connections.length > 0 && (
        <div style={{ borderTop: '1px solid #1e2130', padding: '10px 14px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, color: '#5a6480', marginBottom: 8, textTransform: 'uppercase' }}>
            Connections ({connections.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 180, overflowY: 'auto' }}>
            {connections.map(edge => {
              const other = getOtherNode(edge)
              return (
                <div key={edge.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, color: '#9ca3af', flex: 1 }}>
                    {REL_LABELS[edge.relationship] ?? '🔗 Connected'}
                    {other && <> → <span style={{ color: '#f3f4f6' }}>{other.name}</span></>}
                  </span>
                  {edge.verified && (
                    <span style={{ fontSize: 9, color: '#22c55e', fontWeight: 700 }}>✓</span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      {!isMe && myPersonId && (
        <div style={{ borderTop: '1px solid #1e2130', padding: '10px 14px', display: 'flex', gap: 8 }}>
          <button
            onClick={() => onFindPath?.(node)}
            style={{
              flex: 1, padding: '8px 0',
              background: '#6366f1', border: 'none', borderRadius: 8,
              color: '#fff', fontWeight: 700, fontSize: 12, letterSpacing: 0.5,
            }}
          >
            Find Path
          </button>
          {node.wikidataId && (
            <a
              href={`https://www.wikidata.org/wiki/${node.wikidataId}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: '8px 12px',
                background: '#141720', border: '1px solid #1e2130', borderRadius: 8,
                color: '#9ca3af', fontWeight: 700, fontSize: 12,
              }}
            >
              WD
            </a>
          )}
        </div>
      )}
    </div>
  )
}
