import test from 'node:test'
import assert from 'node:assert/strict'
import { addDays, departure, estimate, instant, local, reminders, schedule } from '../src/index.ts'

const site = { latitude: 25.2854, longitude: 51.531, zone: 'Asia/Qatar' }
const date = '2026-12-29'
const trip = { travel: 12, buffer: 5 }
const at = clock => instant(date, clock, site.zone)
const rows = (rules = {}) => schedule(date, site, {}, rules, trip)

test('Isha at 19:30 gives 19:13 departure and 19:25 arrival', () => {
  assert.deepEqual(departure(at('19:30'), trip), { leave: at('19:13'), arrive: at('19:25'), iqamah: at('19:30') })
})
test('departure crosses midnight and New Year', () => {
  const t = instant('2027-01-01','00:10',site.zone)
  assert.deepEqual(local(departure(t,{travel:15,buffer:5}).leave,site.zone),{date:'2026-12-31',clock:'23:50'})
})
test('reject invalid dates and local clocks', () => {
  assert.throws(() => addDays('2026-02-29',1))
  assert.equal(addDays('2028-02-29',1),'2028-03-01')
  for (const v of ['24:03','5:00','11:65']) assert.throws(() => at(v))
})
test('reject invalid durations and coordinates', () => {
  for (const travel of [NaN,Infinity,-2,0.5,1441]) assert.throws(() => departure(0,{...trip,travel}))
  assert.throws(() => estimate(date,{...site,latitude:91}))
  assert.throws(() => estimate(date,{...site,zone:'Bad/Zone'}))
})
test('London spring gap rejects nonexistent times', () => {
  assert.throws(() => instant('2026-03-29','01:30','Europe/London'), /Nonexistent/)
})
test('London autumn fold is explicit', () => {
  const fold = choice => instant('2026-10-25','01:20','Europe/London',choice)
  assert.throws(() => fold(), /Ambiguous/)
  assert.equal(fold('later')-fold('earlier'),3600000)
})
test('travel counts elapsed time through DST', () => {
  const t = instant('2026-03-29','02:10','Europe/London')
  assert.equal(local(departure(t,trip).leave,'Europe/London').clock,'00:53')
})
test('fractional offsets and date line', () => {
  assert.equal(new Date(instant(date,'06:00','Asia/Kathmandu')).toISOString(),'2026-12-29T00:15:00.000Z')
  const zone = 'Pacific/Kiritimati'
  assert.equal(local(estimate(date,{zone,latitude:1.87,longitude:-157.4}).Dhuhr,zone).date,date)
})
test('Doha solar events match published almanac within two minutes', () => {
  const times = estimate(date,site)
  for (const [key,clock] of Object.entries({Sunrise:'06:18', Dhuhr:'11:35', Maghrib:'16:53'}))
    assert.ok(Math.abs(times[key]-at(clock)) <= 120000, key)
  const values = Object.values(times)
  assert.deepEqual(values,[...values].sort((a,b) => a-b))
})
test('fixed Isha interval and Asr shadow method', () => {
  const t = estimate(date,site,{isha:{minutes:90},shadow:2})
  assert.equal(t.Isha-t.Maghrib,90*60000)
  assert.ok(t.Asr > estimate(date,site).Asr)
})
test('polar day does not manufacture twilight or sunset', () => {
  const polar = {latitude:69.65,longitude:18.96,zone:'Europe/Oslo'}
  const t = estimate('2026-06-21',polar)
  for (const key of ['Fajr','Sunrise','Maghrib','Isha']) assert.equal(t[key],null)
  const f = schedule('2026-06-21',polar,{}, {Fajr:{after:10}},trip)[0]
  assert.equal(f.plan,null)
})
test('no mosque input means no reminders', () => {
  assert.equal(rows().length,5)
  assert.deepEqual(reminders(rows(),0,['Fajr']),[])
})
test('an earlier than estimated iqamah is flagged and suppressed', () => {
  const data = rows({Dhuhr:{clock:'10:30'}})
  assert.ok(data[1].beforeEstimate)
  assert.deepEqual(reminders(data,0,['Dhuhr']),[])
})
test('offsets, opt-in, duplicates, order and expired reminders', () => {
  const data = rows({Fajr:{after:20}, Isha:{clock:'19:30'}, Dhuhr:{after:15}})
  const enabled = ['Isha','Fajr']
  const q = reminders([...data,...data].reverse(),0,enabled)
  assert.deepEqual(q.map(x=>x.prayer),['Fajr','Isha'])
  assert.equal(q[0].at,data[0].start+3*60000)
  assert.deepEqual(reminders(data,at('19:13'),enabled),[])
})
test('an updated timetable produces only the new leave time', () => {
  const q = reminders(rows({Isha:{clock:'19:40'}}),at('18:00'),['Isha'])
  assert.deepEqual(q.map(x=>x.at),[at('19:23')])
})
