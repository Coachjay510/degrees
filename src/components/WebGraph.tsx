import { useCallback, useEffect, useRef, useState } from 'react'
import ForceGraph2D from 'react-force-graph-2d'
import type { GraphNode, GraphEdge } from '../types/graph'
import { useGraphStore } from '../store/graphStore'

interface Props {
  onNodeClick?: (node: GraphNode) => void
}

// Image cache so we don't reload on every frame
const imgCache = new Map<string, HTMLImageElement>()

function loadImage(url: string): HTMLImageElement {
  if (imgCache.has(url)) return imgCache.get(url)!
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  imgCache.set(url, img)
  return img
}

function drawCircleImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  r: number,
) {
  if (!img.complete || img.naturalWidth === 0) return
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2)
  ctx.restore()
}

function drawInitials(
  ctx: CanvasRenderingContext2D,
  name: string,
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()

  const initials = name
    .split(' ')
    .slice(0, 2)
    .map(w => w[0] ?? '')
    .join('')
    .toUpperCase()

  ctx.fillStyle = '#fff'
  ctx.font = `bold ${Math.max(r * 0.45, 6)}px system-ui`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(initials, cx, cy)
}

const NODE_COLORS: Record<string, string> = {
  user:      '#6366f1',
  celebrity: '#f59e0b',
  public:    '#374151',
}

export function WebGraph({ onNodeClick }: Props) {
  const { nodes, edges, highlightedPath, highlightedEdgeIds, myPersonId, setSelectedNode } =
    useGraphStore()

  const containerRef = useRef<HTMLDivElement>(null)
  const [dims, setDims]       = useState({ w: window.innerWidth, h: window.innerHeight })
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  useEffect(() => {
    const obs = new ResizeObserver(entries => {
      const e = entries[0]
      if (e) setDims({ w: e.contentRect.width, h: e.contentRect.height })
    })
    if (containerRef.current) obs.observe(containerRef.current)
    return () => obs.disconnect()
  }, [])

  const graphData = { nodes, links: edges as unknown[] }

  const nodeCanvasObject = useCallback(
    (rawNode: object, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const node = rawNode as GraphNode
      const cx = node.x ?? 0
      const cy = node.y ?? 0

      const isMe       = node.id === myPersonId
      const isInPath   = highlightedPath.includes(node.id)
      const isHovered  = node.id === hoveredId
      const r = isMe ? 18 : node.type === 'celebrity' ? 13 : 9

      // Glow ring for path / me / hover
      if (isMe || isInPath || isHovered) {
        ctx.beginPath()
        ctx.arc(cx, cy, r + 4, 0, Math.PI * 2)
        ctx.fillStyle = isMe
          ? 'rgba(99,102,241,0.4)'
          : isInPath
          ? 'rgba(245,158,11,0.4)'
          : 'rgba(255,255,255,0.15)'
        ctx.fill()
      }

      // Avatar or initials
      if (node.imageUrl) {
        const img = loadImage(node.imageUrl)
        if (img.complete && img.naturalWidth > 0) {
          drawCircleImage(ctx, img, cx, cy, r)
        } else {
          // Draw placeholder while loading; re-renders happen via React state
          drawInitials(ctx, node.name, cx, cy, r, NODE_COLORS[node.type] ?? '#374151')
          // Once loaded, trigger a re-render
          img.onload = () => setHoveredId(h => h) // force tick
        }
      } else {
        drawInitials(ctx, node.name, cx, cy, r, NODE_COLORS[node.type] ?? '#374151')
      }

      // Border ring
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.strokeStyle = isMe
        ? '#6366f1'
        : isInPath
        ? '#f59e0b'
        : node.type === 'celebrity'
        ? '#6b7280'
        : '#374151'
      ctx.lineWidth = isMe ? 2.5 : isInPath ? 2 : 1
      ctx.stroke()

      // Name label (only show at reasonable zoom or for highlighted nodes)
      if (globalScale > 1.2 || isMe || isInPath || isHovered) {
        const label = node.name.length > 16 ? node.name.slice(0, 14) + '…' : node.name
        const fontSize = Math.max(10 / globalScale, isMe ? 11 : 9)
        ctx.font = `${isMe ? 600 : 400} ${fontSize}px system-ui`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        // Shadow for readability
        ctx.shadowColor = '#000'
        ctx.shadowBlur = 4
        ctx.fillStyle = isMe ? '#a5b4fc' : isInPath ? '#fcd34d' : '#9ca3af'
        ctx.fillText(label, cx, cy + r + 3)
        ctx.shadowBlur = 0
      }
    },
    [nodes, highlightedPath, myPersonId, hoveredId],
  )

  const linkCanvasObject = useCallback(
    (rawLink: object, ctx: CanvasRenderingContext2D) => {
      const link = rawLink as GraphEdge & { source: GraphNode; target: GraphNode }
      const sx = link.source.x ?? 0
      const sy = link.source.y ?? 0
      const tx = link.target.x ?? 0
      const ty = link.target.y ?? 0

      const isHighlighted = highlightedEdgeIds.has(link.id)

      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(tx, ty)
      ctx.strokeStyle = isHighlighted
        ? 'rgba(245,158,11,0.85)'
        : link.verified
        ? 'rgba(99,102,241,0.35)'
        : 'rgba(55,65,81,0.5)'
      ctx.lineWidth = isHighlighted ? 2.5 : link.verified ? 1.2 : 0.8
      ctx.stroke()

      // Relationship label on highlighted path edges
      if (isHighlighted) {
        const mx = (sx + tx) / 2
        const my = (sy + ty) / 2
        ctx.font = '9px system-ui'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#fcd34d'
        ctx.shadowColor = '#000'
        ctx.shadowBlur = 3
        ctx.fillText(link.label, mx, my - 6)
        ctx.shadowBlur = 0
      }
    },
    [highlightedEdgeIds],
  )

  const nodePointerAreaPaint = useCallback(
    (rawNode: object, color: string, ctx: CanvasRenderingContext2D) => {
      const node = rawNode as GraphNode
      const r = node.id === myPersonId ? 18 : node.type === 'celebrity' ? 13 : 9
      ctx.beginPath()
      ctx.arc(node.x ?? 0, node.y ?? 0, r + 4, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
    },
    [myPersonId],
  )

  const handleClick = useCallback(
    (rawNode: object) => {
      const node = rawNode as GraphNode
      setSelectedNode(node)
      onNodeClick?.(node)
    },
    [setSelectedNode, onNodeClick],
  )

  const handleHover = useCallback((rawNode: object | null) => {
    setHoveredId(rawNode ? (rawNode as GraphNode).id : null)
  }, [])

  // Pin "me" node at center
  const meNode = nodes.find(n => n.id === myPersonId)
  if (meNode) {
    meNode.fx = dims.w / 2
    meNode.fy = dims.h / 2
  }

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', background: '#08090f' }}>
      <ForceGraph2D
        graphData={graphData as { nodes: object[]; links: object[] }}
        width={dims.w}
        height={dims.h}
        backgroundColor="#08090f"
        nodeCanvasObject={nodeCanvasObject}
        nodeCanvasObjectMode={() => 'replace'}
        nodePointerAreaPaint={nodePointerAreaPaint}
        linkCanvasObject={linkCanvasObject}
        linkCanvasObjectMode={() => 'replace'}
        onNodeClick={handleClick}
        onNodeHover={handleHover}
        nodeId="id"
        linkSource="source"
        linkTarget="target"
        d3AlphaDecay={0.02}
        d3VelocityDecay={0.3}
        warmupTicks={50}
        cooldownTicks={200}
      />
    </div>
  )
}
