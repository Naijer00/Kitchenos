# KitchenOS

Local-first kitchen/household manager built with Next.js + SQLite.

## Run locally

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

## What works

- Inventory batches, locations, stock levels, soft-delete history
- Verified shelf-life rule subset (FoodKeeper/FoodSafety.gov, 2026-12-05) with safe estimate capping
- Grocery lists, restock suggestions, check-off into inventory
- Reminders (low stock / storage / leftovers)
- Purchase history + analytics
- Recipes + "can cook now" matching + meal planner
- JSON export (`/api/export`)
- Basic PWA shell (manifest + service worker) for local install/offline shell
- Optional local PIN gate via `KITCHENOS_PIN`

## Quick add ("Add what I bought")

Open **Add what I bought** on the dashboard (or `/add`), then type or dictate
something like "oat milk, a dozen eggs, 2 bags of spinach and some bananas".
The app splits it into items and fills in quantity, category, storage place,
purchase date and the shelf-life estimate. You check the list and save it with
one tap. Matching grocery-list items are ticked off.

This runs entirely in the app with no AI model. The parser is in
`src/lib/quick-add/` and has unit tests. A local model (Ollama on the home
server) can be added later for messier sentences: it would only need to return
the same `ParsedItem[]` shape that `parseShoppingText` returns.

The **Speak** button uses the browser's speech recognition. In Chrome and
Safari this usually sends the audio to Google or Apple to turn it into text.
Typing, or the dictation key on a phone keyboard, works too.

## Tests

```bash
pnpm test
```

## Optional PIN

```bash
KITCHENOS_PIN=1234 pnpm dev
```

If set, the app requires the PIN (cookie-based, local convenience gate; not a full auth system).

## Run it at home with Docker (recommended)

KitchenOS is meant to run on one always-on computer at home (a PC, Mac, NAS or
Raspberry Pi). Phones, laptops and the kitchen tablet then open it in a browser
over your home Wi-Fi. Nothing is exposed to the internet.

1. Install Docker (Docker Desktop on Windows/Mac, or Docker Engine on Linux).
2. Get the code and start it:

   ```bash
   git clone https://github.com/Naijer00/Kitchenos.git
   cd Kitchenos
   KITCHENOS_PIN=1234 docker compose up -d --build   # pick your own PIN
   ```

   On Windows PowerShell set the PIN with `$env:KITCHENOS_PIN="1234"` first,
   or put `KITCHENOS_PIN=1234` in a `.env` file next to `docker-compose.yml`.
3. On that computer open `http://localhost:3000`.
4. On other devices open `http://<that-computer's-IP>:3000`, for example
   `http://192.168.1.20:3000`. Find the IP in your network settings or router.
   If it does not load, allow port 3000 through the computer's firewall.
5. Add the page to the home screen of your phone/tablet for an app-like icon.
   Full "install app" and offline mode need HTTPS, which plain local Wi-Fi
   addresses do not have; the app works normally in the browser without it.

Data lives in `./data/kitchenos.db` on the host and survives restarts and rebuilds.
The container restarts automatically after a reboot.

**Backups:** Settings → Export downloads a JSON backup; Settings → Import
restores one (it replaces current data, and a broken file changes nothing).
You can also copy the `data/` folder while the app is stopped.

**Updating:** `git pull && docker compose up -d --build`.

**Stopping:** `docker compose down`.

## Notes

- Shelf-life estimates are guidance only; manufacturer use-by dates and food-safety judgment take precedence.
- No cloud sync/auth/multi-user yet.
