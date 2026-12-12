import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import type { BookingView } from '../bookings/types'
import { ApiError, apiClient } from '../lib/apiClient'
import { formatInr, multiplyPrice } from '../lib/currency'
import { EventCard } from '../events/EventCard'
import type { EventView } from '../events/types'

interface EventFilters {
  name: string
  venue: string
  category: string
  startDate: string
  endDate: string
  minPrice: string
  maxPrice: string
}

const emptyFilters: EventFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
}

function getEventsPath(filters: EventFilters): string {
  if (!hasActiveFilters(filters)) {
    return '/events'
  }

  const params = new URLSearchParams()
  const textFilters = ['name', 'venue', 'category'] as const

  for (const key of textFilters) {
    const value = filters[key].trim()
    if (value) {
      params.set(key, value)
    }
  }

  const requestedStart = filters.startDate
    ? new Date(`${filters.startDate}T00:00:00.000Z`).getTime()
    : 0
  params.set(
    'startDate',
    new Date(Math.max(Date.now(), requestedStart)).toISOString(),
  )
  if (filters.endDate) {
    params.set('endDate', `${filters.endDate}T23:59:59.999Z`)
  }
  if (filters.minPrice) {
    params.set('minPrice', filters.minPrice)
  }
  if (filters.maxPrice) {
    params.set('maxPrice', filters.maxPrice)
  }

  const query = params.toString()
  return query ? `/events/search?${query}` : '/events'
}

function hasActiveFilters(filters: EventFilters): boolean {
  return Object.values(filters).some((value) => value !== '')
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Events could not be loaded. Please try again.'
}

function EventCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-[1.4rem] border border-[#e7e2d9] bg-[#fffdf8]"
    >
      <div className="h-36 animate-pulse bg-[#e8e4da]" />
      <div className="space-y-4 p-6">
        <div className="h-3 w-2/5 animate-pulse rounded bg-[#ece8df]" />
        <div className="h-7 w-4/5 animate-pulse rounded bg-[#ece8df]" />
        <div className="h-4 w-3/5 animate-pulse rounded bg-[#ece8df]" />
        <div className="h-10 animate-pulse rounded bg-[#ece8df]" />
      </div>
    </div>
  )
}

