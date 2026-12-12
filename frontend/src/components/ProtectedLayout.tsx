import { Navigate, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Brand } from './Brand'

export function ProtectedLayout() {
  const { accessToken, signOut } = useAuth()
  const navigate = useNavigate()

  if (!accessToken) {
    return <Navigate to="/login" replace />
  }

  function handleSignOut() {
    signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-svh bg-[#f3f0e8]">
      <header className="border-b border-[#e4e0d6] bg-[#fffdf8]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Brand />
          <button
            className="focus-ring rounded-full border border-[#d9ded6] px-4 py-2 text-sm font-semibold text-[#29443c] transition hover:border-[#c55c3d] hover:text-[#a54831]"
            onClick={handleSignOut}
            type="button"
          >
            Log out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <Outlet />
      </main>
    </div>
  )
}
