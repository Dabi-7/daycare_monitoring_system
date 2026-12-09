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

  const refreshMe = useCallback(async () => {
    const current = loadSession()
    if (!current?.token) return null
    try {
      const freshUser = await api.me()
      const next = { token: current.token, user: freshUser }
      saveSession(next)
      setSession(next)
      return freshUser
    } catch {
      return null
    }
  }, [])

  useEffect(() => {
    onUnauthorized(() => setSession(null))
    return () => onUnauthorized(null)
  }, [])

  useEffect(() => {
    if (session?.token) refreshMe()
  }, [session?.token, refreshMe])

  const value = useMemo(() => {
    const user = session?.user || null
    const role = user?.role || null
    const isSuperAdmin = role === 'super_admin'
    const isAdmin = role === 'admin' || isSuperAdmin
    const permissions = Array.isArray(user?.permissions) ? user.permissions : []
    const hasPermission = (code) => isSuperAdmin || permissions.includes(code)
    return { user, role, isSuperAdmin, isAdmin, permissions, hasPermission, login, logout, refreshMe }
  }, [session, login, logout, refreshMe])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
