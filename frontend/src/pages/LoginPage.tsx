import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { AuthFrame } from '../components/AuthFrame'
import { apiClient } from '../lib/apiClient'

interface LoginResponse {
  accessToken: string
}

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setLoading(true)

    const formData = new FormData(event.currentTarget)
    const email = String(formData.get('email') ?? '')
    const password = String(formData.get('password') ?? '')

    try {
      const result = await apiClient.post<LoginResponse>('/auth/login', {
        email,
        password,
      })
      if (typeof result?.accessToken !== 'string' || !result.accessToken) {
        throw new Error('The server did not return an access token.')
      }
      signIn(result.accessToken)
      navigate('/', { replace: true })
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'We could not sign you in. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthFrame>
      <div className="mb-8">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.21em] text-[#b35539]">
          Welcome back
        </p>
        <h2 className="font-serif text-[2.65rem] font-medium leading-[1.08] tracking-[-0.045em] text-[#173b35] sm:text-5xl">
          The good stuff awaits.
        </h2>
        <p className="mt-4 text-[0.95rem] leading-6 text-[#747e76]">
          Sign in to pick up right where the anticipation left off.
        </p>
      </div>

      <form className="space-y-5" onSubmit={handleSubmit}>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[#344b42]">
            Email address
          </span>
          <input
            autoComplete="email"
            className="focus-ring w-full rounded-xl border border-[#dfe2d9] bg-white px-4 py-3.5 text-[0.95rem] text-[#173b35] placeholder:text-[#a5ada5] transition focus:border-[#688174]"
            name="email"
            placeholder="you@example.com"
            required
            type="email"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[#344b42]">
            Password
          </span>
          <input
            autoComplete="current-password"
            className="focus-ring w-full rounded-xl border border-[#dfe2d9] bg-white px-4 py-3.5 text-[0.95rem] text-[#173b35] placeholder:text-[#a5ada5] transition focus:border-[#688174]"
            minLength={8}
            name="password"
            placeholder="At least 8 characters"
            required
            type="password"
          />
        </label>

        {errorMessage && (
          <p
            className="rounded-xl border border-[#efd1c8] bg-[#fff4f0] px-4 py-3 text-sm leading-5 text-[#9c3e2d]"
            role="alert"
          >
            {errorMessage}
          </p>
        )}

        <button
          className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-[#b85135] px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(157,65,41,0.18)] transition hover:bg-[#a7462d] disabled:cursor-wait disabled:opacity-70"
          disabled={loading}
          type="submit"
        >
          {loading ? 'Signing in...' : 'Sign in'}
          {!loading && (
            <svg
              aria-hidden="true"
              className="size-4"
              fill="none"
              viewBox="0 0 20 20"
            >
              <path
                d="M4 10h11m-4-4 4 4-4 4"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.7"
              />
            </svg>
          )}
        </button>
        {loading && (
          <span className="sr-only" role="status">
            Signing in
          </span>
        )}
      </form>

      <p className="mt-7 text-center text-sm text-[#747e76]">
        New to Encore?{' '}
        <Link
          className="focus-ring rounded font-bold text-[#a54831] underline decoration-[#d9a28d] underline-offset-4 hover:text-[#783824]"
          to="/register"
        >
          Create an account
        </Link>
      </p>
    </AuthFrame>
  )
}
