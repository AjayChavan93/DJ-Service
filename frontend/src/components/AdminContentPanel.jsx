import { useEffect, useState } from 'react'
import { Check, ExternalLink, Pencil, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react'
import { adminApi } from '../services/adminApi.js'

const blank = {
  services: { title: '', description: '', image: '', priceAmount: '', priceCurrency: 'INR', active: true, displayOrder: 0 },
  gallery: { title: '', mediaType: 'image', mediaUrl: '', youtubeUrl: '', category: '', active: false, displayOrder: 0 },
  content: { sectionIdentifier: '', heading: '', description: '', imageUrl: '', additionalContent: '{}', active: true },
  testimonials: { customerName: '', review: '', rating: 5, active: false },
}
const title = { services: 'Services', gallery: 'Gallery', content: 'Website content', testimonials: 'Testimonials' }
const homepageSections = ['hero', 'about', 'experience', 'setup', 'gallery', 'films', 'testimonials', 'faq', 'contact', 'social']
const socialNetworks = ['instagram', 'facebook', 'youtube', 'tiktok', 'linkedin', 'x', 'website']

export default function AdminContentPanel({ type, onMessage }) {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(null)
  const [editing, setEditing] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function refresh() {
    setLoading(true); setError('')
    try {
      const data = await adminApi.list(type)
      setItems(data.services || data.items || data.sections || data.testimonials || [])
    } catch (requestError) { setError(requestError.message) } finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [type])

  function startEdit(item) {
    const value = Object.fromEntries(Object.keys(blank[type]).map((key) => [key, item[key] ?? blank[type][key]]))
    if (type === 'content') value.additionalContent = JSON.stringify(item.additionalContent || {}, null, 2)
    setForm({ ...blank[type], ...value }); setEditing(item.id)
  }
  function startNew() { setForm({ ...blank[type] }); setEditing('') }
  function close() { setForm(null); setEditing('') }

  function contentValue(key) {
    try { return JSON.parse(form.additionalContent || '{}')?.[key] || '' } catch { return '' }
  }

  function setContentValue(key, value) {
    let additionalContent = {}
    try { additionalContent = JSON.parse(form.additionalContent || '{}') } catch { /* The JSON editor will show its own validation error on save. */ }
    setForm({ ...form, additionalContent: JSON.stringify({ ...additionalContent, [key]: value }, null, 2) })
  }

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const payload = { ...form }
      if (type === 'content') payload.additionalContent = JSON.parse(payload.additionalContent || '{}')
      if (type === 'services') payload.priceAmount = payload.priceAmount === '' ? null : Number(payload.priceAmount)
      if (type === 'testimonials') payload.rating = Number(payload.rating)
      if (type === 'gallery' && payload.mediaType === 'image' && !payload.mediaUrl) throw new Error('Provide an image URL or upload a photo.')
      if (editing) await adminApi.update(type, editing, payload)
      else await adminApi.create(type, payload)
      onMessage(`${title[type]} ${editing ? 'updated' : 'created'}.`); close(); await refresh()
    } catch (requestError) { setError(requestError instanceof SyntaxError ? 'Additional content must be valid JSON.' : requestError.message) } finally { setBusy(false) }
  }

  async function remove(item) {
    if (!window.confirm(`Delete this ${type === 'content' ? 'content section' : type.slice(0, -1)}?`)) return
    setBusy(true); setError('')
    try { await adminApi.remove(type, item.id); onMessage(`${title[type]} item deleted.`); await refresh() }
    catch (requestError) { setError(requestError.message) } finally { setBusy(false) }
  }

  async function upload(file) {
    if (!file) return
    const formData = new FormData()
    formData.append('image', file); formData.append('title', form.title || file.name.replace(/\.[^.]+$/, ''))
    formData.append('category', form.category || ''); formData.append('active', String(form.active)); formData.append('displayOrder', String(form.displayOrder || 0))
    setBusy(true); setError('')
    try {
      const result = await adminApi.uploadImage(formData)
      onMessage(result.storageProvider === 'local-development'
        ? 'Cloudinary rejected the upload, so this development copy was stored locally. It must be uploaded to Cloudinary before production.'
        : 'Photo uploaded to the gallery.')
      close(); await refresh()
    }
    catch (requestError) { setError(requestError.message) } finally { setBusy(false) }
  }

  const field = (name, label, options = {}) => <label key={name} className={options.wide ? 'admin-editor-wide' : ''}>{label}{options.kind === 'textarea' ? <textarea value={form[name] ?? ''} maxLength={options.max} required={options.required} rows={options.rows || 3} onChange={(event) => setForm({ ...form, [name]: event.target.value })} /> : options.kind === 'select' ? <select value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })}>{options.choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select> : <input type={options.kind || 'text'} value={form[name] ?? ''} required={options.required} maxLength={options.max} min={options.min} max={options.maxVal} step={options.step} onChange={(event) => setForm({ ...form, [name]: event.target.value })} />}</label>
  const contentField = (name, label, kind = 'text') => <label key={name}>{label}<input type={kind} value={contentValue(name)} maxLength={kind === 'url' ? 2048 : 200} onChange={(event) => setContentValue(name, event.target.value)} /></label>
  const activeToggle = <label className="admin-editor-toggle"><input type="checkbox" checked={Boolean(form?.active)} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Visible on public website</label>

  return <section className="workspace-section admin-content-section">
    <div className="workspace-section-heading"><span className="workspace-icon"><Pencil size={18} /></span><div><h2>{title[type]}</h2><p>{type === 'testimonials' ? 'Only publish customer reviews that have been verified and approved.' : type === 'gallery' ? 'Manage event photos and videos. New media starts hidden until you publish it.' : type === 'content' ? 'Edit homepage copy, contact details and social links. Published changes appear on the public website.' : 'Update service descriptions and optional INR pricing.'}</p></div><button className="admin-refresh" type="button" onClick={() => void refresh()} disabled={loading || busy}><RefreshCw size={14} /> Refresh</button></div>
    {error && <p className="form-error workspace-alert" role="alert">{error}</p>}
    {!form && <button className="button-primary admin-add-button" onClick={startNew} type="button"><Plus size={16} /> Add {type === 'content' ? 'section' : type.slice(0, -1)}</button>}
    {form && <form className="admin-editor" onSubmit={submit}>
      <div className="admin-editor-heading"><h3>{editing ? 'Edit' : 'Add'} {type === 'content' ? 'content section' : type.slice(0, -1)}</h3><button type="button" className="admin-icon-button" onClick={close} aria-label="Close editor"><X size={17} /></button></div>
      {type === 'services' && <>{field('title','Title',{required:true,max:140})}{field('description','Description',{kind:'textarea',wide:true,required:true,max:2000})}{field('image','Image URL (optional)',{kind:'url',wide:true,max:2048})}{field('priceAmount','Price in INR (optional)',{kind:'number',min:0,maxVal:100000000,step:'0.01'})}{field('displayOrder','Display order',{kind:'number',min:0,maxVal:10000})}{activeToggle}</>}
      {type === 'gallery' && <>{field('title','Title',{required:true,max:160})}{field('mediaType','Media type',{kind:'select',choices:[{value:'image',label:'Photo'},{value:'video',label:'Video (URL)' }]})}{field('category','Category',{max:100})}{form.mediaType === 'image' ? <>{field('mediaUrl','Image URL (optional when uploading)',{kind:'url',wide:true,max:2048})}<label className="admin-upload admin-editor-wide"><Upload size={17} /> Upload JPEG, PNG or WebP (max 8 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void upload(file) }} disabled={busy} /></label></> : <>{field('mediaUrl','YouTube or direct video URL',{kind:'url',wide:true,required:true,max:2048})}{field('youtubeUrl','YouTube URL (optional)',{kind:'url',wide:true,max:2048})}<p className="admin-editor-help">Use a YouTube link for an embedded player. Direct MP4, WebM or OGG links are shown with browser playback controls.</p></>}{field('displayOrder','Display order',{kind:'number',min:0,maxVal:10000})}{activeToggle}</>}
      {type === 'content' && <>{<label className="admin-editor-wide">Section identifier<input type="text" list="admin-homepage-sections" value={form.sectionIdentifier} maxLength={100} required onChange={(event) => setForm({ ...form, sectionIdentifier: event.target.value })} /><datalist id="admin-homepage-sections">{homepageSections.map((section) => <option key={section} value={section} />)}</datalist></label>}{field('heading','Heading',{required:true,max:200})}{field('description','Description',{kind:'textarea',wide:true,max:4000})}{field('imageUrl','Image URL (optional)',{kind:'url',wide:true,max:2048})}{form.sectionIdentifier.toLowerCase() === 'contact' ? <>{contentField('phone','Business phone')}{contentField('email','Business email','email')}{contentField('serviceArea','Service area')}</> : form.sectionIdentifier.toLowerCase() === 'social' ? socialNetworks.map((network) => contentField(network, `${network[0].toUpperCase()}${network.slice(1)} URL`, 'url')) : field('additionalContent','Additional content (JSON)',{kind:'textarea',wide:true,rows:5})}<p className="admin-editor-help">Homepage section IDs: {homepageSections.join(', ')}. Contact and social sections have dedicated fields. Other sections support optional JSON content.</p>{activeToggle}</>}
      {type === 'testimonials' && <>{field('customerName','Customer name',{required:true,max:120})}{field('rating','Rating (1–5)',{kind:'number',min:1,maxVal:5,step:1})}{field('review','Review',{kind:'textarea',wide:true,required:true,max:3000})}{activeToggle}</>}
      <div className="admin-editor-actions"><button className="button-primary" type="submit" disabled={busy}><Check size={15} /> {busy ? 'Saving…' : 'Save changes'}</button><button type="button" onClick={close}>Close</button></div>
    </form>}
    {loading ? <p className="form-note">Loading {title[type].toLowerCase()}…</p> : items.length === 0 ? <div className="workspace-empty"><p>No {title[type].toLowerCase()} records yet.</p></div> : <div className={`admin-managed-list${type === 'gallery' ? ' admin-gallery-managed-grid' : ''}`}>{items.map((item) => <article className="admin-managed-card" key={item.id}>
      {type === 'gallery' && item.mediaType === 'image' && <img src={item.mediaUrl} alt={item.title} loading="lazy" />}
      {type === 'gallery' && item.mediaType === 'video' && <a className="admin-media-kind" href={item.youtubeUrl || item.mediaUrl} target="_blank" rel="noreferrer" aria-label={`Open video: ${item.title}`}>VIDEO <ExternalLink size={14} /></a>}
      <div className="admin-managed-copy"><div className="admin-managed-meta"><span>{item.sectionIdentifier || item.category || item.mediaType || (item.priceAmount != null ? `₹${item.priceAmount}` : 'CONTENT')}</span><span className={item.active ? 'admin-active' : 'admin-inactive'}>{item.active ? 'Published' : 'Hidden'}</span></div>
        <h3>{item.title || item.heading || item.customerName}</h3><p>{item.description || item.review || item.mediaUrl || JSON.stringify(item.additionalContent || {})}</p>
        {type === 'services' && item.priceAmount != null && <small>₹{Number(item.priceAmount).toLocaleString('en-IN')} {item.priceCurrency || 'INR'}</small>}
        {type === 'testimonials' && <small>Rating: {item.rating}/5 · Review shown only when published</small>}
        {type === 'content' && <small>Section: {item.sectionIdentifier}</small>}
      </div><div className="admin-managed-actions"><button type="button" disabled={busy} onClick={() => startEdit(item)} aria-label={`Edit ${item.title || item.heading || item.customerName}`}><Pencil size={15} /></button><button type="button" disabled={busy} onClick={() => void remove(item)} aria-label="Delete"><Trash2 size={15} /></button></div>
    </article>)}</div>}
  </section>
}