export function EventsPage() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [draftFilters, setDraftFilters] = useState<EventFilters>(emptyFilters)
  const [appliedFilters, setAppliedFilters] =
    useState<EventFilters>(emptyFilters)
  const [events, setEvents] = useState<EventView[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [eventToBook, setEventToBook] = useState<EventView | null>(null)
  const [ticketCount, setTicketCount] = useState(1)
  const [booking, setBooking] = useState(false)
  const [bookingError, setBookingError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    apiClient
      .get<EventView[]>(getEventsPath(appliedFilters), {
        signal: controller.signal,
      })
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error('The server returned an invalid events response.')
        }
        setEvents(result)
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
  }, [appliedFilters, navigate, reloadKey, signOut])

  function updateFilter(key: keyof EventFilters, value: string) {
    setDraftFilters((current) => ({ ...current, [key]: value }))
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setErrorMessage('')
    setAppliedFilters({ ...draftFilters })
  }

  function clearFilters() {
    setLoading(true)
    setErrorMessage('')
    setDraftFilters({ ...emptyFilters })
    setAppliedFilters({ ...emptyFilters })
    setReloadKey((key) => key + 1)
  }

  function retryLoading() {
    setLoading(true)
    setErrorMessage('')
    setReloadKey((key) => key + 1)
  }

  function openBooking(event: EventView) {
    setEventToBook(event)
    setTicketCount(1)
    setBookingError('')
  }

  function closeBooking() {
    if (booking) {
      return
    }
    setEventToBook(null)
    setBookingError('')
  }

  async function confirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      !eventToBook ||
      booking ||
      !Number.isInteger(ticketCount) ||
      ticketCount < 1 ||
      ticketCount > eventToBook.availableSeats ||
      new Date(eventToBook.startsAt).getTime() <= Date.now()
    ) {
      return
    }

    setBooking(true)
    setBookingError('')
    try {
      await apiClient.post<BookingView>(`/events/${eventToBook.id}/book`, {
        tickets: ticketCount,
      })
      setEventToBook(null)
      setLoading(true)
      setErrorMessage('')
      setReloadKey((key) => key + 1)
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        signOut()
        navigate('/login', { replace: true })
        return
      }
      setBookingError(getErrorMessage(error))
    } finally {
      setBooking(false)
    }
  }

  const filtered = hasActiveFilters(appliedFilters)
  const totalPrice = eventToBook
    ? formatInr(multiplyPrice(eventToBook.ticketPrice, ticketCount))
    : ''

  return (
    <div className="space-y-8 sm:space-y-10">
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#b35539]">
            The next good thing
          </p>
          <h1 className="font-serif text-4xl font-medium leading-[1.07] tracking-[-0.05em] text-[#173b35] sm:text-5xl lg:text-6xl">
            Find a night to remember.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-[#68766d] sm:text-base">
            Browse what’s coming up and find something that feels like you.
          </p>
        </div>
        {!loading && !errorMessage && (
          <p className="shrink-0 text-sm font-medium text-[#758178]">
            {events.length} {events.length === 1 ? 'event' : 'events'}
            {filtered ? ' found' : ' coming up'}
          </p>
        )}
      </section>

      <section
        aria-labelledby="event-search-heading"
        className="rounded-[1.5rem] border border-[#e5e0d6] bg-[#fffdf8] p-5 shadow-[0_8px_25px_rgba(37,54,43,0.04)] sm:p-7"
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2
              className="font-serif text-2xl font-medium tracking-[-0.03em] text-[#173b35]"
              id="event-search-heading"
            >
              Shape your search
            </h2>
            <p className="mt-1 text-xs text-[#7b867d]">
              Find a place, a date, or a feeling.
            </p>
          </div>
          <button
            className="focus-ring rounded-lg px-2 py-1.5 text-xs font-bold text-[#9c4a34] underline decoration-[#d9a28d] underline-offset-4 transition hover:text-[#783824]"
            onClick={clearFilters}
            type="button"
          >
            Clear filters
          </button>
        </div>

        <form className="space-y-4" onSubmit={applyFilters}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Name
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] placeholder:text-[#a5ada5] focus:border-[#809385]"
                onChange={(event) => updateFilter('name', event.target.value)}
                placeholder="Try a show or artist"
                value={draftFilters.name}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Venue
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] placeholder:text-[#a5ada5] focus:border-[#809385]"
                onChange={(event) => updateFilter('venue', event.target.value)}
                placeholder="Neighborhood or venue"
                value={draftFilters.venue}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Category
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] placeholder:text-[#a5ada5] focus:border-[#809385]"
                onChange={(event) => updateFilter('category', event.target.value)}
                placeholder="Music, comedy, food..."
                value={draftFilters.category}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                From
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                onChange={(event) =>
                  updateFilter('startDate', event.target.value)
                }
                type="date"
                value={draftFilters.startDate}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Through
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                onChange={(event) => updateFilter('endDate', event.target.value)}
                type="date"
                value={draftFilters.endDate}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                  Min price
                </span>
                <input
                  className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] placeholder:text-[#a5ada5] focus:border-[#809385]"
                  min="0"
                  onChange={(event) =>
                    updateFilter('minPrice', event.target.value)
                  }
                  placeholder="0"
                  step="0.01"
                  type="number"
                  value={draftFilters.minPrice}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                  Max price
                </span>
                <input
                  className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] placeholder:text-[#a5ada5] focus:border-[#809385]"
                  min="0"
                  onChange={(event) =>
                    updateFilter('maxPrice', event.target.value)
                  }
                  placeholder="Any"
                  step="0.01"
                  type="number"
                  value={draftFilters.maxPrice}
                />
              </label>
            </div>
          </div>
          <div className="flex justify-end border-t border-[#eee9df] pt-4">
            <button
              className="focus-ring inline-flex min-w-36 items-center justify-center gap-2 rounded-xl bg-[#173b35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245247] disabled:cursor-wait disabled:opacity-70"
              disabled={loading}
              type="submit"
            >
              {loading ? 'Searching...' : 'Search events'}
              {!loading && (
                <svg
                  aria-hidden="true"
                  className="size-4"
                  fill="none"
                  viewBox="0 0 20 20"
                >
                  <circle
                    cx="8.75"
                    cy="8.75"
                    r="5.75"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="m13 13 4 4"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="1.5"
                  />
                </svg>
              )}
            </button>
          </div>
        </form>
      </section>

      {loading ? (
        <section aria-label="Loading events" className="space-y-4">
          <p className="text-sm font-medium text-[#68766d]" role="status">
            Loading upcoming events...
          </p>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <EventCardSkeleton />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        </section>
      ) : errorMessage ? (
        <section
          className="rounded-[1.5rem] border border-[#efd1c8] bg-[#fff8f4] px-6 py-10 text-center"
          role="alert"
        >
          <p className="font-serif text-2xl font-medium text-[#733f32]">
            We couldn’t bring up the events.
          </p>
          <p className="mt-2 text-sm text-[#8d5c4f]">{errorMessage}</p>
          <button
            className="focus-ring mt-5 rounded-xl bg-[#b85135] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#a7462d]"
            onClick={retryLoading}
            type="button"
          >
            Try again
          </button>
        </section>
      ) : events.length === 0 ? (
        <section className="rounded-[1.5rem] border border-dashed border-[#d6d8ce] bg-[#f7f5ef] px-6 py-12 text-center sm:py-16">
          <span
            aria-hidden="true"
            className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#e8ede5] text-[#537163]"
          >
            <svg className="size-6" fill="none" viewBox="0 0 24 24">
              <path
                d="M4 7.5h16M6.5 4v3.5m11-3.5v3.5M5 5.5h14A1.5 1.5 0 0 1 20.5 7v12A1.5 1.5 0 0 1 19 20.5H5A1.5 1.5 0 0 1 3.5 19V7A1.5 1.5 0 0 1 5 5.5Z"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
              />
            </svg>
          </span>
          <h2 className="mt-4 font-serif text-2xl font-medium text-[#173b35]">
            {filtered
              ? 'No events match those filters.'
              : 'No upcoming events just yet.'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#758178]">
            {filtered
              ? 'Try a wider date range or clear a filter to see more.'
              : 'Check back soon for something worth looking forward to.'}
          </p>
        </section>
      ) : (
        <section aria-label="Upcoming events">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard
                booking={booking && eventToBook?.id === event.id}
                event={event}
                key={event.id}
                onBook={openBooking}
              />
            ))}
          </div>
        </section>
      )}

      {eventToBook && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#173b35]/55 p-4">
          <section
            aria-labelledby="booking-dialog-title"
            aria-modal="true"
            className="w-full max-w-md rounded-[1.5rem] border border-[#e7e2d9] bg-[#fffdf8] p-6 shadow-2xl sm:p-8"
            role="dialog"
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b35539]">
              Reserve your seats
            </p>
            <h2
              className="mt-2 font-serif text-3xl font-medium tracking-[-0.04em] text-[#173b35]"
              id="booking-dialog-title"
            >
              {eventToBook.name}
            </h2>
            <p className="mt-2 text-sm text-[#68766d]">
              {eventToBook.venue} · {formatInr(eventToBook.ticketPrice)} per
              ticket
            </p>

            <form className="mt-6 space-y-5" onSubmit={confirmBooking}>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[#52645a]">
                  Number of tickets
                </span>
                <input
                  autoFocus
                  className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                  max={eventToBook.availableSeats}
                  min="1"
                  onChange={(inputEvent) =>
                    setTicketCount(Number(inputEvent.target.value))
                  }
                  required
                  step="1"
                  type="number"
                  value={ticketCount}
                />
              </label>

              <div className="flex items-center justify-between border-t border-[#eee9df] pt-4">
                <span className="text-sm font-semibold text-[#68766d]">
                  Total price
                </span>
                <span className="text-xl font-bold text-[#173b35]">
                  {totalPrice}
                </span>
              </div>

              {bookingError && (
                <p className="rounded-xl border border-[#efd1c8] bg-[#fff3ee] px-4 py-3 text-sm text-[#873e2e]" role="alert">
                  {bookingError}
                </p>
              )}

              <p className="text-sm text-[#68766d]">
                Confirm booking of {ticketCount} {ticketCount === 1 ? 'ticket' : 'tickets'}?
              </p>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  className="focus-ring rounded-xl border border-[#d9ded6] px-4 py-3 text-sm font-semibold text-[#29443c] transition hover:border-[#c55c3d] disabled:opacity-60"
                  disabled={booking}
                  onClick={closeBooking}
                  type="button"
                >
                  Go back
                </button>
                <button
                  className="focus-ring rounded-xl bg-[#173b35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245247] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={
                    booking ||
                    !Number.isInteger(ticketCount) ||
                    ticketCount < 1 ||
                    ticketCount > eventToBook.availableSeats
                  }
                  type="submit"
                >
                  {booking ? 'Confirming...' : 'Confirm booking'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
