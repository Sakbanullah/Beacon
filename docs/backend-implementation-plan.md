# Beacon Backend Implementation Plan (PROPOSED)

> Status: **rencana, belum implementasi**. Dokumen ini menggantikan bagian backend Go pada `backend-architecture.md` **jika** stack backend diputuskan sebagai Node.js + `@supabase/server` (sesuai folder `backend/` dan paket yang sudah terpasang). Jika tetap ingin Go + Chi, rencana ini harus direvisi sebelum kode ditulis.
>
> Tidak ada kredensial asli di dokumen ini. Semua rahasia tetap hanya di `D:\Beacon\.env` (root), atau di Secret Manager saat production.

## 1. Keputusan stack yang diusulkan

| Aspek | Keputusan | Catatan |
|---|---|---|
| Runtime backend | Node.js 20+ / 22+, JavaScript (CommonJS dulu, sesuai `backend/package.json`) | Hindari TypeScript dulu agar cepat dan sesuai kebiasaan frontend. |
| HTTP server | `node:http` + router kecil buatan sendiri | Belum tambah Express/Fastify; cukup untuk API personal. |
| Supabase client | `@supabase/server` + `supabase-js` | sudah terpasang di `backend/`. Dipakai untuk admin client (service role) dan auth validation. |
| Database | Supabase PostgreSQL lewat PostgREST/service role | Tanpa driver `pg` dulu. Jika butuh query kompleks/transaksi, baru tambah `pg` dengan persetujuan. |
| Environment | Satu file root `D:\Beacon\.env` | Backend harus memuatnya eksplisit. Dilarang `.env` di `frontend/` atau `backend/`. |
| Frontend | Tetap Vite SPA | Hanya `httpAdapter.js` yang berubah saat backend siap; halaman/hooks tidak berubah. |
| Agent token management UI | **Tidak dibuat** | Sesuai keputusan: tidak ada halaman kelola token. Cukup satu shared agent key di root `.env`. |

## 2. Alur data target

```
Browser (Vercel)
  → HTTPS /api/... (fetch dengan credentials)
  → Node API (Cloud Run)
      → @supabase/server / supabase-js (service role)
      → Supabase Postgres (RLS default deny untuk anon/user)
  → JSON response dengan shape yang sama seperti mockAdapter
```

Agent project lain:
```
Agent CLI (report-bug.mjs)
  → dev: file inbox .beacon/inbox → Vite middleware → browser
  → prod: POST /api/agent/bugs dengan X-Beacon-Agent-Key
  → Node API → tabel bugs (source = 'agent')
```

## 3. Environment & konfigurasi

Kunci yang dipakai dari root `.env`:

```env
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
SUPABASE_JWKS_URL=
BEACON_API_BASE_URL=
BEACON_CORS_ORIGIN=
```

Aturan:
- Backend `require('../.env')` lewat parser kecil di `backend/config/env.js`; jangan pakai dotenv dulu.
- Validasi startup: gagal cepat kalau ada kunci wajib kosong atau URL tidak HTTPS (kecuali localhost).
- `SUPABASE_SECRET_KEY` hanya di server. Jangan pernah dikirim ke frontend.
- Frontend hanya boleh tahu `VITE_API_BASE_URL`, bukan kunci Supabase.
- Production: env disuntikkan dari Secret Manager, bukan file `.env`.

## 4. Schema database minimal (Fase awal)

Belum dibuat. Rencana tabel:

### `bugs`
- `id uuid primary key default gen_random_uuid()`
- `project text not null check (char_length(project) between 2 and 60)`
- `title text not null check (char_length(title) between 3 and 100)`
- `description text not null default '' check (char_length(description) <= 1000)`
- `status text not null check (status in ('open','in_progress','resolved'))`
- `source text not null default 'manual' check (source in ('manual','agent'))`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

### `bug_notes`
- `id uuid primary key default gen_random_uuid()`
- `bug_id uuid not null references bugs(id) on delete cascade`
- `body text not null check (char_length(body) between 1 and 1000)`
- `created_at timestamptz not null default now()`

### `activity_log` (opsional awal, tapi disiapkan)
- `id uuid primary key default gen_random_uuid()`
- `at timestamptz not null default now()`
- `actor text not null` (`owner` | `agent`)
- `action text not null`
- `entity text not null`
- `entity_id text`
- `message text`
- `metadata jsonb not null default '{}'`

Aturan schema:
- Plain SQL migration, reversibel: `migrations/NNNN_*.up.sql` / `.down.sql`.
- RLS aktif. Role `anon` dan `authenticated` **default deny**. Backend memakai service role dan melakukan otorisasi sendiri.
- Shape JSON ke frontend harus sama dengan `bugService.js` sekarang: `id, project, title, description, status, createdAt, updatedAt, notes`.
- Jangan ubah status bug ke model `finding` dulu. Itu fitur terpisah nanti.

