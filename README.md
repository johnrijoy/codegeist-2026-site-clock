# Site Clock

RFIs, the work they hold up, and the contract notice clock that follows: for construction teams running projects in Jira and Confluence

Built for Codegeist 2026 (Apps for Specialized Industries track). Status: early development. Progress: [`docs/DEVLOG.md`](docs/DEVLOG.md).

## Demo

- Live demo: _link_
- Video: _link_
- Screenshots: `docs/screenshots/`

## How it works

## Run it

```bash
cp .env.example .env   # fill in values; .env is git-ignored
```

## What's new for this hackathon

All work in this repo is from 2026-12-16 onward unless listed here.

## Contributing safely

Secrets live only in `.env`. Enable the secret-scanning hooks once per clone:

```bash
git config core.hooksPath scripts/git-hooks
```

## License

MIT. See [`LICENSE`](LICENSE).
