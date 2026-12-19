#!/usr/bin/env bash
# Builds the React website into milesweb/public for Node.js hosting (run from the project root's milesweb folder).
set -euo pipefail
cd "$(dirname "$0")/../frontend"
rm -rf ../milesweb/public
REACT_APP_BACKEND_URL="" REACT_APP_AUTH_MODE=local BUILD_PATH=../milesweb/public GENERATE_SOURCEMAP=false yarn build
echo "Website built into milesweb/public"
