#!/bin/bash
cd "$(dirname "$0")/server" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo 'Install Node.js 22 or newer from https://nodejs.org and try again.'
  read -r -p 'Press Enter to close...'
  exit 1
fi
if [ ! -f .env ]; then
  cp .env.example .env
  chmod 600 .env
  open -e .env
  echo 'Paste your school API key after OPENAI_API_KEY=, save, then press Enter.'
  read -r
fi
node --env-file=.env index.mjs
read -r -p 'Server stopped. Press Enter to close...'
