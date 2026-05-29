# project-kickstart-mcp

🚀 MCP server that automates new-project onboarding: GitHub repo, team, and Slack channel; all from a single natural-language command.

---

## Prerequisites

- **Node.js** 18+ (developed on Node 22)
- **pnpm** ([install](https://pnpm.io/installation))
- A GitHub organization where you are **Owner** or **Admin**
- A GitHub repository configured as a template in that organization
- An MCP-capable client (e.g. [Claude Code](https://code.claude.com/docs/en/overview), [Claude Desktop](https://claude.ai/download))
- _(Optional)_ A Slack workspace where you can install a bot - required only for the Slack channel step

---

## Setup

1. **Clone** the repository and install dependencies:

   ```bash
   git clone https://github.com/PierluigiBarocci/project-kickstart-mcp.git
   cd project-kickstart-mcp
   pnpm install
   ```

2. **Environment variables** - copy the example file and fill in the values:

   ```bash
   cp .env.example .env
   ```

3. **Build** the server:

   ```bash
   pnpm build
   ```

---

## Configuration

Edit `.env` with your values:

```
GITHUB_TOKEN=...
GITHUB_ORG=...
GITHUB_TEMPLATE_REPO=...
SLACK_BOT_TOKEN=...   # optional - required only for Slack channel creation
```

### GITHUB_ORG

The slug of your GitHub organization - the part that appears in the URL:

```
https://github.com/<GITHUB_ORG>
```

### GITHUB_TEMPLATE_REPO

The name of the repository inside your organization that is configured as a template.

To mark a repo as a template: go to the repo → **Settings** → check **Template repository**.

Use just the repository name (not `org/repo`):

```
GITHUB_TEMPLATE_REPO=my-template-repo
```

### GITHUB_TOKEN

A **fine-grained personal access token** scoped to your organization.

#### How to generate it

1. Go to **github.com → Settings (your profile) → Developer settings → Personal access tokens → Fine-grained tokens**
2. Click **Generate new token**
3. Fill in the form:

| Field                 | Value                                                    |
| --------------------- | -------------------------------------------------------- |
| **Token name**        | e.g. `project-kickstart-mcp`                             |
| **Resource owner**    | Select your **organization** (not your personal account) |
| **Expiration**        | 90 days recommended                                      |
| **Repository access** | All repositories                                         |

4. Under **Repository permissions**, set:

| Permission     | Level          | Why                                 |
| -------------- | -------------- | ----------------------------------- |
| Administration | Read and write | Create branches, set default branch |
| Contents       | Read and write | Create repo from template           |
| Metadata       | Read-only      | Required, auto-selected             |

5. Under **Organization permissions**, set:

| Permission     | Level          | Why                                                |
| -------------- | -------------- | -------------------------------------------------- |
| Members        | Read and write | List org members, create teams, assign permissions |
| Administration | Read and write | Create repositories inside the organization        |

6. Click **Generate token** and copy the value immediately - GitHub will not show it again.

---

### SLACK_BOT_TOKEN

A **Slack bot token** for your workspace.

#### How to create it

1. Go to **api.slack.com/apps** → **Create New App** → **From scratch**
2. Give it a name (e.g. `project-kickstart`) and select your workspace
3. Go to **OAuth & Permissions** → **Bot Token Scopes** and add:

| Scope              | Why                         |
| ------------------ | --------------------------- |
| `users:read`       | List workspace members      |
| `users:read.email` | Read member email addresses |
| `channels:manage`  | Create public channels      |
| `groups:write`     | Create private channels     |
| `chat:write`       | Post welcome messages       |

4. Click **Install to Workspace** at the top of the page and authorize
5. Copy the **Bot User OAuth Token** (`xoxb-...`) - use it as `SLACK_BOT_TOKEN`

---

## Connect to an MCP client

### Claude Code (terminal)

After `pnpm build`, open a terminal in the project root and start [Claude Code](https://code.claude.com/docs/en/overview):

```bash
claude
```

This repo includes a project-level [`.mcp.json`](./.mcp.json) that points at the compiled server (`node dist/index.js`). Claude Code picks it up automatically when you run the CLI from this directory. The first time you use project-scoped servers, the CLI may ask you to approve them.

To register the server from another working directory, use an absolute path:

```bash
claude mcp add project-kickstart-mcp -- node /absolute/path/to/project-kickstart-mcp/dist/index.js
```

### Claude Desktop

Follow the official guide:

**[Build an MCP server → Testing your server with Claude for Desktop](https://modelcontextprotocol.io/docs/develop/build-server#testing-your-server-with-claude-for-desktop-2)**

---

## Available tools

| Tool                      | Purpose                                                                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `resolve_github_members`  | Matches people names to GitHub org members and returns login, name, email, and confidence level |
| `setup_github_repository` | Creates a repo from template, sets up `develop` branch, creates a team and assigns members      |

### Example queries

**`setup_github_repository`**

- _"Set up new-client-project for: Mario Rossi, Giulia Bianchi."_
- _"Create the repo new-client-project for Marco Ferretti."_

---

## Project layout

```
src/
├── index.ts                    # MCP server + tool registration
├── tools/
│   ├── fetch-github-members.ts # Fetch and resolve org members
│   └── setup-github.ts         # Repo, branch, team setup
└── utils/
    ├── env.ts
    └── github-client.ts
```

---

## Scripts

| Command       | Description                            |
| ------------- | -------------------------------------- |
| `pnpm dev`    | Run with `tsx watch` (no build needed) |
| `pnpm build`  | Compile to `dist/`                     |
| `pnpm start`  | Run compiled server                    |
| `pnpm lint`   | ESLint                                 |
| `pnpm format` | Prettier write                         |

---

## License

ISC
