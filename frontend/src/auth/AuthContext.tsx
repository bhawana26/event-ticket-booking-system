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
  const role = useMemo(() => readTokenRole(accessToken), [accessToken])

  const signIn = useCallback((token: string) => {
    storeAccessToken(token)
    setAccessToken(token)
  }, [])

  const signOut = useCallback(() => {
    clearAccessToken()
    setAccessToken(null)
  }, [])

  const value = useMemo(
    () => ({ accessToken, role, signIn, signOut }),
    [accessToken, role, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function readTokenRole(
  token: string | null,
): 'USER' | 'ADMIN' | null {
  const payloadSegment = token?.split('.')[1]
  if (!payloadSegment) {
    return null
  }

  const base64Payload = payloadSegment
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(payloadSegment.length + ((4 - (payloadSegment.length % 4)) % 4), '=')

  try {
    const payload: unknown = JSON.parse(window.atob(base64Payload))
    if (typeof payload !== 'object' || payload === null || !('role' in payload)) {
      return null
    }

    return payload.role === 'USER' || payload.role === 'ADMIN'
      ? payload.role
      : null
  } catch (error: unknown) {
    if (error instanceof DOMException || error instanceof SyntaxError) {
      return null
    }
    throw error
  }
}
