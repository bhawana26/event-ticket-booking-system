import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AuthFrame } from '../components/AuthFrame'
import { apiClient } from '../lib/apiClient'

interface RegisterResponse {
  id: string
  email: string
  role: 'USER' | 'ADMIN'
}

export function RegisterPage() {
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [createdEmail, setCreatedEmail] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setLoading(true)

    const formData = new FormData(event.currentTarget)
    const email = String(formData.get('email') ?? '')
    const password = String(formData.get('password') ?? '')

    try {
      const result = await apiClient.post<RegisterResponse>('/auth/register', {
        email,
        password,
      })
      if (typeof result?.email !== 'string') {
        throw new Error('The server returned an invalid account response.')
      }
      setCreatedEmail(result.email)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'We could not create your account. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthFrame>
      <div className="mb-8">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.21em] text-[#b35539]">
          Find your way in
        </p>
        <h2 className="font-serif text-[2.65rem] font-medium leading-[1.08] tracking-[-0.045em] text-[#173b35] sm:text-5xl">
          Start with a little anticipation.
        </h2>
        <p className="mt-4 text-[0.95rem] leading-6 text-[#747e76]">
          Create an account and keep your next night out close.
        </p>
      </div>

      {createdEmail ? (
        <div
          className="rounded-2xl border border-[#d3e2d5] bg-[#f0f7ef] p-5"
          role="status"
        >
          <p className="font-semibold text-[#28553e]">You're on the list.</p>
          <p className="mt-2 text-sm leading-6 text-[#526c5a]">
            Your account for <strong>{createdEmail}</strong> is ready. Sign in
            to continue.
          </p>
          <Link
            className="focus-ring mt-4 inline-flex rounded font-bold text-[#a54831] underline decoration-[#d9a28d] underline-offset-4"
            to="/login"
          >
            Go to sign in
          </Link>
        </div>
      ) : (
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
              autoComplete="new-password"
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
            className="focus-ring flex w-full items-center justify-center rounded-xl bg-[#b85135] px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(157,65,41,0.18)] transition hover:bg-[#a7462d] disabled:cursor-wait disabled:opacity-70"
            disabled={loading}
            type="submit"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
          {loading && (
            <span className="sr-only" role="status">
              Creating your account
            </span>
          )}
        </form>
      )}

      <p className="mt-7 text-center text-sm text-[#747e76]">
        Already have an account?{' '}
        <Link
          className="focus-ring rounded font-bold text-[#a54831] underline decoration-[#d9a28d] underline-offset-4 hover:text-[#783824]"
          to="/login"
        >
          Sign in
        </Link>
      </p>
    </AuthFrame>
  )
}
