import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { ProtectedLayout } from '../components/ProtectedLayout'
import type { BookingView } from '../bookings/types'
import { MyBookingsPage } from './MyBookingsPage'

const futureBooking: BookingView = {
  id: 'booking-1',
  userId: 'user-1',
  eventId: 'event-1',
  event: {
    name: 'The Lantern Sessions',
    venue: 'Grand Hall',
    category: 'Music',
    startsAt: '2099-04-04T20:00:00.000Z',
  },
  ticketCount: 2,
  totalPrice: '151.00',
  bookedAt: '2026-12-10T12:00:00.000Z',
  status: 'CONFIRMED',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderMyBookingsPage() {
  window.localStorage.setItem('encore.accessToken', 'valid-session-token')
  return render(
    <MemoryRouter initialEntries={['/bookings']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<p>Sign-in page</p>} />
          <Route element={<ProtectedLayout />}>
            <Route path="/bookings" element={<MyBookingsPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('MyBookingsPage', () => {
  it('shows booking details, hides cancellation when ineligible, and refreshes after cancel', async () => {
    const cancelledBooking: BookingView = {
      ...futureBooking,
      id: 'booking-2',
      status: 'CANCELLED',
    }
    const pastBooking: BookingView = {
      ...futureBooking,
      id: 'booking-3',
      event: { ...futureBooking.event, startsAt: '2000-04-04T20:00:00.000Z' },
    }
    const updatedBooking: BookingView = {
      ...futureBooking,
      status: 'CANCELLED',
    }
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse([futureBooking, cancelledBooking, pastBooking]),
      )
      .mockResolvedValueOnce(jsonResponse(updatedBooking))
      .mockResolvedValueOnce(
        jsonResponse([updatedBooking, cancelledBooking, pastBooking]),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderMyBookingsPage()

    expect(await screen.findAllByText('The Lantern Sessions')).toHaveLength(3)
    expect(screen.getAllByText('Confirmed')).toHaveLength(2)
    expect(screen.getByText('Cancelled')).toBeInTheDocument()
    expect(screen.getAllByText('₹151.00')).toHaveLength(3)
    expect(screen.getAllByRole('button', { name: 'Cancel booking' })).toHaveLength(
      1,
    )

    await userEvent.setup().click(
      screen.getByRole('button', { name: 'Cancel booking' }),
    )

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/bookings/booking-1/cancel',
      expect.objectContaining({ method: 'POST', body: '{}' }),
    )
    expect(await screen.findAllByText('Cancelled')).toHaveLength(2)
    expect(
      screen.queryByRole('button', { name: 'Cancel booking' }),
    ).not.toBeInTheDocument()
  })

  it('shows cancellation server errors and keeps the booking visible', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([futureBooking]))
      .mockResolvedValueOnce(
        jsonResponse(
          { statusCode: 400, message: 'Bookings cannot be cancelled after the event starts' },
          400,
        ),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderMyBookingsPage()
    await screen.findByText('The Lantern Sessions')

    await userEvent.setup().click(
      screen.getByRole('button', { name: 'Cancel booking' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bookings cannot be cancelled after the event starts',
    )
    expect(screen.getByText('The Lantern Sessions')).toBeInTheDocument()
  })
})
