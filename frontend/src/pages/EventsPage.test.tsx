import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { ProtectedLayout } from '../components/ProtectedLayout'
import type { EventView } from '../events/types'
import { LoginPage } from './LoginPage'
import { EventsPage } from './EventsPage'

const event: EventView = {
  id: 'event-1',
  code: 'EVT-101',
  name: 'The Lantern Sessions',
  venue: 'Grand Hall',
  category: 'Music',
  ticketPrice: 75.5,
  availableSeats: 4,
  startsAt: '2099-04-04T20:00:00.000Z',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderProtectedEventsPage() {
  window.localStorage.setItem('encore.accessToken', 'valid-session-token')
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<EventsPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('EventsPage', () => {
  it('shows loading and upcoming event cards with availability badges', async () => {
    let resolveResponse: (response: Response) => void = () => {
      throw new Error('The fetch response was not awaited')
    }
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveResponse = resolve
    })
    const fetchMock = vi.fn().mockReturnValue(pendingResponse)
    vi.stubGlobal('fetch', fetchMock)

    renderProtectedEventsPage()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading upcoming events',
    )
    resolveResponse(
      jsonResponse([
        event,
        {
          ...event,
          id: 'event-2',
          name: 'After Hours',
          venue: 'Blue Room',
          category: 'Comedy',
          ticketPrice: 90,
          availableSeats: 0,
        },
        {
          ...event,
          id: 'event-3',
          name: 'Yesterday at the Hall',
          startsAt: '2000-04-04T20:00:00.000Z',
        },
      ]),
    )

    expect(await screen.findByText('The Lantern Sessions')).toBeInTheDocument()
    expect(screen.getAllByText('Grand Hall')).toHaveLength(2)
    expect(screen.getAllByText('₹75.50')).toHaveLength(2)
    expect(screen.getAllByText('Only 4 seats left')).toHaveLength(2)
    expect(screen.getByText('Sold out')).toBeInTheDocument()
    const bookButtons = screen.getAllByRole('button', { name: 'Book' })
    expect(bookButtons[0]).toBeEnabled()
    expect(bookButtons[1]).toBeDisabled()
    expect(bookButtons[2]).toBeDisabled()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events',
      expect.objectContaining({ method: 'GET' }),
    )
    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(new Headers(options.headers).get('Authorization')).toBe(
      'Bearer valid-session-token',
    )
  })

  it('uses the backend search query fields and clears filters back to upcoming events', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([event]))
    vi.stubGlobal('fetch', fetchMock)
    renderProtectedEventsPage()
    await screen.findByText('The Lantern Sessions')

    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Name'), 'Lantern')
    await user.type(screen.getByLabelText('Venue'), 'Grand Hall')
    await user.type(screen.getByLabelText('Category'), 'Music')
    fireEvent.change(screen.getByLabelText('From'), {
      target: { value: '2099-04-01' },
    })
    fireEvent.change(screen.getByLabelText('Through'), {
      target: { value: '2099-04-30' },
    })
    await user.type(screen.getByLabelText('Min price'), '20')
    await user.type(screen.getByLabelText('Max price'), '100')
    await user.click(screen.getByRole('button', { name: 'Search events' }))

    expect(
      await screen.findByText('No events match those filters.'),
    ).toBeInTheDocument()
    const searchUrl = new URL(
      (fetchMock.mock.calls[1] as [string, RequestInit])[0],
      'http://localhost',
    )
    expect(searchUrl.pathname).toBe('/api/events/search')
    expect(Object.fromEntries(searchUrl.searchParams)).toEqual({
      name: 'Lantern',
      venue: 'Grand Hall',
      category: 'Music',
      startDate: '2099-04-01T00:00:00.000Z',
      endDate: '2099-04-30T23:59:59.999Z',
      minPrice: '20',
      maxPrice: '100',
    })

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByText('The Lantern Sessions')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/events',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('shows an empty state and allows retrying after an API error', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { statusCode: 503, message: 'Event service unavailable' },
          503,
        ),
      )
      .mockResolvedValueOnce(jsonResponse([]))
    vi.stubGlobal('fetch', fetchMock)
    renderProtectedEventsPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Event service unavailable',
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(
      await screen.findByText('No upcoming events just yet.'),
    ).toBeInTheDocument()
  })

  it('logs out and returns to login when the event API rejects an expired JWT', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        { statusCode: 401, message: 'Unauthorized' },
        401,
      ),
    )
    vi.stubGlobal('fetch', fetchMock)
    renderProtectedEventsPage()

    expect(await screen.findByText('The good stuff awaits.')).toBeInTheDocument()
    expect(window.localStorage.getItem('encore.accessToken')).toBeNull()
  })

  it('confirms a ticket count, shows the total, books and refreshes seat counts', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(
        jsonResponse({
          id: 'booking-1',
          userId: 'user-1',
          eventId: event.id,
          ticketCount: 3,
          totalPrice: '226.50',
          bookedAt: '2026-12-12T10:00:00.000Z',
          status: 'CONFIRMED',
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse([{ ...event, availableSeats: 1 }]),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderProtectedEventsPage()
    await screen.findByText('The Lantern Sessions')

    await userEvent.setup().click(screen.getByRole('button', { name: 'Book' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Number of tickets'), {
      target: { value: '3' },
    })
    expect(screen.getByText('₹226.50')).toBeInTheDocument()
    expect(
      screen.getByText('Confirm booking of 3 tickets?'),
    ).toBeInTheDocument()

    await userEvent.setup().click(
      screen.getByRole('button', { name: 'Confirm booking' }),
    )

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `/api/events/${event.id}/book`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ tickets: 3 }),
      }),
    )
    expect(await screen.findByText('1 seats left')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the server booking error without closing the confirmation dialog', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(
        jsonResponse(
          { statusCode: 409, message: 'Not enough available seats' },
          409,
        ),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderProtectedEventsPage()
    await screen.findByText('The Lantern Sessions')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Book' }))
    await userEvent.setup().click(
      screen.getByRole('button', { name: 'Confirm booking' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Not enough available seats',
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
