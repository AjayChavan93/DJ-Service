# DJ Band Website

Phase 6 project for an Indian DJ sound truck and band website. The React frontend and Express/Mongoose backend run independently. It includes customer authentication, guest bookings, public availability, an admin dashboard, and protected administration APIs for website content. Optional WhatsApp template notifications are implemented but require Meta configuration; payments are not implemented.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Project structure

```text
frontend/                 React + Vite application
  public/
  src/
    assets/
    components/
    pages/
    layouts/
    hooks/
    services/
    admin/
    customer/
backend/                  Express API
  app.js
  config/
    db.js
    dataProvider.js
  controllers/
  middleware/
  models/
  repositories/
    mock/
      data/
    mongodb/
  routes/
  services/
  server.js
  .env.example
.gitignore
README.md
```

See [the Phase 2 frontend README](frontend/README.md) for the page sections, preview content notes, and frontend-specific instructions. The remaining empty folders are placeholders for later phases.

## Install

From the repository root, install each app's dependencies:

```bash
cd frontend
npm install
cd ../backend
npm install
```

For a new checkout in PowerShell, create the ignored backend environment file without overwriting an existing one:

```powershell
cd E:\Projects\dj\backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `backend/.env` and set `DATA_PROVIDER=mongodb`, `MONGODB_URI` (copy the Atlas driver URI from Atlas and substitute the password locally), `CLIENT_URL=http://localhost:5173`, and a random `JWT_ACCESS_SECRET` of at least 32 bytes. Generate a secret in PowerShell with:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

Never paste the Atlas URI or secret into source files, chat, terminal output, frontend variables, or this README. `backend/.env` is ignored by Git. The frontend does not need a local environment file for the default API address. If configuring it, create `frontend/.env.local` from `frontend/.env.example` without overwriting an existing file.

For authentication and booking, set `DATA_PROVIDER=mongodb`, configure `MONGODB_URI`, and set a random `JWT_ACCESS_SECRET` of at least 32 bytes. Atlas transactions must be available. The mock provider is for public content development and does not enable booking or authentication writes.

## Run frontend

```bash
cd frontend
npm run dev
```

Vite prints the local URL, normally `http://localhost:5173`.

## Run backend

```bash
cd backend
npm run dev
```

The API listens on `http://localhost:5000` by default. In a separate terminal, run the frontend and backend independently. For a production-style backend process, use `npm start` instead.

## Health check

With the backend running, visit `http://localhost:5000/api/health` or run:

```bash
curl http://localhost:5000/api/health
```

With the mock provider selected, the expected response is:

```json
{"success":true,"data":{"backend":"ok","database":"disconnected","dataProvider":"mock"}}
```

## Public API

The public GET routes return `{ "success": true, "count": n, "dataProvider": "mock", "isDemoData": true, "data": [...] }` while using mock data. Each mock record is clearly identified as demo data. MongoDB mode returns only active records and sets `isDemoData` to false.

- `GET /api/services`
- `GET /api/gallery`
- `GET /api/testimonials`
- `GET /api/content`
- `GET /api/health` reports both API and database status

Unknown routes return a safe 404 JSON response.

## Data provider and MongoDB Atlas

The mock and MongoDB repositories implement the same read methods. Controllers use the public content service, which selects a repository using `DATA_PROVIDER`.

- Development mode: `DATA_PROVIDER=mock`. This mode does not attempt a MongoDB connection and returns the demo records under `backend/repositories/mock/data/`.
- MongoDB mode: set `DATA_PROVIDER=mongodb`, configure `MONGODB_URI`, and restart the backend. Create an Atlas database user and allow the development machine's IP in Atlas Network Access. The existing Mongoose schemas and `backend/config/db.js` remain in use.
- Mock mode is rejected when `NODE_ENV=production`.

Never paste real credentials into this README or commit `.env` files.

## Authentication

Customer authentication uses bcrypt password hashes and 15-minute JWT access tokens in HttpOnly, SameSite=Lax cookies. The frontend stores no token in localStorage. Logout clears the cookie and increments the account token version to revoke existing access tokens. Register and login requests are rate-limited and state-changing auth requests accept only the configured frontend origin.

