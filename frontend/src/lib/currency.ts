export function formatInr(amount: number): string {
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`
}

export function multiplyPrice(price: number, quantity: number): number {
  return (Math.round(price * 100) * quantity) / 100
}
