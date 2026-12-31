# MyVGC

A hub for tracking your Pokémon VGC experience in **Pokémon Champions**: the tournaments you played, the teams you brought, who you faced and what they brought, with notes on all of it. Teams can be exported to the official VGC teamsheet format.

MyVGC will be available as a paid hosted service and as a free, self-hostable Docker app, licensed under AGPL-3.0.

Status: early development. Accounts and Teams work: import a Champions Showdown paste, then list, view, copy and delete your Teams. See `CONTEXT.md` for domain terms, `docs/adr/` for decisions, `docs/roadmap.md` for the order of work, and `docs/risks.md` for open risks.

Pokémon and Pokémon images are © Nintendo, Creatures, GAME FREAK and The Pokémon Company. MyVGC is not affiliated with them. Sprites and icons from [PokeAPI](https://github.com/PokeAPI/sprites); the Sprites, Item icons and Type icons in `apps/web/public/sprites`, `apps/web/public/item-icons` and `apps/web/public/type-icons` are not covered by the AGPL (see the `NOTICE` in each).

## Self-hosting

You need Docker with Compose v2 (`docker compose version`). MyVGC runs as two containers: the app, from `ghcr.io/jobanmendpara/myvgc`, and Postgres, with its data in a Docker volume.

1. Make a folder and download the Compose file and the example settings:

   ```bash
   mkdir myvgc && cd myvgc
   ```

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/jobanmendpara/myvgc/main/compose.yaml
   ```

   ```bash
   curl -fsSL -o .env https://raw.githubusercontent.com/jobanmendpara/myvgc/main/.env.example
   ```

2. Edit `.env` and change the values marked "change me":
   - `POSTGRES_PASSWORD`: use letters and digits only, because it goes into a connection URL. `openssl rand -hex 24` makes a good one.
   - `BETTER_AUTH_SECRET`: the app won't start with the example value. Generate one with `openssl rand -base64 32`.
   - `APP_URL`: the address you'll type in the browser, such as `http://192.168.1.20:3000` or `https://vgc.example.com`.

3. Start it:

   ```bash
   docker compose up -d
   ```

4. Open your `APP_URL` and create an account. The first account becomes an Admin. To stop anyone else signing up, set `ALLOW_SIGNUPS=false` in `.env` and run `docker compose up -d` again.

Database migrations run every time the app starts. `docker compose logs app` shows what it's doing, and `docker compose ps` shows whether it's healthy.

### The Superadmin

The Superadmin is the one account that grants and revokes the Admin role. Set it up, or reset its password, with:

```bash
docker compose exec -it app node apps/api/dist/superadmin.js
```

It asks for the password twice and doesn't show it. Then log in with the username `superadmin`. Running it again only resets the Superadmin's password and logs it out everywhere; it never changes another account. It works with `ALLOW_SIGNUPS=false`, and the Superadmin never takes the first-account Admin from the first real sign-up. In development, run `pnpm --filter @myvgc/api superadmin`.

### Settings

All settings come from `.env`.

| Variable             | Default                 | What it does                                                                                                                       |
| -------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_USER`      | `myvgc`                 | Postgres user for the database container.                                                                                          |
| `POSTGRES_PASSWORD`  | none                    | Postgres password. Letters and digits only.                                                                                        |
| `POSTGRES_DB`        | `myvgc`                 | Postgres database name.                                                                                                            |
| `BETTER_AUTH_SECRET` | none                    | Signs log-in sessions. At least 32 characters. Changing it logs everyone out.                                                      |
| `APP_URL`            | `http://localhost:3000` | The address people use to reach MyVGC, exactly as typed in the browser. Log-ins only work from it; `https://` gets secure cookies. |
| `ALLOW_SIGNUPS`      | `true`                  | Set to `false` to refuse new accounts. The first account can always be created.                                                    |
| `PORT`               | `3000`                  | Port the app listens on, and the port Compose publishes.                                                                           |
| `MYVGC_VERSION`      | `latest`                | Which published image to run: `latest`, `edge` or a version such as `0.4.9`. See [Which version you run](#which-version-you-run).  |
| `MYVGC_ENVIRONMENT`  | none                    | A name such as `UAT`, shown in Settings and the header, to tell this install from another.                                         |
| `DATABASE_URL`       | none                    | Only used outside Compose (development, or running the image on its own). Compose builds it from the `POSTGRES_*` values.          |

To serve MyVGC over HTTPS, put a reverse proxy such as Caddy or nginx in front of port 3000 and set `APP_URL` to the `https://` address. The copy-paste button needs HTTPS or `localhost`; elsewhere it shows the paste for you to copy by hand.

### Which version you run

Changes merged into MyVGC are published as new numbered Releases. `MYVGC_VERSION` in `.env` picks which one Compose pulls:

| `MYVGC_VERSION`            | What you get                                                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `latest` (default)         | The signed-off Release: the one the maintainer's own MyVGC runs, promoted there after testing. It can be several Releases behind `edge`. |
| `edge`                     | The newest Release, so every merge as soon as it is published, before anyone has signed it off.                                          |
| A version, such as `0.4.9` | Exactly that Release, until you change it. Every Release has one, whether or not it was promoted.                                        |

To get every merge, set `MYVGC_VERSION=edge`. Going back from `edge` to `latest` can put an older app on a database that newer migrations have already changed, so take a [backup](#backing-up-and-restoring) before you switch to `edge`.

### Upgrading

```bash
docker compose pull
```

```bash
docker compose up -d
```

Before pulling, compare your `compose.yaml` with the one in the release you're moving to and copy over any changes. MyVGC no longer keeps uploaded files (ADR 49), so an `uploads` volume from an earlier release can be dropped: remove it from `compose.yaml`, and `docker volume rm` it once you no longer need what it holds.

New migrations run when the app restarts, so take a backup first. To stay on one Release, set `MYVGC_VERSION` to its [version](#which-version-you-run).

MyVGC publishes a new patch version whenever Pokémon Champions data changes, so upgrading is how new Pokémon data reaches your install. On `latest` it arrives once that Release is promoted.

### Updating automatically (optional)

Upgrading by hand, as above, is the default. If you'd rather not, [Watchtower](https://github.com/nicholas-fedor/watchtower) can pull a new `:latest` and restart the app for you. Use the `nickfedor/watchtower` fork: the original `containrrr/watchtower` was archived on 2025-12-17. Know what you're taking on first:

- Its own README says "We do **not** recommend using Watchtower in a commercial or production environment."
- It has no rollback. If a new release fails to start, the app stays down until you look at `docker compose logs app`. Migrations run forward only, so going back means setting `MYVGC_VERSION` in `.env` to the last release that worked, restoring your backup, and running `docker compose up -d`.
- New migrations run as soon as it restarts the app, so [back up](#backing-up-and-restoring) the database with `pg_dump` before letting it run.
- It reaches Docker through `/var/run/docker.sock`, which gives it full control of Docker on the host.
- It only swaps the image. Changes to `compose.yaml` itself still need copying over by hand, as in [Upgrading](#upgrading).

Save this as `compose.override.yaml` next to `compose.yaml`; `docker compose` reads both. The label opts in the `app` service only, and `--label-enable` makes Watchtower leave every container without it alone, Postgres included:

```yaml
services:
  app:
    labels:
      com.centurylinklabs.watchtower.enable: 'true'

  watchtower:
    image: nickfedor/watchtower:1.26.0
    restart: unless-stopped
    command: --label-enable --cleanup
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
```

Then start it:

```bash
docker compose up -d
```

The Watchtower version is pinned because it controls Docker, so a bad release can't reach you unasked. It doesn't update itself: to move to a newer [release](https://github.com/nicholas-fedor/watchtower/releases), change the tag (it has no `v` prefix) and run `docker compose up -d` again.

Watchtower checks for a new image once a day; to check hourly, add `--interval 3600` to its `command`. `--cleanup` removes the old image after an update. `docker compose logs watchtower` shows what it did. It follows whatever `MYVGC_VERSION` names: with `latest` or `edge` it keeps updating, and a version number stops automatic updates. On `edge` it restarts the app after every merge; to turn them off altogether, delete `compose.override.yaml` and run `docker compose up -d --remove-orphans`.

### Backing up and restoring

Back up the database to a file in the current folder (these commands use the default `POSTGRES_USER` and `POSTGRES_DB`; change `-U` and `-d` if you changed them):

```bash
docker compose exec -T db pg_dump -U myvgc -d myvgc --format=custom > "myvgc-$(date +%F).dump"
```

To restore a backup, stop the app so nothing writes while the data is replaced, restore, then start it again:

```bash
docker compose stop app
```

```bash
docker compose exec -T db pg_restore -U myvgc -d myvgc --clean --if-exists --no-owner < myvgc-2026-11-03.dump
```

```bash
docker compose start app
```

Keep copies of `.env` as well: without `BETTER_AUTH_SECRET` a restored install logs everyone out, and without `POSTGRES_PASSWORD` you can't reach the database.

## Development

Requires Node 24 and pnpm (`corepack enable`).

```bash
pnpm install
```

```bash
pnpm db:up   # Postgres in Docker, exposed on localhost:5432 (needs a .env copied from .env.example)
```

To look at the data or run SQL, open Drizzle Studio at https://local.drizzle.studio. `pnpm dev` starts it on the database in `.env`; `pnpm db:studio` starts it alone. It listens only on this computer, even with `pnpm dev:lan`.

```bash
pnpm dev     # API on :3001, web app on :3000 proxying /api, Drizzle Studio at https://local.drizzle.studio
```

To try the app from a phone or another computer on your network, run `pnpm dev:lan` instead. The web app then listens on every network address, without authentication. Set `APP_URL` in `.env` to the network address you open, such as `http://192.168.1.20:3000`, because log-ins only work from that address.

`pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test` are what CI runs on every push.

To run unreleased code in Docker, build the image from this checkout and run the smoke test against it:

```bash
pnpm up:local   # docker compose with compose.build.yaml: builds and starts the app and Postgres
```

```bash
pnpm smoke      # Playwright: sign up, import a Team, check its six Pokémon
```

To have the test run its Admin steps as the Superadmin on a database that already has Users, give it the command that sets the Superadmin up; it pipes a new password in, so **this resets that install's Superadmin password**:

```bash
SMOKE_SUPERADMIN_COMMAND='docker compose exec -T app node apps/api/dist/superadmin.js' pnpm smoke
```

Against `pnpm dev`, the command is `pnpm --filter @myvgc/api superadmin`.

Pushing a version tag such as `v0.1.0` runs the smoke test, then publishes the image to GHCR as `ghcr.io/jobanmendpara/myvgc:0.1.0` and `:edge`. `:latest` moves only when the maintainer promotes a Release.
