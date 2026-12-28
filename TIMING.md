# Calculation notes

## Solar estimates

The algorithm estimates solar coordinates using the [US Naval Observatory equations](https://aa.usno.navy.mil/faq/sun_approx), then solves the solar hour angle for each altitude. It iterates to account for the changing position of the sun. Sunrise and sunset use a centre altitude of −0.833° with a level horizon, following the [NOAA convention](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). The nearest minute is displayed.

| Event | Default | Option |
| --- | --- | --- |
| Fajr | 18° below horizon | `fajrAngle` |
| Dhuhr | Solar transit | No local safety margin |
| Asr | Noon shadow plus one object height | `shadow: 2` for two heights |
| Maghrib | Sunset | No local adjustment |
| Isha | 17° below horizon | `isha: { angle: 15 }` or `isha: { minutes: 90 }` after sunset |

See [PrayTimes conventions](https://praytimes.org/manual) for method variations. These estimates cannot replace local mosque announcements. No special Friday, Ramadan, terrain or high-latitude adjustment is inferred. An unreachable twilight angle returns null. The [Doha reference test](https://www.timeanddate.com/sun/qatar/doha?month=12&year=2026) checks three solar events, not a religious timetable.

## Mosque times

Use `{ clock: '19:30' }` for a wall time on the supplied civil day, or `{ after: 15 }` for a delay from the estimate. A delay can cross midnight. A fixed clock can be used even without a solar estimate. Check any fixed iqamah that precedes its estimate. Such rows are excluded from reminders.

A nonexistent local time throws. For a repeated local time, `instant` defaults to rejecting ambiguity and can take an explicit fourth argument of `'earlier'` or `'later'`. Elapsed minutes across DST are calculated on the UTC timeline. Recompute the queue after edits or travel and remove old scheduled alerts before installing replacements. Avoid including addresses in lock-screen content.
