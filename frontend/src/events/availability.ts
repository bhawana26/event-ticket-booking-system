export function getAvailabilityBadge(seats: number): string | null {
  if (seats === 0) {
    return 'Sold out'
  }
  if (seats > 0 && seats <= 8) {
    return `Only ${seats} seats left`
  }
  return null
}
