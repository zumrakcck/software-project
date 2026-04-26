# Pet Care Assistant

Web uygulamasi iki parcadan olusur:

- `backend`: NestJS + Prisma + PostgreSQL
- `frontend`: React + Vite + TypeScript

## Tek Komutla Calistirma

Proje kok klasorunde asagidaki tek komutu calistir:

```bash
npm run one-click
```

Bu komut otomatik olarak:
- backend ve frontend bagimliliklarini kontrol eder (yoksa kurar),
- Prisma client uretir,
- veritabani semasini `db push` ile senkronlar,
- backend ve frontend gelistirme sunucularini birlikte baslatir.

## Hizli Baslatma

### 1) Backend

```bash
cd backend
npm run prisma:generate
npx prisma db push
npm run start:dev
```

Backend varsayilan olarak `http://localhost:3000` adresinde calisir.

### PostgreSQL Kurulumu (Yerel)

Bu proje artik Prisma'nin gecici `prisma dev` veritabani yerine bilgisayarindaki gercek PostgreSQL'i kullanir.

1. `backend/.env` dosyasinda `YOUR_POSTGRES_PASSWORD` kismini kendi postgres sifrenle degistir.
2. pgAdmin veya psql ile `petcare` adinda veritabani olustur.

Ornek SQL:

```sql
CREATE DATABASE petcare;
```

3. Sonra backend komutlarini calistir:

```bash
cd backend
npm run prisma:generate
npx prisma db push
npm run start:dev
```

4. Kontrol:

- `http://localhost:3000/api/health`

### 2) Frontend

```bash
cd frontend
npm run dev
```

Frontend varsayilan olarak Vite dev adresinde calisir.

## Hazir API Uclari

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/pets`
- `GET /api/pets/:ownerId`
- `POST /api/reminders`
- `GET /api/reminders/:ownerId`
- `POST /api/ai/chat`
- `POST /api/billing/activate-premium`
- `GET /api/admin/summary`

