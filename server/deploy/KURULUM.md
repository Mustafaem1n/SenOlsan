# Sunucuya kurulum (Debian 12)

Sunucuda `sudo` yetkisi ve çalışan Tailscale gerekir. Sistemdeki Node sürümüne dokunulmaz.

## 1. Node 24

https://nodejs.org/dist/latest-v24.x/ adresinden sunucunun işlemcisine uygun `linux-x64` ya da `linux-arm64` paketini indir, `SHASUMS256.txt` ile doğrula ve `/opt/node24` klasörüne aç.

## 2. Dosyalar

Mac'te, `server` klasöründe:

```sh
rsync -az --exclude node_modules --exclude data ./ kullanici@sunucu:/tmp/gunun-karesi/
```

Sunucuda:

```sh
sudo useradd --system --home /var/lib/gunun-karesi --shell /usr/sbin/nologin kare
sudo mkdir -p /opt/gunun-karesi
sudo cp -r /tmp/gunun-karesi/. /opt/gunun-karesi/
cd /opt/gunun-karesi && sudo env PATH=/opt/node24/bin:$PATH npm ci --omit=dev
sudo install -d -o kare -g kare -m 700 /var/backups/gunun-karesi
sudo cp deploy/*.service deploy/*.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now gunun-karesi gunun-karesi-yedek.timer
curl http://127.0.0.1:8787/health
```

Son komut `{"ok":true}` yazmalı.

## 3. İnternete açma

Önce portun boş olduğuna bak, sonra aç:

```sh
sudo tailscale funnel status
sudo tailscale funnel --bg 8787
```

443 doluysa `--https=8443` ekle. İlk seferde Tailscale bir onay bağlantısı verebilir. Yazdığı `https://...ts.net` adresi uygulamanın `EXPO_PUBLIC_API_URL` değeridir. Adres herkese açıktır, veriye yalnız iki hesap erişir.

Kapatmak için: `sudo tailscale funnel --https=443 off`

## 4. İlk kod

```sh
cd /opt/gunun-karesi
sudo -u kare env DATA_DIR=/var/lib/gunun-karesi /opt/node24/bin/node src/cli.ts
```

Hesaplar açıldıktan sonra aynı komut kişileri listeler. Sonuna kişi numarası eklenirse o kişi için telefon değiştirme kodu üretir.

## Yedek

Her gece 04:15'te `/var/backups/gunun-karesi` klasörüne alınır. Silinen kareler orada 30 gün daha durur. Mac'e indirmek için `deploy/mac-yedek.sh kullanici@sunucu`; bu kopyadan hiçbir şey silinmez. Betik sunucuda `rsync` kurulu olmasını ve parolasız `sudo` ister.

Geri yükleme: servisi durdur, `db` içindeki son dosyayı `/var/lib/gunun-karesi/kare.db` olarak, `photos` klasörünü `/var/lib/gunun-karesi/photos` olarak kopyala, `kare.db-wal` ve `kare.db-shm` varsa sil, sahipliği `kare:kare` yap, servisi başlat.
