import { useState, useEffect } from 'react'

/** 通用异步数据 hook：把统一信封拆成 { loading, data, error } */
export function useApi(fetcher, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null })

  useEffect(() => {
    let cancelled = false
    setState({ loading: true, data: null, error: null })

    Promise.resolve(fetcher())
      .then((res) => {
        if (cancelled) return
        if (res.error) setState({ loading: false, data: null, error: res.error })
        else setState({ loading: false, data: res.data, error: null })
      })
      .catch((e) => {
        if (!cancelled) setState({ loading: false, data: null, error: { message: e.message } })
      })

    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}

export function Loading({ text = '加载中…' }) {
  return <div className="loading"><span className="spinner spinner-dark" />{text}</div>
}
