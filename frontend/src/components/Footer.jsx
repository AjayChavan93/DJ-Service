import { ArrowUpRight, Music2 } from 'lucide-react'

export default function Footer({ socialLinks = {} }) {
  const links = Object.entries(socialLinks).filter(([key, value]) => ['instagram', 'facebook', 'youtube', 'tiktok', 'linkedin', 'x', 'website'].includes(key) && /^https?:\/\//i.test(value || ''))
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <a className="brand" href="/#top" aria-label="Back to top">
          <span className="brand-mark"><Music2 size={19} /></span>
          <span className="brand-name">SOUND<span>TRUCK</span><small>DJ • BAND • CELEBRATIONS</small></span>
        </a>
        <p>Made for the moments that move with you.</p>
        <div className="footer-links">{links.map(([network, url]) => <a key={network} href={url} target="_blank" rel="noreferrer">{network}</a>)}<a className="footer-top" href="/#top">Back to top <ArrowUpRight size={15} /></a></div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} SoundTruck <em>Sample brand name — replace with the business name.</em></span>
        <span>Created for celebrations · service area to be confirmed.</span>
      </div>
    </footer>
  )
}
