import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import type { EventView } from '../events/types'
import { ApiError, apiClient } from '../lib/apiClient'
import { formatInr } from '../lib/currency'
import { isoToIstDateTime, istDateTimeToIso } from '../lib/istDateTime'

interface EventFormValues {
  code: string
  name: string
  venue: string
  category: string
  ticketPrice: string
  availableSeats: string
  startsAt: string
}

type EventAction =
  | { kind: 'add-seats'; event: EventView }
  | { kind: 'delete'; event: EventView }
  | null

const emptyEventForm: EventFormValues = {
  code: '',
  name: '',
  venue: '',
  category: '',
  ticketPrice: '',
  availableSeats: '',
  startsAt: '',
}

function toFormValues(event: EventView): EventFormValues {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    ticketPrice: String(event.ticketPrice),
    availableSeats: String(event.availableSeats),
    startsAt: isoToIstDateTime(event.startsAt),
  }
}

function validateEventForm(values: EventFormValues): string {
  if (
    !values.code.trim() ||
    !values.name.trim() ||
    !values.venue.trim() ||
    !values.category.trim()
  ) {
    return 'Enter an event code, name, venue, and category.'
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(values.ticketPrice.trim())) {
    return 'Ticket price must be zero or more, with no more than two decimal places.'
  }

  const ticketPrice = Number(values.ticketPrice)
  if (!Number.isFinite(ticketPrice) || ticketPrice < 0) {
    return 'Ticket price must be zero or more.'
  }

  if (!/^\d+$/.test(values.availableSeats.trim())) {
    return 'Available seats must be a whole number of zero or more.'
  }

  if (!istDateTimeToIso(values.startsAt)) {
    return 'Enter a valid event date and time in IST.'
  }

  return ''
}

function formatRequestError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const status =
      error.status === 409 ? 'Conflict (409)' : `HTTP ${error.status}`
    return `${status}: ${error.message}`
  }
  return error instanceof Error ? error.message : fallback
}

function formatEventDate(value: string): string {
  return `${new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value))} IST`
}

