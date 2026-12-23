# Topologi Jaringan PLTGU Cilegon (Realtime Collaborative Editor)

Editor topologi jaringan interaktif untuk HLD & LLD PLTGU Cilegon dengan multi-workspace PostgreSQL, checkpoint/riwayat, audit otomatis IP/port, ekspor PNG/SVG/Draw.io/PDF/JSON, serta kolaborasi realtime multi-pengguna (Yjs CRDT + WebSocket).

## Deploy Produksi (Docker Host / `clgsvrdockerhost`)

PostgreSQL berjalan di jaringan internal Docker (tidak membuka port `5432` ke host) dan aplikasi melayani Frontend + API + WebSocket Yjs dalam satu port (`3115`).

```bash
cd ~/apps
git clone https://github.com/whatwouldciwdo/topologi-pltgu-cilegon.git
cd topologi-pltgu-cilegon
cp .env.example .env
# Opsional: ubah POSTGRES_PASSWORD di .env sebelum deploy pertama
docker compose up -d --build
```

Verifikasi status dan healthcheck:

```bash
docker compose ps
curl -s http://127.0.0.1:3115/api/health
```

Akses aplikasi dari browser di jaringan kantor:
`http://<IP-SERVER>:3115`

### Update Aplikasi dari GitHub

Data PostgreSQL tersimpan aman pada named volume `topologi_pltgu_pgdata`:

```bash
cd ~/apps/topologi-pltgu-cilegon
git pull origin main
docker compose up -d --build
```

### Backup & Restore PostgreSQL

```bash
# Backup
docker exec topologi-pltgu-postgres pg_dump -U pltgu_admin pltgu_topologi > backup_topologi_$(date +%Y%m%d).sql

# Restore
cat backup_topologi_YYYYMMDD.sql | docker exec -i topologi-pltgu-postgres psql -U pltgu_admin -d pltgu_topologi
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
