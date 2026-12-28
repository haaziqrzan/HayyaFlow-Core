# HayyaFlow Core

When should I leave to reach the mosque before the congregation starts? HayyaFlow Core is a TypeScript library that works backwards from iqamah to calculate when to set off.

**19:30 iqamah − 5 minutes to settle in − 12 minutes walking = leave at 19:13.**

No network calls, location tracking, permissions or runtime dependencies. A host app supplies the location, mosque rules and travel time, and handles delivery of reminders.

## Try it

Use Node.js 24 or newer. Run `npm test` to run the tests and generate `dist/index.js`. Run `node example.mjs` for a complete example.

```js
import { departure, instant, local } from './src/index.ts'

const zone = 'Asia/Qatar'
const iqamah = instant('2026-12-29', '19:30', zone)
const plan = departure(iqamah, { travel: 12, buffer: 5 })
console.log(local(plan.leave, zone)) // { date: '2026-12-29', clock: '19:13' }
```

## From timetable to reminder

| Function | Purpose |
| --- | --- |
| `estimate(date, site, method)` | Estimate five prayers and sunrise from coordinates, local date and IANA zone. |
| `schedule(date, site, method, rules, trip)` | Provide a fixed local clock or minutes after each start. Missing rules produce no plan. |
| `departure(iqamah, trip)` | Subtract the arrival buffer and travel duration from a known instant. |
| `reminders(rows, now, enabled)` | Return a sorted, deduplicated replacement queue of future departures for selected prayers. |
| `instant`, `local`, `addDays` | Convert local times to instants, format in the mosque's zone and move between civil dates. |

Dates use YYYY-MM-DD, clocks use HH:mm and instants use Unix milliseconds. Coordinates are decimal degrees, east positive. Durations are whole minutes from 0 to 1440. Invalid inputs can throw RangeError.

Read [timing assumptions](TIMING.md) before integrating. This is an early build. No open-source licence has been granted.
