#!/usr/bin/env bash
# Memasang dan memperbarui website di VPS (Ubuntu/Debian). Jalankan sebagai root:
#   bash deploy.sh
# Jalankan lagi setiap kali ada perubahan baru di branch main.
set -euo pipefail

main() {
    local repo=https://github.com/yudistiraadiyoga/RS-Sandjojo-TA.git
    local src=/opt/rs-sandjojo
    local web=/var/www/rs-sandjojo
    local site=/etc/nginx/sites-available/rs-sandjojo
    local domain_site=/etc/nginx/sites-available/rs-sandjojo-domain
    local port=8080

    [ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }

    local fresh_nginx=0
    command -v nginx >/dev/null || fresh_nginx=1

    export DEBIAN_FRONTEND=noninteractive
    apt-get update -q
    apt-get install -y -q nginx git curl ca-certificates nodejs
    command -v npm >/dev/null || apt-get install -y -q npm

    local node_major
    node_major=$(node -p 'process.versions.node.split(".")[0]')
    [ "$node_major" -ge 18 ] || { echo "Node.js $node_major terlalu lama, perlu 18 atau lebih baru." >&2; exit 1; }

    # Halaman bawaan Nginx di port 80 dimatikan hanya bila Nginx baru dipasang skrip ini.
    [ "$fresh_nginx" -eq 0 ] || rm -f /etc/nginx/sites-enabled/default

    if [ -d "$src/.git" ]; then
        git -C "$src" fetch -q origin main
        git -C "$src" reset -q --hard origin/main
    else
        git clone -q "$repo" "$src"
    fi

    (cd "$src" && npm ci && npm run build)

    # Salin ke folder sementara dulu agar situs tidak setengah terisi.
    mkdir -p "$(dirname "$web")"
    rm -rf "$web.new" "$web.old"
    cp -r "$src/dist" "$web.new"
    # Halaman yang masih terbuka di browser meminta berkas JS dari versi sebelumnya.
    if [ -d "$web/assets" ]; then
        find "$web/assets" -type f -mtime +30 -delete
        cp -rpn "$web/assets/." "$web.new/assets/"
    fi
    chmod -R a+rX "$web.new"
    [ ! -d "$web" ] || mv "$web" "$web.old"
    mv "$web.new" "$web"
    rm -rf "$web.old"

    install -D -m 644 "$src/deploy/snippet.conf" /etc/nginx/snippets/rs-sandjojo.conf
    cp "$src/deploy/nginx.conf" "$site"
    ln -sfn "$site" /etc/nginx/sites-enabled/rs-sandjojo

    # Konfigurasi domain yang sudah diubah Certbot (HTTPS) tidak ditimpa.
    if [ ! -f "$domain_site" ] || ! grep -q "managed by Certbot" "$domain_site"; then
        cp "$src/deploy/nginx-domain.conf" "$domain_site"
    fi
    ln -sfn "$domain_site" /etc/nginx/sites-enabled/rs-sandjojo-domain

    nginx -t
    systemctl enable -q nginx
    systemctl restart nginx

    if command -v ufw >/dev/null && ufw status | grep -q "^Status: active"; then
        ufw allow "$port/tcp"
        ufw allow 80/tcp
        ufw allow 443/tcp
    fi

    local path
    for path in / /konsep/bentuk /arsitektural /struktural /mep /404.html /models/RS_Sandjojo_Sample.glb /section/C.glb /denah/denah_GF.webp /renders/render_lobby_spine.jpg; do
        curl -fsS -o /dev/null "http://127.0.0.1:$port$path" && echo "OK  $path"
    done
    echo "Selesai. Buka http://IP_VPS:$port"
}

main "$@"
