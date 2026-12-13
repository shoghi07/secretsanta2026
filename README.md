# Operation North Pole · Tcules Secret Santa 2026

A Christmas-themed detective game for the studio's Secret Santa. Everyone is a Santa and everyone is an informant.

## Screens

- `/` – agents enter the secret code from their envelope
- `/mission` – during intake: your file, an informant report on two teammates, and a three-item wishlist. Once HQ moves the phase on: the game hub (sealed dossier, guessing, wishlist hints and unlocks, missions, claim tag)
- `/hq` – organisers only (PIN): codes, printable code cards, progress, responses, informant targets, dossier writing, the draw, signals, missions and mission reviews, settings and CSV export

## How it works

- Next.js 16 with Tailwind 4, hosted on Vercel.
- Supabase project `secretsanta2026` (ap-south-1). Every table is locked. The app only calls database functions, and each one checks an agent code or the HQ PIN before reading or writing anything.
- The Supabase URL and publishable key are built in, so no environment variables are needed. To point at another project, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## Database

`supabase/schema.sql` is the full schema: tables, functions and permissions. `supabase/seed.example.sql` shows how to seed a fresh project. Front-end calls in `lib/api.js` map one-to-one to these functions by name, so rename them together or not at all.

## Deploy

1. Import this repo in Vercel (Add New → Project). Keep the defaults and press Deploy.
2. Open `/hq`, check the settings, and print the code cards.

## Local preview without the database

```bash
npm install
NEXT_PUBLIC_MOCK=1 npm run dev
```

Mock codes look like `FROST-TEST`, and the mock HQ PIN is `000000`.
