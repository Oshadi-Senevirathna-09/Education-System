# Education System — Revision Papers (O/L & A/L ICT)

Full-stack MVP using **React + Express (Node) + SQLite (Prisma)**.

Repository: [Oshadi-Senevirathna-09/Education-System](https://github.com/Oshadi-Senevirathna-09/Education-System)

## Features

- **Student login**
  - Register + login
  - Browse papers (unit-wise)
  - Upload scanned answers (PDF / image)
  - Download corrected paper when admin uploads it
  - **First submission is free** (one time). After that, each paper requires a **Rs. 2000** purchase marked **PAID** by admin.

- **Admin**
  - Head admin credentials in `server/.env`; additional admins register and are approved by the head admin
  - Upload paper PDFs (level/subject/unit/title)
  - View student submissions and upload corrected files
  - View purchases and mark them **PAID**

## Run locally

### 1) Backend

```bash
cd server
npm install
npx prisma migrate dev
npm run dev
```

Backend runs on `http://localhost:4000`.

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and proxies `/api` + `/uploads` to the backend.

## Configuration

Edit `server/.env`:

- `ADMIN_USERNAME`, `ADMIN_PASSWORD` (head admin)
- `JWT_SECRET`
- `PAPER_PRICE_LKR` (default 2000)
- Optional SMTP for admin approval emails: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`

## Notes (Payments)

This MVP implements the paywall logic in the database (**PENDING** → **PAID**), but does **not** integrate a real payment gateway yet.
