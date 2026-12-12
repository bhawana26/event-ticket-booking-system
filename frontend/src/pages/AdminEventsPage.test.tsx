import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { ProtectedLayout } from '../components/ProtectedLayout'
import type { EventView } from '../events/types'
import { AdminEventsPage } from './AdminEventsPage'

const event: EventView = {
  id: 'event-1',
  code: 'SHOW-1',
  name: 'Lantern Night',
  venue: 'Grand Hall',
  category: 'Music',
  ticketPrice: 75.5,
  availableSeats: 20,
  startsAt: '2027-01-02T14:00:00.000Z',
}

function tokenFor(role: 'USER' | 'ADMIN'): string {
  const payload = window.btoa(JSON.stringify({ sub: 'test-user', role }))
  return `header.${payload}.signature`
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderAdminRoute(role: 'USER' | 'ADMIN' = 'ADMIN') {
  window.localStorage.setItem('encore.accessToken', tokenFor(role))
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AuthProvider>
        <Routes>
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<p>Events home</p>} />
            <Route path="/admin" element={<AdminEventsPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

async function fillEventForm(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.type(screen.getByLabelText('Event code'), code)
  await user.type(screen.getByLabelText('Event name'), 'Aurora in the Garden')
  await user.type(screen.getByLabelText('Venue'), 'Riverside Stage')
  await user.type(screen.getByLabelText('Category'), 'Music')
  await user.type(screen.getByLabelText('Ticket price (₹)'), '20.50')
  await user.type(screen.getByLabelText('Available seats'), '45')
  fireEvent.change(screen.getByLabelText('Event date and time (IST)'), {
    target: { value: '2027-01-02T19:30' },
  })
}

describe('AdminEventsPage', () => {
  it('hides the admin navigation and redirects regular users', async () => {
    vi.stubGlobal('fetch', vi.fn())
    renderAdminRoute('USER')

    expect(await screen.findByText('Events home')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Admin' }),
    ).not.toBeInTheDocument()
  })

  it('creates events with IST wall time and refreshes the event list', async () => {
    const newEvent: EventView = {
      ...event,
      id: 'event-2',
      code: 'AURORA-1',
      name: 'Aurora in the Garden',
      venue: 'Riverside Stage',
      ticketPrice: 20.5,
      availableSeats: 45,
    }
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse(newEvent, 201))
      .mockResolvedValueOnce(jsonResponse([event, newEvent]))
    vi.stubGlobal('fetch', fetchMock)
    renderAdminRoute()
    await screen.findByText('Lantern Night')

    const user = userEvent.setup()
    await fillEventForm(user, 'AURORA-1')
    await user.click(screen.getByRole('button', { name: 'Create event' }))

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/events',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          code: 'AURORA-1',
          name: 'Aurora in the Garden',
          venue: 'Riverside Stage',
          category: 'Music',
          ticketPrice: 20.5,
          availableSeats: 45,
          startsAt: '2027-01-02T14:00:00.000Z',
        }),
      }),
    )
    expect(await screen.findByText('Aurora in the Garden')).toBeInTheDocument()
    expect(screen.getAllByText(/7:30 pm IST/i)).toHaveLength(2)
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/events/search',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('shows a clear conflict when an event code is already used', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(
        jsonResponse(
          { statusCode: 409, message: 'Event code already exists' },
          409,
        ),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderAdminRoute()
    await screen.findByText('Lantern Night')

    const user = userEvent.setup()
    await fillEventForm(user, 'SHOW-1')
    await user.click(screen.getByRole('button', { name: 'Create event' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Conflict (409): Event code already exists',
    )
  })

  it('rejects invalid seat counts and calendar dates before making requests', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse([]))
    vi.stubGlobal('fetch', fetchMock)
    renderAdminRoute()
    await screen.findByText('No events to manage.')

    const user = userEvent.setup()
    await fillEventForm(user, 'VALIDATION-1')
    fireEvent.change(screen.getByLabelText('Available seats'), {
      target: { value: '1.5' },
    })
    await user.click(screen.getByRole('button', { name: 'Create event' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Available seats must be a whole number of zero or more.',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fireEvent.change(screen.getByLabelText('Available seats'), {
      target: { value: '45' },
    })
    fireEvent.change(screen.getByLabelText('Event date and time (IST)'), {
      target: { value: '2027-02-30T19:30' },
    })
    await user.click(screen.getByRole('button', { name: 'Create event' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter a valid event date and time in IST.',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('edits an event using IST form values and adds seats through the matching route', async () => {
    const updatedEvent: EventView = {
      ...event,
      availableSeats: 15,
      startsAt: '2027-01-02T14:30:00.000Z',
    }
    const withMoreSeats: EventView = {
      ...updatedEvent,
      availableSeats: 20,
    }
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse(updatedEvent))
      .mockResolvedValueOnce(jsonResponse([updatedEvent]))
      .mockResolvedValueOnce(jsonResponse(withMoreSeats))
      .mockResolvedValueOnce(jsonResponse([withMoreSeats]))
    vi.stubGlobal('fetch', fetchMock)
    renderAdminRoute()
    await screen.findByText('Lantern Night')

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByLabelText('Event date and time (IST)')).toHaveValue(
      '2027-01-02T19:30',
    )
    fireEvent.change(screen.getByLabelText('Event date and time (IST)'), {
      target: { value: '2027-01-02T20:00' },
    })
    await user.clear(screen.getByLabelText('Available seats'))
    await user.type(screen.getByLabelText('Available seats'), '15')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/events/event-1',
      expect.objectContaining({
        method: 'PUT',
        body: expect.stringContaining('"startsAt":"2027-01-02T14:30:00.000Z"'),
      }),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/events/search',
      expect.objectContaining({ method: 'GET' }),
    )
    await user.click(await screen.findByRole('button', { name: 'Add seats' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Seats to add'), '5')
    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }))

    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      '/api/events/event-1/add-seats',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ seats: 5 }),
      }),
    )
    expect(await screen.findByText('20 seats')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(
      5,
      '/api/events/search',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('requires delete confirmation and shows the server conflict for booked events', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(
        jsonResponse(
          { statusCode: 409, message: 'Event has bookings and cannot be deleted' },
          409,
        ),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderAdminRoute()
    await screen.findByText('Lantern Night')

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Delete “Lantern Night”?')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await user.click(
      within(dialog).getByRole('button', { name: 'Confirm delete' }),
    )

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/events/event-1',
      expect.objectContaining({ method: 'DELETE' }),
    )
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Conflict (409): Event has bookings and cannot be deleted',
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
