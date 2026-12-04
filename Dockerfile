# Stage 1: Build React + Vite Frontend
FROM node:20-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Python FastAPI + CPU PyTorch Backend
FROM python:3.11-slim
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MALLOC_ARENA_MAX=2 \
    OMP_NUM_THREADS=1 \
    MKL_NUM_THREADS=1 \
    OTEL_SDK_DISABLED=true \
    DEVICE=cpu \
    BATCH_SIZE=4 \
    SERVE_FRONTEND=true \
    DEBUG=false

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Install CPU-only PyTorch first to keep image compact & avoid CUDA bloat
RUN pip install --no-cache-dir \
    torch==2.5.1+cpu \
    torchvision==0.20.1+cpu \
    --index-url https://download.pytorch.org/whl/cpu

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt imagecodecs && \
    pip install --no-cache-dir "fastapi==0.115.12" "uvicorn[standard]==0.34.0"

# Pre-cache EfficientNet-B0 ImageNet weights during build so first inference is instant
RUN python -c "from torchvision.models import efficientnet_b0, EfficientNet_B0_Weights; efficientnet_b0(weights=EfficientNet_B0_Weights.DEFAULT)"

COPY backend ./backend
COPY ml ./ml
COPY data ./data
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

RUN mkdir -p storage/uploads storage/cache storage/dzi storage/reports

EXPOSE 10000
CMD ["sh", "-c", "uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-10000} --workers 1"]

