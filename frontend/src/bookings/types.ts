export interface BookingView {
  id: string
  userId: string
  eventId: string
  event: {
    name: string
    venue: string
    category: string
    startsAt: string
  }
  ticketCount: number
  totalPrice: string
  bookedAt: string
  status: 'CONFIRMED' | 'CANCELLED'
}
