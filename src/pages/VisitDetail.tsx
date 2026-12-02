import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Search, MapPin, KeyRound, Phone, Heart, LogIn, LogOut, Send, CheckCircle2, TriangleAlert, Navigation, PenLine,
  StickyNote, Repeat, History, Loader2, Siren,
} from 'lucide-react'
import { useStore, fmtDate, stampNow } from '../data/store'
import { TODAY, Visit, nowHM } from '../data/seed'
import { captureLocation, cgState, checkInBlock, lateText, locationOk, minutesLate, missingBeforeSend, stateTone } from '../data/care'
import { AlertBanner, BackLink, Button, Chip, ChipTone, EmptyState, Field, GRow, Input, Modal, Textarea } from '../components/ui'
import { ReportIncident, useOnline } from '../components/CareActions'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function VisitDetail() {
  const { id } = useParams()
  const s = useStore()
  const nav = useNavigate()
  const online = useOnline()
  const [params] = useSearchParams()
  const from = params.get('from') ?? '/visits'
  const backLabel = from === '/' ? 'Today' : from.startsWith('/incidents') ? 'Incident' : 'My visits'
  const [locating, setLocating] = useState<null | 'in' | 'out'>(null)
  const [sending, setSending] = useState(false)
  const [act, setAct] = useState<null | 'send' | 'fix' | 'report' | 'reason'>(null)
  const [reasonFor, setReasonFor] = useState('')
  const v = s.visits.find(x => x.id === id && x.caregiverId === s.me.caregiverId)
  const [note, setNote] = useState(v?.cgNote ?? '')
  if (!v) return <div className="card"><EmptyState icon={Search} tone="neutral" title="We can’t find this visit" text="It may have been moved to another caregiver. Your visits are in My visits." action={<Button onClick={() => nav('/visits')}>My visits</Button>} /></div>

  const c = s.client(v.clientId)!
  const plan = s.carePlans.find(p => p.clientId === v.clientId && p.status === 'Approved')
  const coordinator = s.users.find(u => u.name === c.coordinator)
  const st = cgState(v)
  const editable = st === 'Checked in' || st === 'Not sent yet' || st === 'Sent back to fix'
  const block = checkInBlock(v)
  const late = minutesLate(v)
  const missing = missingBeforeSend(v, plan)
  const emergency = c.people.find(p => p.emergency)
  const record = `Visit #${v.id.slice(1)}`
  const save = (patch: Partial<Visit>) => s.setVisits(x => x.map(y => y.id === v.id ? { ...y, ...patch } : y))

  const checkIn = async () => {
    if (!online()) return
    setLocating('in')
    const loc = await captureLocation()
    setLocating(null)
    if (!online()) return
    const t = nowHM()
    save({ checkIn: t, status: 'In progress', place: loc.text })
    s.log({ type: 'Visit', action: 'Checked in', record, after: `${t} · ${loc.text}` })
    s.toast(loc.ok ? `Checked in at ${t}.` : `Checked in at ${t}. ${loc.text} — this is noted for your supervisor.`, loc.ok ? 'success' : 'warning')
  }
  const checkOut = async () => {
    if (!online()) return
    setLocating('out')
    const loc = await captureLocation()
    setLocating(null)
    if (!online()) return
    const t = nowHM()
    save({ checkOut: t, outPlace: loc.text, cgNote: note.trim() || v.cgNote })
    s.log({ type: 'Visit', action: 'Checked out', record, after: `${t} · ${loc.text}` })
    s.toast(`Checked out at ${t}. Now send your record.`, loc.ok ? 'success' : 'warning')
  }
  const setTask = (t: string, done: boolean, reason?: string) => {
    if (!online()) return
    const tasksDone = (v.tasksDone ?? []).filter(x => x !== t).concat(done ? [t] : [])
    const taskReasons = { ...(v.taskReasons ?? {}) }
    if (done) delete taskReasons[t]; else taskReasons[t] = reason ?? ''
    save({ tasksDone, taskReasons, tasksNote: Object.entries(taskReasons).map(([k, r]) => `${k}: ${r}`).join('; ') || undefined })
  }
  const saveNote = () => { if (!online()) return; save({ cgNote: note.trim() || undefined }); s.toast('Note saved.') }
  const send = () => {
    if (sending || missing.length) return
    if (!online()) return
    setSending(true)
    const again = st === 'Sent back to fix'
    save({ approval: 'To review', status: 'Completed', sentAt: stampNow(), cgNote: note.trim() || v.cgNote, returned: again ? v.returned : undefined })
    s.log({ type: 'Visit', action: again ? 'Sent the visit record again' : 'Sent the visit record', record })
    s.toast(again ? 'Sent again. Your supervisor will check it.' : 'Record sent. Your supervisor will check it.')
    setAct(null); setTimeout(() => setSending(false), 600)
  }

  const nextAction = !v.checkIn ? 'in' : !v.checkOut ? 'out' : 'send'
  const phone = (n: string) => n.replace(/[^\d+]/g, '')
  const tasksOk = !missing.some(m => m.startsWith('Say'))
  const repeats = v.series ? `Every ${Array.from(new Set(s.visits.filter(x => x.series === v.series).map(x => new Date(x.date + 'T00:00').getDay()))).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => DAYS[d]).join(', ')}` : 'One-off'
  return (
    <>
      <div className="page-head">
        <BackLink to={from} label={backLabel} />
        <div>
          <div className="row between" style={{ alignItems: 'flex-start' }}><h1 className="t-h1">{c.name}</h1><Chip tone={stateTone(st) as ChipTone}>{st}</Chip></div>
          <div className="t-small t-muted" style={{ marginTop: 4 }}>{v.date === TODAY ? 'Today' : fmtDate(v.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {v.start}–{v.end} · {v.service}</div>
        </div>
      </div>

      {st === 'Sent back to fix' && v.returned && <AlertBanner tone="danger" title="Sent back to fix">“{v.returned.reason}” — {v.returned.by}</AlertBanner>}
      {st === 'Sent' && <AlertBanner tone="info" title="Waiting for your supervisor">Sent {v.sentAt}</AlertBanner>}
      {st === 'Approved' && <AlertBanner tone="success" title="Approved">By {v.approvedBy}</AlertBanner>}
      {st === 'Cancelled' && <AlertBanner tone="info" title="Cancelled — don’t go">{v.cancelReason}</AlertBanner>}
      {st === 'Coming up' && v.date === TODAY && late > 0 && <AlertBanner tone="warning" title={`${lateText(late)} late`}>Can’t make it? Call the office.</AlertBanner>}
      {v.review && v.status === 'Scheduled' && <AlertBanner tone="warning" title="The office may move this visit" />}

      {v.status !== 'Cancelled' && <div className="card">
        <div className="card-body" style={{ paddingTop: 4, paddingBottom: 4 }}>
          <div className="vstep">
            <span className={`step-dot ${v.checkIn ? 'done' : 'now'}`}>{v.checkIn ? <CheckCircle2 size={16} /> : 1}</span>
            <div className="grow col" style={{ gap: 2 }}>
              <div className="t-medium">Check in</div>
              {v.checkIn ? <>
                <span className="t-small t-muted">{v.checkIn}{v.original?.checkIn && v.original.checkIn !== v.checkIn ? ` (was ${v.original.checkIn})` : ''}</span>
                <span className="row t-caption" style={{ gap: 5, color: locationOk(v.place) ? 'var(--text-muted)' : 'var(--status-warning)' }}><Navigation size={12} />{v.place}</span>
              </> : block && <span className="t-caption t-muted">{block}</span>}
            </div>
          </div>

          <div className="vstep">
            <span className={`step-dot ${v.checkIn && tasksOk ? 'done' : v.checkIn ? 'now' : ''}`}>{v.checkIn && tasksOk ? <CheckCircle2 size={16} /> : 2}</span>
            <div className="grow col" style={{ gap: 8 }}>
              <div className="t-medium">Tasks</div>
              {!plan ? <div className="t-small t-muted">No tasks</div> : plan.tasks.map(t => {
                const done = (v.tasksDone ?? []).includes(t); const why = v.taskReasons?.[t]; const answered = done || why !== undefined
                return (
                  <div key={t} className="task-row task-q">
                    <span className="t-small t-medium">{t}{why && <span className="t-caption" style={{ display: 'block', color: 'var(--status-warning)', fontWeight: 400 }}>Not done: {why}</span>}</span>
                    <div className="choice" role="group" aria-label={t}>
                      <button className={answered && done ? 'on-yes' : ''} disabled={!editable || !v.checkIn} onClick={() => setTask(t, true)}>Done</button>
                      <button className={answered && !done ? 'on-no' : ''} disabled={!editable || !v.checkIn} onClick={() => { setReasonFor(t); setAct('reason') }}>Not done</button>
                    </div>
                  </div>)
              })}
            </div>
          </div>

          <div className="vstep">
            <span className={`step-dot ${v.cgNote ? 'done' : ''}`}>{v.cgNote ? <CheckCircle2 size={16} /> : 3}</span>
            <div className="grow col" style={{ gap: 8 }}>
              <div className="t-medium">Note <span className="t-caption t-muted">optional</span></div>
              {editable && v.checkIn ? <>
                <Textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Anything the office should know?" />
                {note.trim() !== (v.cgNote ?? '') && <div><Button size="sm" variant="secondary" icon={StickyNote} onClick={saveNote}>Save note</Button></div>}
              </> : v.cgNote ? <div className="t-small">“{v.cgNote}”</div> : null}
            </div>
          </div>

          <div className="vstep">
            <span className={`step-dot ${v.checkOut ? 'done' : v.checkIn ? 'now' : ''}`}>{v.checkOut ? <CheckCircle2 size={16} /> : 4}</span>
            <div className="grow col" style={{ gap: 2 }}>
              <div className="t-medium">Check out</div>
              {v.checkOut && <>
                <span className="t-small t-muted">{v.checkOut}{v.original?.checkOut && v.original.checkOut !== v.checkOut ? ` (was ${v.original.checkOut})` : ''}</span>
                {v.outPlace && <span className="row t-caption" style={{ gap: 5, color: locationOk(v.outPlace) ? 'var(--text-muted)' : 'var(--status-warning)' }}><Navigation size={12} />{v.outPlace}</span>}
              </>}
            </div>
          </div>
        </div>
      </div>}

      <div className="sec-title"><span>Client</span></div>
      <div className="group">
        <GRow icon={MapPin} title={c.address} />
        <GRow icon={KeyRound} title={c.access || '—'} sub="Getting in" />
        <GRow icon={Phone} title={c.phone} sub={c.language} href={`tel:${phone(c.phone)}`} end={<span className="link-btn">Call</span>} />
        {c.preferences && <GRow icon={Heart} title={c.preferences} sub="Likes and needs" />}
        {emergency && <GRow icon={Siren} tone="danger" title={`${emergency.name} (${emergency.relationship})`} sub={emergency.phone} href={`tel:${phone(emergency.phone)}`} end={<span className="link-btn">Call</span>} />}
      </div>

      {plan?.instructions && <>
        <div className="sec-title"><span>Care plan instructions</span></div>
        <div className="card card-pad t-small" style={{ whiteSpace: 'pre-wrap' }}>{plan.instructions}</div>
      </>}

      <div className="sec-title"><span>Visit</span></div>
      <div className="group">
        <GRow icon={Repeat} title={repeats} sub="Repeats" />
        <GRow icon={Phone} title={c.coordinator} sub={coordinator ? `Office · ${coordinator.phone}` : 'Office'} href={coordinator ? `tel:${phone(coordinator.phone)}` : undefined} end={coordinator ? <span className="link-btn">Call</span> : undefined} />
      </div>

      {(v.corrections?.length ?? 0) > 0 && <>
        <div className="sec-title"><span>Your corrections</span></div>
        <div className="group">{v.corrections!.map((h, i) => <GRow key={i} icon={History} title={h.why} sub={h.at} />)}</div>
      </>}

      {v.status !== 'Cancelled' && <div className="action-bar">
        {nextAction === 'in' && (st === 'Coming up' || editable) && <Button className="big-btn" icon={locating === 'in' ? Loader2 : LogIn} disabled={!!block || locating !== null} onClick={checkIn}>{locating === 'in' ? 'Getting location…' : 'Check in now'}</Button>}
        {editable && nextAction === 'out' && <Button className="big-btn" icon={locating === 'out' ? Loader2 : LogOut} disabled={locating !== null} onClick={checkOut}>{locating === 'out' ? 'Getting location…' : 'Check out now'}</Button>}
        {editable && nextAction === 'send' && <>
          {missing.length > 0 && <span className="t-caption t-muted" style={{ textAlign: 'center' }}>Still to do: {missing.join(' · ')}</span>}
          <div className="row">
            {st === 'Sent back to fix' && <Button variant="secondary" className="big-btn" icon={PenLine} onClick={() => setAct('fix')}>Correct times</Button>}
            <Button className="big-btn" icon={Send} disabled={missing.length > 0 || sending} onClick={() => setAct('send')}>{st === 'Sent back to fix' ? 'Send again' : 'Send record'}</Button>
          </div>
        </>}
        <Button size="sm" variant="ghost" icon={TriangleAlert} onClick={() => setAct('report')}>Report a problem</Button>
      </div>}

      {act === 'reason' && <NotDoneModal task={reasonFor} current={v.taskReasons?.[reasonFor]} onClose={() => setAct(null)} onSave={r => { setTask(reasonFor, false, r); setAct(null) }} />}
      {act === 'send' && <Modal title={st === 'Sent back to fix' ? 'Send it again?' : 'Send your record?'} sub="You can’t change it after sending." onClose={() => setAct(null)}
        footer={<><Button variant="secondary" onClick={() => setAct(null)}>Not yet</Button><Button icon={Send} disabled={sending} onClick={send}>{sending ? 'Sending…' : 'Send'}</Button></>}>
        <dl className="kv" style={{ gridTemplateColumns: '120px 1fr' }}>
          <dt>Times</dt><dd>{v.checkIn} – {v.checkOut} <span className="t-muted">(planned {v.start}–{v.end})</span></dd>
          <dt>Tasks done</dt><dd>{(v.tasksDone ?? []).length} of {plan?.tasks.length ?? 0}{Object.keys(v.taskReasons ?? {}).length > 0 && <div className="t-caption" style={{ color: 'var(--status-warning)' }}>Not done: {Object.entries(v.taskReasons!).map(([k, r]) => `${k} (${r})`).join(', ')}</div>}</dd>
          <dt>Location</dt><dd>{v.place}</dd>
          <dt>Note</dt><dd>{(note.trim() || v.cgNote) ? `“${note.trim() || v.cgNote}”` : 'None'}</dd>
        </dl>
      </Modal>}
      {act === 'fix' && <FixTimes v={v} onClose={() => setAct(null)} />}
      {act === 'report' && <ReportIncident visit={v} onClose={() => setAct(null)} onDone={iid => nav(`/incidents/${iid}?from=${encodeURIComponent(`/visits/${v.id}`)}`)} />}
    </>
  )
}

function NotDoneModal({ task, current, onClose, onSave }: { task: string; current?: string; onClose: () => void; onSave: (r: string) => void }) {
  const [r, setR] = useState(current ?? '')
  const [tried, setTried] = useState(false)
  const bad = r.trim().length < 5
  return (
    <Modal title={`Not done: ${task}`}  onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => { setTried(true); if (!bad) onSave(r.trim()) }}>Save</Button></>}>
      <Field label="Why wasn’t it done?" required error={tried && bad ? 'Write a short reason (at least 5 letters).' : undefined}><Textarea autoFocus value={r} onChange={e => setR(e.target.value)} error={tried && bad} placeholder="e.g. she said no today" /></Field>
    </Modal>
  )
}

