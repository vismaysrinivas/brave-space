# Brave Space

Safe space to speak up. Brave Space is an SI Challenge school reporting demo.
Use fictional scenarios: reports stay in your browser and are not sent to schools or districts.

## Run locally on your Mac

Clone this repository, or use **Code → Download ZIP** on GitHub and unzip it.
Open Terminal in the project folder and run:

```sh
python3 -m http.server 8787 --bind 127.0.0.1 --directory web
```

Leave Terminal open and visit [Brave Space on this computer](http://localhost:8787/).
No API key is needed. The static preview includes reporting, analysis, and public policy
sources. Shared school additions require the optional local server below.

## Optional local server

To try the school directory database locally, install Python 3 and Node.js/npm, then run:

```sh
python3 scripts/build-worker.py
npx wrangler@4 d1 migrations apply DB --config wrangler.local.jsonc --local
npx wrangler@4 dev --config wrangler.local.jsonc
```

This database is only on your computer. It does not connect to the hosted app.

## Policy tools

**Compare sources** and **Compare two states** use public policy references.
The Policy explainer also offers optional on-device assistance in supported
Chrome browsers. It does not use student reports. Hosted GPT comparison is not
available, and no OpenAI key is needed.
