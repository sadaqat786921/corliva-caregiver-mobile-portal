import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Home, ListChecks, CalendarDays, TriangleAlert, UserRound, SlidersHorizontal, LogOut, Bell, RotateCcw, ChevronRight } from 'lucide-react'
import { useStore, resetDemoData } from '../data/store'
import { cgState } from '../data/care'
import { forCaregiver, shown } from '../data/hr'
import { AlertBanner, Avatar, ConfirmDialog, Modal, Toasts } from './ui'

const NEW_NAV = [
  { to: '/', label: 'Getting started', icon: ListChecks, end: true, badge: 'start' },
  { to: '/me', label: 'My details', icon: UserRound, badge: '' },
]
const NAV = [
  { to: '/', label: 'Today', icon: Home, end: true, badge: '' },
  { to: '/visits', label: 'My visits', icon: CalendarDays, badge: 'visits' },
  { to: '/incidents', label: 'Incidents', icon: TriangleAlert, badge: '' },
  { to: '/me', label: 'My details', icon: UserRound, badge: '' },
]

export default function Shell() {
  const s = useStore()
  const nav = useNavigate()
  const loc = useLocation()
  const scroller = useRef<HTMLDivElement>(null)
  const [sheet, setSheet] = useState<null | 'bell' | 'me'>(null)
  const [confirm, setConfirm] = useState<null | 'out' | 'reset'>(null)
  const mine = s.visits.filter(v => v.caregiverId === s.me.caregiverId)
  const g = s.caregiver(s.me.caregiverId)
  const isNew = g?.status === 'Applicant'
  const menu = isNew ? NEW_NAV : NAV
  const detail = /^\/(visits|incidents)\/[^/]+/.test(loc.pathname)
  const unread = s.inbox.filter(n => !n.read).length
  const badges: Record<string, number> = {
    visits: mine.filter(v => ['Not sent yet', 'Sent back to fix'].includes(cgState(v))).length,
    start: g ? forCaregiver(g, s.cgReqs).filter(i => i.def.checkedBy !== 'Care Supervisor' && ['Missing', 'Rejected', 'Expired'].includes(shown(i.rec))).length : 0,
  }
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); setSheet(null) }, [loc.pathname])
  const go = (to: string) => { setSheet(null); nav(to) }

  return (
    <div className="screen">
      {!detail && (
        <header className="appbar">
          <div className="grow"><img src="./images/corliva-logo.svg" alt="CORLIVA" /></div>
          <button className="icon-btn" aria-label={`Alerts, ${unread} unread`} onClick={() => setSheet('bell')}><Bell size={19} />{unread > 0 && <span className="dot" />}</button>
          <button className="avatar-btn" aria-label="My account" onClick={() => setSheet('me')}>{s.me.initials}</button>
        </header>
      )}
      <div className="scroll" ref={scroller}>
        {s.offline && <AlertBanner tone="danger" title="No internet connection">You can look at your visits, but nothing can be saved until you’re back online.</AlertBanner>}
        <Outlet />
      </div>
      {!detail && (
        <nav className="tabbar" aria-label="Main menu">
          {menu.map(it => (
            <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `bn-item ${isActive ? 'active' : ''}`}>
              <span className="bn-icon"><it.icon size={22} />{it.badge && badges[it.badge] > 0 && <span className="bn-badge">{badges[it.badge]}</span>}</span>{it.label}
            </NavLink>))}
        </nav>
      )}
      <Toasts />

      {sheet === 'bell' && (
        <Modal title="Alerts" sub="Reading an alert doesn’t fix the problem — it stays on your list until it’s sorted." onClose={() => setSheet(null)}
          footer={<button className="btn btn-secondary" disabled={!unread} onClick={() => s.setInbox(i => i.map(n => ({ ...n, read: true })))}>Mark all as read</button>}>
          <div className="col" style={{ gap: 0 }}>
            {s.inbox.map(n => (
              <button key={n.id} className="menu-item" style={{ alignItems: 'flex-start' }} onClick={() => { s.setInbox(i => i.map(x => x.id === n.id ? { ...x, read: true } : x)); go(n.link) }}>
                <span style={{ width: 10, height: 10, borderRadius: 5, marginTop: 7, flexShrink: 0, background: n.read ? 'transparent' : `var(--status-${n.tone})` }} />
                <span><span style={{ display: 'block', fontWeight: n.read ? 500 : 700 }}>{n.title}</span><span className="t-caption t-muted" style={{ fontWeight: 400 }}>{n.body} · {n.at}</span></span>
              </button>))}
          </div>
        </Modal>)}

      {sheet === 'me' && (
        <Modal title="My account" onClose={() => setSheet(null)}>
          <div className="row" style={{ gap: 14 }}>
            <Avatar name={s.me.name} size="lg" />
            <div><div className="t-h3">{s.me.name}</div><div className="t-small t-muted">Caregiver · {s.branchName(s.me.branch)}</div><div className="t-caption t-muted">{s.agency.name}</div></div>
          </div>
          <div className="col" style={{ gap: 0 }}>
            <button className="menu-item" onClick={() => go('/me')}><UserRound />My details<ChevronRight className="chev" size={18} /></button>
            <button className="menu-item" onClick={() => go('/settings')}><SlidersHorizontal />Settings<ChevronRight className="chev" size={18} /></button>
            <button className="menu-item" onClick={() => { setSheet(null); setConfirm('reset') }}><RotateCcw />Reset demo data</button>
            <button className="menu-item danger" onClick={() => { setSheet(null); setConfirm('out') }}><LogOut />Log out</button>
          </div>
        </Modal>)}

      {confirm === 'out' && <ConfirmDialog title="Log out of CORLIVA?" text="You will need your email, password and security code to sign back in." confirm="Log out" onClose={() => setConfirm(null)} onConfirm={() => { s.signOut(); nav('/login') }} />}
      {confirm === 'reset' && <ConfirmDialog title="Reset demo data?" text="All changes you made in this working design will be removed and the original sample data comes back. You stay signed in." confirm="Reset demo data" danger onClose={() => setConfirm(null)} onConfirm={resetDemoData} />}
    </div>
  )
}