/** After a record is sent back, the caregiver corrects the times. The first times are kept (BRD APP-04). */
function FixTimes({ v, onClose }: { v: Visit; onClose: () => void }) {
  const s = useStore()
  const online = useOnline()
  const [inAt, setIn] = useState(v.checkIn ?? v.start)
  const [outAt, setOut] = useState(v.checkOut ?? v.end)
  const [why, setWhy] = useState('')
  const [tried, setTried] = useState(false)
  const badTime = !inAt || !outAt || outAt <= inAt
  const badWhy = why.trim().length < 5
  const same = inAt === v.checkIn && outAt === v.checkOut
  const save = () => {
    setTried(true); if (badTime || badWhy || same) return
    if (!online()) return
    const line = `Changed times from ${v.checkIn}–${v.checkOut} to ${inAt}–${outAt}: ${why.trim()}`
    s.setVisits(x => x.map(y => y.id === v.id ? { ...y, checkIn: inAt, checkOut: outAt, original: y.original ?? { checkIn: y.checkIn, checkOut: y.checkOut }, corrections: [...(y.corrections ?? []), { by: s.me.name, at: stampNow(), why: line }] } : y))
    s.log({ type: 'Visit', action: 'Corrected visit times', record: `Visit #${v.id.slice(1)}`, before: `${v.checkIn}–${v.checkOut}`, after: `${inAt}–${outAt}`, reason: why.trim() })
    s.toast('Times corrected. Now send it again.'); onClose()
  }
  return (
    <Modal title="Correct the times" sub="Your first times are kept." onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={PenLine} onClick={save}>Save correction</Button></>}>
      <div className="grid g-2">
        <Field label="I arrived at" required><Input type="time" value={inAt} onChange={e => setIn(e.target.value)} error={tried && badTime} /></Field>
        <Field label="I left at" required error={tried && badTime ? 'Leaving must be after arriving.' : undefined}><Input type="time" value={outAt} onChange={e => setOut(e.target.value)} error={tried && badTime} /></Field>
      </div>
      <div className="hint">Planned {v.start}–{v.end}. You recorded {v.checkIn}–{v.checkOut}.</div>
      {tried && same && <AlertBanner tone="warning" title="Nothing changed">Change at least one time.</AlertBanner>}
      <Field label="What happened?" required error={tried && badWhy ? 'Explain (at least 5 letters).' : undefined}><Textarea value={why} onChange={e => setWhy(e.target.value)} error={tried && badWhy} placeholder="e.g. I forgot to check out at 16:00" /></Field>
    </Modal>
  )
}
