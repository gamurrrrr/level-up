# AI helper (optional)

Level Up works without this. It adds: estimating a meal from any description or a photo, reading a receipt photo, and a short written summary from the coach.

**It costs money.** It uses the Claude API, which is paid per use and separate from a Claude subscription. At the time of writing the model costs $4 per million tokens in and $20 per million out. My rough guess is one to four cents per meal estimate; it has not been measured. Set a monthly spending limit in the Claude Console. Anthropic keeps requests to this model for 30 days.

## What it does

The app sends a request here with your passcode. This small server adds the secret key and asks Claude. The key never reaches your phone or your code.

## Set up (on a computer, about 15 minutes)

1. Make a free account at cloudflare.com, and an account at platform.claude.com with some credit. Create an API key there.
2. Install Node.js, then open a terminal in the main `level-up` folder and run `npm install`.
3. Go into this folder: `cd server/ai-worker`, then `npm install`.
4. In `wrangler.jsonc`, change `ALLOWED_ORIGIN` to your app's address, for example `https://yourname.github.io`.
5. Run `npx wrangler login`.
6. Run `npx wrangler secret put ANTHROPIC_API_KEY` and paste the API key.
7. Run `npx wrangler secret put PASSCODE` and type a long passcode of your own (16 characters or more).
8. Run `npm run deploy`. It prints an address that ends in `workers.dev`.
9. In Level Up, open Settings, Online helpers, switch on "My AI server", and enter that address and your passcode.

Never paste the API key into the app, a chat or a public file.
