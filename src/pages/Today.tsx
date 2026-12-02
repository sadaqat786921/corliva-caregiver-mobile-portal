import { useNavigate } from 'react-router-dom'
import { LogIn, CheckCircle2, CalendarDays, TriangleAlert, ListChecks, Clock } from 'lucide-react'
import { useStore, fmtDate } from '../data/store'
import { TODAY, Visit, addDays } from '../data/seed'
import { cgState, lateText, minutesLate, stateTone } from '../data/care'
import { readiness } from '../data/hr'
import { AlertBanner, Button, Chip, ChipTone, GRow } from '../components/ui'

/** A visit as a tappable card — used on Today and My visits. */
export function VisitCard({ v, from, showDate }: { v: Visit; from: string; showDate?: boolean }) {
  const s = useStore()
  const nav = useNavigate()
  const c = s.client(v.clientId)
  const st = cgState(v)
  const late = st === 'Coming up' ? minutesLate(v) : 0
  return (
    <button className={`visit-card t-${stateTone(st)}`} onClick={() => nav(`/visits/${v.id}?from=${encodeURIComponent(from)}`)}>
      <span className="vc-top">
        <span className="vc-time">{showDate && v.date !== TODAY ? `${fmtDate(v.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ` : ''}{v.start} – {v.end}</span>
        <Chip tone={stateTone(st) as ChipTone}>{st}</Chip>
      </span>
      <span className="vc-name">{c?.name}</span>
      <span className="vc-meta">{v.service}{late > 0 ? <span style={{ color: 'var(--status-warning)' }}> · {lateText(late)} late</span> : ''}</span>
    </button>
  )
}

export default function Today() {
  const s = useStore()
  const nav = useNavigate()
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const mine = s.visits.filter(v => v.caregiverId === s.me.caregiverId)
  const today = mine.filter(v => v.date === TODAY).sort((a, b) => a.start.localeCompare(b.start))
  const live = today.filter(v => v.status !== 'Cancelled')
  const current = today.find(v => cgState(v) === 'Checked in') ?? today.find(v => cgState(v) === 'Coming up')
  const toFinish = mine.filter(v => ['Not sent yet', 'Sent back to fix'].includes(cgState(v)) && v.date <= TODAY).sort((a, b) => a.date.localeCompare(b.date))
  const next = mine.filter(v => v.date > TODAY && v.date <= addDays(7) && v.status !== 'Cancelled').sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
  const me = s.caregiver(s.me.caregiverId)!
  const r = readiness(me, s.cgReqs)
  const myOpen = s.incidents.filter(i => i.reportedBy === s.me.name && !['Resolved', 'Closed'].includes(i.status))
  const myActions = s.incidents.flatMap(i => i.actions.filter(a => a.who === s.me.name && !a.done).map(a => ({ i, a })))
  const offToday = s.timeOff.find(t => t.caregiverId === me.id && t.status === 'Booked' && t.from <= TODAY && t.to >= TODAY)
  const done = live.filter(v => !['Coming up', 'Checked in'].includes(cgState(v))).length
  const others = today.filter(v => v.id !== current?.id)
  const onIt = current && cgState(current) === 'Checked in'

  return (
    <>
      <section className="hero">
        <div className="t-caption" style={{ opacity: .85 }}>{fmtDate(TODAY, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <div className="t-display" style={{ marginTop: 2 }}>{greet}, {s.me.name.split(' ')[0]}</div>
        <div className="t-small" style={{ opacity: .9, marginTop: 2 }}>{live.length === 0 ? 'No visits today' : `${done} of ${live.length} visit${live.length === 1 ? '' : 's'} done`}</div>
        {live.length > 0 && <div className="progress"><span style={{ width: `${(done / live.length) * 100}%` }} /></div>}
        <img src="./images/corliva-symbol-light.svg" alt="" aria-hidden />
      </section>

      {offToday && <AlertBanner tone="info" title="On time off today">{offToday.type}</AlertBanner>}
      {r.state === 'Not ready' && <AlertBanner tone="danger" title="Not ready to work" action={<Button size="sm" onClick={() => nav('/me')}>See why</Button>}>{r.blocking[0]}</AlertBanner>}
      {r.state === 'Ready, with reminders' && <AlertBanner tone="warning" title="Document reminder" action={<Button size="sm" variant="secondary" onClick={() => nav('/me')}>View</Button>}>{r.warnings[0]}</AlertBanner>}

      {current && <>
        <div className="sec-title"><span>{onIt ? <span className="live">On this visit</span> : 'Next visit'}</span></div>
        <VisitCard v={current} from="/" />
        <Button className="big-btn" icon={onIt ? Clock : LogIn} onClick={() => nav(`/visits/${current.id}?from=/`)}>{onIt ? 'Open visit' : 'Open and check in'}</Button>
      </>}

      {toFinish.length > 0 && <>
        <div className="sec-title"><span>To finish</span></div>
        {toFinish.map(v => <VisitCard key={v.id} v={v} from="/" showDate />)}
      </>}

      {others.length > 0 && <>
        <div className="sec-title"><span>{current ? 'Also today' : 'Today'}</span></div>
        {others.map(v => <VisitCard key={v.id} v={v} from="/" />)}
      </>}
      {today.length === 0 && <div className="group"><GRow icon={CheckCircle2} tone="success" title="No visits today" /></div>}

      <div className="sec-title"><span>Next 7 days</span><button className="link-btn" onClick={() => nav('/visits')}>See all</button></div>
      <div className="group">
        {next.length === 0 ? <GRow icon={CalendarDays} title="Nothing booked" /> : next.slice(0, 4).map(v => (
          <GRow key={v.id} icon={CalendarDays} tone="info" title={s.client(v.clientId)?.name} sub={`${fmtDate(v.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${v.start}–${v.end}`} chevron onClick={() => nav(`/visits/${v.id}?from=/`)} />))}
      </div>

      {(myOpen.length > 0 || myActions.length > 0) && <>
        <div className="sec-title"><span>My reports</span><button className="link-btn" onClick={() => nav('/incidents')}>See all</button></div>
        <div className="group">
          {myActions.map(({ i, a }) => <GRow key={a.id} icon={ListChecks} tone="info" title={a.text} sub={`Asked of you · by ${fmtDate(a.due)}`} chevron onClick={() => nav(`/incidents/${i.id}?from=/`)} />)}
          {myOpen.map(i => <GRow key={i.id} icon={TriangleAlert} tone="warning" title={i.title} sub={i.client} end={<Chip tone="warning">{i.status}</Chip>} onClick={() => nav(`/incidents/${i.id}?from=/`)} />)}
        </div>
      </>}
    </>
  )
}
