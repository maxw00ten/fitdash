#!/bin/zsh
# Pulls fresh data from Garmin Connect, then imports it into WorkoutTracker.
# Run manually or let cron call it (see README / crontab -e).

GARMINDB=/Users/maxwooten/Library/Python/3.10/bin/garmindb_cli.py
LOG=/Users/maxwooten/Coding\ Practice\ :\ Projects/WorkoutTracker/garmindb.log
APP_URL=http://localhost:3000

echo "=== $(date) ===" >> "$LOG"

# Step 1: download + import + analyze from Garmin Connect
echo "Downloading from Garmin Connect..." >> "$LOG"
"$GARMINDB" --all --download --import --analyze >> "$LOG" 2>&1

if [ $? -ne 0 ]; then
  echo "garmindb failed — skipping app sync" >> "$LOG"
  exit 1
fi

# Step 2: import into WorkoutTracker's Postgres DB
echo "Syncing into WorkoutTracker..." >> "$LOG"
RESULT=$(curl -s -o /tmp/garmin_sync_result.json -w "%{http_code}" -X POST "$APP_URL/api/garmin/sync")

if [ "$RESULT" = "200" ]; then
  echo "Sync OK: $(cat /tmp/garmin_sync_result.json)" >> "$LOG"
else
  echo "App sync failed (HTTP $RESULT): $(cat /tmp/garmin_sync_result.json)" >> "$LOG"
fi

echo "" >> "$LOG"
