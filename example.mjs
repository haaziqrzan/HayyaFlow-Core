import { local, reminders, schedule } from './src/index.ts'

const site = { latitude: 25.2854, longitude: 51.531, zone: 'Asia/Qatar' }
const rules = { Dhuhr: { after: 15 }, Isha: { clock: '19:30' } }
const rows = schedule('2026-12-29', site, {}, rules, { travel: 12, buffer: 5 })
for (const event of reminders(rows, Date.parse('2026-12-29T00:00Z'), ['Dhuhr', 'Isha'])) {
  console.log(event.prayer, local(event.at, site.zone))
}