## 5. API yang pertama kali diimplementasi

Prioritas karena bridge auto-report sudah ada:

| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/api/health` | health/readiness, tanpa data sensitif |
| `POST` | `/api/auth/login` | login owner, set cookie session + CSRF |
| `GET` | `/api/auth/me` | cek sesi |
| `POST` | `/api/auth/logout` | hapus sesi/cookie |
| `GET` | `/api/bugs` | list bugs + filter + sort (parity `mockAdapter.listBugs`) |
| `GET` | `/api/bugs/:id` | detail bug |
| `POST` | `/api/bugs` | buat bug manual |
| `PUT` | `/api/bugs/:id` | update bug |
| `PATCH` | `/api/bugs/:id/status` | ubah status |
| `POST` | `/api/bugs/:id/notes` | tambah catatan |
| `DELETE` | `/api/bugs/:id` | hapus bug |
| `POST` | `/api/agent/bugs` | laporan agent (shared agent key, tanpa UI token) |

Endpoint monitoring (`services`, `incidents`, `history`, `environments`, `dashboard`) menyusul setelah bug parity lolos.

## 6. Rencana keamanan

### 6.1 Autentikasi browser
- Login single-owner. Tidak ada registrasi publik.
- Pakai Supabase Auth untuk verifikasi password (jangan simpan password plaintext).
- Token akses **tidak boleh** disimpan di localStorage.
- Backend menyimpan access/refresh token di cookie:
  - `beacon_session`: `HttpOnly; Secure; SameSite=None` (karena Vercel → Cloud Run beda origin).
  - `beacon_csrf`: cookie biasa, dibaca JS untuk double-submit CSRF.
- Semua mutasi wajib header `X-CSRF-Token`.
- Jika nanti API di-proxy lewat domain yang sama, `SameSite` bisa diketatkan ke `Strict`.

### 6.2 CSRF & CORS
- CORS allowlist: hanya origin frontend Vercel + localhost saat dev.
- `credentials: true` hanya untuk origin yang diizinkan.
- Tolak request dengan `Origin` asing walaupun CORS lolos.
- CSRF token harus sama dengan cookie; gunakan perbandingan constant-time.

### 6.3 Agent report
- Tidak ada UI/CRUD token.
- Satu `BEACON_AGENT_KEY` di root `.env`, dikirim agent lewat header `X-Beacon-Agent-Key`.
- Backend membandingkan dengan constant-time.
- Rate limit per IP/key (misal 20 request/menit).
- Payload divalidasi dengan aturan yang sama seperti `src/lib/validation.js`.
- Field `source` dipaksa server menjadi `agent`, tidak dipercaya dari client.

### 6.4 Supabase/DB
- Service role hanya di backend, tidak pernah di browser.
- RLS default deny untuk `anon`/`authenticated`.
- Semua query lewat filter parameterized `supabase-js`; jangan menggabungkan input用户 ke string query mentah.
- Batasi ukuran body JSON (misal 32 KB) dan panjang field sesuai validasi frontend.
- Audit setiap mutasi ke `activity_log` (actor, action, entity, entityId, timestamp).

### 6.5 HTTP hardening
- HTTPS only di production; HSTS.
- Header: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'` via CSP, `Cache-Control: no-store` untuk endpoint auth/private.
- Request ID unik (`X-Request-Id`) di log dan error response.
- Structured JSON log; **jangan log** cookie, token, atau password.
- Error response seragam:
  ```json
  { "error": { "code": "validation_failed", "message": "...", "fieldErrors": {}, "requestId": "..." } }
  ```

### 6.6 Prober (nanti, bukan sekarang)
- URL scheme hanya `http`/`https`.
- Blok IP private/loopback/link-local dan DNS rebinding.
- Timeout ketat, redirect dibatasi, body response tidak disimpan mentah.
- Jalan sebagai proses terpisah agar Cloud Run scale-to-zero tidak mengganggu jadwal.

## 7. Tahapan implementasi

### Fase 0 — Putuskan stack & rapikan dokumen
- [ ] Konfirmasi: backend **Node.js + @supabase/server**, bukan Go + Chi.
- [ ] Tandai `docs/backend-architecture.md` dan `docs/deployment.md` sebagai usulan lama atau revisi ke Node.
- [ ] Pastikan hanya root `.env` yang dipakai; hapus jejak `.env` frontend/backend.

