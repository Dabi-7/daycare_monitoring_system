#!/bin/sh
set -e
cd "$(dirname "$0")"

random() {
    head -c 32 /dev/urandom | base64 | tr -d '/+=\n'
}

set_env() {
    if grep -q "^$1=" .env; then
        sed -i "s#^$1=.*#$1=$2#" .env
    else
        echo "$1=$2" >> .env
    fi
}

find_ip() {
    if command -v powershell.exe >/dev/null 2>&1; then
        powershell.exe -NoProfile -Command \
            "(Get-NetIPConfiguration | Where-Object { \$_.IPv4DefaultGateway -and \$_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress" \
            | tr -d '\r'
    else
        ip route get 1.1.1.1 | awk '{for (i = 1; i <= NF; i++) if ($i == "src") print $(i + 1)}'
    fi
}

if [ ! -f .env ]; then
    cp .env.example .env
    set_env POSTGRES_PASSWORD "$(random)"
    set_env JWT_SECRET "$(random)"
    echo "Created .env with new passwords. Set NTFY_TOPIC in it, then run this again."
    exit 1
fi

IP=$(find_ip)
if [ -z "$IP" ]; then
    echo "Could not find this computer's IP address. Set PUBLIC_BASE_URL in .env by hand."
    exit 1
fi

PORT=$(grep '^WEB_PORT=' .env | cut -d= -f2)
PORT=${PORT:-80}
if [ "$PORT" = "80" ]; then
    URL="http://$IP"
else
    URL="http://$IP:$PORT"
fi
set_env PUBLIC_BASE_URL "$URL"

docker compose pull
docker compose up -d

echo ""
echo "WatchNest is starting."
echo "On this computer: http://localhost:$PORT"
echo "On a phone on the same Wi-Fi: $URL"
