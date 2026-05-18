import type { PathResult } from '../types/graph'
import { useGraphStore } from '../store/graphStore'

interface Props {
  path: PathResult
  onClose: () => void
}

const REL_EMOJI: Record<string, string> = {
  teammate:     '🏈',
  friend:       '🤝',
  family:       '👨‍👩‍👦',
  coworker:     '💼',
  collaborator: '🎵',
  featured:     '🎤',
  interviewed:  '📰',
  classmate:    '🎓',
  coached:      '🏋️',
  managed:      '📋',
  other:        '🔗',
}

export function PathDisplay({ path, onClose }: Props) {
  const { clearPath } = useGraphStore()

  function handleClose() {
    clearPath()
    onClose()
  }

  const degrees = path.length

  return (
    <div style={{
      position: 'absolute',
      bottom: 24,
      left: '50%',
      transform: 'translateX(-50%)',
      background: '#0e1018',
      border: '1px solid #f59e0b40',
      borderRadius: 16,
      padding: '16px 20px',
      minWidth: 320,
      maxWidth: 520,
      boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
      zIndex: 100,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <span style={{ fontSize: 18, fontWeight: 900, color: '#fcd34d' }}>
            {degrees} degree{degrees !== 1 ? 's' : ''}
          </span>
          <span style={{ fontSize: 12, color: '#6b7280', marginLeft: 8 }}>
            of separation
          </span>
        </div>
        <button
          onClick={handleClose}
          style={{ background: 'none', border: 'none', color: '#5a6480', fontSize: 18, padding: 4, lineHeight: 1 }}
        >
          ×
        </button>
      </div>

      {/* Path chain */}
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
        {path.nodes.map((node, i) => (
          <span key={node.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {/* Node bubble */}
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {node.imageUrl && (
                <img
                  src={node.imageUrl}
                  alt={node.name}
                  style={{ width: 24, height: 24, borderRadius: '50%', objectFit: 'cover' }}
                />
              )}
              <span style={{
                color: i === 0 || i === path.nodes.length - 1 ? '#fcd34d' : '#f3f4f6',
                fontWeight: i === 0 || i === path.nodes.length - 1 ? 700 : 400,
                fontSize: 13,
              }}>
                {node.name}
              </span>
            </span>

            {/* Edge label */}
            {i < path.edges.length && (
              <span style={{
                fontSize: 11, color: '#6b7280',
                background: '#141720', borderRadius: 6,
                padding: '2px 6px', margin: '0 2px',
                whiteSpace: 'nowrap',
              }}>
                {REL_EMOJI[path.edges[i].relationship] ?? '🔗'} {path.edges[i].label}
              </span>
            )}
          </span>
        ))}
      </div>

      {/* Proof links */}
      {path.edges.some(e => e.proofUrl) && (
        <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {path.edges.filter(e => e.proofUrl).map(e => (
            <a
              key={e.id}
              href={e.proofUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontSize: 11, color: '#6366f1',
                background: '#141720', borderRadius: 6,
                padding: '3px 8px', border: '1px solid #1e2130',
              }}
            >
              📎 {e.label} source
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
