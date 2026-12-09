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

## Optional PIN

```bash
KITCHENOS_PIN=1234 pnpm dev
```

If set, the app requires the PIN (cookie-based, local convenience gate; not a full auth system).

## Docker

```bash
docker compose up --build
```

Data persists in `./data/kitchenos.db`.

## Notes

- Shelf-life estimates are guidance only; manufacturer use-by dates and food-safety judgment take precedence.
- No cloud sync/auth/multi-user yet.
