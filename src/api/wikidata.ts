import type { WikidataPerson } from '../types/graph'

const ENDPOINT = 'https://query.wikidata.org/sparql'

async function sparql(query: string): Promise<Record<string, { value: string }>[]> {
  const url = `${ENDPOINT}?query=${encodeURIComponent(query)}&format=json`
  const res = await fetch(url, { headers: { Accept: 'application/sparql-results+json' } })
  if (!res.ok) throw new Error(`Wikidata SPARQL error: ${res.status}`)
  const json = await res.json()
  return json.results.bindings
}

function wikidataId(uri: string): string {
  return uri.replace('http://www.wikidata.org/entity/', '')
}

export async function searchPerson(name: string): Promise<WikidataPerson[]> {
  const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(name)}&language=en&type=item&format=json&origin=*&limit=5`
  const res = await fetch(url)
  const json = await res.json()
  return (json.search ?? []).map((r: Record<string, string>) => ({
    id: r.id,
    name: r.label,
    description: r.description,
  }))
}

export async function getTeammates(wikidataId_: string): Promise<WikidataPerson[]> {
  // Find people who played on the same team (sports)
  const query = `
    SELECT DISTINCT ?person ?personLabel ?image WHERE {
      wd:${wikidataId_} p:P54 ?stmt1 .
      ?stmt1 ps:P54 ?team .
      ?person p:P54 ?stmt2 .
      ?stmt2 ps:P54 ?team .
      FILTER(?person != wd:${wikidataId_})
      OPTIONAL { ?person wdt:P18 ?image }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en" }
    } LIMIT 20`
  const rows = await sparql(query)
  return rows.map(r => ({
    id: wikidataId(r.person.value),
    name: r.personLabel?.value ?? 'Unknown',
    imageUrl: r.image?.value,
  }))
}

export async function getCollaborators(wikidataId_: string): Promise<WikidataPerson[]> {
  // Music collaborators — shared releases/recordings
  const query = `
    SELECT DISTINCT ?person ?personLabel ?image WHERE {
      {
        wd:${wikidataId_} wdt:P527 ?work .
        ?person wdt:P527 ?work .
      } UNION {
        ?work wdt:P175 wd:${wikidataId_} .
        ?work wdt:P175 ?person .
      }
      FILTER(?person != wd:${wikidataId_})
      OPTIONAL { ?person wdt:P18 ?image }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en" }
    } LIMIT 20`
  const rows = await sparql(query)
  return rows.map(r => ({
    id: wikidataId(r.person.value),
    name: r.personLabel?.value ?? 'Unknown',
    imageUrl: r.image?.value,
  }))
}

export async function getPersonImage(wikidataId_: string): Promise<string | undefined> {
  const query = `
    SELECT ?image WHERE {
      wd:${wikidataId_} wdt:P18 ?image .
    } LIMIT 1`
  const rows = await sparql(query)
  return rows[0]?.image?.value
}

export async function getPersonInfo(wikidataId_: string): Promise<WikidataPerson | null> {
  const query = `
    SELECT ?label ?image ?desc WHERE {
      OPTIONAL { wd:${wikidataId_} rdfs:label ?label . FILTER(LANG(?label) = "en") }
      OPTIONAL { wd:${wikidataId_} wdt:P18 ?image }
      OPTIONAL { wd:${wikidataId_} schema:description ?desc . FILTER(LANG(?desc) = "en") }
    } LIMIT 1`
  const rows = await sparql(query)
  if (!rows.length) return null
  return {
    id: wikidataId_,
    name: rows[0]?.label?.value ?? wikidataId_,
    imageUrl: rows[0]?.image?.value,
    description: rows[0]?.desc?.value,
  }
}
