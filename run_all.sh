#!/bin/bash
# Run all seasons in parallel (each in its own log file under logs/)
# Usage: bash run_all.sh

source "$(dirname "$0")/.venv/bin/activate"
mkdir -p logs

SEASONS=("2019-20" "2020-21" "2021-22" "2022-23" "2023-24" "2024-25" "2025-26")

for season in "${SEASONS[@]}"; do
    log="logs/${season}.log"
    echo "Starting $season → $log"
    python main.py "$season" > "$log" 2>&1 &
    sleep 3  # small stagger to avoid hammering the API at the exact same time
done

echo ""
echo "All 7 seasons running in background."
echo "Tail any log with: tail -f logs/<season>.log"
echo "Watch all at once:  tail -f logs/*.log"
wait
echo "All done."
