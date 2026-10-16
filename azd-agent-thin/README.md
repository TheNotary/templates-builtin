# Foo Bar

A React single-page app for **Foo Bar**, using the model deployment "foo-bar-deployment" to an existing Microsoft Foundry project. 

Give the model a few related concepts, and it will produce JSON representing the hierarchy of those concepts.

e.g. 

> library, author, book, chapter, page, paragraph, sentence

```json
{...}
```

Prompt: 

> Show the user a JSON schema that represents the hierarchy and relationships of the concepts specified.


## Quick Start

### Configure
This repository assumes you have an existing Foundry account you plan to deploy into.  Configure this via the azd tool.

```sh
azd config set alpha.deployment.stacks on  

azd env set FOUNDRY_RESOURCE_GROUP_NAME existing-foundry-rg
azd env set FOUNDRY_ACCOUNT_NAME existing-foundry-account
azd env set FRONTEND_URL "https://gh-handle.github.com/static-site-foo-bar/"
azd env set ADDITIONAL_SPA_REDIRECT "http://localhost:5173"
```

Then run the following to deploy the model and the app registration, and start the frontend:

```sh
azd up         # deploys the model + app registration, writes frontend/.env.local

cd frontend
pnpm install
pnpm dev       # http://localhost:5173
```

## Requirements

- An existing Foundry Resource ready for models to be deployed to
- [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) work with Azure from the terminal
- [Azure Developer CLI (azd)](https://learn.microsoft.com/azure/developer/azure-developer-cli/install-azd) a simple cloud deployment framework
- [Ruby](https://www.ruby-lang.org/en/documentation/installation/) (for hook scripts)
- [Node.js](https://nodejs.org/en/download) a language for building the frontend
- [pnpm](https://pnpm.io/installation) a package manager for installing frontend dependencies


## Project Structure Highlights

```sh
foo-bar/
├── azure.yaml                         # azd project definition (infra, deployment stack settings, hooks)
│
├── infra/
│   ├── main.bicep                     # azd entry point: model deployment (deployment stack)
│   │
│   ├── modules/
│   │   ├── model-deployment.bicep  # accounts/deployments on the existing Foundry account
│   │   └── model-deployment.bicep  # Model deployment on the shared Foundry account
│   │
│   └── identity/
│       ├── app-registration.bicep     # Entra SPA app registration (Graph)
│       └── app-registration.bicepparam
│
├── frontend/                          # React + MSAL SPA UI
│
└── scripts/                           # Ruby gem for azd hook lifecycle
    ├── exe/                           # Lifecycle hooks for azd
    └── spec/integration               # Integration tests for deployed services
```

### Outputs

The postprovision hook will write various azd environment outputs to `frontend/.env.local` allowing the frontend to to run with the correct connection strings to reach the backend services.


## Development

Hook scripts live under `scripts/` as a Ruby gem and are automatically invoked by azd during the deployment lifecycle. See [scripts/README.md](scripts/README.md) for how to add new hook logic.

The frontend is a basic React SPA. It can be run locally or hosted via a static hosting solution. See [frontend/README.md](frontend/README.md) for details.

```sh
# Frontend development commands
cd frontend && \
  pnpm install && pnpm test && pnpm run integration-test && \
  pnpm run dev

# Cloud test command
cd scripts/ && \
  bundle exec rake integration
```

## Components

- [frontend/README.md](frontend/README.md) for details on the React SPA
- [scripts/README.md](scripts/README.md) for details on the azd hooks and integration tests
