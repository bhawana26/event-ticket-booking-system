import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Brand } from './Brand'

export function ProtectedLayout() {
  const { accessToken, role, signOut } = useAuth()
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
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Brand />
          <nav aria-label="Main navigation" className="flex items-center gap-1 sm:gap-3">
            <NavLink
              className={({ isActive }) =>
                `focus-ring rounded-full px-3 py-2 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[#e8ede5] text-[#173b35]'
                    : 'text-[#68766d] hover:bg-[#f3f0e8] hover:text-[#173b35]'
                }`
              }
              end
              to="/"
            >
              Events
            </NavLink>
            <NavLink
              className={({ isActive }) =>
                `focus-ring rounded-full px-3 py-2 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[#e8ede5] text-[#173b35]'
                    : 'text-[#68766d] hover:bg-[#f3f0e8] hover:text-[#173b35]'
                }`
              }
              to="/bookings"
            >
              My bookings
            </NavLink>
            {role === 'ADMIN' && (
              <NavLink
                className={({ isActive }) =>
                  `focus-ring rounded-full px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#e8ede5] text-[#173b35]'
                      : 'text-[#68766d] hover:bg-[#f3f0e8] hover:text-[#173b35]'
                  }`
                }
                to="/admin"
              >
                Admin
              </NavLink>
            )}
          </nav>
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
