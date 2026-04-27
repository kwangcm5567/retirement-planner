#!/bin/bash
cd "/mnt/c/Users/kcm-s/Documents/Project Folder/retirement-planner"

# Get the WSL IP (Windows browser cannot reach localhost in WSL2 NAT mode)
WSL_IP=$(hostname -I | awk '{print $1}')

# Find a free port starting from 3000
p=3000
while (echo > /dev/tcp/127.0.0.1/$p) 2>/dev/null; do
  p=$((p+1))
done
echo "Starting on http://$WSL_IP:$p"

# Start server in background
PORT=$p npm run dev &
SERVER_PID=$!

# Wait until server accepts connections
echo "Waiting for server..."
until (echo > /dev/tcp/127.0.0.1/$p) 2>/dev/null; do
  sleep 1
done

# Open browser in Windows using WSL IP
echo "Opening browser..."
cmd.exe /c start "http://$WSL_IP:$p"

# Keep server in foreground (Ctrl+C to stop)
wait $SERVER_PID
