import { createContext } from 'react'

export interface AuthContextValue {
  accessToken: string | null
  role: 'USER' | 'ADMIN' | null
  signIn: (token: string) => void
  signOut: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
