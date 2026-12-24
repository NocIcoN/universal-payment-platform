# Frontend roadmap — Claude handoff

## Scope

Pilot terbatas Melval Labskin; Midtrans sandbox dahulu, Xendit ditunda. Next.js dashboard yang ada tetap menjadi basis. Jangan membuat ulang aplikasi atau mengganti session flow tanpa alasan. Backend branch: `feat/backend-pilot-handoff` (belum merge); baseline: `55056b2`.

## Urutan pengerjaan

1. **Inventarisasi UI**: baca `apps/dashboard`, `docs/AUTH_SECURITY.md`, `docs/FRONTEND_BACKEND_GAPS.md`, dan kontrak di bawah. Pertahankan design system dan navigasi yang sudah ada.
2. **Session dan layout**: login, logout, refresh, restore setelah reload, role-based navigation, responsive sidebar, loading/error/empty/403. Auth refresh menggunakan cookie HttpOnly; jangan menyimpan refresh token di localStorage. Ikuti header dan credentials yang sudah digunakan client.
3. **Super Admin**: overview jumlah merchant, daftar/detail merchant, create/edit dan status. Gunakan data nyata; jangan menampilkan revenue atau metrik yang belum disediakan API.
4. **Merchant**: overview jumlah pembayaran dan breakdown status, daftar transaksi dengan pagination dan filter status, detail transaksi. Amount dikirim sebagai string integer minor units; jangan konversi ke Number untuk nominal besar. Status UNKNOWN harus tampil sebagai belum diketahui, bukan sukses.
5. **Checkout**: tunggu kontrak provider disetujui dan diimplementasikan. Rencana Snap redirect atau popup; jangan membuat tombol seolah pembayaran sudah berfungsi. Callback browser bukan bukti pembayaran; baca status dari backend.
6. **Fitur tertunda**: merchant user provisioning, API key management, provider configuration dan audit trail memerlukan endpoint backend. Tampilkan unavailable atau sembunyikan sesuai desain; jangan memalsukan data atau menyimpan secret di browser.

## Kontrak API saat ini

Semua path relatif terhadap `/api/v1`. Untuk endpoint dashboard/payment gunakan Bearer access token. Auth cookie flow tetap mengikuti implementasi yang ada.

| Endpoint | Role | Keterangan |
| --- | --- | --- |
| POST /auth/login | publik | 200; lihat AuthService dan client existing |
| POST /auth/refresh | cookie | 200; Origin dan X-Requested-With: upp-dashboard |
| POST /auth/logout | cookie | 200; header yang sama |
| GET /auth/me | JWT | profil user dan merchant |
| GET /merchants | SUPER_ADMIN | pagination dan filter sesuai DTO |
| POST /merchants | SUPER_ADMIN | create merchant |
| GET/PATCH /merchants/:id | SUPER_ADMIN | detail dan edit |
| PATCH /merchants/:id/status | SUPER_ADMIN | status merchant |
| GET /payments | MERCHANT | page, limit, status; data dan pagination |
| GET /payments/:id | MERCHANT | detail merchant sendiri |
| POST /payments | MERCHANT | Idempotency-Key wajib; record internal saja |
| GET /dashboard/admin/summary | SUPER_ADMIN | baru, belum diverifikasi di runtime |
| GET /dashboard/merchant/summary | MERCHANT | baru, belum diverifikasi di runtime |

Admin summary: `{ merchants: { total, pending, active, suspended } }`.
Merchant summary: `{ payments: { total, byStatus: { PENDING, SUCCEEDED, FAILED, EXPIRED, CANCELLED, UNKNOWN } } }`. Semua nilai count integer. Endpoint summary tidak menjanjikan snapshot atomik.

Payment create: `{ orderReference, amount: "150000", currency: "IDR", description?, metadata? }`. Header `Idempotency-Key` wajib; 201 baru, 200 replay, 409 payload berbeda. Response payment menyertakan `replayed` dan amount string. Status payment belum berasal dari Midtrans sampai integrasi provider selesai.

## Acceptance criteria

- Tidak ada data lintas merchant atau akses halaman admin oleh merchant.
- UI menampilkan loading, empty, error, retry, dan 401/403 dengan jelas.
- Pagination dan filter mencerminkan query; status tidak diubah secara optimistis.
- Tidak ada secret provider di bundle, log, atau browser storage.
- Keyboard navigation, focus, mobile layout, dan session restore diuji.
- Jalankan typecheck, test, build; laporkan hasil aktual dan endpoint yang masih belum tersedia.

## Handoff untuk Claude

Kerjakan frontend pada branch terpisah dari backend. Gunakan kontrak di atas sebagai dasar; cek source aktual sebelum implementasi. Jangan mengubah backend atau menambahkan endpoint fiktif. Integrasi checkout Midtrans dan fitur tertunda menunggu kontrak final. Laporkan file berubah, hasil test, dan gap yang tersisa.