- `POST /api/auth/register` — create a customer account; public registration cannot set a role.
- `POST /api/auth/login` — sign in.
- `POST /api/auth/logout` — clear and revoke the current session.
- `GET /api/auth/me` — return the current signed-in user.
- `GET /api/admin/dashboard` — protected example route; requires an administrator.

Set a strong random `JWT_ACCESS_SECRET` in the ignored `backend/.env` file before starting the backend. For production, use HTTPS so the access cookie is marked Secure. Keep `DATA_PROVIDER=mongodb` for authentication; mock mode does not enable auth or local JSON account storage.

To provision the single administrator, temporarily set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE` and `ADMIN_PASSWORD` in the shell, then run `npm run admin:create` from `backend/`. The command hashes the password, refuses to create a second administrator, and does not store the plaintext password. Remove `ADMIN_PASSWORD` from the shell immediately after it succeeds. There is no public administrator registration route.

## Booking and availability

The customer booking form is at `/book`. It accepts guest requests and can associate a request with the signed-in customer. Customers can review their own bookings at `/account`. Administrators can use the booking desk at `/admin`.

New requests always start as `pending`. Pending requests do not reserve a time. Only confirmed bookings and admin blocks reserve slots. Times are interpreted in `Asia/Kolkata`; starts and durations use 15-minute increments. Customer event durations range from 30 minutes to 12 hours. Admin blocks can cover a time window or a full day.

Confirmed bookings and admin blocks write quarter-hour reservation records through MongoDB transactions. A unique slot index is shared by both types, so only one concurrent confirmation or block can hold a time slot. Cancelling, rescheduling, blocking and unblocking update the booking/block and its slot reservations atomically. MongoDB Atlas transactions are required.

Public availability returns dates as `available`, `limited`, or `unavailable` with busy time ranges and no customer details.

### Booking API

- `GET /api/availability?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` — availability calendar for up to 63 days.
- `POST /api/bookings` — create a guest or signed-in customer request; status is always pending.
- `GET /api/bookings/mine` — signed-in customer's booking history.
- `GET /api/admin/bookings?status=pending&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` — admin filters.
- `GET /api/admin/bookings/:id` — admin booking details.
- `PATCH /api/admin/bookings/:id/confirm` — atomically confirm and reserve the time.
- `PATCH /api/admin/bookings/:id/reject` — reject a pending request.
- `PATCH /api/admin/bookings/:id/cancel` — cancel a request and release confirmed slots.
- `PATCH /api/admin/bookings/:id/reschedule` — move a pending or confirmed request; confirmed slots move atomically.
- `GET /api/admin/availability/blocks?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` — list admin blocks.
- `POST /api/admin/availability/blocks` — block a full day or a time window.
- `DELETE /api/admin/availability/blocks/:id` — remove a block and release its slots.

Booking creation validates the event date/time against existing confirmed reservations and admin blocks, but does not reserve pending requests. Confirmation is the point where a request competes for its slots.

Run the Atlas-backed integration scenarios with the backend server running and an administrator provisioned:

```powershell
cd backend
npm run test:booking
```

The integration script uses temporary tagged bookings, blocks, and a customer account, then deletes only their recorded IDs. Use a development database for this test command.

## Phase 6 admin dashboard

Sign in with the provisioned administrator account and open `/admin`. The authenticated admin dashboard includes:

- Booking totals, status counts, and the next confirmed events.
- Search and date/status filtering, booking details, confirm/reject/cancel/reschedule actions.
- A monthly view of confirmed events and blocked time slots, with existing block/unblock controls.
- Service management with optional INR prices.
- Gallery management for photos and video URLs, category labels, and publishing controls.
- Website content management for section copy, structured contact information, and social links.
- Testimonial management. New testimonials are unpublished by default; only publish verified customer reviews.

All `/api/admin/*` routes require a valid administrator session and MongoDB. The app validates content on the server. Service prices are optional; enter only owner-approved prices. Do not enter fabricated contact information, customer reviews or public claims.

### Admin content API

- `GET /api/admin/dashboard` — booking totals and upcoming confirmed events.
- `GET /api/admin/dashboard/availability?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` — confirmed bookings and blocked slots for up to 63 days.
- `GET|POST /api/admin/services`, `PATCH|DELETE /api/admin/services/:id` — service CRUD.
- `GET|POST /api/admin/gallery`, `PATCH|DELETE /api/admin/gallery/:id` — photo/video metadata CRUD.
- `POST /api/admin/gallery/upload` — multipart image upload using field name `image`; JPEG, PNG, and WebP up to 8 MB.
- `GET|POST /api/admin/content`, `PATCH|DELETE /api/admin/content/:id` — homepage content section CRUD. `additionalContent` is structured JSON.
- `GET|POST /api/admin/testimonials`, `PATCH|DELETE /api/admin/testimonials/:id` — testimonial CRUD.
- Existing booking and availability admin endpoints are listed in the Booking API section above.

Gallery uploads currently live under `backend/uploads/gallery/` and are excluded from Git. This is local development storage; use durable object storage before deploying or running multiple backend instances. Gallery videos are managed as URLs; video upload is not included. Active services, gallery photos, approved testimonials, and configured hero/about/experience/setup/gallery/films/reviews/FAQ/contact copy and social links are read by the public homepage. When no active records are configured, clearly identified Phase 2 preview content remains as a fallback. Add only owner-provided copy, event media, prices and contact details before publication.

### Gallery storage setup

The backend uses `GALLERY_STORAGE_PROVIDER=local` by default. This stores images in `backend/uploads/gallery/`, hides the storage key from API responses, and deletes managed local files when their gallery records are deleted. Local disk is suitable for development only; it can be ephemeral on hosts and is not shared across backend instances. If Cloudinary is selected but rejects an upload with HTTP 403 (or is missing credentials), non-production runs temporarily store that image locally and the admin panel displays a warning. Production never uses this fallback.

A Cloudinary provider is available behind the same storage service. Set `GALLERY_STORAGE_PROVIDER=cloudinary` and fill `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in the ignored `backend/.env`, then restart the backend. Keep all three values server-side; do not use `VITE_` prefixes or put them in frontend files. Cloudinary stores the asset URL in the Gallery record and its provider key privately for deletion. During Render preparation, the configured account's authenticated API ping, temporary image upload, persistence lookup and deletion passed. See [Cloudinary's upload troubleshooting guidance](https://cloudinary.com/documentation/ts_troubleshooting_failed_upload_requests), [signed upload API documentation](https://cloudinary.com/documentation/image_upload_api_reference) and [deletion guidance](https://cloudinary.com/documentation/delete_assets).

Run the Phase 6 API integration checks with the backend running, MongoDB connected, and an administrator provisioned:

```powershell
cd backend
npm run test:admin
```

The test exercises the frontend admin API client, Atlas health, dashboard count deltas, booking search filtering, the calendar, CRUD and validation for services/gallery/content/testimonials, upload/deletion using the configured gallery provider, and unauthenticated access across every registered admin route. It creates tagged fixtures and removes only the exact IDs it created. Run it against a development database, never a production database.

When `GALLERY_STORAGE_PROVIDER=cloudinary`, `npm run test:admin` uploads the sample image through the admin API and checks that it is removed from Cloudinary afterward. To test the provider without Atlas or the API process, run:

```powershell
cd backend
npm run test:gallery-storage
```

This standalone check requires valid Cloudinary backend credentials and uploads/deletes one temporary project sample image. It prints no credentials or asset URL.

## Production requirements still outstanding

- Configure HTTPS frontend/backend URLs and production environment values. With `NODE_ENV=production`, the backend requires an HTTPS `CLIENT_URL` and issues `HttpOnly; Secure; SameSite=None` JWT cookies.
- Allow only the deployed backend IP in Atlas Network Access; verify database backups, monitoring and transaction support.
- Add the verified Cloudinary credentials to the Render backend environment; they have not been installed on a Render service. Do not rely on local gallery disk in production.
- Replace all preview brand/copy/images with real approved business content, verified prices/contact details, and customer-approved testimonials.
- Perform a deployed-browser responsive and accessibility review, including authenticated admin flows, upload limits, and recovery behavior.

## Data models

Mongoose models are defined for Customer, Booking, AvailabilityBlock, SlotReservation, Service, Gallery, Testimonial, and SiteContent. Customer passwords are stored only as bcrypt hashes. `SlotReservation` is the shared unique quarter-hour lock collection used by confirmed bookings and admin blocks. Demo customer and booking fixtures remain internal mock data and are not exposed through customer APIs.

## Frontend stack

- React and Vite for the JavaScript app and development server
- Tailwind CSS v4 through its official Vite plugin
- React Router for client-side routes
- Framer Motion for section reveals and transitions, with reduced-motion support
- Lucide React for icons

## Phase 2 preview content

The brand name, service area, contact details, service lineup, and approved reviews are not yet confirmed. The site labels sample copy and concept visuals clearly. The WhatsApp button is disabled unless `VITE_WHATSAPP_NUMBER` is configured with the verified business number. Booking requests are available, but remain pending until an admin confirms them. Replace placeholders before launch. The video section is ready for supplied YouTube IDs.

## Design references

The owner-provided references are inspiration only. Use the owner's real business media and do not copy reference assets, code, text, or logos.

- [DJ VIC Official](https://djvicofficial.com/?utm_source=chatgpt.com)
- [DJ Aanvi Press](https://djaanvi.com/press)
- [DJ Amsal](https://www.djamsal.com/?utm_source=chatgpt.com)
- [Awwwards — Hoyo inspiration gallery](https://www.awwwards.com/inspiration/gallery-hoyo)
- [Dribbble — DJ portfolio website](https://dribbble.com/shots/26403584-DJ-portfolio-website)
- [Dribbble — James Hype DJ concept](https://dribbble.com/shots/10797164-James-Hype-DJ-Concept-idea)
- [Pinterest reference 1](https://pin.it/1ej8kf7k8)
- [Pinterest reference 2](https://pin.it/6p8dYZM2U)
- [JM Espinosa DJ Web inspiration image](https://images.openai.com/static-rsc-4/26BZbpK6SRcXBu67RnXDEbTA6gjnS40lzdNAk1ZTD3j0HGH5E-XUhRXNpHv4DPBPymtcygq2znhbgWw3JHDzvdc-8kHTaE-yo41rDHswdtePk5xuvTbjCHapbMQkNB45mgsQMUHjRuojml3ORweVq3nzM6QCzShCZZJ_DSvp6NY?purpose=inline)
- [Dribbble — music festival event ticket booking UI](https://images.openai.com/static-rsc-4/NZ7vd0bfm9Qbc94UXilqzIckBtnqz1neZI63U1Djj17-D9oe4xi3DAcOsWALK2zy3GVE9J30qknHMyNcnBpx-G6K1abg7Y4UIwPzKxEmaztWyx3SoqLFpDRuoRCIhUjX1gDzxXpttPp_jUGT5hN7umwHqRAu58HCj75r3-bnxr0?purpose=inline)
- [Dribbble — Avora 3D speaker](https://images.openai.com/static-rsc-4/k_J7akETLpY42xKtHIE_D_M1iaf88v4Ut4rD57gS_0nkOa2lFBQB3Sk7_c2za2FeUyh96KuW8KTUhuKuishaZz5dVkykxlkPKN-P3dzBurMMhcA5zFDFJyDVFnfi3vtLyjLkSusQrhXDvB8TTDKfwplbLClSpzvnfavC5T66mpg?purpose=inline)
# WhatsApp Cloud API (optional)

Booking requests and admin status changes continue to work when WhatsApp is not configured. WhatsApp sends run as best-effort notifications after the database operation, use approved template messages, and write deduplicated delivery records to the `WhatsAppNotification` collection. Customer status notifications are sent only when the customer checked the optional WhatsApp consent box; the booking stores the consent flag and timestamp.

Copy the WhatsApp settings from `backend/.env.example` into `backend/.env` and fill them in locally. Do not commit `.env`, put the access token in frontend variables, or print it while debugging. The server needs:

- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and `WHATSAPP_API_VERSION` for message sends.
- `WHATSAPP_BUSINESS_ACCOUNT_ID` and `ADMIN_WHATSAPP_NUMBER` for account matching and owner booking alerts. Use an E.164 destination number that is allowed by your Meta app; the test number must first be added as a recipient in the Meta developer console.
- `WHATSAPP_APP_SECRET` and a private `WHATSAPP_VERIFY_TOKEN` for signed webhook validation.
- Five approved templates and their language code configured through the `WHATSAPP_TEMPLATE_*` variables. Create and approve them in WhatsApp Manager before enabling sends.

Template body placeholders are positional. Configure the admin booking template with: customer name, customer phone, event type, event date (`YYYY-MM-DD`), event time (`HH:mm`), and event location. Configure confirmed, rejected, and cancelled customer templates with: customer name, event type, event date, and event time. Configure the rescheduled customer template with: customer name, event type, new event date, new event time, and event location. The template language defaults to `en_US`.

Configure the Meta webhook callback as `https://<your-public-host>/api/webhooks/whatsapp`, subscribe the WhatsApp Business Account to message status updates, and use the same verify token as `WHATSAPP_VERIFY_TOKEN`. The webhook validates `X-Hub-Signature-256` with the app secret before it processes delivery statuses. Localhost is not reachable by Meta; use an HTTPS public development tunnel or deployed HTTPS endpoint for webhook verification.

Run mocked notification tests from `backend` with `npm run test:whatsapp`. These tests do not call Meta or require a database. Live delivery requires approved booking templates, recipient allow-listing in Meta test mode, and a public HTTPS webhook endpoint.

## Render deployment preparation

The backend and frontend are separate Render services. This change prepares the repository only; no service is created or deployed.

### Backend Web Service

- Root directory: `backend`
- Build command: `npm ci`
- Start command: `npm start`
- HTTP health check path: `/api/health`
- Set `NODE_ENV=production`; Render supplies `PORT`. The server binds to `0.0.0.0` and the supplied port.

### Frontend Static Site

- Root directory: `frontend`
- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Set build-time `VITE_API_BASE_URL` to `https://<backend-service-host>/api`. Production builds stop with a clear error if this is missing or does not use HTTPS and end in `/api`.
- In Render's static-site rewrite rules, rewrite `/*` to `/index.html` with status `200` for React Router deep links.

### Backend environment variables

Required on the backend service:

- `DATA_PROVIDER=mongodb`
- `MONGODB_URI` — Atlas application connection string.
- `CLIENT_URL` — exact HTTPS frontend origin, without a path.
- `JWT_ACCESS_SECRET` — at least 32 bytes of random data.
- `GALLERY_STORAGE_PROVIDER=cloudinary`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`

Set `NODE_ENV=production`; Render supplies `PORT`. `MONGODB_DNS_SERVERS` is optional; leave it unset in Render unless its resolver requires a documented override.

WhatsApp variables are optional until WhatsApp is enabled: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_API_VERSION`, `ADMIN_WHATSAPP_NUMBER`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_TEMPLATE_LANGUAGE`, and the five `WHATSAPP_TEMPLATE_BOOKING_*` names. Configure approved business templates before setting those names. Use Render's secret environment fields; never put secret values in the repository.

`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and `ADMIN_PASSWORD` are only for the one-time `npm run admin:create` command. Do not leave `ADMIN_PASSWORD` configured as a service runtime variable.

The frontend static-site build also requires `VITE_API_BASE_URL` as above. `VITE_WHATSAPP_NUMBER` is optional and is only a public click-to-chat number; it is not an API credential.

### Atlas and production notes

Add the Render backend service's outbound IP ranges to MongoDB Atlas Network Access. Render outbound ranges can change; dedicated outbound IPs are an option when Atlas requires stable allowlisting. An Atlas read-only connection check from the current development environment returned `MongooseServerSelectionError`; Atlas connectivity therefore remains unverified and must be rechecked after reviewing Network Access and the connection string. The backend health check returns `503` until MongoDB is connected. Gallery uploads require Cloudinary in production because Render's ordinary service filesystem is not persistent. Authentication cookies are `HttpOnly`, `Secure`, and `SameSite=None` in production; CORS and auth mutation origin checks use `CLIENT_URL`.

The frontend environment template is `frontend/.env.example`; the backend template with variable descriptions is `backend/.env.example`. Resend/email delivery is not implemented, so no Resend variables are required.
