import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getMe, login as apiLogin, logout as apiLogout } from './api'

const AuthContext = createContext({ user: null, loading: true })

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  const refresh = useCallback(() => {
    return getMe()
      .then((u) => setUser(u))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    const onExpired = () => {
      setNotice('Tu sesión expiró. Inicia sesión de nuevo para continuar.')
      setUser(null)
      setLoading(false)
    }
    window.addEventListener('uax:session-expired', onExpired)
    return () => window.removeEventListener('uax:session-expired', onExpired)
  }, [])

  const can = useCallback(
    (cap) => Boolean(user && user.capabilities && user.capabilities.includes(cap)),
    [user]
  )

  const login = useCallback(
    async (username, password, options = {}) => {
      await apiLogin(username, password)
      setNotice('')
      await options.beforeRefresh?.()
      await refresh()
    },
    [refresh]
  )

  const logout = useCallback(async () => {
    try {
      await apiLogout()
    } finally {
      setUser(null)
      setNotice('')
    }
  }, [])

  const value = useMemo(
    () => ({ user, loading, notice, can, login, logout, refresh }),
    [user, loading, notice, can, login, logout, refresh]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
