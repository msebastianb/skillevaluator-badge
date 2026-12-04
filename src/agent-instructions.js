// Single source of truth for the agent-facing documentation.
// Served at /llms.txt and /api/agent, shown in the app's "For agents" panel, and mirrored by the
// WebMCP tool descriptions registered in App.jsx. Kept in code (not a committed AGENTS.md) so the
// running app and the docs can never drift apart.

export const AGENT_INSTRUCTIONS = `# skillevaluator-badge — agent guide

> Local web app that turns a SkillEvaluator report into a shields.io-style badge.
> Base URL: http://localhost:8791 (override with PORT).

## What this app is for

Given a SkillEvaluator JSON report, produce a badge for a README. The badge is a pure function of
three fields, so you rarely need the UI.

## The fast path (no browser)

From the report's \`quality_summary[0]\`:

| Field | Source | Rule |
| :--- | :--- | :--- |
| label | constant | \`SkillEvaluator\` (or the skill name) |
| message | grade + overall_score | \`"<grade> <score>/100"\`, e.g. \`A 100/100\` |
| color | grade | A brightgreen, B green, C yellow, D orange, F red |

Markdown line:

\`\`\`markdown
[![SkillEvaluator](https://img.shields.io/badge/<label>-<message>-<color>)](<link>)
\`\`\`

shields.io path escaping: space -> \`_\`, \`_\` -> \`__\`, \`-\` -> \`--\`, everything else percent-encoded
(so \`/\` -> \`%2F\`). Worked example, score 100 grade A:

\`\`\`markdown
[![SkillEvaluator](https://img.shields.io/badge/SkillEvaluator-A_100%2F100-brightgreen)](https://github.com/msebastianb/SkillEvaluator)
\`\`\`

## Get the report

\`\`\`bash
skillevaluator quality-check <skill-dir> -r json -o <report-dir>
# read <report-dir>/skillevaluator-quality.json -> quality_summary[0].{skill_name, overall_score, grade}
\`\`\`

## WebMCP tools (drive the app from the browser)

If the browser supports WebMCP (Chrome, behind the flag), this page registers tools on
\`document.modelContext\`. Discover them with \`await document.modelContext.getTools()\`:

| Tool | Input | Returns |
| :--- | :--- | :--- |
| \`get_badge_url\` | \`{ score, grade, label?, link? }\` | the shields.io URL and Markdown line |
| \`parse_report\` | \`{ json }\` | \`{ skill, score, grade }\` from a report |
| \`set_badge\` | \`{ label?, message?, color?, style? }\` | updates the on-screen badge |
| \`list_saved_badges\` | \`{}\` | the saved badges |
| \`save_current_badge\` | \`{}\` | saves the current badge |

## HTTP API

| Method | Path | Behaviour |
| :--- | :--- | :--- |
| GET | /api/health | \`{"ok":true}\` |
| GET | /api/doc | \`{badges, rev, savedAt}\`, or 204 when empty |
| PUT | /api/doc | save \`{badges, rev}\`; 409 stale rev, 400 bad body |
| GET | /api/agent | this document |
| GET | /llms.txt | this document, as text |

## Rules

- Never invent a score or grade: read them from the report.
- Prefer the shields.io URL in the README (no hosting, no committed file).
- The score is a snapshot; say so if the badge will go stale.
`;

export const AGENT_TOOLS = [
  { name: 'get_badge_url', description: 'Build the shields.io badge URL and Markdown line from a score and grade.' },
  { name: 'parse_report', description: 'Parse a SkillEvaluator JSON report into { skill, score, grade }.' },
  { name: 'set_badge', description: 'Set the badge shown in the UI (label, message, color, style).' },
  { name: 'list_saved_badges', description: 'List the badges saved in this app.' },
  { name: 'save_current_badge', description: 'Save the badge currently shown in the UI.' },
];
