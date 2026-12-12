import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { RegisterPage } from './RegisterPage'

describe('RegisterPage', () => {
  it('shows the created account and a sign-in link after registration', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 'user-123',
          email: 'new@example.com',
          role: 'USER',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<p>Sign-in page</p>} />
        </Routes>
      </MemoryRouter>,
    )

    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Email address'), 'new@example.com')
    await user.type(
      screen.getByLabelText('Password'),
      'correct-horse-battery',
    )
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    await screen.findByText("You're on the list.")
    expect(screen.getByRole('status')).toHaveTextContent(
      'Your account for new@example.com is ready.',
    )
    expect(screen.getByRole('link', { name: 'Go to sign in' })).toHaveAttribute(
      'href',
      '/login',
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('shows loading and backend errors while a registration is pending', async () => {
    let resolveResponse: (response: Response) => void = () => {
      throw new Error('The fetch response was not awaited')
    }
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveResponse = resolve
    })
    const fetchMock = vi.fn().mockReturnValue(pendingResponse)
    vi.stubGlobal('fetch', fetchMock)

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </MemoryRouter>,
    )

    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Email address'), 'taken@example.com')
    await user.type(
      screen.getByLabelText('Password'),
      'correct-horse-battery',
    )
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByRole('status')).toHaveTextContent(
      'Creating your account',
    )
    expect(
      screen.getByRole('button', { name: 'Creating account...' }),
    ).toBeDisabled()

    resolveResponse(
      new Response(
        JSON.stringify({
          statusCode: 409,
          message: 'Email is already registered',
          error: 'Conflict',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email is already registered',
    )
    expect(
      screen.getByRole('button', { name: 'Create account' }),
    ).toBeEnabled()
  })
})
