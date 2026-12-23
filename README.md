# Topologi Jaringan PLTGU Cilegon (Realtime Collaborative Editor)

Editor topologi jaringan interaktif untuk HLD & LLD PLTGU Cilegon dengan multi-workspace PostgreSQL, checkpoint/riwayat, audit otomatis IP/port, ekspor PNG/SVG/Draw.io/PDF/JSON, serta kolaborasi realtime multi-pengguna (Yjs CRDT + WebSocket).

## Deploy Produksi (Docker Host / `clgsvrdockerhost`, PostgreSQL Eksternal)

Stack produksi hanya menjalankan **1 container aplikasi (`topologi-pltgu-app`)** di port **`3115`** tanpa membuat container PostgreSQL baru. Aplikasi langsung terhubung ke server PostgreSQL eksternal lewat `DATABASE_URL` di `.env`, dan otomatis membuat database (`topologi_pltgu`) serta tabel (`workspaces`, `workspace_snapshots`) saat startup pertama.

```bash
cd ~/apps
git clone https://github.com/whatwouldciwdo/topologi-pltgu-cilegon.git
cd topologi-pltgu-cilegon
cp .env.example .env
nano .env
# Isi DATABASE_URL mengarah ke server PostgreSQL Anda, lalu jalankan:
docker compose up -d --build
```

Verifikasi status dan healthcheck:

```bash
docker compose ps
docker compose logs --tail=30 app
curl -s http://127.0.0.1:3115/api/health
```

Akses aplikasi dari browser di jaringan kantor:
`http://<IP-SERVER>:3115`

### Update Aplikasi dari GitHub

```bash
cd ~/apps/topologi-pltgu-cilegon
git pull origin main
docker compose up -d --build
```

## Development Lokal (Laptop)

```powershell
npm install
Copy-Item .env.example .env
npm run db:up
npm run dev
```

- Frontend dev: `http://localhost:5173`
- Backend API + WebSocket: `http://localhost:3001`
