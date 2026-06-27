# FitDash

A personal fitness dashboard built with Next.js, PostgreSQL, and Docker. Automatically syncs workout, run, sleep, and activity data from a Garmin device and provides an MCP server so an AI assistant (Claude) can read and log fitness data conversationally.

## Features

- **Dashboard** — weekly sessions, volume, distance, active days (Mon–Sun week), activity heatmap, streak, and active goals
- **Lifting** — strength session history, weekly volume chart, muscle group breakdown, all-time PRs
- **Running** — mileage trends, pace trends, VO₂ max estimates, per-run detail
- **Sleep** — nightly breakdown (total, deep, REM, light), weekly averages, sleep score
- **Activities** — sport sessions (pickleball, basketball, golf, etc.) with duration and frequency breakdown
- **Profile** — personal metrics, training goals, bodyweight trend chart
- **Garmin sync** — one-click button that downloads the latest activity/sleep/monitoring data from Garmin Connect and imports it into PostgreSQL (incremental — only new records)
- **MCP server** — 8 tools that expose all fitness data to Claude or any MCP-compatible AI client

## Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 16 (App Router), TypeScript |
| Database | PostgreSQL 16 via Prisma ORM |
| Infrastructure | Docker + Docker Compose |
| Garmin sync | [GarminDB](https://github.com/tcgoetz/GarminDB) (Python) |
| AI integration | Model Context Protocol (MCP) server |

## MCP Tools

The MCP server runs on port 3002 and exposes the following tools to an AI assistant:

| Tool | Description |
|------|-------------|
| `fitness_recent_workouts` | Last N workouts (lifting, runs, sports) with volume, distance, and avg HR |
| `fitness_exercise_history` | Weight/reps history for a specific exercise — PR detection |
| `fitness_heart_rate` | HR data for runs and/or lifting sessions over a given period |
| `fitness_sleep` | Nightly sleep breakdown (total, deep, REM, light hours + score) |
| `fitness_log_workout` | Log a strength or cardio session with full set detail |
| `fitness_recommend_workout` | Workout recommendation based on recent history, recovery, and goals |
| `fitness_list_goals` | Active fitness goals |
| `fitness_bodyweight_trend` | Bodyweight readings and trend direction over a date range |

## Garmin Integration

Garmin sync is powered by [GarminDB](https://github.com/tcgoetz/GarminDB) by [Tom Goetz](https://github.com/tcgoetz). GarminDB handles authentication and downloading data from Garmin Connect into local SQLite databases. FitDash then reads those SQLite files and imports the relevant records into PostgreSQL.

**Install GarminDB on the host machine:**
```bash
pip install garmindb
garmindb_cli.py --all --download --import --analyze
```

The "Sync Garmin" button in the dashboard runs `garmindb_cli.py --activities --monitoring --sleep --download --import --analyze --latest` inside Docker (the GarminDB config and HealthData directory are mounted as volumes), then imports new records into PostgreSQL. Only records newer than the most recent import (with a 14-day overlap window) are processed.

## Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [GarminDB](https://github.com/tcgoetz/GarminDB) installed and configured on the host
- A Garmin Connect account with data

### Setup

1. Clone the repo:
   ```bash
   git clone <your-repo-url>
   cd WorkoutTracker
   ```

2. Copy the environment file:
   ```bash
   cp .env.local.example .env.local
   ```

3. Run the initial GarminDB sync on the host to populate the SQLite databases:
   ```bash
   garmindb_cli.py --all --download --import --analyze
   ```

4. Build and start the app:
   ```bash
   docker compose up --build -d
   ```

5. Open [http://localhost:3003](http://localhost:3003)

6. Click **Sync Garmin** on the dashboard to import your data.

### Ports

| Port | Service |
|------|---------|
| 3003 | FitDash web app |
| 3002 | MCP server (HTTP) |
| 5432 | PostgreSQL (internal) |

### Connecting Claude to the MCP server

Add this to your Claude Code MCP config:

```json
{
  "mcpServers": {
    "fitness": {
      "type": "http",
      "url": "http://localhost:3002/mcp"
    }
  }
}
```

Then restart Claude Code. You can ask things like:
- *"How did I sleep this week?"*
- *"What's my bench press PR?"*
- *"Log today's workout: 3x5 squat at 225 lb, 3x8 bench at 185 lb"*
- *"What should I train today based on my recent history?"*

## Project Structure

```
├── app/                    # Next.js App Router pages and API routes
│   ├── api/
│   │   ├── dashboard/      # Weekly stats, heatmap, streak
│   │   ├── garmin/sync/    # Garmin download + PostgreSQL import
│   │   ├── lifting/        # Strength session analytics
│   │   ├── running/        # Run analytics
│   │   ├── sleep/          # Sleep data
│   │   ├── activities/     # Sport sessions
│   │   ├── goals/          # Active goals CRUD
│   │   └── workouts/       # Workout log (POST) and weekly view (GET)
│   ├── lifting/            # Lifting tab UI
│   ├── running/            # Running tab UI
│   ├── sleep/              # Sleep tab UI
│   ├── workouts/           # Workouts tab + log form
│   ├── activities/         # Activities tab UI
│   └── profile/            # Profile + goals management
├── mcp-server/             # MCP server (TypeScript)
│   └── src/tools/          # One file per tool group
├── components/             # Shared UI components (charts, etc.)
├── lib/                    # Prisma client
├── prisma/                 # Schema + migrations
├── Dockerfile
├── docker-compose.yml
└── sync-garmin.sh          # Host-side full sync script (alternative to UI button)
```

## Credits

- [GarminDB](https://github.com/tcgoetz/GarminDB) by [Tom Goetz](https://github.com/tcgoetz) — Garmin Connect data download and SQLite import
- [Model Context Protocol](https://modelcontextprotocol.io/) — MCP SDK for AI tool integration
- [Prisma](https://www.prisma.io/) — TypeScript ORM
