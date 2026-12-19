# Brave Space

Safe space to speak up. This repository contains the source for an SI Challenge school reporting demo. Reports stay in the browser; the app does not send them to schools or districts. Use fictional scenarios when testing.

## Build

Run `python3 scripts/build-worker.py` from the repository root (requires Python 3 and Node.js). The build writes the Worker and migration files to `dist/`. To deploy separately, configure a private Site and a D1 database binding named `DB`. No existing hosted site is linked from this repository.

Optional GPT policy comparison is off by default. See [Policy AI configuration](config/README.md) for server-side setup. Never commit API keys or private student data.
