#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  deploy.sh — Deploy sin Docker (Node.js + PM2 + MongoDB local)
#  Uso: bash deploy.sh
# ═══════════════════════════════════════════════════════════════════
set -e

echo "▶ Verificando dependencias..."
command -v node >/dev/null || { echo "❌ Node.js no instalado"; exit 1; }
command -v npm  >/dev/null || { echo "❌ npm no instalado"; exit 1; }

if ! command -v pm2 >/dev/null; then
  echo "⚙  Instalando PM2..."
  npm install -g pm2
fi

if [ ! -f .env ]; then
  echo "⚠  No existe .env — copiando .env.example..."
  cp .env.example .env
  echo "   → Editá .env con tus valores reales antes de continuar."
  exit 1
fi

echo "▶ Instalando dependencias..."
npm ci --ignore-scripts

echo "▶ Compilando..."
npm run build -w packages/shared
npm run build -w backend
npm run build -w frontend

echo "▶ Iniciando con PM2..."
pm2 delete distribuidora-api  2>/dev/null || true
pm2 delete distribuidora-web  2>/dev/null || true

pm2 start backend/dist/index.js \
  --name distribuidora-api \
  --env production \
  --log-date-format "YYYY-MM-DD HH:mm:ss"

pm2 start npm \
  --name distribuidora-web \
  -- run start -w frontend

pm2 save
pm2 startup 2>/dev/null || true

echo ""
echo "✅ Desplegado:"
echo "   API  → http://localhost:4000"
echo "   Web  → http://localhost:3000"
echo ""
echo "Comandos útiles:"
echo "   pm2 logs        — ver logs"
echo "   pm2 status      — estado de procesos"
echo "   pm2 restart all — reiniciar"
