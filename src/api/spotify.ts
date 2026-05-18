// Spotify Web API — requires a client-side access token (PKCE flow or user token)
// For auto-populating collaborations from public data

const BASE = 'https://api.spotify.com/v1'

function getToken(): string | null {
  return sessionStorage.getItem('spotify_token')
}

async function spotifyFetch<T>(path: string): Promise<T> {
  const token = getToken()
  if (!token) throw new Error('No Spotify token')
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`Spotify error: ${res.status}`)
  return res.json()
}

export interface SpotifyArtist {
  id: string
  name: string
  images: { url: string; width: number; height: number }[]
  genres: string[]
  followers: { total: number }
}

export interface SpotifyTrack {
  id: string
  name: string
  artists: { id: string; name: string }[]
}

export async function searchArtist(name: string): Promise<SpotifyArtist[]> {
  const data = await spotifyFetch<{ artists: { items: SpotifyArtist[] } }>(
    `/search?q=${encodeURIComponent(name)}&type=artist&limit=5`
  )
  return data.artists.items
}

export async function getArtistCollaborations(artistId: string): Promise<SpotifyTrack[]> {
  // Get top tracks and check for featured artists
  const data = await spotifyFetch<{ tracks: SpotifyTrack[] }>(
    `/artists/${artistId}/top-tracks?market=US`
  )
  return data.tracks.filter(t => t.artists.length > 1)
}

export async function getRelatedArtists(artistId: string): Promise<SpotifyArtist[]> {
  const data = await spotifyFetch<{ artists: SpotifyArtist[] }>(
    `/artists/${artistId}/related-artists`
  )
  return data.artists.slice(0, 10)
}

// PKCE auth flow helpers
export function buildSpotifyAuthUrl(clientId: string, redirectUri: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'token',
    redirect_uri: redirectUri,
    scope: 'user-read-private',
  })
  return `https://accounts.spotify.com/authorize?${params}`
}

export function extractTokenFromHash(): string | null {
  const hash = window.location.hash
  if (!hash) return null
  const params = new URLSearchParams(hash.slice(1))
  const token = params.get('access_token')
  if (token) {
    sessionStorage.setItem('spotify_token', token)
    window.history.replaceState({}, '', window.location.pathname)
  }
  return token
}