### Fase 1 — Fondasi backend
- [ ] `backend/config/env.js`: parser root `.env` + validasi startup.
- [ ] `backend/server.js`: `node:http`, router, health endpoint, request id, JSON parser, error handler.
- [ ] `backend/lib/http.js`: helper `json()`, `readJson()`, `requireAuth`, `requireCsrf`.
- [ ] Script: `npm run dev`, `npm start`, `npm test`.

### Fase 2 — Supabase client + migrasi minimal
- [ ] `backend/lib/supabase.js`: inisialisasi admin client dari `@supabase/server` / `supabase-js` dengan service key.
- [ ] `migrations/001_create_bugs.sql` + down migration.
- [ ] Aktifkan RLS default deny.
- [ ] Jalankan `npm run test:supabase` tetap hijau.

### Fase 3 — Auth owner
- [ ] `POST /api/auth/login`, `/me`, `/logout`.
- [ ] Session cookie + CSRF cookie.
- [ ] Middleware auth untuk semua `/api/*` kecuali health/login/agent.
- [ ] Rate limit login.

### Fase 4 — Bug API parity
- [ ] Implementasi endpoint bugs sesuai kontrak `bugService.js`.
- [ ] Validasi server mirror `src/lib/validation.js`.
- [ ] `httpAdapter.js` bug methods diganti dari stub 501 ke fetch nyata.
- [ ] Uji mock vs http mengembalikan shape yang sama.

### Fase 5 — Agent reporting production
- [ ] `POST /api/agent/bugs` dengan shared agent key.
- [ ] `scripts/report-bug.mjs` punya mode dev (file inbox) dan mode prod (HTTP).
- [ ] Hentikan polling dev bridge saat `VITE_DATA_ADAPTER=http`.
- [ ] Tanpa halaman kelola token.

### Fase 6 — Monitoring domain
- [ ] services → incidents → history → environments → dashboard, satu domain per commit.
- [ ] Prober terpisah setelah API stabil.

## 8. Strategi migrasi frontend

- Default tetap `VITE_DATA_ADAPTER=mock`.
- Saat backend siap: set `VITE_DATA_ADAPTER=http` dan `VITE_API_BASE_URL=https://<api>/api`.
- `httpAdapter.js` adalah satu-satunya tempat perubahan endpoint.
- Jika kontrak berubah, ubah dulu mock adapter + test, baru HTTP adapter. Pages tidak boleh diperbaiki dengan workaround.

## 9. Testing

- `node --test` untuk:
  - env parser & startup validation,
  - auth/cookie/CSRF helpers,
  - bug validation parity,
  - agent endpoint rate limit & constant-time key check,
  - `httpAdapter` dengan fetch stub.
- Smoke test supaya tetap ada: `npm run test:supabase`.
- Manual checklist:
  - login → refresh → logout,
  - CSRF tanpa header ditolak,
  - bug buat/edit/note/delete muncul di UI,
  - agent report masuk dengan `source=agent`,
  - CORS origin asing ditolak,
  - dark/light tidak berubah saat fetch gagal.

## 10. Definition of done Fase 1–5

- [ ] `npm run test:supabase` OK.
- [ ] `npm test` backend OK.
- [ ] Frontend mode `http` bisa CRUD bug tanpa mock.
- [ ] Tidak ada secret di source/git/log.
- [ ] Hanya satu `.env` di root.
- [ ] Tidak ada halaman token agent.
- [ ] Belum ada perubahan shape data yang memaksa halaman frontend ditulis ulang.

## 11. Risiko & keputusan terbuka

| Risiko | Mitigasi |
|---|---|
| Dokumen lama masih menyebut Go + Chi | Putuskan Node atau Go sekarang; revisi dokumen sebelum implementasi. |
| `SameSite=Strict` memblokir cookie lintas origin | Pakai `SameSite=None; Secure` + CORS + CSRF dulu. |
| Supabase service role terlalu kuat | Hanya di server; RLS default deny; audit log; validasi ketat. |
| Shared agent key bocor | Simpan hanya di root `.env`/Secret Manager; rotasi manual; rate limit. |
| Shape bug berubah saat model `finding` masuk | Jangan campaign dulu; bugs parity dulu, findings sebagai fitur baru. |
| Supabase REST kurang fleksibel | Tambah `pg` hanya saat ada kebutuhan nyata, dengan approval. |

## 12. Yang sengaja tidak dilakukan dulu

- Tidak membuat login UI dengan registrasi/user management.
- Tidak membuat halaman kelola agent token.
- Tidak membuat tabel/projects/findings/activity lengkap sebelum bug parity selesai.
- Tidak mengubah frontend selain `httpAdapter.js` saat switch ke HTTP.
- Tidak commit `.env`, docs lokal, tests lokal, atau artefak browser.
