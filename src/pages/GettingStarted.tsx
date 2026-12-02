import { useState } from 'react'
import { Upload, FileText, CheckCircle2, Phone, Camera } from 'lucide-react'
import { useStore, fmtDate } from '../data/store'
import { Requirement, ShownStatus, forCaregiver, shown } from '../data/hr'
import { Button, Chip, ChipTone, GRow } from '../components/ui'
import { SendDocument } from './Me'

const tone = (s: ShownStatus): ChipTone => s === 'Checked' ? 'success' : s === 'Rejected' || s === 'Expired' ? 'danger' : s === 'Waiting for check' ? 'info' : s === 'Missing' ? 'warning' : 'neutral'
const word = (s: ShownStatus) => s === 'Missing' ? 'Not sent yet' : s

/** What a new caregiver (applicant) sees until HR starts their work: the documents to send and what happens next. */
export default function GettingStarted() {
  const s = useStore()
  const g = s.caregiver(s.me.caregiverId)!
  const hr = s.users.find(u => u.role === 'HR Officer' && u.status === 'Active')
  const items = forCaregiver(g, s.cgReqs)
  const [sending, setSending] = useState<Requirement | null>(null)
  const forHr = items.filter(i => i.def.checkedBy !== 'Care Supervisor')
  const sent = forHr.filter(i => shown(i.rec) !== 'Missing').length
  const checked = forHr.filter(i => ['Checked', 'Not needed'].includes(shown(i.rec))).length
  const toSend = forHr.filter(i => ['Missing', 'Rejected', 'Expired'].includes(shown(i.rec)))
  const steps = [
    { title: 'Set up your account', text: '', done: true },
    { title: 'Send your documents', text: `${sent} of ${forHr.length} sent`, done: sent === forHr.length },
    { title: 'HR checks them', text: `${checked} of ${forHr.length} checked`, done: checked === forHr.length },
    { title: 'HR starts your work', text: '', done: false },
    { title: 'Your first visits appear', text: '', done: false },
  ]
  const now = steps.findIndex(x => !x.done)
  const call = hr ? `tel:${hr.phone.replace(/[^\d+]/g, '')}` : undefined
  return (
    <>
      <section className="hero">
        <div className="t-display">Welcome, {g.name.split(' ')[0]}</div>
        <div className="t-small" style={{ opacity: .9, marginTop: 2 }}>{toSend.length ? `${toSend.length} document${toSend.length > 1 ? 's' : ''} to send` : checked === forHr.length ? 'All checked — HR will set your first day' : 'All sent — HR is checking'}</div>
        <div className="progress"><span style={{ width: `${(checked / Math.max(forHr.length, 1)) * 100}%` }} /></div>
        <div className="t-caption" style={{ opacity: .85, marginTop: 6 }}>{checked} of {forHr.length} checked</div>
        <img src="./images/corliva-symbol-light.svg" alt="" aria-hidden />
      </section>

      <div className="sec-title"><span>Your documents</span></div>
      <div className="group">{items.map(({ def, rec }) => {
        const st = shown(rec); const sup = def.checkedBy === 'Care Supervisor'
        const sub = sup ? 'With your supervisor, after you start' : st === 'Rejected' && rec?.reason ? `HR: ${rec.reason}` : rec?.asked && st !== 'Checked' ? `HR asked: ${rec.asked}` : rec?.file ? `Sent ${rec.uploaded ? fmtDate(rec.uploaded) : ''}` : def.blocking ? 'Needed before visits' : 'Needed soon'
        return <GRow key={def.id} icon={FileText} tone={st === 'Checked' ? 'success' : st === 'Waiting for check' ? 'info' : st === 'Rejected' ? 'danger' : sup ? undefined : 'warning'} title={def.name} sub={sub} subTone={st === 'Rejected' ? 'danger' : rec?.asked && st !== 'Checked' ? 'info' : undefined}
          end={<span className="g-end">{sup && st === 'Missing' ? <Chip tone="neutral">Later</Chip> : <Chip tone={tone(st)}>{word(st)}</Chip>}
            {!sup && ['Missing', 'Rejected', 'Expired'].includes(st) && <Button size="sm" icon={Upload} onClick={() => setSending(def)}>{st === 'Missing' ? 'Send it' : 'Send again'}</Button>}</span>} />
      })}</div>
      <div className="hint" style={{ display: 'flex', gap: 6, alignItems: 'center', margin: '0 4px' }}><Camera size={14} />Lay it flat in good light, all four corners in.</div>

      <div className="sec-title"><span>What happens next</span></div>
      <div className="card" style={{ padding: '2px 16px' }}>{steps.map((x, k) => (
        <div key={x.title} className="vstep" style={{ padding: '12px 0', alignItems: 'center' }}>
          <span className={`step-dot ${x.done ? 'done' : k === now ? 'now' : ''}`}>{x.done ? <CheckCircle2 size={16} /> : k + 1}</span>
          <div className="grow"><div className="t-small t-medium">{x.title}</div>{x.text && <div className="t-caption t-muted">{x.text}</div>}</div>
        </div>))}</div>

      <div className="group"><GRow icon={Phone} tone="info" title="Questions?" sub={hr ? `Call ${hr.name}, HR` : 'Call HR'} href={call} end={call ? <span className="link-btn">Call</span> : undefined} /></div>
      {sending && <SendDocument def={sending} rec={s.cgReqs.find(x => x.caregiverId === g.id && x.reqId === sending.id)} onClose={() => setSending(null)} />}
    </>
  )
}
