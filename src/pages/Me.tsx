import { useState } from 'react'
import { Upload, FileText, Phone, Mail, MapPin, HeartHandshake, CalendarOff, Info } from 'lucide-react'
import { useStore, fmtDate, stampNow } from '../data/store'
import { TODAY, addDays } from '../data/seed'
import { CgRequirement, Requirement, ShownStatus, forCaregiver, readiness, runsOutSoon, shown } from '../data/hr'
import { AlertBanner, Avatar, Button, Chip, ChipTone, Field, GRow, Input, Modal, PageHead, Textarea } from '../components/ui'
import { useOnline } from '../components/CareActions'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const long = (d?: string) => d ? fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const tone = (s: ShownStatus): ChipTone => s === 'Checked' ? 'success' : s === 'Rejected' || s === 'Expired' ? 'danger' : s === 'Waiting for check' ? 'info' : s === 'Missing' ? 'warning' : 'neutral'
const readyTone = (s: string): ChipTone => s === 'Ready to work' ? 'success' : s === 'Ready, with reminders' ? 'warning' : s === 'Not ready' ? 'danger' : 'neutral'

export default function Me() {
  const s = useStore()
  const g = s.caregiver(s.me.caregiverId)!
  const hr = s.users.find(u => u.role === 'HR Officer' && u.status === 'Active')
  const r = readiness(g, s.cgReqs)
  const items = forCaregiver(g, s.cgReqs)
  const off = s.timeOff.filter(t => t.caregiverId === g.id && t.status === 'Booked').sort((a, b) => b.from.localeCompare(a.from))
  const [sending, setSending] = useState<Requirement | null>(null)
  const call = hr ? `tel:${hr.phone.replace(/[^\d+]/g, '')}` : undefined
  return (
    <>
      <PageHead title="My details" />
      <div className="card profile">
        <Avatar name={g.name} size="lg" />
        <div className="grow">
          <div className="t-h2">{g.name}</div>
          <div className="t-small t-muted">{g.type} · {s.branchName(g.branch)}</div>
          <div style={{ marginTop: 6 }}><Chip tone={readyTone(r.state)}>{r.state}</Chip></div>
        </div>
      </div>
      {r.blocking.map(b => <AlertBanner key={b} tone="danger" title={b} />)}
      {r.warnings.map(w => <AlertBanner key={w} tone="warning" title={w} />)}

      <div className="sec-title"><span>Documents</span></div>
      <div className="group">{items.map(({ def, rec }) => {
        const st = shown(rec); const soon = runsOutSoon(rec)
        const canSend = def.checkedBy === 'HR Officer' && (['Missing', 'Rejected', 'Expired'].includes(st) || soon || !!rec?.asked)
        const sub = st === 'Rejected' && rec?.reason ? `HR: ${rec.reason}` : rec?.asked ? `HR asked: ${rec.asked}` : def.checkedBy === 'Care Supervisor' ? 'With your supervisor' : def.renewMonths === null ? 'No end date' : rec?.expiry ? `Runs out ${long(rec.expiry)}` : 'No date yet'
        return <GRow key={def.id} icon={FileText} tone={st === 'Checked' && !soon ? 'success' : st === 'Waiting for check' ? 'info' : st === 'Rejected' || st === 'Expired' ? 'danger' : 'warning'} title={def.name} sub={sub} subTone={st === 'Rejected' ? 'danger' : rec?.asked ? 'info' : soon ? 'warning' : undefined}
          end={<span className="g-end"><Chip tone={tone(st)}>{st}</Chip>{canSend && <Button size="sm" icon={Upload} onClick={() => setSending(def)}>Send</Button>}</span>} />
      })}</div>

      <div className="sec-title"><span>When I work</span></div>
      <div className="card card-pad col" style={{ gap: 10 }}>
        <div className="days">{[1, 2, 3, 4, 5, 6, 0].map(d => <span key={d} className={g.days.includes(d) ? 'on' : ''}>{DAYS[d][0]}</span>)}</div>
        <div className="t-small t-muted">{g.from} – {g.to} · up to {g.maxHours} h a week</div>
      </div>

      <div className="sec-title"><span>Time off</span></div>
      <div className="group">{off.length === 0 ? <GRow icon={CalendarOff} title="None booked" /> : off.map(t => (
        <GRow key={t.id} icon={CalendarOff} title={`${long(t.from)}${t.to !== t.from ? ` – ${long(t.to)}` : ''}`} sub={t.type} end={<Chip tone={t.to < TODAY ? 'neutral' : 'info'}>{t.to < TODAY ? 'Taken' : 'Booked'}</Chip>} />))}</div>

      <div className="sec-title"><span>Contact</span></div>
      <div className="group">
        <GRow icon={Phone} title={g.phone} />
        <GRow icon={Mail} title={g.email} />
        <GRow icon={MapPin} title={g.address} />
        <GRow icon={HeartHandshake} title={`${g.emergency.name} (${g.emergency.relationship})`} sub={g.emergency.phone} />
      </div>

      <div className="group"><GRow icon={Info} tone="info" title="Time off or a change?" sub={hr ? `Call ${hr.name}, HR` : 'Call HR'} href={call} end={call ? <span className="link-btn">Call</span> : undefined} /></div>
      {sending && <SendDocument def={sending} rec={s.cgReqs.find(x => x.caregiverId === g.id && x.reqId === sending.id)} onClose={() => setSending(null)} />}
    </>
  )
}

