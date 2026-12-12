import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { AuthContext } from './auth-context'
import {
  clearAccessToken,
  readAccessToken,
  storeAccessToken,
} from './tokenStorage'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState(readAccessToken)

  const signIn = useCallback((token: string) => {
    storeAccessToken(token)
    setAccessToken(token)
  }, [])

  const signOut = useCallback(() => {
    clearAccessToken()
    setAccessToken(null)
  }, [])

  const value = useMemo(
    () => ({ accessToken, signIn, signOut }),
    [accessToken, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
