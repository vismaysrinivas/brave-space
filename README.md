# Brave Space

Safe space to speak up. Brave Space is an SI Challenge school reporting demo. Reports stay in the browser. The app doesn't send them to schools or districts. Use fictional scenarios when testing.

## Run locally on your Mac

Have Python 3, Node.js with npm, and Git installed. Start with:

```sh
git clone https://github.com/vismaysrinivas/brave-space.git
cd brave-space
python3 scripts/build-worker.py
npx wrangler@4 d1 migrations apply DB --config wrangler.local.jsonc --local
npx wrangler@4 dev --config wrangler.local.jsonc
```

Keep Terminal running and open [Brave Space on this computer](http://localhost:8787/). The database is local; it does not connect to the hosted app. To run just the student demo and public-data views with no Node setup or GPT, run `python3 -m http.server 8787 --bind 127.0.0.1 --directory web` instead.

## Optional: turn on GPT for policy comparisons

1. If you've shared an API key in a message before, revoke it. Create a fresh project key under an account you are allowed to use. API calls can cost money.
2. Run `cp .dev.vars.example .dev.vars`. Open `.dev.vars` in a text editor, put the new key between the quotes next to `OPENAI_API_KEY`, and change `POLICY_AI_ENABLED` to `"true"`.
3. Restart Wrangler. Open **Policy changes → Compare with GPT**. Student reports are not sent to the model.

The root `.dev.vars` is ignored by Git. Never put a key in GitHub, browser code, or a chat message. See [Cloudflare's local secrets guide](https://developers.cloudflare.com/workers/local-development/environment-variables/) and [policy configuration](config/README.md).
