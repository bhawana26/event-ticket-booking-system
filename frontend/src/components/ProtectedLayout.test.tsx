import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { ProtectedLayout } from './ProtectedLayout'

describe('ProtectedLayout', () => {
  it('redirects signed-out visitors to sign in', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<p>Sign-in page</p>} />
            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<p>Member home</p>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByText('Sign-in page')).toBeInTheDocument()
  })

  it('clears the stored token and redirects on logout', async () => {
    window.localStorage.setItem('encore.accessToken', 'existing-token')

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<p>Sign-in page</p>} />
            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<p>Member home</p>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText('Member home')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByText('Sign-in page')).toBeInTheDocument()
    expect(window.localStorage.getItem('encore.accessToken')).toBeNull()
  })
})
