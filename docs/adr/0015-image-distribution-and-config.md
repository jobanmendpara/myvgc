# 15. Distributing the Docker image and configuring it

Date: 2026-11-03
Status: Accepted. Amended by ADR 34: data bumps and Balance-corrections changes also release automatically. Amended by ADR 35: migrations on start-up must keep the previous release working. Amended by ADR 50: `latest` means what Production runs, and `edge` the newest merge.

## Decision
- GitHub Actions builds the image and publishes it to GHCR (GitHub's container registry), tagged with version numbers (for example `1.2.0`) and `latest`.
- Database migrations run automatically when the app starts.
- All configuration comes from environment variables, documented in `.env.example`.
- Self-hosters back up their data with `pg_dump`. The README documents how.

## Consequences
Upgrading a self-hosted install means pulling the new image and restarting it.
