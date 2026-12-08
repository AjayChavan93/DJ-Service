import { useState } from 'react'
import { ArrowUpRight, Menu, Music2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'

const links = [
  ['About', '#about'],
  ['Experiences', '#experience'],
  ['The setup', '#setup'],
  ['Gallery', '#gallery'],
  ['Contact', '#contact'],
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()
  const { pathname } = useLocation()

  function closeMenu() {
    setOpen(false)
  }

  return (
    <header className="site-header">
      <div className="nav-shell">
        <a className="brand" href="/" onClick={closeMenu} aria-label="Sound truck home">
          <span className="brand-mark"><Music2 size={19} strokeWidth={2.2} /></span>
          <span className="brand-name">SOUND<span>TRUCK</span><small>DJ • BAND • CELEBRATIONS</small></span>
        </a>

        <nav id="mobile-navigation" className={`nav-links ${open ? 'is-open' : ''}`} aria-label="Main navigation">
          {links.map(([label, href]) => (
            <a href={pathname === '/' ? href : `/${href}`} key={href} onClick={closeMenu}>{label}</a>
          ))}
          <Link className="nav-account-link" to="/book" onClick={closeMenu}>Book an event</Link>
          {user?.role === 'customer' && <Link className="nav-account-link" to="/account" onClick={closeMenu}>My bookings</Link>}
          {user?.role === 'admin' && <Link className="nav-account-link" to="/admin" onClick={closeMenu}>Admin</Link>}
          {user
            ? <button className="nav-account-link" type="button" onClick={() => { closeMenu(); void logout() }}>Sign out</button>
            : <Link className="nav-account-link" to="/login" onClick={closeMenu}>Sign in</Link>}
          <a className="nav-mobile-cta" href={pathname === '/' ? '#contact' : '/#contact'} onClick={closeMenu}>View contact details <ArrowUpRight size={16} /></a>
        </nav>

        <Link className="nav-cta" to="/book">Book an event <ArrowUpRight size={16} /></Link>
        <button
          className="menu-toggle"
          type="button"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </header>
  )
}
