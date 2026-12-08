import { CirclePlay } from 'lucide-react'

export default function YouTubeEmbed({ videoId, title }) {
  if (!videoId) {
    return (
      <div className="video-screen video-empty" role="img" aria-label="YouTube video placeholder; add the band's YouTube video ID">
        <span className="video-frame-corner corner-tl" />
        <span className="video-frame-corner corner-br" />
        <span className="video-center-icon"><CirclePlay size={54} strokeWidth={1.1} /></span>
        <span className="video-tag">YOUTUBE EMBED READY</span>
      </div>
    )
  }

  return (
    <div className="video-screen video-embed">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`}
        title={title}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  )
}
