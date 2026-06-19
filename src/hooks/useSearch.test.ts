import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { Item } from '../types'
import { searchItems } from '../services/mockApi'
import { useSearch } from './useSearch'

vi.mock('../services/mockApi')

const mockSearch = vi.mocked(searchItems)

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(r => {
    resolve = r
  })
  return { promise, resolve }
}

const item = (id: number, name: string): Item => ({
  id,
  name,
  category: 'Library',
  description: '',
  stars: 0,
})

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useSearch', () => {
  it('waits 300ms after the last keystroke before searching once', async () => {
    mockSearch.mockResolvedValue([])
    const { result } = renderHook(() => useSearch())
    mockSearch.mockClear() // ignore the initial empty-query call scheduled on mount

    act(() => result.current.setQuery('r'))
    act(() => result.current.setQuery('re'))
    act(() => result.current.setQuery('rea'))

    // Still within the debounce window for the latest keystroke.
    act(() => vi.advanceTimersByTime(299))
    expect(mockSearch).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(mockSearch).toHaveBeenCalledTimes(1)
    expect(mockSearch).toHaveBeenCalledWith('rea')
  })

  it('discards a stale response that resolves after a newer one', async () => {
    const re = deferred<Item[]>()
    const react = deferred<Item[]>()
    mockSearch.mockReturnValueOnce(re.promise).mockReturnValueOnce(react.promise)

    const { result } = renderHook(() => useSearch())

    act(() => result.current.setQuery('re'))
    await act(async () => {
      vi.advanceTimersByTime(300) // fires searchItems('re'), now in flight
    })
    expect(mockSearch).toHaveBeenLastCalledWith('re')

    act(() => result.current.setQuery('react'))
    await act(async () => {
      vi.advanceTimersByTime(300) // fires searchItems('react'), now in flight
    })
    expect(mockSearch).toHaveBeenLastCalledWith('react')

    const reactResult = [item(1, 'React')]
    await act(async () => {
      react.resolve(reactResult) // newer query resolves first
    })
    expect(result.current.results).toEqual(reactResult)

    await act(async () => {
      re.resolve([item(99, 'stale')]) // older query resolves late — must be ignored
    })
    expect(result.current.results).toEqual(reactResult)
  })

  it('cancels the pending timer on unmount so no search runs', async () => {
    mockSearch.mockResolvedValue([])
    const { result, unmount } = renderHook(() => useSearch())
    mockSearch.mockClear()

    act(() => result.current.setQuery('react'))
    unmount()

    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(mockSearch).not.toHaveBeenCalled()
  })
})
