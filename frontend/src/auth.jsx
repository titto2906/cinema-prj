import { createContext, useContext, useState } from 'react'
import { api } from './api/client'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')) } catch { return null }
  })

  async function login(email, password) {
    const r = await api.login(email, password)
    localStorage.setItem('token', r.access_token)
    localStorage.setItem('user', JSON.stringify(r.user))
    setUser(r.user)
    return r.user
  }
  function logout() {
    localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null)
  }
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>
}
