import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Run an async function and track its state.
 *
 * The task is kept in a ref and re-run only when `deps` change (call sites pass
 * the values the task closes over). Pass `null` as the task to stay idle.
 *
 * @template T
 * @param {(() => Promise<T>) | null} task
 * @param {unknown[]} deps
 * @returns {{ data: T|null, error: Error|null, loading: boolean, reload: () => void }}
 */
export function useAsync(task, deps = []) {
  const taskRef = useRef(task)
  const [state, setState] = useState({ data: null, error: null, loading: task !== null })
  const [tick, setTick] = useState(0)
  const mounted = useRef(true)

  // Keep the latest task available to the effect without making it a dep.
  useEffect(() => {
    taskRef.current = task
  })

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    const run = taskRef.current
    if (!run) {
      setState({ data: null, error: null, loading: false })
      return undefined
    }
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    run().then(
      (data) => {
        if (!cancelled && mounted.current) setState({ data, error: null, loading: false })
      },
      (error) => {
        if (!cancelled && mounted.current) setState((s) => ({ ...s, error, loading: false }))
      },
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { ...state, reload }
}
