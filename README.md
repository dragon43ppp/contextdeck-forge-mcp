# ContextDeck Studio — Executive Readiness, Cross-Product Context Graph & Native PPTX Engine for Atlassian Forge, Rovo & MCP

**Built for Atlassian Codegeist 2026** (*Apps for Business Teams · Best Atlassian MCP App · Best Agents (Rovo)*)

ContextDeck Studio eliminates the weekly 3–5 hour scramble of copying Jira epics, blockers, and Confluence design specs into executive QBR decks and release reviews. Installed directly into **Jira** and **Confluence**, exposed through a custom **Rovo Agent (`rovo:agent`)**, bundled with a portable **Rovo Skill (`rovo:skill`)**, and published as a 5-tool **Atlassian MCP Server (`rovo:mcp`)**, ContextDeck turns live Atlassian workspace context into:

1. **A Deterministic 4-Pillar Executive Readiness Score (0–100)** with `GO / CONDITIONAL_GO / HOLD` verdict across *Schedule Health*, *Blocker Control*, *Ownership Coverage*, and *Spec-to-Execution Alignment*.
2. **Silent Spec Drift Detection & Cross-Product Context Graph** mapping live Jira issues ↔ Confluence specifications ↔ delivery owners to surface undocumented P1s and stale (>30d) specs.
3. **1-Click Native 16:9 PowerPoint (`.pptx`) Export** built by a zero-dependency OOXML engine running natively inside Atlassian Forge (`nodejs24.x`, arm64) — **zero external API keys required**.
4. **Closed-Loop Atlassian Actions**: Publish formatted Storage-XHTML Executive Briefs directly into Confluence, create prioritized Jira remediation tasks for unowned blockers/spec drift, and seal every snapshot in **Forge KVS** with a deterministic **SHA-256 receipt** for week-over-week delta tracking.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Atlassian Cloud Site (Jira + Confluence)             │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌───────────────┐ │
│  │ Jira Project Page    │  │ Jira Issue Panel     │  │ Confluence    │ │
│  │ ContextDeck Studio   │  │ Readiness Check      │  │ Content Action│ │
│  └──────────┬───────────┘  └──────────┬───────────┘  └───────┬───────┘ │
│             └─────────────────────────┼──────────────────────┘         │
│                                       ▼                                │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │              Atlassian Forge App (nodejs24.x · arm64)            │  │
│  │  • rovo:agent  → ContextDeck Director (+ rovo:skill SKILL.md)    │  │
│  │  • rovo:mcp    → ContextDeck MCP Server (5 grounded tools)       │  │
│  │  • Core Engine → 4-Pillar Analyzer · Context Graph · OOXML PPTX  │  │
│  │  • Storage     → Forge KVS (SHA-256 Receipts + WoW Score Deltas) │  │
│  └──────────────┬───────────────────────────────────────┬───────────┘  │
└─────────────────┼───────────────────────────────────────┼──────────────┘
                  │                                       │ (Optional)
                  ▼                                       ▼
   External MCP Clients                      Zhixing B2B Remote MCP
   (Claude Code / Codex / Cursor)            (Branded Corporate Master PPTX)
   via Atlassian MCP + SKILL.md              https://api.chupian.cloud/b2b/mcp
```

---

## Exposed Atlassian MCP Tools (`rovo:mcp`) & Rovo Actions

| Tool / Action Key | Verb | Purpose |
| :--- | :---: | :--- |
| `analyze-workspace-context` | `GET` | Scans live Jira issues & Confluence pages, computes 4-pillar Readiness Score, spec-drift alerts, and context graph. |
| `audit-release-readiness` | `GET` | Runs explicit Go/No-Go release gates against unowned blockers, overdue tasks, and missing runbooks. |
| `generate-executive-brief` | `CREATE` | Compiles a 5-slide executive deck storyboard and seals a SHA-256 receipt in Forge KVS. |
| `publish-confluence-brief` | `CREATE` | Publishes a formatted Executive Readiness Brief directly as a Confluence page. |
| `create-mitigation-tasks` | `CREATE` | Creates concrete Jira remediation tasks for top blockers and stale/missing specs. |

---

## Judge Quickstart (Zero External Keys Required)

1. Install **ContextDeck Studio** on any Jira + Confluence Cloud site via our public Forge installation link:
   - **[One-Click Install ContextDeck Studio (Jira + Confluence)](https://developer.atlassian.com/console/install/87f9c7eb-4f58-48f4-b0ee-de815e1ad8b9?signature=AYABeGOFk8yo4sRWvd2ECKN9YX8AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBcxyQXB9AbrA3%2B2uvgG1qfQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDIaxNcQ7lENBqW5guwIBEIA7hqq9yxS6Tdz9CHWFi2ZL51jXZZCA1lVoukinRWpnRykKJUksh8vfqD8JxNOdr2fIlWv47%2FTvxTLKZa0AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEfMTVQJVqFwrLSsv8%2FxXMPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDLr5kpt5Azaue0VGAgEQgDtAuNQV8zp2Dqk5uzp9qKOsCeOam3IWVM1ak56xS94MiDK8WZzH8%2BfJvc3V5%2FBrvKnsao4zsGM4fmnmPgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAQOu%2BIFu1LXoofAEOz%2BJsaYAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy8GmaEivQoInIj2U8CARCAOzPnwaFDchlCHTVJeYoUOcKWmEx%2BoSOojsnNdVjLWS8gbnBVwO06Dfhj1WUSlF6ARgyxuriBhE9G288GAgAAAAAMAAAQAAAAAAAAAAAAAAAAAPIzM%2FgFE62upIOmd%2Bekjor%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJ83VTx%2BVXWoxO%2BI7EIrvgXSa3fja7uW03uZsF6Sq5oXMgUyn1zkP0tT8jXWCjWsc2TBHmmU5O7meVLDMMXtGQP4Q8%3D&product=confluence&product=jira)** (or `forge deploy` + `forge install`).
2. Open any Jira project → left sidebar → **ContextDeck Studio** (or open any Confluence page → `•••` → **Build Executive Deck with ContextDeck**).
   - *Empty sandbox site?* ContextDeck automatically detects empty projects and loads a realistic **Q1 Enterprise AI Launch** preview workspace (with a 1-click **Seed 5 Sample Issues in Jira** button) so every chart, graph, and `.pptx` export works immediately.
3. Click **Download Native .pptx (5 Slides)** to download a real widescreen PowerPoint deck generated inside Forge.
4. Click **Publish Brief to Confluence** or **Create Mitigation Tasks** to verify closed-loop writes.
5. In **Rovo Chat**, select **ContextDeck Director** and ask: *"Audit delivery readiness and spec drift for this project, then build a 5-slide QBR deck."*
6. To test **Atlassian MCP (`rovo:mcp`)**, enable **"Expose tools to MCP-compatible apps"** under `admin.atlassian.com` → Apps → Connected apps → ContextDeck Studio, and connect any MCP client (Rovo Studio, Claude Code, Codex) with `skills/executive-deck-brief/SKILL.md`.

---

## Local Development & Verification

```bash
npm install
npm --prefix static/studio install
npm run build:ui
npm test
forge lint
```

## License

MIT © 2026 Lianglong Li (`fatedawn`)
