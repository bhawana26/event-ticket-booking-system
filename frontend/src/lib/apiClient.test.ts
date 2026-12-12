import { afterEach, describe, expect, it, vi } from 'vitest'
import { storeAccessToken } from '../auth/tokenStorage'
import { apiClient } from './apiClient'

describe('apiClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
  })

  it('sends the stored JWT as a bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('[]', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    storeAccessToken('stored-jwt')

    await apiClient.get('/bookings/me')

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(new Headers(options.headers).get('Authorization')).toBe(
      'Bearer stored-jwt',
    )
  })
})
