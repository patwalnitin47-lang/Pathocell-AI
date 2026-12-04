#!/usr/bin/env bash
set -e

echo "===================================================================="
echo "       Starting PathoCell AI (v2.0 MVP)"
echo "       Explainable Cancer Detection from Whole Slide Images"
echo "       Persona: Dr. Sanket Kumar Tiwari, Pathologist"
echo "===================================================================="
echo ""

# 1. Environment Doctor
python3 scripts/doctor.py || true

# 2. Check weights
if [ ! -f "ml/weights/model.pt" ]; then
    echo "[*] Generating initial MIL weights..."
    python3 ml/weights/export_init_weights.py
fi

# 3. Frontend dependencies
if [ ! -d "frontend/node_modules" ]; then
    echo "[*] Installing frontend dependencies..."
    (cd frontend && npm install)
fi

# 4. Start backend
echo "[*] Starting FastAPI Backend on port 8000..."
python3 -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!

# Trap Ctrl+C to kill both
trap "kill $BACKEND_PID 2>/dev/null || true; exit" SIGINT SIGTERM EXIT

# 5. Wait for health
echo "[*] Waiting for backend /health..."
until curl -s http://127.0.0.1:8000/health > /dev/null; do
    sleep 1
done
echo "[OK] Backend ready!"

# 6. Start frontend
echo "[*] Starting Vite frontend..."
(cd frontend && npm run dev -- --host 127.0.0.1 --port 5173) &
FRONTEND_PID=$!

sleep 2
echo "PathoCell AI is running at http://127.0.0.1:5173"
wait
