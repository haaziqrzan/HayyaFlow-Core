/** A civil date belongs to the mosque's zone. All instants are Unix milliseconds. */
export const prayers = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const
export type Prayer = typeof prayers[number]
export type Site = { latitude: number; longitude: number; zone: string }
export type Method = {
  fajrAngle?: number
  isha?: { angle: number } | { minutes: number }
  shadow?: 1 | 2
}
export type Rule = { clock: string } | { after: number }
export type Trip = { travel: number; buffer: number }
const minute = 60_000
const day = 1440 * minute
const rad = Math.PI / 180

function range(n: number, low: number, high: number, field: string) {
  if (!Number.isFinite(n) || n < low || n > high)
    throw new RangeError(field + ' must be between ' + low + ' and ' + high)
  return n
}
function duration(n: number) {
  if (!Number.isInteger(n)) throw new RangeError('Use whole minutes')
  return range(n, 0, 1440, 'Minutes')
}
function midnight(date: string) {
  const t = Date.parse(date + 'T00:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(t) ||
      new Date(t).toISOString().slice(0, 10) !== date)
    throw new RangeError('Invalid calendar date')
  return t
}

export function addDays(date: string, count: number) {
  if (!Number.isInteger(count)) throw new RangeError('Use whole days')
  return new Date(midnight(date) + count * day).toISOString().slice(0, 10)
}

const formatters = new Map<string, Intl.DateTimeFormat>()
export function local(at: number, zone: string) {
  if (!zone || !Number.isFinite(at)) throw new RangeError('Missing instant or zone')
  let fmt = formatters.get(zone)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    })
    if (formatters.size >= 32) formatters.clear()
    formatters.set(zone, fmt)
  }
  const p = Object.fromEntries(fmt.formatToParts(at).map(x => [x.type, x.value]))
  return { date: [p.year, p.month, p.day].join('-'), clock: p.hour + ':' + p.minute }
}

/** Round-trip all nearby offsets so DST gaps and repeated times cannot silently move a reminder. */
export function instant(date: string, clock: string, zone: string,
                        fold: 'earlier' | 'later' | 'reject' = 'reject') {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) throw new RangeError('Expected HH:mm')
  const wall = midnight(date) + (Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))) * minute
  const matches = new Set<number>()
  for (const probe of [wall - day, wall, wall + day]) {
    const shown = local(probe, zone)
    const offset = Date.parse(shown.date + 'T' + shown.clock + ':00Z') - probe
    const candidate = wall - offset
    const back = local(candidate, zone)
    if (back.date === date && back.clock === clock) matches.add(candidate)
  }
  if (!matches.size) throw new RangeError('Nonexistent local time')
  if (matches.size > 1 && fold === 'reject') throw new RangeError('Ambiguous local time')
  return fold === 'later' ? Math.max(...matches) : Math.min(...matches)
}

// Solar coordinates evaluated at the target instant. East longitudes are positive.
function sun(at: number) {
  const d = at / day - 10957.5 // days since J2000.0
  const mean = (280.459 + 0.98564736 * d) % 360
  const g = (357.529 + 0.98560028 * d) * rad
  const ecliptic = (mean + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad
  const obliquity = (23.439 - 0.00000036 * d) * rad
  const ra = Math.atan2(Math.cos(obliquity) * Math.sin(ecliptic), Math.cos(ecliptic)) / rad
  const dec = Math.asin(Math.sin(obliquity) * Math.sin(ecliptic))
  return { dec, correction: 4 * (((mean - ra + 900) % 360) - 180) }
}

/** Approximate solar events at sea level. Unreachable angles are null. */
export function estimate(date: string, site: Site, method: Method = {}) {
  const lat = range(site.latitude, -90, 90, 'Latitude') * rad
  const lng = range(site.longitude, -180, 180, 'Longitude')
  const fajr = range(method.fajrAngle ?? 18, 1, 30, 'Fajr angle')
  const isha = method.isha ?? { angle: 17 }
  const shadow = method.shadow ?? 1
  if (shadow !== 1 && shadow !== 2) throw new RangeError('Invalid shadow factor')
  const anchor = midnight(date)
  let base = anchor + (720 - 4 * lng) * minute
  // Choose the solar transit belonging to this civil day, including across the date line.
  base += anchor - midnight(local(base - sun(base).correction * minute, site.zone).date)
  let noon = base
  for (let i = 0; i < 3; i++) noon = base - sun(noon).correction * minute
  if (local(noon, site.zone).date !== date) throw new RangeError('No solar noon on this date')
  const round = (t: number) => Math.round(t / minute) * minute
  function event(altitude: number, side: 1 | -1) {
    let t = noon
    for (let i = 0; i < 4; i++) {
      const { dec, correction } = sun(t)
      const cosH = (Math.sin(altitude) - Math.sin(lat) * Math.sin(dec)) /
        (Math.cos(lat) * Math.cos(dec))
      if (!Number.isFinite(cosH) || Math.abs(cosH) > 1) return null
      t = base + (side * 4 * Math.acos(cosH) / rad - correction) * minute
    }
    return round(t)
  }
  const distance = Math.abs(lat - sun(noon).dec)
  const asr = distance >= Math.PI / 2 ? null :
    event(Math.atan(1 / (shadow + Math.tan(distance))), 1)
  const sunset = event(-0.833 * rad, 1)
  const delay = 'minutes' in isha ? duration(isha.minutes) : null
  return {
    Fajr: event(-fajr * rad, -1), Sunrise: event(-0.833 * rad, -1),
    Dhuhr: round(noon), Asr: asr, Maghrib: sunset,
    Isha: 'angle' in isha ? event(-range(isha.angle, 1, 30, 'Isha angle') * rad, 1)
      : sunset === null ? null : sunset + Number(delay) * minute
  }
}

export function departure(iqamah: number, trip: Trip) {
  if (!Number.isFinite(new Date(iqamah).getTime())) throw new RangeError('Invalid iqamah')
  const arrive = iqamah - duration(trip.buffer) * minute
  return { iqamah, arrive, leave: arrive - duration(trip.travel) * minute }
}

/** A fixed clock belongs to the supplied date. For an after-midnight Isha use an offset. */
export function schedule(date: string, site: Site, method: Method,
                         rules: Partial<Record<Prayer, Rule>>, trip: Trip) {
  const times = estimate(date, site, method)
  return prayers.map(prayer => {
    const start = times[prayer]
    const rule = rules[prayer]
    let iqamah: number | null = null
    if (rule && 'clock' in rule) iqamah = instant(date, rule.clock, site.zone)
    else if (rule && start !== null) iqamah = start + duration(rule.after) * minute
    const plan = iqamah === null ? null : departure(iqamah, trip)
    return { prayer, start, plan, beforeEstimate: start !== null && iqamah !== null && iqamah < start }
  })
}

/** Replace the previous queue with this list. No permissions or notifications are issued here. */
export function reminders(rows: ReturnType<typeof schedule>, now: number, enabled: readonly Prayer[]) {
  if (!Number.isFinite(now)) throw new RangeError('Invalid current time')
  const queue = new Map<string, { id: string; prayer: Prayer; at: number }>()
  for (const { prayer, plan, beforeEstimate } of rows) {
    if (!enabled.includes(prayer) || !plan || beforeEstimate || plan.leave <= now) continue
    const id = 'hayya-' + prayer + '-' + plan.iqamah
    queue.set(id, { id, prayer, at: plan.leave })
  }
  return [...queue.values()].sort((a, b) => a.at - b.at)
}
