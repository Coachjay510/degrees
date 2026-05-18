// News API — uses VITE_NEWS_API_KEY env variable
// Finds articles co-mentioning two people to establish connection evidence

const BASE = 'https://newsapi.org/v2'
const KEY  = import.meta.env.VITE_NEWS_API_KEY as string | undefined

export interface NewsArticle {
  title: string
  url: string
  publishedAt: string
  source: { name: string }
  description: string | null
}

export async function findConnectionEvidence(
  nameA: string,
  nameB: string
): Promise<NewsArticle[]> {
  if (!KEY) return []
  const q = encodeURIComponent(`"${nameA}" "${nameB}"`)
  const res = await fetch(
    `${BASE}/everything?q=${q}&sortBy=relevancy&pageSize=5&language=en&apiKey=${KEY}`
  )
  if (!res.ok) return []
  const json = await res.json()
  return json.articles ?? []
}

export async function getRecentMentions(name: string): Promise<NewsArticle[]> {
  if (!KEY) return []
  const q = encodeURIComponent(`"${name}"`)
  const res = await fetch(
    `${BASE}/everything?q=${q}&sortBy=publishedAt&pageSize=10&language=en&apiKey=${KEY}`
  )
  if (!res.ok) return []
  const json = await res.json()
  return json.articles ?? []
}
