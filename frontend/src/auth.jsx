import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { AUTH_EXPIRED_EVENT, api, getToken } from './api/client'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

function readStoredUser() {
  try {
    if (!getToken()) return null
    return JSON.parse(localStorage.getItem('user'))
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)
  const [sessionNotice, setSessionNotice] = useState('')

  useEffect(() => {
    function onExpired(e) {
      setUser(null)
      setSessionNotice(
        e?.detail || 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
      )
    }

    function onStorage(e) {
      if (e.key === 'token' || e.key === 'user') {
        setUser(readStoredUser())
      }
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const clearSessionNotice = useCallback(() => setSessionNotice(''), [])

  async function login(email, password) {
    const r = await api.login(email, password)
    localStorage.setItem('token', r.access_token)
    localStorage.setItem('user', JSON.stringify(r.user))
    setUser(r.user)
    setSessionNotice('')
    return r.user
  }

  function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    setSessionNotice('')
  }

  return (
    <Ctx.Provider value={{ user, login, logout, sessionNotice, clearSessionNotice }}>
      {children}
    </Ctx.Provider>
  )
}
