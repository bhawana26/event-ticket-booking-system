import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import type { BookingView } from '../bookings/types'
import { ApiError, apiClient } from '../lib/apiClient'
import { formatInr } from '../lib/currency'

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Your bookings could not be loaded. Please try again.'
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value))
}

function BookingCard({
  booking,
  cancelling,
  now,
  onCancel,
}: {
  booking: BookingView
  cancelling: boolean
  now: number
  onCancel: (booking: BookingView) => void
}) {
  const canCancel =
    booking.status === 'CONFIRMED' &&
    new Date(booking.event.startsAt).getTime() > now

  return (
    <article className="rounded-[1.4rem] border border-[#e7e2d9] bg-[#fffdf8] p-5 shadow-[0_8px_24px_rgba(37,54,43,0.045)] sm:p-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b35539]">
            {booking.event.category}
          </p>
          <h2 className="mt-2 font-serif text-2xl font-medium tracking-[-0.035em] text-[#173b35] sm:text-3xl">
            {booking.event.name}
          </h2>
          <p className="mt-2 text-sm text-[#68766d]">
            {booking.event.venue} · {formatDate(booking.event.startsAt)}
          </p>
        </div>
        <span
          className={`w-fit shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
            booking.status === 'CONFIRMED'
              ? 'bg-[#e8ede5] text-[#355947]'
              : 'bg-[#f1e8e4] text-[#79554b]'
          }`}
        >
          {booking.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
        </span>
      </div>

      <div className="mt-6 grid gap-4 border-t border-[#eee9df] pt-5 sm:grid-cols-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b948b]">
            Tickets
          </p>
          <p className="mt-1 text-sm font-semibold text-[#29443c]">
            {booking.ticketCount}{' '}
            {booking.ticketCount === 1 ? 'ticket' : 'tickets'}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b948b]">
            Total paid
          </p>
          <p className="mt-1 text-sm font-semibold text-[#29443c]">
            {formatInr(Number(booking.totalPrice))}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b948b]">
            Booked on
          </p>
          <p className="mt-1 text-sm font-semibold text-[#29443c]">
            {formatDate(booking.bookedAt)}
          </p>
        </div>
      </div>

      {canCancel && (
        <div className="mt-5 flex justify-end border-t border-[#eee9df] pt-4">
          <button
            className="focus-ring rounded-xl border border-[#d9a89a] px-4 py-2.5 text-sm font-bold text-[#9c4a34] transition hover:bg-[#fff3ee] disabled:cursor-wait disabled:opacity-60"
            disabled={cancelling}
            onClick={() => onCancel(booking)}
            type="button"
          >
            {cancelling ? 'Cancelling...' : 'Cancel booking'}
          </button>
        </div>
      )}
    </article>
  )
}

export function MyBookingsPage() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [bookings, setBookings] = useState<BookingView[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [cancellingId, setCancellingId] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const controller = new AbortController()

    apiClient
      .get<BookingView[]>('/bookings/me', { signal: controller.signal })
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error('The server returned an invalid bookings response.')
        }
        setBookings(result)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        if (error instanceof ApiError && error.status === 401) {
          signOut()
          navigate('/login', { replace: true })
          return
        }
        setErrorMessage(getErrorMessage(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [navigate, reloadKey, signOut])

  useEffect(() => {
    const nextStart = bookings
      .filter((booking) => booking.status === 'CONFIRMED')
      .map((booking) => new Date(booking.event.startsAt).getTime())
      .filter((startsAt) => startsAt > now)
      .sort((left, right) => left - right)[0]
    if (nextStart === undefined) {
      return
    }

    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(2_147_483_647, Math.max(0, nextStart - Date.now())),
    )
    return () => window.clearTimeout(timer)
  }, [bookings, now])

  function reloadBookings() {
    setLoading(true)
    setErrorMessage('')
    setReloadKey((key) => key + 1)
  }

  async function cancelBooking(booking: BookingView) {
    setCancellingId(booking.id)
    setErrorMessage('')
    try {
      await apiClient.post<BookingView>(
        `/bookings/${booking.id}/cancel`,
        {},
      )
      reloadBookings()
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        signOut()
        navigate('/login', { replace: true })
        return
      }
      setErrorMessage(getErrorMessage(error))
    } finally {
      setCancellingId('')
    }
  }

  return (
    <div className="space-y-8 sm:space-y-10">
      <section>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#b35539]">
          Your plans
        </p>
        <h1 className="font-serif text-4xl font-medium leading-[1.07] tracking-[-0.05em] text-[#173b35] sm:text-5xl">
          My bookings.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-[#68766d] sm:text-base">
          All your upcoming nights and past memories, in one place.
        </p>
      </section>

      {errorMessage && (
        <section
          className="rounded-[1.5rem] border border-[#efd1c8] bg-[#fff8f4] px-6 py-5 text-sm text-[#873e2e]"
          role="alert"
        >
          <p className="font-semibold">We couldn’t complete that request.</p>
          <p className="mt-1">{errorMessage}</p>
          {!loading && (
            <button
              className="focus-ring mt-4 rounded-lg bg-[#b85135] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#a7462d]"
              onClick={reloadBookings}
              type="button"
            >
              Reload bookings
            </button>
          )}
        </section>
      )}

      {loading ? (
        <p className="py-8 text-sm font-medium text-[#68766d]" role="status">
          Loading your bookings...
        </p>
      ) : errorMessage && bookings.length === 0 ? null : bookings.length === 0 ? (
        <section className="rounded-[1.5rem] border border-dashed border-[#d6d8ce] bg-[#f7f5ef] px-6 py-12 text-center sm:py-16">
          <h2 className="font-serif text-2xl font-medium text-[#173b35]">
            Nothing booked yet.
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#758178]">
            Find an event that feels like you and it’ll show up here.
          </p>
        </section>
      ) : (
        <section
          aria-label="Your bookings"
          className="grid gap-5 lg:grid-cols-2"
        >
          {bookings.map((booking) => (
            <BookingCard
              booking={booking}
              cancelling={cancellingId === booking.id}
              key={booking.id}
              now={now}
              onCancel={cancelBooking}
            />
          ))}
        </section>
      )}
    </div>
  )
}
