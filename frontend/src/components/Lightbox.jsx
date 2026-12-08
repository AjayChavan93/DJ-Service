import { useEffect } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'

export default function Lightbox({ image, onClose }) {
  const reduceMotion = useReducedMotion()
  useEffect(() => {
    if (!image) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [image, onClose])

  return (
    <AnimatePresence>
      {image && (
        <motion.div className="lightbox" role="dialog" aria-modal="true" aria-label={image.title} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} onClick={onClose}>
          <button className="lightbox-close" type="button" onClick={onClose} aria-label="Close image preview"><X size={22} /></button>
          <motion.figure className="lightbox-figure" initial={reduceMotion ? false : { scale: 0.97, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: reduceMotion ? 1 : 0.98 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} onClick={(event) => event.stopPropagation()}>
            <img src={image.src} alt={image.alt} />
            <figcaption>{image.title}</figcaption>
          </motion.figure>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
