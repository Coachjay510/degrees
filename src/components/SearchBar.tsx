import { useEffect, useRef, useState } from 'react'
import { searchPerson } from '../api/wikidata'
import type { WikidataPerson } from '../types/graph'

interface Props {
  placeholder?: string
  onSelect: (person: WikidataPerson) => void
}

export function SearchBar({ placeholder = 'Search for a person…', onSelect }: Props) {
  const [query, setQuery]       = useState('')
  const [results, setResults]   = useState<WikidataPerson[]>([])
  const [loading, setLoading]   = useState(false)
  const [open, setOpen]         = useState(false)
  const debounceRef             = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputRef                = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); setOpen(false); return }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const r = await searchPerson(query)
        setResults(r)
        setOpen(true)
      } catch {
        setResults([])
      } finally {
        setLoading(false)
      }
    }, 350)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [query])

  function select(p: WikidataPerson) {
    setQuery(p.name)
    setOpen(false)
    onSelect(p)
  }

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div style={{ position: 'relative' }}>
        <input
          ref={inputRef}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          style={{
            width: '100%', padding: '10px 36px 10px 14px',
            background: '#141720', border: '1px solid #1e2130',
            borderRadius: 10, color: '#f3f4f6', outline: 'none',
            fontSize: 14,
          }}
        />
        <div style={{
          position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
          color: '#5a6480', pointerEvents: 'none', fontSize: 16,
        }}>
          {loading ? '…' : '🔍'}
        </div>
      </div>

      {open && results.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4,
          background: '#0e1018', border: '1px solid #1e2130', borderRadius: 10,
          overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.5)', zIndex: 200,
        }}>
          {results.map(p => (
            <button
              key={p.id}
              onMouseDown={() => select(p)}
              style={{
                width: '100%', padding: '10px 14px', background: 'none',
                border: 'none', textAlign: 'left', cursor: 'pointer',
                borderBottom: '1px solid #1e2130', display: 'flex', flexDirection: 'column', gap: 2,
              }}
              onMouseEnter={e => (e.currentTarget.style.background = '#141720')}
              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
            >
              <span style={{ color: '#f3f4f6', fontWeight: 600, fontSize: 13 }}>{p.name}</span>
              {p.description && (
                <span style={{ color: '#5a6480', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.description}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
