import { useState } from 'react'
import { Lock, Eye, EyeOff, Smartphone, LogOut, RotateCcw, WifiOff } from 'lucide-react'
import { useStore, resetDemoData } from '../data/store'
import { AlertBanner, Button, ConfirmDialog, Field, GRow, Input, PageHead, Toggle } from '../components/ui'

export default function Settings() {
  const s = useStore()
  const [pw, setPw] = useState({ now: '', next: '', again: '' })
  const [show, setShow] = useState(false)
  const [tried, setTried] = useState(false)
  const [resetting, setResetting] = useState(false)
  const pwErr = !pw.now ? 'Enter your current password.' : pw.next.length < 8 ? 'Your new password needs at least 8 characters.' : !/[0-9]/.test(pw.next) || !/[A-Za-z]/.test(pw.next) ? 'Use at least one letter and one number.' : pw.next !== pw.again ? 'The two new passwords don’t match.' : ''

  return (
    <>
      <PageHead title="Settings" />
      <div className="sec-title"><span>Password</span></div>
      <div className="card card-pad col" style={{ gap: 14 }}>
        {tried && pwErr && <AlertBanner tone="danger" title={pwErr} />}
        <Field label="Current password"><Input icon={Lock} type={show ? 'text' : 'password'} value={pw.now} onChange={e => setPw({ ...pw, now: e.target.value })} /></Field>
        <Field label="New password" helper="8+ characters, a letter and a number"><Input icon={Lock} type={show ? 'text' : 'password'} value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} /></Field>
        <Field label="New password again"><Input icon={Lock} type={show ? 'text' : 'password'} value={pw.again} onChange={e => setPw({ ...pw, again: e.target.value })} /></Field>
        <button className="link-btn row" style={{ gap: 6, alignSelf: 'flex-start' }} onClick={() => setShow(!show)}>{show ? <EyeOff size={15} /> : <Eye size={15} />}{show ? 'Hide' : 'Show'}</button>
        <Button onClick={() => { setTried(true); if (pwErr) return; setPw({ now: '', next: '', again: '' }); setTried(false); s.log({ type: 'Access', action: 'Changed own password', record: s.me.name }); s.toast('Password changed') }}>Change password</Button>
      </div>

      <div className="sec-title"><span>Signed in</span></div>
      <div className="group">
        <GRow icon={Smartphone} title="This phone" sub="Active now" end={<span className="chip chip-success">This device</span>} />
        <GRow icon={LogOut} title="Sign out of other devices" chevron onClick={() => { s.log({ type: 'Access', action: 'Signed out of other devices', record: s.me.name }); s.toast('Signed out everywhere else') }} />
      </div>

      <div className="sec-title"><span>Demo</span></div>
      <div className="group">
        <GRow icon={WifiOff} title="Try it: no internet" end={<Toggle on={s.offline} label="Pretend there is no internet" onChange={v => s.setOffline(v)} />} />
        <GRow icon={RotateCcw} title="Reset demo data" chevron onClick={() => setResetting(true)} />
      </div>
      {resetting && <ConfirmDialog title="Reset demo data?" text="Your changes go and the sample data comes back." confirm="Reset demo data" danger onClose={() => setResetting(false)} onConfirm={resetDemoData} />}
    </>
  )
}
