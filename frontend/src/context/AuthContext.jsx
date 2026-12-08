import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, loadSession, onUnauthorized, saveSession } from '../services/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession)

  const logout = useCallback(() => {
    saveSession(null)
    setSession(null)
  }, [])

  const login = useCallback(async (username, password) => {
    const data = await api.login(username, password)
    const next = { token: data.access_token, user: data.user }
    saveSession(next)
    setSession(next)
    return data.user
  }, [])

  useEffect(() => {
    onUnauthorized(() => setSession(null))
    return () => onUnauthorized(null)
  }, [])

  const value = useMemo(
    () => ({ user: session?.user || null, isAdmin: session?.user?.role === 'admin', login, logout }),
    [session, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
