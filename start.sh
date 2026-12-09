#!/bin/bash
echo "Starting PDF WhiteLabel Platform..."

# Start FastAPI backend in background
cd backend
python -m uvicorn app.main:app --reload --port 8000 &
BACKEND_PID=$!
cd ..

echo "Backend started (PID $BACKEND_PID) on http://localhost:8000"
sleep 2

# Start Next.js frontend
cd frontend
echo "Starting frontend on http://localhost:3000"
npm run dev
