# Günün Karesi: tasarım

Tarih: 2026-12-28 · Durum: onaylandı · Ad geçici, sonra değişecek

**[K]** = kullanıcının kararı, **[Ö]** = Claude'un önerisi (itiraz edilebilir).

## Amaç

İki sevgili için özel bir fotoğraf uygulaması. Amaç anı biriktirmek ve ilk açılışta sürpriz yapmak. [K]

Başarı: ikisi de her gün birkaç saniyede kare atıyor, ay sonunda ortak bir hatıra oluşuyor.

## Kapsam

**Var**
- Sadece iki kişi [K]
- Günde bir kez rastgele saatte bildirim [K]
- Bildirim dışında sınırsız ekstra kare [K]
- Karşılık vermeden karşıdakinin karesini görememe [K]
- Kamera kilidi: ilk atan ön kamera kullandıysa diğeri de ön kamera kullanır, arka için de aynı [K]
- Yalnız uygulama içi kamera, galeri yok [K]
- Kısa not, emoji tepkisi, aylık otomatik kolaj [K]
- İlk açılış sürprizi [K]
- iPhone ve Android'de aynı davranış, aynı koddan [K]

**Yok**
- Mağaza yayını [K]
- "Sana kare attı" bildirimi. İki telefonda da yok, uygulama açılınca görülür [K]
- Gün sayacı, seri, "geçen yıl bugün", video, sohbet, başka gruplar [Ö]

**Olmaması gereken:** kilitli karenin herhangi bir yoldan görülebilmesi, anıların kaybolması, sitem ettiren bir dil.

## Kurallar

Birlikte açılan iki kareye **buluşma** denir.

1. Türü `ilk`, `gunluk` ya da `ekstra` olur.
2. `gunluk` buluşma, rastgele saat gelince başlar. Öncesinde atılan kareler ekstradır.
3. Bir kişi ekstra kare atınca yeni bir buluşma başlar, diğeri o karta dokunup karşılık verir. Birden fazla bekleyen olabilir, her biri ayrı açılır.
4. Karşı taraf kilitliyken yalnız şunları görür: kare atıldığı, saati, hangi kamerayla çekildiği. Notu da kilitlidir.
5. Kamera, sunucuya ilk ulaşan kareyle belirlenir. İkisi aynı anda farklı kamerayla çekerse geç ulaşan reddedilir, uygulama nedenini söyler ve doğru kamerayı açar.
6. Süre gece yarısı biter (Europe/Istanbul). Tek kareli buluşma kilitli kalır, ayın 1'inde kolajla birlikte açılır. [K]
7. Tür `ilk` ise süre sınırı yoktur ve kolaj onu açmaz. [Ö]
8. Kare atıldıktan sonra değiştirilemez. Herkes kendi karesini silebilir. Açılmış buluşma, bir kare silinse de açık kalır; karşılık gelmeden silinen kare buluşmayı kaldırır. [Ö]
9. Not en fazla 140 karakterdir. Emoji tepkisi yalnız açılmış kareye verilir. [Ö]

Rastgele saat 10:00-22:00 arasındadır. [Ö]

## Ekranlar

1. **Sürpriz:** Davet kodu girilince gece göğü açılır, kurulumda yazılan mesaj belirir. Altında kilitli ilk kare durur. Karesini atınca iki yarım kalp birleşir ve kareler açılır.
2. **Bugün:** Günün buluşması, bekleyen ekstralar, "Kare at" düğmesi.
3. **Kamera:** Kilitliyse çevirme düğmesi yoktur, "Ön kamerayla çekti, sıra sende" yazar. Çekimden sonra önizleme, not, gönder.
4. **Albüm:** Aylara göre açılmış buluşmalar, ay başında kolaj. Kolaj telefona kaydedilebilir.
5. **Ayarlar:** İsimler, bildirim izni, telefon değiştirme kodu, çıkış.

## Tema

Sevgi, kalplerin buluşması, kader ve nasip. [K]

- Gece laciverti zemin, gül kurusu ve sıcak altın vurgu; ince sekiz köşeli yıldız motifi, hilal, iki kalbi bağlayan ince ip. [Ö]
- Ana hareket: iki yarım kalbin birleşmesi. Yalnız kareler açılırken oynar, "hareketi azalt" ayarına uyar. [Ö]
- Dil sıcak ve sade: kilitliyken "Nasipse az sonra", açılınca "Kalpler buluştu", tek kalan karede "Bu kare ay sonunu bekliyor". [Ö]
- Ayet ya da hadis konmaz, istenirse kullanıcının seçtiği metin eklenir. [Ö]

