# Foo Bar (frontend)

A React + MSAL single-page chat app. List a few related concepts (e.g. `library, author, book, chapter, page, paragraph, sentence`) and the `foo-bar-deployment` model on Microsoft Foundry replies with a JSON Schema of their hierarchy and relationships. Follow-up messages refine the schema; **New chat** starts over.

Requests go straight from the browser to the OpenAI Responses API on the Foundry account (`{VITE_FOUNDRY_ENDPOINT}/openai/v1/responses`) with the signed-in user's Entra token, so the user needs the **Cognitive Services OpenAI User** role on the account. The agent layer in `src/agent/` follows Microsoft Agent Framework's chat client → agent → thread model (the framework itself ships for Python, .NET and Go only); conversation context is kept by the service through `previous_response_id`.

## Configure

The `azd provision` postprovision hook writes `.env.local` from [.env.template](.env.template). To configure by hand instead, copy the template and fill in the values:

```
VITE_ENTRA_CLIENT_ID=<app registration client id>
VITE_ENTRA_TENANT_ID=<tenant id>
VITE_FOUNDRY_ENDPOINT=https://<foundry-account-name>.services.ai.azure.com
VITE_MODEL_DEPLOYMENT=foo-bar-deployment
```

## Run the dev server

```
pnpm install
pnpm dev
```

Open http://localhost:5173. The port is fixed (`strictPort`) because it has to match the app registration's SPA redirect URI.

## Run the tests and lint

```
pnpm test
pnpm lint
pnpm run integration-test   # live calls to the deployment; needs `azd provision` and `az login`
```

## Build

```
pnpm build
```

This writes minified, ready-to-serve static files to `dist/`. The `VITE_*` values are inlined at build time. `pnpm preview` serves the build on http://localhost:5173.

## Publish to GitHub Pages

GitHub Pages is my favorite static web host. Read about GitHub Pages [here](https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages). Or use `pnpm run build` and deploy `dist/` to your own favorite.

```sh
# This will need rework if you choose to deploy
pnpm run publish
```

Use `pnpm run publish`

## Layout

```
src/
├── main.jsx                  # MSAL init + <MsalProvider>
├── App.jsx                   # sign in/out
├── authConfig.js             # MSAL config, Foundry scope
├── config.js                 # VITE_* settings
|
├── agent/
│   ├── foundryChatClient.js  # OpenAI Responses API client (Entra token, streaming)
│   ├── chatAgent.js          # ChatAgent + AgentThread (Agent Framework style)
│   └── conceptAgent.js       # instructions for the concept-hierarchy agent
|
├── hooks/
│   ├── useConceptAgent.js    # builds the agent with an MSAL token provider
│   └── useConceptChat.js     # chat state: thread, streamed replies, parsed JSON
|
├── samples/concepts.js       # example concept lists
|
└── components/               # UI components (ChatInterface, ChatMessage, AppLayout)
```
