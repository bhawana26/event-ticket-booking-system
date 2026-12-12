import { useEffect, useState } from 'react'
import { formatInr } from '../lib/currency'
import type { EventView } from './types'
import { getAvailabilityBadge } from './availability'

const artworkPalettes = [
  'from-[#d38c63] to-[#a94531]',
  'from-[#94a18a] to-[#425e4f]',
  'from-[#b38a57] to-[#775239]',
  'from-[#718a96] to-[#394f60]',
]

interface EventCardProps {
  event: EventView
  onBook: (event: EventView) => void
  booking?: boolean
}

export function EventCard({
  event,
  onBook,
  booking = false,
}: EventCardProps) {
  const startsAt = new Date(event.startsAt)
  const startsAtTimestamp = startsAt.getTime()
  const [now, setNow] = useState(Date.now)
  const eventStarted = startsAtTimestamp <= now

  useEffect(() => {
    let timeout: number
    const updateTime = () => {
      const delay = startsAtTimestamp - Date.now()
      if (delay <= 0) {
        setNow(Date.now())
        return
      }
      timeout = window.setTimeout(
        updateTime,
        Math.min(delay, 2_147_483_647),
      )
    }

    updateTime()
    return () => window.clearTimeout(timeout)
  }, [startsAtTimestamp])

  const month = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    timeZone: 'Asia/Kolkata',
  })
    .format(startsAt)
    .toUpperCase()
  const day = new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(startsAt)
  const fullDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(startsAt)
  const palette =
    artworkPalettes[
      [...event.category].reduce((sum, character) => sum + character.charCodeAt(0), 0) %
        artworkPalettes.length
    ]
  const availability = getAvailabilityBadge(event.availableSeats)

  return (
    <article className="group overflow-hidden rounded-[1.4rem] border border-[#e7e2d9] bg-[#fffdf8] shadow-[0_8px_24px_rgba(37,54,43,0.045)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(37,54,43,0.12)]">
      <div
        className={`relative isolate flex h-36 items-start justify-between overflow-hidden bg-gradient-to-br ${palette} p-4`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-7 -top-20 -z-10 size-64 rounded-full border border-white/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-1 -top-14 -z-10 size-48 rounded-full border border-white/20"
        />
        <span className="rounded-full border border-white/30 bg-black/10 px-3 py-1.5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
          {event.category}
        </span>
        <div className="grid size-[3.55rem] content-center rounded-2xl bg-[#fffaf0] text-center text-[#173b35] shadow-lg">
          <span className="text-[0.58rem] font-bold tracking-[0.17em] text-[#a54831]">
            {month}
          </span>
          <span className="mt-0.5 text-xl font-semibold leading-none">{day}</span>
        </div>
        {availability && (
          <span
            className={`absolute bottom-4 left-4 rounded-full px-3 py-1.5 text-xs font-bold ${
              event.availableSeats === 0
                ? 'bg-[#702e28] text-white'
                : 'bg-[#fff2d6] text-[#704b19]'
            }`}
          >
            {availability}
          </span>
        )}
      </div>

      <div className="p-5 sm:p-6">
        <p className="text-xs font-medium text-[#758178]">{fullDate}</p>
        <h2 className="mt-2 line-clamp-2 min-h-[3.5rem] font-serif text-[1.55rem] font-medium leading-[1.15] tracking-[-0.035em] text-[#173b35]">
          {event.name}
        </h2>
        <p className="mt-3 flex items-start gap-2 text-sm text-[#68766d]">
          <svg
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-[#b35539]"
            fill="none"
            viewBox="0 0 20 20"
          >
            <path
              d="M16 8.3c0 4.1-6 9-6 9s-6-4.9-6-9a6 6 0 1 1 12 0Z"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle cx="10" cy="8" r="2" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <span>{event.venue}</span>
        </p>

        <div className="mt-5 flex items-end justify-between border-t border-[#eee9df] pt-4">
          <div>
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.15em] text-[#8b948b]">
              Ticket price
            </p>
            <p className="mt-1 text-lg font-bold tracking-[-0.03em] text-[#173b35]">
              {formatInr(event.ticketPrice)}
              <span className="ml-1 text-xs font-medium tracking-normal text-[#758178]">
                / ticket
              </span>
            </p>
          </div>
          <p
            className={`text-right text-xs font-semibold ${
              event.availableSeats === 0 ? 'text-[#9b4535]' : 'text-[#66796d]'
            }`}
          >
            {event.availableSeats} seats left
          </p>
        </div>
        <button
          className="focus-ring mt-5 w-full rounded-xl bg-[#173b35] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#245247] disabled:cursor-not-allowed disabled:bg-[#a8b0a7]"
          disabled={event.availableSeats === 0 || eventStarted || booking}
          onClick={() => onBook(event)}
          type="button"
        >
          {booking ? 'Booking...' : 'Book'}
        </button>
      </div>
    </article>
  )
}
