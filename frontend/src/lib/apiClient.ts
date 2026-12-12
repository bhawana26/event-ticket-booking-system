import { readAccessToken } from '../auth/tokenStorage'

export class ApiError extends Error {
  readonly status: number

  constructor(
    message: string,
    status: number,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const apiRoot = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '')

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  const accessToken = readAccessToken()
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  const response = await fetch(`${apiRoot}${path}`, {
    ...options,
    headers,
  })
  const text = response.status === 204 ? '' : await response.text()
  let payload: unknown

  if (text) {
    try {
      payload = JSON.parse(text) as unknown
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        throw error
      }
      payload = text
    }
  }

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(payload) || response.statusText || 'Request failed.',
      response.status,
    )
  }

  if (typeof payload === 'string') {
    throw new Error('The server returned an invalid response.')
  }

  return payload as T
}

function extractErrorMessage(payload: unknown): string {
  if (typeof payload === 'string') {
    return payload
  }
  if (typeof payload !== 'object' || payload === null || !('message' in payload)) {
    return ''
  }

  const message = payload.message
  if (typeof message === 'string') {
    return message
  }
  if (Array.isArray(message)) {
    return message.filter((part): part is string => typeof part === 'string').join(' ')
  }
  return ''
}

export const apiClient = {
  request,
  get<T>(
    path: string,
    options: Omit<RequestInit, 'method' | 'body'> = {},
  ): Promise<T> {
    return request<T>(path, { ...options, method: 'GET' })
  },
  post<T>(path: string, body: unknown): Promise<T> {
    return request<T>(path, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
}
