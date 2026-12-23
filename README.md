# Operation North Pole · Tcules Secret Santa 2026

A Christmas-themed detective game for the studio's Secret Santa. Everyone is a Santa and everyone is an informant.

## Screens

- `/` – agents enter the secret code from their envelope
- `/mission` – during intake: your file, an informant report on two teammates, and a three-item wishlist. Once HQ moves the phase on: the game hub (sealed dossier, guessing, wishlist hints and unlocks, missions, claim tag)
- `/hq` – organisers only (PIN): codes, printable code cards, progress, responses, informant targets, dossier writing, the draw, signals, missions and mission reviews, badge voting, settings and CSV export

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

## Look and feel: North Pole Post Office

The game's cover story is Santa's sorting office. Agents pose as postal elves and secrets travel by mail: the wishlist is a postcard to Santa, dossiers arrive as sealed envelopes, missions are telegrams, unlocks are stamps, and the claim tag is a ticket with a tear-off stub.

- Scene art lives in `components/art.js` as flat vector placeholders. Swap in the studio's own illustrations and keep the viewBoxes.
- The scene (`components/Scene.js`) has falling snow at three depths, a cottage, the tree and a pile of gifts. Santa lands next to the tree soon after a page loads:
  - before 23 Dec, or during intake and dossiers, he **collects** the gifts and flies off;
  - from 23 Dec, or once HQ switches to Mystery Night, he **delivers** them.
- In the hub, the number of gifts under the tree follows the agent's own progress (dossier opened, target found, stamps earned and spent).
- The sky turns to night between 6 PM and 6 AM. HQ always uses the night sky.
- Motion stops when a device asks for reduced motion.

Preview settings: add `?sky=night` or `?sky=day` to fix the sky, and `?scene=arrive` or `?scene=depart` to pick Santa's direction. `NEXT_PUBLIC_MOCK_PHASE=dossiers` starts the mock game in the hub.

## Easter eggs (organisers only)

| Egg | How |
|---|---|
| Fly-past | Type `HOHOHO` anywhere outside a text box |
| Rudolph | Click the moon five times |
| Smoke rings | Click the cottage chimney |
| Snow globe | On a phone, tap "Snow globe mode" at the bottom, then shake |
| Return to sender | Visit any address that doesn't exist |
| Console note | Open the browser console |

**Hidden stamp hunt.** Six small stamps are hidden across the game. Each one holds a letter, and together they spell **SLEIGH**. Agents who find all six can whisper the word to HQ on Mystery Night.

| Letter | Where |
|---|---|
| S | Click the moon five times |
| L | Click the chimney three times |
| E | Bottom of the opened dossier |
| I | Corner of the missions telegram |
| G | Stub of the claim ticket |
| H | The Return to sender page |

Found stamps are saved on the agent's device only, not in the database, so HQ checks the word in person.

## Sound

Sound is **off by default**: agents play on their phones around the studio, and a surprise "ho ho ho" could blow their cover. The "Sound off / on" pill in the top bar turns it on (remembered per device), and a music note next to it turns the music on or off on its own.

- Every effect is generated in code by `lib/sound.js`, so nothing needs licensing.
- Real recordings for Santa's "ho ho ho" and the two music loops go in `public/audio/`. The README there has the file names, and they're picked up automatically. Until there's a "ho ho ho" recording, Santa lands to bells only. Mystery Night reuses the main recording if it has none of its own.
- Music ducks under Santa's voice, and everything pauses when the tab is in the background.
- HQ has no music.
- No information is given only by sound. Every sound has a visual partner.

| Moment | Sound |
|---|---|
| Santa lands / takes off | Sleigh bells swelling in, "Ho ho ho!" once recorded, whoosh out |
| Gifts loaded or delivered | A rising scale of pops |
| Fly-past | Bells panning across |
| Code typed / accepted / wrong | Typewriter keys / lock and ding / soft thud |
| Accept the mission, informant report, page change | Tape click, telegraph clicks, page turn |
| Seal and send to Santa | Shuffle, flap, wax, postmark, whoosh |
| Report posted | Rubber stamp and bell |
| Dossier arrives / seal broken / opened | Letterbox rattle / wax crack / typewriter return |
| Guess right / wrong | Bell jingle / "womp womp" |
| Stamp spent, mission sent, mission approved | Peel and chime, Morse code, stamp and bell |
| Santa revealed on Mystery Night | Drumroll and cymbal |
| Easter eggs | Moon tinks and Rudolph honk, chimney puff, snow-globe shimmer, stamp found, all-six fanfare |
