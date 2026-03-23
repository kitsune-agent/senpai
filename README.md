# senpai (先輩)

Transactive memory for multi-agent systems — **who knows what**.

In cognitive science, [transactive memory](https://en.wikipedia.org/wiki/Transactive_memory) (Wegner, 1987) describes how teams track *who knows what* rather than everyone knowing everything. In multi-agent AI setups, sub-agents are stateless — expertise dies with the session. **senpai** maintains a shared expertise directory so agents can query what previous sessions discovered.

## Philosophy

- **AI-free** — Zero LLM calls. Deterministic BM25/TF-IDF retrieval. No API keys needed.
- **File-based** — JSONL storage. No databases. Works anywhere.
- **CLI-first** — Designed for agent consumption, not human UIs.
- **Fast** — Sub-100ms for all operations.

Part of the Japanese tool collection: [hachi](https://github.com/kitsune-agent/hachi), [shinobi](https://github.com/kitsune-agent/shinobi), [kaze](https://github.com/kitsune-agent/kaze), [ronin](https://github.com/kitsune-agent/ronin), [yurei](https://github.com/kitsune-agent/yurei), [kiroku](https://github.com/kitsune-agent/kiroku), [tasuki](https://github.com/kitsune-agent/tasuki), [kakashi](https://github.com/kitsune-agent/kakashi), [kioku](https://github.com/kitsune-agent/kioku), [omoi](https://github.com/kitsune-agent/omoi).

## Install

```sh
npm install -g senpai-cli
```

Requires Node.js 18+.

## Quick Start

```sh
# Teach senpai something
senpai learn --domain myproject --topic 'database migrations' \
  --insight 'Always run db:migrate before db:seed in CI' \
  --source session-42 --confidence 0.9

# Ask senpai later
senpai recall 'database migration CI'

# Get agent-ready context
senpai recall 'database migration' --format prompt
```

## Commands

### senpai learn

Register expertise from a completed session.

```sh
senpai learn \
  --domain '8count' \
  --topic 'drizzle migrations' \
  --insight 'Drizzle db:push does not handle table renames. Must use manual SQL migration.' \
  --source 'session-abc' \
  --confidence 0.9 \
  --tags 'database,migration' \
  --context 'Discovered during PR #42' \
  --ttl 90
```

| Flag | Description | Default |
|------|-------------|---------|
| `--domain` | Project or area | *required* |
| `--topic` | Subject matter | *required* |
| `--insight` | The actual knowledge | *required* |
| `--source` | Session ID or reference | `unknown` |
| `--confidence` | 0.0–1.0 confidence score | `0.8` |
| `--tags` | Comma-separated tags | `[]` |
| `--context` | Longer background context | `null` |
| `--ttl` | Time-to-live in days | `null` (no expiry) |
| `--stdin` | Read JSON entries from stdin | `false` |

Batch learning from stdin:

```sh
echo '{"domain":"infra","topic":"auth","insight":"Always run sync-auth.sh after credential changes"}' | senpai learn --stdin
```

### senpai recall

Query the expertise directory. Returns entries ranked by BM25 relevance weighted by confidence.

```sh
senpai recall 'drizzle migration rename'
senpai recall 'auth credentials' --domain infra
senpai recall 'PDF export bug' --domain 8count --limit 5
senpai recall 'worktree setup' --format prompt
```

| Flag | Description | Default |
|------|-------------|---------|
| `--domain` | Filter by domain | all |
| `--tag` | Filter by tag | all |
| `--min-confidence` | Minimum confidence | `0.0` |
| `--limit` | Max results | `10` |
| `--format` | `json`, `text`, `prompt`, `markdown` | `json` |
| `--since` | Only entries after date | all |
| `--source` | Filter by source | all |

The `--format prompt` output is designed for agent context injection:

```
## Relevant Prior Knowledge (senpai)

### Drizzle migrations [8count] (confidence: 0.9)
Drizzle db:push does not handle table renames. Must use manual SQL migration.
Source: session-abc | Learned: 2026-03-20
```

### senpai experts

List known expertise areas and their contributors.

```sh
senpai experts                    # List all domains
senpai experts --domain 8count    # List topics within a domain
senpai experts --verbose          # Include sources and dates
```

### senpai forget

Remove stale or incorrect knowledge.

```sh
senpai forget --id <entry-id>
senpai forget --domain legacy-project
senpai forget --stale              # Remove expired entries (past TTL)
senpai forget --below 0.3          # Remove low-confidence entries
```

### senpai merge

Consolidate duplicate/overlapping entries using Jaccard similarity.

```sh
senpai merge --domain 8count --topic 'drizzle'
senpai merge --auto
senpai merge --auto --threshold 0.5
```

### senpai stats

Overview of the knowledge base.

```sh
senpai stats
# Entries: 142
# Domains: 8 (8count: 34, infra: 28, email: 15, ...)
# Sources: 23 unique sessions
# Avg confidence: 0.82
# Stale (past TTL): 7
# Oldest: 2026-01-15, Newest: 2026-03-22
```

### senpai export

```sh
senpai export --format jsonl > backup.jsonl
senpai export --format markdown > KNOWLEDGE.md
senpai export --domain 8count --format markdown
```

### senpai import

```sh
senpai import backup.jsonl
senpai import backup.jsonl --merge  # Deduplicate during import
```

## Storage

Default: `~/.senpai/knowledge.jsonl`

Override with `SENPAI_DIR` environment variable or `--dir` flag.

Each entry is a JSON object:

```json
{
  "id": "uuid",
  "domain": "8count",
  "topic": "drizzle migrations",
  "insight": "Drizzle db:push does not handle table renames...",
  "tags": ["database", "migration"],
  "source": "session-abc",
  "confidence": 0.9,
  "context": "Discovered during PR #42 investigation",
  "created": "2026-03-23T01:00:00Z",
  "updated": "2026-03-23T01:00:00Z",
  "ttl_days": null,
  "access_count": 0,
  "last_accessed": null
}
```

## Agent Integration

Use senpai in your agent workflows to build shared memory across sessions:

```sh
# At session start — load relevant context
CONTEXT=$(senpai recall "$TASK_DESCRIPTION" --format prompt --limit 5)

# During work — capture discoveries
senpai learn --domain "$PROJECT" --topic "$TOPIC" \
  --insight "$WHAT_I_LEARNED" --source "$SESSION_ID"

# Maintenance — clean up periodically
senpai forget --stale
senpai merge --auto
```

In a Claude Code CLAUDE.md:

```markdown
Before starting work, check for prior knowledge:
  senpai recall '<task summary>' --format prompt

After completing a task, record learnings:
  senpai learn --domain <project> --topic '<topic>' --insight '<what you learned>' --source '<session>'
```

## How It Compares

| Feature | senpai | LLM Memory Frameworks |
|---------|--------|-----------------------|
| LLM calls | Zero | Required |
| Storage | JSONL files | Vector DBs / APIs |
| Retrieval | BM25 (deterministic) | Embedding similarity |
| Speed | <100ms | Seconds |
| Dependencies | None | Many |
| Cost | Free | API costs |
| Offline | Yes | Usually no |

## License

MIT