function AdminEventsDashboard() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [events, setEvents] = useState<EventView[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [form, setForm] = useState<EventFormValues>(emptyEventForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [action, setAction] = useState<EventAction>(null)
  const [seatCount, setSeatCount] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionPending, setActionPending] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    apiClient
      .get<EventView[]>('/events/search', { signal: controller.signal })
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
        setListError(
          formatRequestError(error, 'Events could not be loaded.'),
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [navigate, reloadKey, signOut])

  function refreshEvents() {
    setLoading(true)
    setListError('')
    setReloadKey((key) => key + 1)
  }

  function updateForm(key: keyof EventFormValues, value: string) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function resetForm() {
    setForm({ ...emptyEventForm })
    setEditingId(null)
    setFormError('')
  }

  function editEvent(event: EventView) {
    setEditingId(event.id)
    setForm(toFormValues(event))
    setFormError('')
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const validationError = validateEventForm(form)
    if (validationError) {
      setFormError(validationError)
      return
    }

    const startsAt = istDateTimeToIso(form.startsAt)
    if (!startsAt) {
      setFormError('Enter a valid event date and time in IST.')
      return
    }

    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      ticketPrice: Number(form.ticketPrice),
      availableSeats: Number(form.availableSeats),
      startsAt,
    }

    setSaving(true)
    setFormError('')
    try {
      if (editingId) {
        await apiClient.request<EventView>(`/events/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiClient.post<EventView>('/events', payload)
      }
      resetForm()
      refreshEvents()
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        signOut()
        navigate('/login', { replace: true })
        return
      }
      setFormError(
        formatRequestError(error, 'The event could not be saved.'),
      )
    } finally {
      setSaving(false)
    }
  }

  function openAddSeats(event: EventView) {
    setSeatCount('')
    setActionError('')
    setAction({ kind: 'add-seats', event })
  }

  function closeAction() {
    if (actionPending) {
      return
    }
    setAction(null)
    setActionError('')
  }

  async function confirmAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!action || actionPending) {
      return
    }

    if (
      action.kind === 'add-seats' &&
      (!/^[1-9]\d*$/.test(seatCount.trim()) ||
        !Number.isSafeInteger(Number(seatCount)))
    ) {
      setActionError('Seats to add must be a positive whole number.')
      return
    }

    setActionPending(true)
    setActionError('')
    try {
      if (action.kind === 'delete') {
        await apiClient.request<void>(`/events/${action.event.id}`, {
          method: 'DELETE',
        })
      } else {
        await apiClient.post<EventView>(
          `/events/${action.event.id}/add-seats`,
          { seats: Number(seatCount) },
        )
      }
      setAction(null)
      refreshEvents()
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        signOut()
        navigate('/login', { replace: true })
        return
      }
      setActionError(
        formatRequestError(
          error,
          action.kind === 'delete'
            ? 'The event could not be deleted.'
            : 'Seats could not be added.',
        ),
      )
    } finally {
      setActionPending(false)
    }
  }

  return (
    <div className="space-y-8 sm:space-y-10">
      <section>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#b35539]">
          Admin workspace
        </p>
        <h1 className="font-serif text-4xl font-medium leading-[1.07] tracking-[-0.05em] text-[#173b35] sm:text-5xl">
          Manage events.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-[#68766d] sm:text-base">
          Create events, keep details current, and manage available seats.
          Times are entered and displayed in IST.
        </p>
      </section>

      <section
        aria-labelledby="event-form-heading"
        className="rounded-[1.5rem] border border-[#e5e0d6] bg-[#fffdf8] p-5 shadow-[0_8px_25px_rgba(37,54,43,0.04)] sm:p-7"
      >
        <div className="mb-6">
          <h2
            className="font-serif text-2xl font-medium tracking-[-0.03em] text-[#173b35]"
            id="event-form-heading"
          >
            {editingId ? 'Edit event' : 'Create an event'}
          </h2>
          <p className="mt-1 text-xs text-[#7b867d]">
            Event details follow the backend event fields.
          </p>
        </div>

        <form className="space-y-5" noValidate onSubmit={saveEvent}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Event code
              </span>
              <input
                autoComplete="off"
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                onChange={(inputEvent) =>
                  updateForm('code', inputEvent.target.value)
                }
                required
                value={form.code}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Event name
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                onChange={(inputEvent) =>
                  updateForm('name', inputEvent.target.value)
                }
                required
                value={form.name}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Venue
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                onChange={(inputEvent) =>
                  updateForm('venue', inputEvent.target.value)
                }
                required
                value={form.venue}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Category
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                onChange={(inputEvent) =>
                  updateForm('category', inputEvent.target.value)
                }
                required
                value={form.category}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Ticket price (₹)
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                min="0"
                onChange={(inputEvent) =>
                  updateForm('ticketPrice', inputEvent.target.value)
                }
                required
                step="0.01"
                type="number"
                value={form.ticketPrice}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                Available seats
              </span>
              <input
                className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                min="0"
                onChange={(inputEvent) =>
                  updateForm('availableSeats', inputEvent.target.value)
                }
                required
                step="1"
                type="number"
                value={form.availableSeats}
              />
            </label>
            <div className="block sm:col-span-2 lg:col-span-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#52645a]">
                  Event date and time (IST)
                </span>
                <input
                  className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385] sm:max-w-sm"
                  onChange={(inputEvent) =>
                    updateForm('startsAt', inputEvent.target.value)
                  }
                  required
                  type="datetime-local"
                  value={form.startsAt}
                />
              </label>
              <span className="mt-1.5 block text-xs text-[#7b867d]">
                Saved and shown as India Standard Time (UTC+05:30).
              </span>
            </div>
          </div>

          {formError && (
            <p
              className="rounded-xl border border-[#efd1c8] bg-[#fff3ee] px-4 py-3 text-sm text-[#873e2e]"
              role="alert"
            >
              {formError}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-[#eee9df] pt-4 sm:flex-row sm:justify-end">
            {editingId && (
              <button
                className="focus-ring rounded-xl border border-[#d9ded6] px-4 py-3 text-sm font-semibold text-[#29443c] transition hover:border-[#c55c3d]"
                onClick={resetForm}
                type="button"
              >
                Cancel edit
              </button>
            )}
            <button
              className="focus-ring rounded-xl bg-[#173b35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245247] disabled:cursor-wait disabled:opacity-60"
              disabled={saving}
              type="submit"
            >
              {saving
                ? 'Saving...'
                : editingId
                  ? 'Save changes'
                  : 'Create event'}
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="managed-events-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#b35539]">
              Event inventory
            </p>
            <h2
              className="font-serif text-3xl font-medium tracking-[-0.04em] text-[#173b35]"
              id="managed-events-heading"
            >
              All events
            </h2>
          </div>
          {!loading && !listError && (
            <p className="text-sm font-medium text-[#758178]">
              {events.length} {events.length === 1 ? 'event' : 'events'}
            </p>
          )}
        </div>

        {listError && (
          <section
            className="rounded-[1.5rem] border border-[#efd1c8] bg-[#fff8f4] px-6 py-6 text-sm text-[#873e2e]"
            role="alert"
          >
            <p>{listError}</p>
            <button
              className="focus-ring mt-4 rounded-lg bg-[#b85135] px-4 py-2.5 text-sm font-bold text-white"
              onClick={refreshEvents}
              type="button"
            >
              Try again
            </button>
          </section>
        )}

        {loading ? (
          <p className="py-8 text-sm font-medium text-[#68766d]" role="status">
            Loading events...
          </p>
        ) : !listError && events.length === 0 ? (
          <section className="rounded-[1.5rem] border border-dashed border-[#d6d8ce] bg-[#f7f5ef] px-6 py-10 text-center">
            <h3 className="font-serif text-2xl font-medium text-[#173b35]">
              No events to manage.
            </h3>
            <p className="mt-2 text-sm text-[#758178]">
              Create an event above to add it to the schedule.
            </p>
          </section>
        ) : !listError ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {events.map((event) => (
              <article
                className="rounded-[1.4rem] border border-[#e7e2d9] bg-[#fffdf8] p-5 shadow-[0_8px_24px_rgba(37,54,43,0.045)] sm:p-6"
                key={event.id}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b35539]">
                      {event.category} · {event.code}
                    </p>
                    <h3 className="mt-2 font-serif text-2xl font-medium tracking-[-0.035em] text-[#173b35]">
                      {event.name}
                    </h3>
                    <p className="mt-2 text-sm text-[#68766d]">
                      {event.venue}
                    </p>
                  </div>
                  <span className="w-fit rounded-full bg-[#e8ede5] px-3 py-1.5 text-xs font-bold text-[#355947]">
                    {event.availableSeats} seats
                  </span>
                </div>
                <div className="mt-5 grid gap-2 border-t border-[#eee9df] pt-4 text-sm sm:grid-cols-2">
                  <p className="font-semibold text-[#29443c]">
                    {formatInr(event.ticketPrice)} per ticket
                  </p>
                  <p className="text-[#68766d] sm:text-right">
                    {formatEventDate(event.startsAt)}
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-[#eee9df] pt-4">
                  <button
                    className="focus-ring rounded-lg border border-[#cbd4ca] px-3 py-2 text-xs font-bold text-[#29443c] transition hover:bg-[#f3f6f0]"
                    onClick={() => editEvent(event)}
                    type="button"
                  >
                    Edit
                  </button>
                  <button
                    className="focus-ring rounded-lg border border-[#cbd4ca] px-3 py-2 text-xs font-bold text-[#29443c] transition hover:bg-[#f3f6f0]"
                    onClick={() => openAddSeats(event)}
                    type="button"
                  >
                    Add seats
                  </button>
                  <button
                    className="focus-ring rounded-lg border border-[#d9a89a] px-3 py-2 text-xs font-bold text-[#9c4a34] transition hover:bg-[#fff3ee]"
                    onClick={() => {
                      setActionError('')
                      setAction({ kind: 'delete', event })
                    }}
                    type="button"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>

      {action && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#173b35]/55 p-4">
          <section
            aria-labelledby="event-action-heading"
            aria-modal="true"
            className="w-full max-w-md rounded-[1.5rem] border border-[#e7e2d9] bg-[#fffdf8] p-6 shadow-2xl sm:p-8"
            role="dialog"
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b35539]">
              {action.kind === 'delete' ? 'Confirm deletion' : 'Seat inventory'}
            </p>
            <h2
              className="mt-2 font-serif text-3xl font-medium tracking-[-0.04em] text-[#173b35]"
              id="event-action-heading"
            >
              {action.kind === 'delete' ? 'Delete this event?' : 'Add seats'}
            </h2>
            <p className="mt-2 text-sm text-[#68766d]">
              {action.kind === 'delete'
                ? `Delete “${action.event.name}”? This cannot be undone.`
                : `Add seats to “${action.event.name}”.`}
            </p>

            <form className="mt-6 space-y-5" noValidate onSubmit={confirmAction}>
              {action.kind === 'add-seats' && (
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-[#52645a]">
                    Seats to add
                  </span>
                  <input
                    autoFocus
                    className="focus-ring w-full rounded-xl border border-[#e1e3db] bg-white px-3.5 py-3 text-sm text-[#173b35] focus:border-[#809385]"
                    min="1"
                    onChange={(inputEvent) =>
                      setSeatCount(inputEvent.target.value)
                    }
                    required
                    step="1"
                    type="number"
                    value={seatCount}
                  />
                </label>
              )}

              {actionError && (
                <p
                  className="rounded-xl border border-[#efd1c8] bg-[#fff3ee] px-4 py-3 text-sm text-[#873e2e]"
                  role="alert"
                >
                  {actionError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  className="focus-ring rounded-xl border border-[#d9ded6] px-4 py-3 text-sm font-semibold text-[#29443c] transition hover:border-[#c55c3d] disabled:opacity-60"
                  disabled={actionPending}
                  onClick={closeAction}
                  type="button"
                >
                  Keep event
                </button>
                <button
                  className={`focus-ring rounded-xl px-5 py-3 text-sm font-bold text-white transition disabled:cursor-wait disabled:opacity-60 ${
                    action.kind === 'delete'
                      ? 'bg-[#9c4a34] hover:bg-[#803a29]'
                      : 'bg-[#173b35] hover:bg-[#245247]'
                  }`}
                  disabled={actionPending}
                  type="submit"
                >
                  {actionPending
                    ? 'Working...'
                    : action.kind === 'delete'
                      ? 'Confirm delete'
                      : 'Add seats'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

export function AdminEventsPage() {
  const { role } = useAuth()
  return role === 'ADMIN' ? (
    <AdminEventsDashboard />
  ) : (
    <Navigate replace to="/" />
  )
}
