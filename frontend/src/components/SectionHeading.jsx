export default function SectionHeading({ eyebrow, title, description, number, light = false }) {
  return (
    <div className={`section-heading ${light ? 'section-heading-light' : ''}`}>
      <div>
        <p className="eyebrow"><span />{eyebrow}</p>
        <h2>{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {number && <span className="section-number">{number}</span>}
    </div>
  )
}
