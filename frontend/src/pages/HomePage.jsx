import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowDown, ArrowRight, ArrowUpRight, AudioLines, Check,
  ChevronDown, Headphones, Lightbulb, Mail, MapPin,
  Music2, Play, Radio, Sparkles, Speaker, Volume2,
} from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import Reveal from '../components/Reveal.jsx'
import SectionHeading from '../components/SectionHeading.jsx'
import Lightbox from '../components/Lightbox.jsx'
import YouTubeEmbed from '../components/YouTubeEmbed.jsx'
import { getWhatsAppUrl } from '../services/contact.js'
import { API_BASE } from '../services/apiConfig.js'
import truckImage from '../assets/dj-truck-concept.webp'
import soundImage from '../assets/sound-system-concept.webp'
import stageImage from '../assets/event-stage-sample.jpeg'

const serviceCards = [
  { icon: Radio, number: '01', title: 'DJ sound truck', text: 'A mobile sound and light setup for a celebration on the move.' },
  { icon: Music2, number: '02', title: 'Brass & procession', text: 'A traditional band feel with room for the whole family to join in.' },
  { icon: Lightbulb, number: '03', title: 'Lighting & truss', text: 'Colour, movement and a little more drama after sunset.' },
]

const galleryItems = [
  { src: truckImage, alt: 'Illustrative DJ sound truck in an Indian wedding procession at dusk', title: 'Sound on, lights up', label: 'CONCEPT VISUAL', size: 'gallery-wide' },
  { src: stageImage, alt: 'A decorated wedding event stage illuminated with colourful lights', title: 'A stage ready for the celebration', label: 'SAMPLE STAGE · NOT BAND MEDIA', size: '' },
  { src: soundImage, alt: 'Illustrative close view of a mobile speaker and lighting rig', title: 'Built around the sound', label: 'CONCEPT VISUAL', size: '' },
]

const faqs = [
  ['Which services are available?', 'The service cards are examples for this design preview. The final list will be updated after the owner confirms the offerings.'],
  ['Where does the band travel?', 'Service areas have not been added yet. Contact details and locations will be confirmed before launch.'],
  ['How do I enquire about an event?', 'Send a booking request through the event form. It remains pending until an administrator confirms the date and time.'],
]
const mediaBase = API_BASE.replace(/\/api$/, '')
async function getPublicCollection(path) {
  const response = await fetch(`${API_BASE}/${path}`)
  if (!response.ok) throw new Error('Public content is not available.')
  const result = await response.json()
  return Array.isArray(result.data) ? result.data : []
}

function getYouTubeVideoId(value) {
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    let id = ''
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || ''
    else if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtube-nocookie.com') {
      id = url.searchParams.get('v') || url.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1] || ''
    }
    return /^[\w-]{11}$/.test(id) ? id : ''
  } catch {
    return ''
  }
}

