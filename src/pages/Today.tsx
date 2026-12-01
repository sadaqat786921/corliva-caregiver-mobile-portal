import { useNavigate } from 'react-router-dom'
import { LogIn, Send, CheckCircle2, CalendarDays, TriangleAlert, ShieldCheck, ChevronRight, Clock, MapPin, Undo2 } from 'lucide-react'
import { useStore, fmtDate } from '../data/store'
import { TODAY, Visit, addDays } from '../data/seed'
import { cgState, lateText, minutesLate, stateTone } from '../data/care'
import { readiness } from '../data/hr'
import { AlertBanner, Button, Chip, ChipTone } from '../components/ui'

/** A visit as a tappable card — used on Today and My visits. */
export function VisitCard({ v, from }: { v: Visit; from: string }) {
  const s = useStore()
  const nav = useNavigate()
  const c = s.client(v.clientId)
  const st = cgState(v)
  const late = minutesLate(v)
  return (
    <button className={`visit-card t-${stateTone(st)}`} onClick={() => nav(`/visits/${v.id}?from=${encodeURIComponent(from)}`)}>
      <span className="vc-top">
        <span className="vc-time"><Clock size={15} />{v.start} – {v.end}</span>
        <Chip tone={stateTone(st) as ChipTone}>{st}</Chip>
      </span>
      <span className="vc-name">{c?.name}</span>
      <span className="vc-meta">{v.date === TODAY ? 'Today' : fmtDate(v.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {v.service}</span>
      <span className="vc-addr"><MapPin size={13} />{c?.address}</span>
      {st === 'Sent back to fix' && <span className="vc-note danger">{v.returned?.reason}</span>}
      {st === 'Coming up' && late > 0 && <span className="vc-note warning">{lateText(late)} past the start</span>}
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
  const finished = live.filter(v => !['Coming up', 'Checked in'].includes(cgState(v))).length
  const others = today.filter(v => v.id !== current?.id)

  return (
    <>
      <section className="hero">
        <div className="t-caption" style={{ opacity: .85, fontWeight: 600, letterSpacing: '.05em', textTransform: 'uppercase' }}>{fmtDate(TODAY, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <div className="t-display" style={{ marginTop: 4 }}>{greet}, {s.me.name.split(' ')[0]}</div>
        <div style={{ opacity: .92, marginTop: 4 }}>{live.length} visit{live.length === 1 ? '' : 's'} today{live.length > 0 ? ` · ${finished} done` : ''}</div>
        {live.length > 0 && <div className="day-dots" aria-hidden>{live.map(v => { const k = cgState(v); return <span key={v.id} className={!['Coming up', 'Checked in'].includes(k) ? 'done' : v.id === current?.id ? 'now' : ''} /> })}</div>}
        {current ? <button className="hero-note" onClick={() => nav(`/visits/${current.id}?from=/`)}><Clock size={18} /><span className="grow">{cgState(current) === 'Checked in' ? `You’re at ${s.client(current.clientId)?.name}’s — check out when you leave.` : `Next: ${s.client(current.clientId)?.name} at ${current.start}.`}</span><ChevronRight size={18} /></button>
          : <span className="hero-note"><CheckCircle2 size={18} />No more visits today.</span>}
        <img src="./images/corliva-symbol-light.svg" alt="" aria-hidden />
      </section>

      {offToday && <AlertBanner tone="info" title="You’re on time off today">{offToday.type}. Enjoy your day.</AlertBanner>}
      {r.state === 'Not ready' && <AlertBanner tone="danger" title="You can’t be given visits right now" action={<Button size="sm" onClick={() => nav('/me')}>See why</Button>}>{r.blocking[0]}. Send what’s needed from My details.</AlertBanner>}
      {r.state === 'Ready, with reminders' && <AlertBanner tone="warning" title="A reminder about your documents" action={<Button size="sm" variant="secondary" onClick={() => nav('/me')}>My details</Button>}>{r.warnings[0]}.</AlertBanner>}

      {current && <>
        <div className="sec-title"><span>{cgState(current) === 'Checked in' ? <span className="live">You are on this visit</span> : 'Your next visit'}</span></div>
        <VisitCard v={current} from="/" />
        <Button className="big-btn" icon={cgState(current) === 'Checked in' ? Clock : LogIn} onClick={() => nav(`/visits/${current.id}?from=/`)}>{cgState(current) === 'Checked in' ? 'Open visit' : 'Open and check in'}</Button>
      </>}

      {toFinish.length > 0 && <>
        <div className="sec-title"><span>To finish</span></div>
        {toFinish.map(v => <VisitCard key={v.id} v={v} from="/" />)}
        <div className="row t-caption t-muted" style={{ gap: 6 }}>{toFinish.some(v => cgState(v) === 'Sent back to fix') ? <Undo2 size={13} /> : <Send size={13} />}Open each one, finish it and press Send.</div>
      </>}

      {others.length > 0 && <>
        <div className="sec-title"><span>{current ? 'Also today' : 'Today’s visits'}</span><button className="link-btn" onClick={() => nav('/visits')}>All my visits</button></div>
        {others.map(v => <VisitCard key={v.id} v={v} from="/" />)}
      </>}
      {today.length === 0 && <div className="card card-pad t-small t-muted">No visits today.</div>}

      <div className="sec-title"><span>Next 7 days</span><button className="link-btn" onClick={() => nav('/visits')}>See all</button></div>
      <div className="card card-body" style={{ paddingTop: 14 }}>{next.length === 0 ? <div className="t-small t-muted">Nothing booked.</div> : next.slice(0, 5).map(v => (
        <button key={v.id} className="list-row clickable-row" onClick={() => nav(`/visits/${v.id}?from=/`)}>
          <span className="stat-icon tone-info" style={{ width: 38, height: 38 }}><CalendarDays size={18} /></span><div className="grow"><div className="t-small t-medium">{fmtDate(v.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {v.start}–{v.end}</div><div className="t-caption t-muted">{s.client(v.clientId)?.name}</div></div><ChevronRight size={18} color="var(--text-muted)" />
        </button>))}{next.length > 5 && <div className="t-caption t-muted" style={{ marginTop: 8 }}>and {next.length - 5} more</div>}</div>

      <div className="sec-title"><span>Your reports</span><button className="link-btn" onClick={() => nav('/incidents')}>Incidents</button></div>
      <div className="card card-body" style={{ paddingTop: 14 }}>
        {myOpen.length === 0 && myActions.length === 0 ? <div className="t-small t-muted">No open reports.</div> : <>
          {myOpen.map(i => <button key={i.id} className="list-row clickable-row" onClick={() => nav(`/incidents/${i.id}?from=/`)}><span className="stat-icon tone-warning" style={{ width: 38, height: 38 }}><TriangleAlert size={18} /></span><div className="grow"><div className="t-small t-medium">{i.title}</div><div className="t-caption t-muted">{i.client}</div></div><Chip tone="warning">{i.status}</Chip></button>)}
          {myActions.map(({ i, a }) => <div key={a.id} className="list-row"><ShieldCheck size={20} color="var(--status-info)" /><div className="grow"><div className="t-small t-medium">Asked of you: {a.text}</div><div className="t-caption t-muted">{i.id} · by {fmtDate(a.due)}</div></div></div>)}
        </>}
      </div>
    </>
  )
}
