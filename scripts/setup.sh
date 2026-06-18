#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

print_cyan()   { printf "\033[0;36m%s\033[0m\n" "$1"; }
print_yellow() { printf "\033[0;33m%s\033[0m\n" "$1"; }
print_green()  { printf "\033[0;32m%s\033[0m\n" "$1"; }
print_gray()   { printf "\033[0;90m%s\033[0m\n" "$1"; }
print_error()  { printf "\033[0;31mERROR: %s\033[0m\n" "$1" >&2; }

print_cyan "=== AtiDock Setup ==="

# 1. Check Docker
if ! command -v docker &>/dev/null; then
    print_error "Docker not found. Install Docker Desktop for Mac and try again."
    exit 1
fi
if ! docker info &>/dev/null; then
    print_error "Docker Desktop is not running. Start it and try again."
    exit 1
fi

# 2. Install mkcert
if ! command -v mkcert &>/dev/null; then
    print_yellow "Installing mkcert via Homebrew..."
    if ! command -v brew &>/dev/null; then
        print_error "Homebrew not found. Install it from https://brew.sh and try again."
        exit 1
    fi
    brew install mkcert nss
fi

# 3. Install local CA
print_yellow "Installing local CA in macOS trust store..."
mkcert -install

# 4. Generate wildcard cert
SSL_DIR="$ROOT_DIR/ssl"
print_yellow "Generating *.test + localhost certificate..."
pushd "$SSL_DIR" > /dev/null
mkcert "*.test" "localhost"
# mkcert names output _wildcard.test+1.pem — rename to local.pem
for f in _wildcard*; do
    if [[ "$f" == *-key* ]]; then
        mv "$f" local-key.pem
    else
        mv "$f" local.pem
    fi
done
popd > /dev/null

# 5. Add hosts entries
HOSTS_FILE="/etc/hosts"
WWW_DIR="$ROOT_DIR/www"

add_hosts_entry() {
    local name="$1"
    local entry="127.0.0.1 ${name}.test"
    if ! grep -qF "$entry" "$HOSTS_FILE"; then
        echo "$entry" | sudo tee -a "$HOSTS_FILE" > /dev/null
        print_green "  Added: $entry"
    fi
}

print_yellow "Updating /etc/hosts for existing projects (sudo required)..."
if [ -d "$WWW_DIR" ]; then
    for dir in "$WWW_DIR"/*/; do
        [ -d "$dir" ] || continue
        folder="$(basename "$dir")"
        [[ "$folder" == .* ]] && continue
        add_hosts_entry "$folder"
    done
fi
print_gray "Note: for new projects added later, click '+ hosts' in the dashboard"
print_gray "      then run the copied command with sudo in Terminal."

# 6. Create .env if missing
ENV_FILE="$ROOT_DIR/.env"
ENV_EXAMPLE="$ROOT_DIR/.env.example"
if [ ! -f "$ENV_FILE" ]; then
    cp "$ENV_EXAMPLE" "$ENV_FILE"
    print_green ".env created from .env.example"
fi

# 7. Docker socket permissions (macOS Docker Desktop exposes at /var/run/docker.sock)
if [ -S /var/run/docker.sock ]; then
    print_gray "Docker socket found at /var/run/docker.sock"
else
    print_yellow "Warning: Docker socket not found at /var/run/docker.sock."
    print_yellow "Make sure Docker Desktop is running and 'Allow default Docker socket' is enabled"
    print_yellow "in Docker Desktop > Settings > Advanced."
fi

# 8. Start all services
print_yellow "Building and starting Docker services (first run takes a few minutes)..."
pushd "$ROOT_DIR" > /dev/null
docker compose up -d --build
popd > /dev/null

echo ""
print_green "=== AtiDock ready! ==="
print_cyan "Dashboard  : http://localhost:9000"
print_cyan "PHPMyAdmin : http://localhost:8080"
print_cyan "MailPit    : http://localhost:8025"
echo ""
print_gray "Add a folder to www/ and it appears at https://[name].test"
