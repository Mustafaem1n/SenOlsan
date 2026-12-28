# Sen Olsan

Gerçekten yaşanmış 30 anın içine gir, kararı sen ver, kim olduğunu perde açılınca öğren.

## Telefonda aç

1. Telefonuna **Expo Go** uygulamasını kur (App Store ya da Google Play).
2. Telefon ve bilgisayar aynı Wi-Fi ağında olsun.
3. Bu klasörde bir PowerShell penceresi aç ve şunu çalıştır:

   ```powershell
   npx expo start
   ```

4. Çıkan karekodu okut. iPhone'da Kamera uygulamasıyla, Android'de Expo Go'nun içinden.

Bağlanmazsa `npx expo start --tunnel` dene. Bu, bağlantıyı internet üzerinden kurar ve ilk seferde küçük bir araç yüklemek ister.

Bilgisayarda görmek için açılan pencerede `w` tuşuna bas.

## Klasörler

| Yer | İçinde ne var |
| --- | --- |
| `src/data/` | 30 hikâyenin metinleri ve kaynakları, bölüm bölüm |
| `src/scenes/` | 30 sahnenin katman katman çizimleri |
| `src/components/` | Sahne motoru, perde, yıl sayacı, düğmeler |
| `src/app/` | Ekranlar: karşılama, yol, hikâye, defter |
| `src/state/` | İlerlemenin telefonda saklanması |

## Bir metni değiştirmek

`src/data/chapter1.ts` ile `chapter6.ts` arasındaki dosyalarda her hikâye tek bir blok. Kaydettiğinde telefondaki uygulama kendini yeniler.

## Kontroller

```powershell
npx tsc --noEmit
```

```powershell
npx expo lint
```
