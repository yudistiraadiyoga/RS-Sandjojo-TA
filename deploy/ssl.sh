#!/usr/bin/env bash
# Memasang HTTPS gratis (Let's Encrypt) untuk domain. Jalankan sekali sebagai root,
# sesudah deploy.sh dan sesudah DNS mengarah ke VPS:
#   bash /opt/rs-sandjojo/deploy/ssl.sh
set -euo pipefail

main() {
    local ip=49.128.190.56
    local domains=(rsa-sandjojo.my.id www.rsa-sandjojo.my.id)

    [ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
    [ -e /etc/nginx/sites-enabled/rs-sandjojo-domain ] || { echo "Jalankan deploy.sh lebih dulu." >&2; exit 1; }

    local d found
    for d in "${domains[@]}"; do
        found=$(getent ahostsv4 "$d" | awk '{print $1}' | sort -u | paste -sd' ' || true)
        if [ "$found" != "$ip" ]; then
            echo "DNS $d belum mengarah ke $ip (sekarang: ${found:-tidak ditemukan})." >&2
            echo "Periksa A record, tunggu beberapa saat, lalu jalankan lagi." >&2
            exit 1
        fi
    done

    apt-get update -q
    DEBIAN_FRONTEND=noninteractive apt-get install -y -q certbot python3-certbot-nginx

    # Certbot menanyakan email dan persetujuan syarat layanan Let's Encrypt.
    certbot --nginx --redirect -d "${domains[0]}" -d "${domains[1]}"

    nginx -t
    systemctl reload nginx
    echo "Selesai. Buka https://${domains[0]}"
}

main "$@"