## Yaklaşımlar

| Yol | Artı | Eksi | Karar |
|---|---|---|---|
| Web uygulaması | Kurulumu en kolay | iPhone'da kamera izni tekrar sorulabilir, uygulama hissi zayıf | Kullanıcı mobil uygulama istedi |
| **Expo (React Native)** | Tek kod, gerçek uygulama | iPhone'da ücretsiz imza 7 gün sürer | **Seçildi** [K] |
| İki ayrı yerel uygulama | Her platforma özel | İki kat iş | Elendi |

Backend için Supabase yerine kendi sunucu seçildi. [K] Üzerinde tam Supabase kurmak iki kişi için fazla ağır; tek küçük servis kullanılır. [Ö]

## Teknik yapı

**Klasörler:** `app/` (Expo, TypeScript, Expo Router) ve `server/` (Node.js, TypeScript, SQLite). [Ö]

**Sunucu**
- Debian 12 üzerinde tek servis. Yalnız yerel porta bağlanır, fotoğraflar diskte durur.
- İnternete **Tailscale Funnel** ile açılır. `https://<sunucu>.<tailnet>.ts.net` adresi HTTPS sertifikasıyla gelir; alan adı ve telefonlarda Tailscale gerekmez. Funnel 443, 8443 ve 10000 portlarını destekler, bant genişliği sınırlıdır.
- Fotoğraflar telefonda küçültülür, sunucu konum bilgisi dahil EXIF verisini siler.
- Ayın 1'inde kolaj üretilir.

**Güvenlik:** Funnel adresi herkese açık olduğundan:
- En fazla iki hesap açılır. İlki sunucuda üretilen tek kullanımlık kodla, ikincisi davet koduyla.
- Oturum anahtarı rastgele ve uzundur, sunucuda özeti tutulur, telefonda güvenli depoda durur.
- Kod denemeleri hız sınırına tabidir. Yükleme boyutu ve türü denetlenir.
- Kilit kuralını sunucu uygular. Kilitli fotoğraf ve not isteği reddedilir.

**Bildirim**
- Sunucu 30 günlük rastgele saatleri önceden belirler. Telefonlar uygulama her açıldığında listeyi alıp yerel bildirim kurar. Firebase ve Apple push gerekmez.
- 30 gün hiç açılmayan telefonda bildirim durur.
- Android tam saat için ayrı izin ister. Verilmezse bildirim biraz gecikebilir; bazı markaların pil tasarrufu da geciktirebilir.

**Bağlantı yoksa:** Çekilen kare telefonda saklanır, bağlantı gelince gönderilir. Geçerli saat, sunucuya ulaştığı saattir.

**Yedek:** Her gece sunucuda veritabanı ve fotoğraf yedeği alınır, Mac açık olduğunda Tailscale üzerinden ikinci kopyayı çeker. [Ö]

## Kurulum

- **Android:** APK dosyası, süresi dolmaz. İmza anahtarı saklanmalıdır; kaybolursa güncelleme üstüne kurulamaz.
- **iPhone:** Mac'ten kabloyla. Ücretsiz Apple hesabıyla 7 günde bir yenilenir. Veriler sunucuda olduğu için kaybolmaz.
- **Telefon değişirse:** Eski telefondan ya da sunucudan alınan tek kullanımlık kodla geçilir.
- **Mac'in durumu:** Xcode 27.3, Node 25 ve CocoaPods kurulu. Android SDK kurulu değil; uygun Java sürümüyle birlikte kurulması gerekecek.

## Doğrulanacak riskler

1. Bildirim kütüphanesi iPhone derlemesine push yetkisi eklerse ücretsiz hesapla imzalama başarısız olabilir. İlk iş olarak boş bir uygulamayla denenir.
2. Funnel'ın tailnet'te açılabildiği ve seçilen portun boş olduğu sunucuda kontrol edilir.
3. Funnel hızının fotoğraf için yettiği ölçülür.

## Test

- Sunucu: kilit, kamera kilidi, eşzamanlı gönderim, gece yarısı, ay sonu açılışı, silme ve yetkisiz erişim için otomatik testler.
- Uygulama: tip denetimi, lint, iki hesapla uçtan uca deneme. Kamera ve bildirim gerçek telefonda denenir.

## Uygulayana bırakılanlar

Sunucu çatısı, kolaj düzeni, animasyon ayrıntıları, kesin renk değerleri, API biçimi.
