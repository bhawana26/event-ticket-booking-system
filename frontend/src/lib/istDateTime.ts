const istOffsetMilliseconds = 330 * 60 * 1000

export function istDateTimeToIso(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) {
    return null
  }

  const [, yearText, monthText, dayText, hourText, minuteText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const hour = Number(hourText)
  const minute = Number(minuteText)
  const wallTimeAsUtc = Date.UTC(year, month - 1, day, hour, minute)
  const date = new Date(wallTimeAsUtc)

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute
  ) {
    return null
  }

  return new Date(wallTimeAsUtc - istOffsetMilliseconds).toISOString()
}

export function isoToIstDateTime(value: string): string {
  const instant = new Date(value)
  if (Number.isNaN(instant.getTime())) {
    return ''
  }

  const istWallTime = new Date(instant.getTime() + istOffsetMilliseconds)
  const date = [
    istWallTime.getUTCFullYear(),
    String(istWallTime.getUTCMonth() + 1).padStart(2, '0'),
    String(istWallTime.getUTCDate()).padStart(2, '0'),
  ].join('-')
  const time = [
    String(istWallTime.getUTCHours()).padStart(2, '0'),
    String(istWallTime.getUTCMinutes()).padStart(2, '0'),
  ].join(':')
  return `${date}T${time}`
}
