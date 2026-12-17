# Clinical Trials MCP Servers (TypeScript)

Two standalone TypeScript [Model Context Protocol (MCP)](https://modelcontextprotocol.io) servers for querying U.S. clinical trials registries:

1. **`@clinical-trials-mcp/clinicaltrials-gov`** — ClinicalTrials.gov API v2 (`https://clinicaltrials.gov/api/v2`)
   - Follows OpenAPI 3.0; supports JSON and CSV output.
   - No API key or authentication required.
   - Data refreshes Monday–Friday, generally by 9 a.m. ET (inspect via `get_version` / `clinicaltrials://version`).
   - Docs: https://clinicaltrials.gov/data-api/api
2. **`@clinical-trials-mcp/nci-cts`** — NCI Cancer Clinical Trials Search (CTS) API v2 (`https://clinicaltrialsapi.cancer.gov/api/v2`)
   - Powered by NCI's Clinical Trials Reporting Program (CTRP) database (the same data backing Cancer.gov).
   - Requires a free developer API key passed via `NCI_API_KEY` (`x-api-key` header).
   - Docs & Swagger UI: https://clinicaltrialsapi.cancer.gov ([/doc](https://clinicaltrialsapi.cancer.gov/doc))

### For patients and families

The hosted ClinicalTrials.gov server has a plain-language setup guide at **https://clinical-trials-mcp.netlify.app**. It walks non-technical users through connecting Claude, ChatGPT, Gemini, Grok, or Microsoft Copilot, and has a feedback form. The page source is [`public/index.html`](public/index.html).

> **Hosted NCI CTS endpoint:** not offered publicly for now because the NCI API key has usage limits. Its listing is commented out in `public/index.html`. You can still run it locally or on your own deployment with your own key.

---

## Quick Start

```bash
npm install
npm run build
npm test
```

Make the compiled entrypoints executable if invoking them directly:

```bash
chmod +x packages/clinicaltrials-gov/dist/index.js packages/nci-cts/dist/index.js
```

---

## Testing Locally with MCP Inspector

You can interactively test tools and resources in the browser using the official [MCP Inspector](https://github.com/modelcontextprotocol/inspector). Make sure you have run `npm run build` first.

### ClinicalTrials.gov Server

```bash
npx @modelcontextprotocol/inspector node packages/clinicaltrials-gov/dist/index.js
```

Or via the npm script:

```bash
npm run inspect:ctg
```

### NCI CTS Server

Pass your `NCI_API_KEY` via `-e` (or export it in your shell):

```bash
npx @modelcontextprotocol/inspector -e NCI_API_KEY=YOUR_NCI_API_KEY node packages/nci-cts/dist/index.js
```

Or via the npm script (with `NCI_API_KEY` set in your environment):

```bash
NCI_API_KEY=YOUR_NCI_API_KEY npm run inspect:nci
```

Once launched, open the local Inspector URL printed in your terminal, click **Connect**, and use the **Tools** and **Resources** tabs to invoke endpoints directly (for example, `get_version` or `search_studies` with `queryCond: "lung cancer"`).

---

## Deploying to Netlify (Streamable HTTP)

Both servers are also wired as stateless Netlify Functions using `WebStandardStreamableHTTPServerTransport`:

| Server | Remote MCP Endpoint | Status |
| --- | --- | --- |
| ClinicalTrials.gov | `https://clinical-trials-mcp.netlify.app/mcp/clinicaltrials-gov` | Public |
| NCI CTS | `https://<your-site>.netlify.app/mcp/nci-cts` | Self-host with your own `NCI_API_KEY` |

### Local Netlify Testing (`netlify dev`)

1. Start the local Netlify Functions server (runs on port `8888` per `netlify.toml`):
   ```bash
   NCI_API_KEY=YOUR_NCI_API_KEY npx netlify dev
   ```
2. Open MCP Inspector (`npx @modelcontextprotocol/inspector`), choose **Streamable HTTP** as the transport, and connect to:
   - `http://localhost:8888/mcp/clinicaltrials-gov`
   - `http://localhost:8888/mcp/nci-cts`

### Deploying to Netlify

1. Connect this repository in Netlify (or run `npx netlify deploy --prod`). Netlify automatically picks up `netlify.toml`, builds the workspaces, publishes `public/` (the setup guide and `thanks.html`), and bundles `netlify/functions/`.
2. In **Site configuration → Environment variables**, set:
   - `NCI_API_KEY` — required for `/mcp/nci-cts`.
   - `MCP_AUTH_TOKEN` *(optional)* — if set, both remote endpoints require an `Authorization: Bearer <MCP_AUTH_TOKEN>` header (recommended if you want to restrict who can consume your NCI API key quota).

### Remote MCP Client Configuration

The examples below use the public ClinicalTrials.gov endpoint. To add a self-hosted NCI CTS endpoint, repeat the same step with `https://<your-site>.netlify.app/mcp/nci-cts`. *(If you set `MCP_AUTH_TOKEN` in Netlify, include `"headers": { "Authorization": "Bearer YOUR_MCP_AUTH_TOKEN" }` on each server; otherwise omit `headers`.)*

#### Consumer chat apps (web UI)

These steps were last checked in December 2026. The menus change often.

| App | Where to add it | Plan |
| --- | --- | --- |
| Claude (claude.ai / Desktop) | **Settings → Connectors → Add custom connector** | Free (1 custom connector), paid |
| ChatGPT | **Plugins → Add → Add custom MCP server** (older UI: **Settings → Apps → Advanced settings → Developer mode → Create**) | Paid plans only; web only |
| Gemini app | **Customize** (left menu) **→ Connectors → + Custom** | U.S., 18+, personal accounts |
| Grok | **grok.com/connectors → New Connector → Custom** | Paid plans |
| Microsoft Copilot | Not supported in the free consumer app. For work accounts, use Copilot Studio (**Tools → Add a tool → Model Context Protocol**) | Copilot Studio license |

In each one, paste `https://clinical-trials-mcp.netlify.app/mcp/clinicaltrials-gov` and choose no authentication.

#### Claude Code (CLI)

```bash
claude mcp add --transport http clinicaltrials-gov https://clinical-trials-mcp.netlify.app/mcp/clinicaltrials-gov
```

*(Append `--header "Authorization: Bearer YOUR_MCP_AUTH_TOKEN"` if `MCP_AUTH_TOKEN` is enabled.)*

#### GitHub Copilot (VS Code)

Run **MCP: Add Server** from the Command Palette and choose **HTTP**, or add to `.vscode/mcp.json` (workspace) or your User `mcp.json`:

```json
{
  "servers": {
    "clinicaltrials-gov": {
      "type": "http",
      "url": "https://clinical-trials-mcp.netlify.app/mcp/clinicaltrials-gov"
    }
  }
}
```

#### Gemini CLI

Add to `~/.gemini/settings.json` (global) or `.gemini/settings.json` (project). Gemini CLI uses `httpUrl` for Streamable HTTP servers:

```json
{
  "mcpServers": {
    "clinicaltrials-gov": {
      "httpUrl": "https://clinical-trials-mcp.netlify.app/mcp/clinicaltrials-gov"
    }
  }
}
```

Or register via the CLI:

```bash
gemini mcp add --transport http clinicaltrials-gov https://clinical-trials-mcp.netlify.app/mcp/clinicaltrials-gov
```

#### LM Studio (Local Models)

Open **Program** (right sidebar) → **Install → Edit mcp.json** (or edit `~/.lmstudio/mcp.json` directly):

```json
{
  "mcpServers": {
    "clinicaltrials-gov": {
      "url": "https://clinical-trials-mcp.netlify.app/mcp/clinicaltrials-gov"
    }
  }
}
```

---

## Local Stdio MCP Client Configuration

If you prefer to run the servers locally over stdio instead of using the hosted Netlify endpoints, add either or both servers to your MCP client configuration:

```json
{
  "mcpServers": {
    "clinicaltrials-gov": {
      "command": "node",
      "args": [
        "/path/to/clinical-trials-mcp/packages/clinicaltrials-gov/dist/index.js"
      ]
    },
    "nci-cts": {
      "command": "node",
      "args": [
        "/path/to/clinical-trials-mcp/packages/nci-cts/dist/index.js"
      ],
      "env": {
        "NCI_API_KEY": "YOUR_NCI_API_KEY"
      }
    }
  }
}
```

### Environment Variables

| Server | Variable | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `clinicaltrials-gov` | `CLINICALTRIALS_API_BASE_URL` | No | `https://clinicaltrials.gov/api/v2` | Override API base URL |
| `nci-cts` | `NCI_API_KEY` | **Yes** | — | Developer API key from https://clinicaltrialsapi.cancer.gov |
| `nci-cts` | `NCI_CTS_API_BASE_URL` | No | `https://clinicaltrialsapi.cancer.gov/api/v2` | Override API base URL |
| Netlify Functions (both) | `MCP_AUTH_TOKEN` | No *(recommended for public deploys)* | — | When set, both remote `/mcp/*` endpoints require `Authorization: Bearer <MCP_AUTH_TOKEN>` |

---

## Tools & Resources

### 1. ClinicalTrials.gov (`packages/clinicaltrials-gov`)

| Tool | Endpoint | Description |
| --- | --- | --- |
| `search_studies` | `GET /studies` | Search studies by condition, intervention, location, sponsor, status (`filterOverallStatus`, `excludeOverallStatus`, `openOnly`), geo-distance, Essie advanced filter, pagination, JSON/CSV format |
| `get_study` | `GET /studies/{nctId}` | Retrieve a single study by NCT ID (JSON or CSV, optional field projection) |
| `get_version` | `GET /version` | Return `apiVersion` and `dataTimestamp` of the latest weekday refresh |
| `get_study_metadata` | `GET /studies/metadata` | Inspect the study data model field definitions |
| `get_search_areas` | `GET /studies/search-areas` | List supported searchable areas and field mappings |
| `get_enums` | `GET /studies/enums` | Retrieve controlled vocabulary enumerations (optional substring filter) |
| `get_study_size_stats` | `GET /stats/size` | Total study count and study JSON size distribution |
| `get_field_value_stats` | `GET /stats/field/values` | Value distribution statistics for specified fields |
| `get_field_size_stats` | `GET /stats/field/sizes` | List/array size statistics for specified fields |

**Resources:**
- `clinicaltrials://version` — Live API version and `dataTimestamp`
- `clinicaltrials://study/{nctId}` — Study JSON record by NCT ID

---

### 2. NCI Cancer Clinical Trials Search (`packages/nci-cts`)

| Tool | Endpoint | Description |
| --- | --- | --- |
| `search_trials` | `POST /trials` | Search NCI cancer trials by keyword, status, phase, primary purpose, NCI Thesaurus disease/intervention C-codes, site location/proximity, gender, and patient age |
| `get_trial` | `GET /trials/{id}` | Retrieve a single trial by NCI ID (e.g. `NCI-2020-00001`) or NCT ID |
| `aggregate_trials` | `POST /trials` | Aggregate trial counts by field(s) using `agg_field` and `include: ["none"]` |
| `search_diseases` | `GET /diseases` | Search NCI Thesaurus cancer disease terms and retrieve C-codes |
| `search_interventions` | `GET /interventions` | Search cancer drugs, agents, and interventions and retrieve C-codes |
| `search_organizations` | `GET /organizations` | Search participating cancer centers, sites, and sponsors |

**Resources:**
- `nci-cts://trial/{id}` — Trial JSON record by NCI ID or NCT ID

---

## User Feedback

The setup guide has a feedback form built on [Netlify Forms](https://docs.netlify.com/manage/forms/setup/). No email address appears on the page, and no backend code is needed.

- **Spam protection:** a hidden honeypot field (`company`) plus Netlify's built-in spam filtering. Spam goes to a separate tab instead of your inbox.
- **Fields:** which AI app (optional), message (required), and reply email (optional). The form asks users not to include medical or identifying details.
- **One-time setup in Netlify:**
  1. Go to **Forms** and click **Enable form detection**, then redeploy. Netlify only detects forms during a deploy.
  2. Under **Forms → Form notifications**, add an **Email notification** for the `feedback` form, sent to the address where you want feedback.
- Submissions appear under **Forms → feedback** in the Netlify dashboard. The free tier includes 100 submissions a month.

---

## Development

```bash
npm run typecheck   # Type-check all workspaces
npm run build       # Compile both servers to dist/
npm test            # Run Vitest unit & MCP protocol tests
```