function GalleryVideo({ item }) {
  const source = item.youtubeUrl || item.mediaUrl
  const videoId = getYouTubeVideoId(source)
  if (videoId) return <YouTubeEmbed videoId={videoId} title={item.title} />
  if (/\.(?:mp4|webm|ogg)(?:$|[?#])/i.test(source)) {
    return <video className="video-screen video-direct" src={source} controls preload="none" aria-label={item.title} />
  }
  return <a className="video-screen video-external" href={source} target="_blank" rel="noreferrer">Open video: {item.title} <ArrowUpRight size={18} /></a>
}

function Hero({ content }) {
  const reduceMotion = useReducedMotion()
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero-image" style={{ backgroundImage: `url(${truckImage})` }} />
      <div className="hero-scrim" />
      <div className="hero-grain" />
      <div className="hero-content page-width">
        <motion.div initial={reduceMotion ? false : { opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="hero-copy">
          <span className="concept-pill"><span className="live-dot" /> Concept preview · sample visual</span>
          <p className="hero-kicker"><span /> SOUND THAT MOVES WITH YOU</p>
          <h1 id="hero-title">{content?.heading || <>Make way<br />for the <i>baraat.</i></>}</h1>
          <p className="hero-summary">{content?.description || 'A sound truck, a street full of dancing, and a celebration that finds its own rhythm.'}</p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/book">Request an event date <ArrowUpRight size={17} /></Link>
            <a className="button button-quiet" href="#experience"><span className="play-outline"><Play size={12} fill="currentColor" /></span> Explore the experience</a>
          </div>
          <div className="hero-footnote"><span className="hero-line" />Sample copy · replace with your story and real event media</div>
        </motion.div>
        <motion.div className="hero-side-note" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7, duration: 0.8 }}>
          <span>01 / 04</span><span className="vertical-rule" /><span>A CELEBRATION IN MOTION</span>
        </motion.div>
      </div>
      <a className="scroll-cue" href="#experience" aria-label="Scroll to the experience"><span>SCROLL TO EXPLORE</span><ArrowDown size={14} /></a>
      <div className="hero-edge-label"><AudioLines size={16} /> SOUND · LIGHT · PROCESSION</div>
    </section>
  )
}

function AboutSection({ content }) {
  return (
    <section className="about-section section-pad" id="about">
      <div className="page-width about-grid">
        <Reveal className="about-intro">
          <p className="eyebrow"><span /> A DIFFERENT KIND OF ARRIVAL</p>
          <h2>{content?.heading || <>When the street<br />becomes the <i>dance floor.</i></>}</h2>
        </Reveal>
        <Reveal className="about-copy" delay={0.12}>
          <p className="about-lede">The best celebrations have a way of pulling everyone in.</p>
          <p>{content?.description || 'This is a sample introduction for the band. Replace it with the real story: the people behind the sound, how the procession comes together, and what makes your celebrations feel like yours.'}</p>
          <a className="text-link" href="#setup">Meet the setup <ArrowRight size={16} /></a>
        </Reveal>
        <div className="about-bottom-line"><span>MADE FOR THE MOMENTS THAT MOVE</span><span>01 — THE EXPERIENCE</span></div>
      </div>
    </section>
  )
}

function ExperienceSection({ services, content }) {
  const cards = services.length ? services.map((service, index) => ({ icon: [Radio, Music2, Lightbulb][index % 3], number: String(index + 1).padStart(2, '0'), title: service.title, text: service.description, priceAmount: service.priceAmount })) : serviceCards
  return (
    <section className="experience-section section-pad" id="experience">
      <div className="page-width">
        <Reveal><SectionHeading eyebrow="THE EXPERIENCE" number="01" title={content?.heading || <>A little more than<br /><i>just a sound system.</i></>} description={content?.description || "A sample service lineup. Final offerings are subject to confirmation with the band owner."} /></Reveal>
        <div className="service-grid">
          {cards.map(({ icon: Icon, number, title, text, priceAmount }, index) => (
            <Reveal key={number} delay={index * 0.1} className="service-card-wrap">
              <article className="service-card">
                <div className="service-card-top"><span>{number} / 03</span><span className="service-icon"><Icon size={22} strokeWidth={1.5} /></span></div>
                <h3>{title}</h3>
                <p>{text}</p>
                <div className="service-card-foot"><span>{priceAmount != null ? `From ₹${Number(priceAmount).toLocaleString('en-IN')}` : services.length ? 'Ask for details' : 'Sample service'}</span><ArrowUpRight size={16} /></div>
              </article>
            </Reveal>
          ))}
        </div>
        <div className="service-note"><Sparkles size={15} /><span>Every detail shown here is sample copy. Confirm the service list before publishing.</span></div>
      </div>
    </section>
  )
}

function SetupSection({ content }) {
  return (
    <section className="setup-section section-pad" id="setup">
      <div className="page-width">
        <Reveal><SectionHeading eyebrow="THE MOBILE SETUP" number="02" title={content?.heading || <>Built to bring<br /><i>the energy along.</i></>} description={content?.description || 'A concept showcase for the truck and equipment. Replace with photos and verified details of the actual setup.'} /></Reveal>
        <Reveal className="setup-showcase" delay={0.08}>
          <div className="setup-image-wrap">
            <img src={soundImage} alt="Concept image of a mobile DJ speaker and lighting setup" loading="lazy" />
            <span className="image-tag">CONCEPT IMAGE</span>
            <span className="setup-image-caption">SOUND TRAVELS. THE PARTY FOLLOWS.</span>
          </div>
          <div className="setup-details">
            <div className="setup-intro"><p className="eyebrow"><span /> BUILT FOR THE ROAD</p><h3>Presence you can<br />feel before the <i>first beat.</i></h3><p className="muted-copy">Sample description. Add the real truck, sound equipment and lighting details here once confirmed.</p></div>
            <div className="equipment-list">
              <div><Speaker size={18} /><span>Sound system</span><small>DETAILS TO CONFIRM</small></div>
              <div><Lightbulb size={18} /><span>Lighting & truss</span><small>DETAILS TO CONFIRM</small></div>
              <div><Volume2 size={18} /><span>Mobile setup</span><small>DETAILS TO CONFIRM</small></div>
            </div>
            <a className="text-link" href="#gallery">See the visuals <ArrowRight size={16} /></a>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

function GallerySection({ onSelectImage, items = galleryItems, content }) {
  return (
    <section className="gallery-section section-pad" id="gallery">
      <div className="page-width">
        <Reveal><SectionHeading eyebrow="A FEELING IN FRAMES" number="03" title={content?.heading || <>The night, in<br /><i>colour and motion.</i></>} description={content?.description || "Tap an image to preview it. Concept imagery and the sample event photo are clearly marked."} /></Reveal>
        <div className="gallery-grid">
          {items.map((item, index) => (
            <Reveal className={`gallery-item ${item.size}`} delay={index * 0.08} key={item.title}>
              <button type="button" className="gallery-button" onClick={() => onSelectImage(item)} aria-label={`Open image: ${item.title}`}>
                <img src={item.src} alt={item.alt} loading="lazy" />
                <span className="gallery-overlay"><span className="gallery-label">{item.label}</span><span className="gallery-title">{item.title}</span><span className="gallery-open"><ArrowUpRight size={20} /></span></span>
              </button>
            </Reveal>
          ))}
        </div>
        <div className="gallery-bottom"><span><span className="live-dot" /> 03 VISUALS · SAMPLE MEDIA</span><a href="#contact">Ask about your celebration <ArrowRight size={15} /></a></div>
      </div>
    </section>
  )
}

function FilmsSection({ content, videos = [] }) {
  return (
    <section className="films-section section-pad" id="films">
      <div className="page-width films-grid">
        <Reveal><SectionHeading eyebrow="THE MOVING PICTURE" number="04" title={content?.heading || <>Feel the<br /><i>whole moment.</i></>} description={content?.description || "Event films will live here once the band's YouTube videos are supplied."} /></Reveal>
        <div className={videos.length > 1 ? 'films-video-list' : ''}>
          {videos.length ? videos.map((item, index) => <Reveal className="video-placeholder" delay={index ? 0.04 : 0.1} key={item.id || item.title}>
            <GalleryVideo item={item} />
            <div className="video-placeholder-copy"><div><span className="eyebrow"><span /> {item.category || 'BAND FILM'}</span><h3>{item.title}</h3></div><a className="video-annotation video-open-link" href={item.youtubeUrl || item.mediaUrl} target="_blank" rel="noreferrer">Open video <ArrowUpRight size={14} /></a></div>
          </Reveal>) : <Reveal className="video-placeholder" delay={0.1}>
            <YouTubeEmbed videoId="" title="Band event film" />
            <div className="video-placeholder-copy"><div><span className="eyebrow"><span /> FIRST FILM, COMING SOON</span><h3>Your celebrations<br />belong on the <i>big screen.</i></h3></div><span className="video-annotation">No video has<br />been added yet.</span></div>
          </Reveal>}
        </div>
      </div>
    </section>
  )
}

function ReviewsSection({ testimonials = [], content }) {
  return (
    <section className="reviews-section section-pad" id="reviews">
      <div className="page-width reviews-layout">
        <Reveal><SectionHeading eyebrow="KIND WORDS" number="05" title={content?.heading || <>The best review<br />is a <i>full dance floor.</i></>} description={content?.description || "We will add real, approved customer feedback here when it is available."} /></Reveal>
        {testimonials.length ? <div className="admin-public-reviews">{testimonials.map((review) => <article key={review.id}><span aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}</span><p>“{review.review}”</p><strong>{review.customerName}</strong></article>)}</div> : <Reveal className="review-empty" delay={0.1}>
          <span className="quote-mark">“</span>
          <div><h3>Real words, from real celebrations.</h3><p>Verified reviews will appear here once the owner shares approved customer feedback. No sample reviews have been invented for this preview.</p></div>
          <span className="review-stamp"><Music2 size={18} /><span>REAL<br />MOMENTS</span></span>
        </Reveal>}
      </div>
    </section>
  )
}

function FAQSection({ content }) {
  return (
    <section className="faq-section section-pad" id="faq">
      <div className="page-width faq-grid">
        <Reveal><SectionHeading eyebrow="A FEW DETAILS" title={content?.heading || <>Good to<br /><i>know.</i></>} description={content?.description || 'Helpful information will be finalized with the band owner.'} /></Reveal>
        <Reveal className="faq-list" delay={0.1}>
          {faqs.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={17} /></summary><p>{answer}</p></details>)}
        </Reveal>
      </div>
    </section>
  )
}

function ContactSection({ content }) {
  const whatsappUrl = getWhatsAppUrl()
  return (
    <section className="contact-section" id="contact">
      <div className="contact-orb contact-orb-one" /><div className="contact-orb contact-orb-two" />
      <div className="page-width contact-content">
        <Reveal>
          <p className="eyebrow"><span /> LET’S MAKE AN ENTRANCE</p>
          <h2>{content?.heading || <>Your date.<br />Your people.<br /><i>One big sound.</i></>}</h2>
          <p className="contact-copy">{content?.description || 'Tell us what you’re celebrating. Send an event request and the team can review your date.'}</p>
          <Link className="button button-primary contact-booking-link" to="/book">Request an event date <ArrowUpRight size={17} /></Link>
          {whatsappUrl ? (
            <a className="button button-light" href={whatsappUrl} target="_blank" rel="noreferrer">Message on WhatsApp <ArrowUpRight size={17} /></a>
          ) : (
            <span className="button button-light button-disabled" aria-disabled="true">WhatsApp number not configured</span>
          )}
          <p className="contact-disclaimer">{whatsappUrl ? 'WhatsApp opens a prefilled enquiry to the configured business number.' : 'Add the verified business number to frontend/.env.local to activate WhatsApp.'}</p>
        </Reveal>
        <Reveal className="contact-side" delay={0.12}>
          <div className="contact-card-top"><AudioLines size={24} /><span>CONTACT / 06</span></div>
          <p className="contact-card-title">The details<br />are almost <i>in tune.</i></p>
          <div className="contact-detail"><MapPin size={17} /><span>Service area</span><strong>{content?.additionalContent?.serviceArea || 'To be confirmed'}</strong></div>
          <div className="contact-detail"><Mail size={17} /><span>Phone & email</span><strong>{[content?.additionalContent?.phone, content?.additionalContent?.email].filter(Boolean).join(' · ') || 'Details to be supplied'}</strong></div>
          <div className="contact-card-note"><Check size={15} /> Requests stay pending until approved.</div>
        </Reveal>
      </div>
    </section>
  )
}

export default function HomePage() {
  const [selectedImage, setSelectedImage] = useState(null)
  const [publicContent, setPublicContent] = useState({ services: [], gallery: [], testimonials: [], sections: {} })
  const closeImage = useCallback(() => setSelectedImage(null), [])

  useEffect(() => {
    let active = true
    Promise.allSettled([getPublicCollection('services'), getPublicCollection('gallery'), getPublicCollection('testimonials'), getPublicCollection('content')]).then((results) => {
      if (!active) return
      const [services, gallery, testimonials, sections] = results.map((result) => result.status === 'fulfilled' ? result.value : [])
      setPublicContent({ services, gallery, testimonials, sections: Object.fromEntries(sections.map((section) => [section.sectionIdentifier, section])) })
    })
    return () => { active = false }
  }, [])

  const galleryImages = publicContent.gallery.filter((item) => item.mediaType === 'image').map((item, index) => ({ src: item.mediaUrl.startsWith('/') ? `${mediaBase}${item.mediaUrl}` : item.mediaUrl, alt: item.title, title: item.title, label: item.category || 'BAND GALLERY', size: index === 0 ? 'gallery-wide' : '' }))
  const galleryVideos = publicContent.gallery.filter((item) => item.mediaType === 'video')

  return (
    <>
      <div className="preview-banner"><span className="live-dot" /> PHASE 2 DESIGN PREVIEW <span className="preview-divider">·</span> SAMPLE BRAND & COPY — OWNER DETAILS TO COME</div>
      <Navbar />
      <main>
        <Hero content={publicContent.sections.hero} />
        <div className="ticker" aria-label="Sound, light, procession, celebration"><div className="ticker-track">{Array.from({ length: 2 }).map((_, index) => <span key={index}>SOUND <b>✳</b> LIGHT <b>✳</b> PROCESSION <b>✳</b> CELEBRATION <b>✳</b> SOUND <b>✳</b> LIGHT <b>✳</b> PROCESSION <b>✳</b></span>)}</div></div>
        <AboutSection content={publicContent.sections.about} />
        <ExperienceSection services={publicContent.services} content={publicContent.sections.experience} />
        <SetupSection content={publicContent.sections.setup} />
        <GallerySection onSelectImage={setSelectedImage} items={galleryImages.length ? galleryImages : galleryItems} content={publicContent.sections.gallery} />
        <FilmsSection content={publicContent.sections.films} videos={galleryVideos} />
        <ReviewsSection testimonials={publicContent.testimonials} content={publicContent.sections.testimonials} />
        <FAQSection content={publicContent.sections.faq} />
        <ContactSection content={publicContent.sections.contact} />
      </main>
      <Footer socialLinks={publicContent.sections.social?.additionalContent || {}} />
      <a href="#contact" className="floating-contact" aria-label="Go to contact section"><MessageIcon /> <span>LET’S TALK</span><ArrowUpRight size={14} /></a>
      <Lightbox image={selectedImage} onClose={closeImage} />
    </>
  )
}

function MessageIcon() {
  return <span className="message-icon"><Headphones size={18} /></span>
}
