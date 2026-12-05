# schadeautos-fetcher

Every 5 minutes the Cloudflare Worker starts this GitHub Actions job (an hourly
schedule is the backup). The job reads the watched schadeautos.nl pages
(Tesla, Renault Zoé, BMW i3, Hyundai Kona, and dealer ELGE CARS) and sends the
listings to the `schadeautos-monitor` Cloudflare Worker (`POST /ingest`). The
Worker stores them in D1, works out what is new, and sends the emails.

- `fetch.mjs` – fetches pages (handles the site's cookie check) and posts listings.
- `parser.mjs` – same parser as the Worker.
- Secret `INGEST_TOKEN` – must match the Worker secret of the same name.
- Worker secret `GITHUB_TOKEN` – fine-grained token (Actions: read and write on this repo) the Worker uses to start runs.
- `keepalive.yml` – monthly commit so GitHub doesn't pause the schedule.

Run it by hand: Actions → fetch → Run workflow.
