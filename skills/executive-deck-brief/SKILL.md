---
name: executive-deck-brief
description: Audit cross-product Jira and Confluence delivery context, detect silent spec drift and unowned blockers, generate a 5-slide executive deck storyboard with a SHA-256 snapshot receipt, and optionally publish the brief to Confluence or create Jira mitigation tasks.
---

# Executive Deck & Delivery Readiness Skill

Use this skill whenever a stakeholder, PM, engineering manager, or external coding agent (via Atlassian MCP / Rovo Studio) needs an audit-grade executive briefing, release readiness review, or board-ready PowerPoint deck grounded in real Jira and Confluence context.

## Grounded Workflow

1. **Inspect Live Context First (`analyze-workspace-context`)**
   - Pull real Jira project issues and Confluence pages.
   - Compute the 4-pillar **Executive Readiness Score (0–100)**:
     - Schedule & Overdue Pressure (25 pts)
     - Blocker & Escalation Density (25 pts)
     - Ownership Coverage (25 pts)
     - Spec-to-Execution Alignment (25 pts)
   - Surface **Silent Spec Drift**: high-priority Jira issues lacking Confluence documentation, or Confluence specs stale > 30 days while linked issues are actively churning.

2. **Run Release Go/No-Go Audit (`audit-release-readiness`)**
   - Classify release status as `GO`, `CONDITIONAL_GO`, or `HOLD`.
   - Always cite exact Jira keys, assignees (or `Unassigned`), due dates, and linked Confluence page titles.

3. **Compile 5-Slide Executive Deck Storyboard (`generate-executive-brief`)**
   - Build and persist a deterministic 5-slide storyboard in Forge KVS with a SHA-256 context receipt:
     - Slide 1: Cover & Headline Readiness Verdict
     - Slide 2: 4-Pillar Delivery Scorecard & Week-over-Week Delta
     - Slide 3: Top Blockers, Overdue Risks & Ownership Gaps
     - Slide 4: Cross-Product Context Graph (Jira ↔ Confluence Spec Drift)
     - Slide 5: Executive Decisions Needed & 7-Day Mitigation Plan
   - Direct the user to **ContextDeck Studio** inside Jira or Confluence to download the generated native `.pptx` file in one click.

4. **Close the Loop on Request (`publish-confluence-brief` / `create-mitigation-tasks`)**
   - Only execute write operations when explicitly requested by the user.
   - Report back the exact created Confluence URL or Jira issue keys.
