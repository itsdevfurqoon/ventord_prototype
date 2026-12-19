import { useCallback, useEffect, useState } from 'react'
import { ApiError } from './api'

type State<T> = { data: T | null; error: string; loading: boolean }

// Loads data on mount and exposes reload(). Ignores results that arrive after unmount.
export function useAsync<T>(load: () => Promise<T>) {
  const [state, setState] = useState<State<T>>({ data: null, error: '', loading: true })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let live = true
    load()
      .then((data) => live && setState({ data, error: '', loading: false }))
      .catch((err) => live && setState({ data: null, loading: false, error: err instanceof ApiError ? err.message : 'Something went wrong.' }))
    return () => {
      live = false
    }
    // `load` is a stable module-level function in every caller
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick])

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: '' }))
    setTick((t) => t + 1)
  }, [])

  return { ...state, reload, setData: (data: T | null) => setState((s) => ({ ...s, data })) }
}
