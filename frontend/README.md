# Phase 2 — DJ Band Website Frontend

A responsive, animated public-facing concept website built with the existing Phase 1 React + Vite + Tailwind setup. This is frontend-only: the site has no connected booking flow, customer accounts, database, admin dashboard, or live business contact channel.

## Run locally

From this folder:

```bash
npm install
npm run dev
```

Vite prints the local URL (usually `http://localhost:5173`). To create a production bundle:

```bash
npm run build
npm run preview
```

To enable the WhatsApp button, copy `.env.example` to `.env.local`, set `VITE_WHATSAPP_NUMBER` to the verified business number with country code and digits only, then restart Vite. When it is empty or invalid, the CTA stays visibly disabled and no WhatsApp link is rendered.

## Sections

- Cinematic hero, sample brand header, and responsive mobile navigation
- About / band introduction
- Sample services and mobile sound setup
- Interactive photo gallery with an Escape-to-close lightbox
- YouTube video placeholder that becomes an embed when a real video ID is supplied
- Reviews and FAQ placeholders
- Contact section with a WhatsApp CTA that stays disabled until a verified business number is configured
- Footer and persistent contact shortcut

Navigation uses anchor links to the sections on the home page. React Router serves the home page and redirects unknown paths back to it.

## Preview content that needs owner input

The visible `SOUNDTRUCK` name, copy, services, equipment notes, service area, and contact data are sample content. The generated sound-truck and speaker images are marked as concept visuals. The supplied event-stage image is marked as a sample photo; it depicts an event stage but is not confirmed to be from the band. No reviews are fabricated. WhatsApp remains unavailable until `VITE_WHATSAPP_NUMBER` is set in `.env.local` to the business number with country code and digits only. Add approved YouTube video IDs in `src/pages/HomePage.jsx` when videos are available.

## Frontend implementation

- Styling: Tailwind CSS v4 is still enabled; the site uses project-local CSS for the detailed visual system.
- Motion: Framer Motion handles restrained scroll reveals and the gallery lightbox; CSS and motion respect reduced-motion settings.
- Icons: Lucide React.
- Images: local WebP concept images and a compressed JPEG sample event-stage image, loaded with lazy loading outside the hero.
- Accessibility: semantic sections, keyboard-accessible links/buttons, visible focus rings, image alt text, Escape-to-close lightbox, and reduced-motion styles.