/** Send a document to HR. Same rule as the HR portal: it stays "Waiting for check" until HR checks it. The old file is kept. */
export function SendDocument({ def, rec, onClose }: { def: Requirement; rec?: CgRequirement; onClose: () => void }) {
  const s = useStore()
  const online = useOnline()
  const [file, setFile] = useState<File | null>(null)
  const [expiry, setExpiry] = useState(def.renewMonths ? addDays(def.renewMonths * 30) : '')
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const errFile = !file ? 'Take a photo or choose a file.' : !/\.(pdf|jpe?g|png|heic|docx?)$/i.test(file.name) ? 'Use a photo, PDF or Word file.' : file.size > 10 * 1024 * 1024 ? 'The file is bigger than 10 MB.' : ''
  const errExp = def.renewMonths !== null && (!expiry || expiry <= TODAY) ? 'Choose the date on the document when it runs out.' : ''
  const save = () => {
    setTried(true); if (errFile || errExp || busy) return
    if (!online()) return
    setBusy(true)
    const g = s.caregiver(s.me.caregiverId)!
    const old = rec?.file ? [{ file: rec.file, uploaded: rec.uploaded ?? TODAY, expiry: rec.expiry, outcome: rec.status === 'Checked' ? 'Replaced' : rec.status }] : []
    const next: CgRequirement = { ...(rec ?? { id: 'cr' + Date.now(), caregiverId: g.id, reqId: def.id, previous: [], history: [] }),
      status: 'Waiting for check', file: file!.name, uploadedBy: `${g.name} (caregiver portal)`, uploaded: TODAY, expiry: expiry || undefined, checkedBy: undefined, checkedDate: undefined, reason: undefined, asked: undefined,
      previous: [...old, ...(rec?.previous ?? [])], history: [...(rec?.history ?? []), { by: g.name, at: stampNow(), text: `Sent ${file!.name}${note.trim() ? ` — ${note.trim()}` : ''}.` }] }
    s.setCgReqs(x => rec ? x.map(y => y.id === rec.id ? next : y) : [...x, next])
    s.log({ type: 'Document', action: `Sent ${def.name}`, record: g.name, after: 'Waiting for check' })
    s.toast(`${def.name} sent. HR will check it.`); onClose()
  }
  return (
    <Modal title={`Send ${def.name}`} sub="A clear photo of the whole page." onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={Upload} disabled={busy} onClick={save}>{busy ? 'Sending…' : 'Send to HR'}</Button></>}>
      <Field label="Photo or file" required error={tried && errFile ? errFile : undefined} helper="Photo, PDF or Word, up to 10 MB">
        <input type="file" accept="image/*,.pdf,.doc,.docx" capture="environment" onChange={e => setFile(e.target.files?.[0] ?? null)} />
      </Field>
      {def.renewMonths !== null && <Field label="Runs out on" required error={tried && errExp ? errExp : undefined}><Input type="date" min={addDays(1)} value={expiry} onChange={e => setExpiry(e.target.value)} error={tried && !!errExp} /></Field>}
      <Field label="Note for HR (optional)"><Textarea value={note} onChange={e => setNote(e.target.value)}  /></Field>
      <div className="hint">HR checks it before it counts.{rec?.file ? (rec.status === 'Checked' && runsOutSoon(rec) ? ' Your old copy counts until then.' : ' Your old copy is kept.') : ''}</div>
    </Modal>
  )
}
