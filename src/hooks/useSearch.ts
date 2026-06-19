import { useEffect, useState } from 'react'
import type { Item } from '../types'
import { searchItems } from '../services/mockApi'

export interface UseSearchReturn {
  query: string
  setQuery: (q: string) => void
  results: Item[]
  isLoading: boolean
  error: string | null
}

export function useSearch(): UseSearchReturn {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Item[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // `active` is local to this effect run. The cleanup flips it to false,
    // so a request that's still in flight when the query changes (or the
    // component unmounts) can no longer touch state. The last query wins.
    let active = true

    const timer = setTimeout(async () => {
      setIsLoading(true)
      setError(null)
      try {
        const items = await searchItems(query)
        if (active) setResults(items)
      } catch {
        if (active) setError('Something went wrong. Please try again.')
      } finally {
        if (active) setIsLoading(false)
      }
    }, 300)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query])

  return { query, setQuery, results, isLoading, error }
}
