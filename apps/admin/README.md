# Shifora Admin

Small Next.js panel for Phase 4 admin work. It talks only to the protected FastAPI admin endpoints.

## Run

```bash
cd apps/admin
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3001 and sign in with a Supabase email/password account whose
`users.role` is `admin` in the database.

## Environment

- `NEXT_PUBLIC_API_URL` - FastAPI base including `/api/v1`, for example `http://localhost:8000/api/v1`
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase publishable/anon key (never the secret key)

The access token is kept in `sessionStorage` only and sent as a bearer token to FastAPI,
which checks the admin role on every admin endpoint.

## What it does

- Overview counts from `GET /admin/overview`
- Approve or reject pending professionals
- Import DRAP drug alerts from pasted CSV (source link and date required by the API)
- Review user alert reports
- Create and delete aid directory entries (source and verified date required)
- Shows the backend medicine CSV import command; no medicine data is created here
