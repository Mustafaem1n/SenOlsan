#!/bin/sh
# Sunucudaki yedeği bu Mac'e indirir. Kullanım: ./mac-yedek.sh kullanici@sunucu
# Buradan hiçbir şey silinmez; uygulamadan silinen kareler bu kopyada kalır.
set -eu
[ $# -eq 1 ] || { echo "Kullanım: $0 kullanici@sunucu" >&2; exit 1; }
hedef="$HOME/GununKaresiYedek"
mkdir -p "$hedef"
chmod 700 "$hedef"
rsync -az --rsync-path="sudo rsync" "$1:/var/backups/gunun-karesi/" "$hedef/"
echo "Yedek indi: $hedef"
