# Günün Karesi Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Uygulama bu oturumda, sırayla yapılır.

**Goal:** İki kişilik, karşılık verince açılan günlük fotoğraf uygulaması ve kendi sunucusunda çalışan backend'i.

**Architecture:** `server/` tek Node servisi: kuralların tamamı burada uygulanır, SQLite ve disk kullanır. `app/` Expo uygulaması: sunucunun verdiği görünümü çizer, yerel bildirim kurar, gönderilemeyen kareyi kuyrukta tutar.

**Tech Stack:** Node 24+, TypeScript, Fastify, node:sqlite, sharp, node:test · Expo SDK 58, Expo Router

**Spec:** `docs/superpowers/specs/2026-12-28-gunun-karesi-design.md`

## Global Constraints

- En fazla iki hesap. Saat dilimi `Europe/Istanbul`. Rastgele saat 10:00-22:00, 30 gün önceden.
- Not en fazla 140 karakter. Kamera değeri `front` ya da `back`. Tür `ilk`, `gunluk`, `ekstra`.
- Kilitli karede yalnız saat ve kamera döner; fotoğraf ve not dönmez.
- Push, Firebase ve galeri erişimi yok. Kolajı kaydetmek için yalnız ekleme izni istenir.
- Uygulama metinleri Türkçe. Uygulama adı tek yerde durur, sonra değişecek.
- Kullanıcı istemeden commit, push, sunucuya bağlanma, Android aracı kurma yok.

## Review Focus

1. Yükleme ulaştı ama cevap kayboldu: tekrar gönderim ikinci kare yaratmaz (`clientId`, Görev 2).
2. İkisi aynı anda günlük kare atar: tek buluşma oluşur, kamera uyuşmazsa geç gelen reddedilir (Görev 2).
3. Kuyruktaki kare gece yarısından sonra ulaşır: sessizce kaybolmaz, ekstra olarak gönderme sunulur (Görev 2 ve 6).
4. Sunucu ayın 1'inde kapalıydı: açılınca eksik ayların kolajı üretilir (Görev 3).
5. Bildirim ya da kamera izni reddedildi: uygulama çalışmayı sürdürür, ayarlara yönlendirir (Görev 5 ve 7).

Uygulamada değişen: giriş, kurulum, sürpriz ve bugün ayrı rota değil, `app/src/screens/` altında; ana rota duruma göre seçer. Bildirimin gerçekten gelmesi ve kamera yalnız gerçek telefonda doğrulanabilir.

## Dosya yapısı

- `server/src/`: `db.ts` şema · `time.ts` gün ve rastgele saat · `auth.ts` kod ve oturum · `meets.ts` kurallar · `photos.ts` görsel işleme · `collage.ts` · `app.ts` HTTP · `main.ts` başlatma ve zamanlayıcı · `cli.ts` kod üretme
- `server/test/`: her kural dosyası için test
- `app/src/app/`: ekranlar · `app/src/lib/`: `api`, `session`, `queue`, `notifications` · `app/src/ui/`: tema ve bileşenler

---

### Görev 1: Zaman, veritabanı ve hesaplar

**Produces:**
- `openDb(path: string): Db`
- `dayOf(ms: number): string` (`YYYY-MM-DD`), `dayStart(day: string): number`, `addDays(day, n): string`
- `ensureSchedule(db, now): {day: string, at: number}[]`
- `createCode(db, kind: 'owner'|'invite'|'login', userId: number|null, now): string`
- `claimCode(db, code, name, now): {token, user}`, `userForToken(db, token): User|null`

- [x] Testler: gece yarısı İstanbul'a göre döner; 30 günün her saati 10:00-22:00 içinde ve tekrar çağrıda aynı kalır; kod bir kez kullanılır ve süresi dolar; üçüncü hesap reddedilir; `login` kodu aynı kişiye oturum açar; veritabanında açık anahtar bulunmaz.
- [x] Testlerin düştüğünü gör, uygula, geçtiğini gör: `cd server && npm test`

### Görev 2: Buluşma kuralları

**Consumes:** Görev 1.
**Produces:**
- `submitFrame(db, {userId, target: 'ilk'|'gunluk'|'ekstra'|number, camera, note, file, clientId, now}): {meetId, frameId, duplicate}`
- `viewMeet(db, meetId, viewerId, now): MeetView`, `today(db, viewerId, now)`, `album(db, viewerId, month)`
- `deleteFrame(db, userId, frameId): string|null` (silinecek dosya), `react(db, userId, frameId, emoji|null, now)`, `canSeePhoto(db, viewerId, frameId): boolean`
- `openMonth(db, month, now): number`
- `RuleError` ve `code`: `kamera-kilitli`, `sure-doldu`, `zaten-attin`, `henuz-degil`, `bulunamadi`, `kilitli`, `gecersiz`

- [x] Testler: spec'teki 9 kuralın her biri; Review Focus 1-3; aynı `clientId` aynı kareyi döndürür; kilitli görünümde not ve fotoğraf adresi yok; `ilk` buluşma ay açılışında kilitli kalır; açılmış buluşma silmeden sonra açık kalır.
- [x] Düştüğünü gör, uygula, geçtiğini gör.

### Görev 3: Fotoğraf, kolaj, HTTP

**Produces:** `buildApp({db, dataDir, now}): FastifyInstance` ve uçlar:

| Uç | İş |
|---|---|
| `POST /auth/claim` | `{code, name}` → `{token, user}` |
| `GET /me`, `PUT /surprise`, `POST /codes` | hesap, sürpriz mesajı, davet ya da telefon kodu |
| `GET /today`, `GET /schedule`, `GET /months`, `GET /album/:month` | okuma |
| `POST /frames`, `DELETE /frames/:id`, `PUT /frames/:id/reaction` | yazma |
| `GET /photos/:id`, `GET /collages/:month` | görsel |

- [x] Testler: oturumsuz istek 401; kilitli fotoğraf 403, açılınca 200; EXIF ve konum silinir; görsel olmayan ve 12 MB üstü dosya reddedilir; reddedilen yükleme diskte dosya bırakmaz; kod denemesi sınırlanır; eksik ay kolajı açılışta üretilir.
- [x] Düştüğünü gör, uygula, geçtiğini gör. Sonra `npm run typecheck`.

### Görev 4: iPhone imza denemesi ve iskelet

- [x] `app/` içinde Expo SDK 58 projesi kur, bildirim ve kamera modüllerini ekle.
- [x] Belgeleri oku; push yetkisini derlemeden çıkar. Üretilen yetki dosyasında `aps-environment` olmadığını doğrula.
- [x] Simülatörde derle. Gerçek telefon denemesi telefon kabloyla bağlanınca yapılır.

### Görev 5: Tema, giriş, sürpriz, kamera

**Produces:** `theme`, `HalfHearts({open})`, `NightSky`, `MeetCard({meet})`, `api`, `useSession()`

- [x] Kod ile giriş, ilk kullanıcı için kurulum (isim, sürpriz mesajı, ilk kare, davet kodu), ikinci kullanıcı için sürpriz ekranı.
- [x] Kamera: kilitliyken çevirme düğmesi yok; izin reddinde ayarlara götüren ekran; önizleme ve not.

### Görev 6: Bugün, kuyruk, albüm, ayarlar

- [x] Bugün ekranı, açılış animasyonu, tepki, silme.
- [x] Kuyruk: kare önce telefona yazılır, sonra gönderilir. `sure-doldu` gelirse ekstra olarak gönderme sunulur, `kamera-kilitli` gelirse yeniden çekim.
- [x] Albüm, kolajı kaydetme, ayarlar, telefon değiştirme kodu.

### Görev 7: Bildirim

- [x] Uygulama her açıldığında programı al, eski yerel bildirimleri silip gelecektekileri kur. İzin yoksa ayarlarda göster.

### Görev 8: Uçtan uca doğrulama ve kurulum dosyaları

- [x] Yerel sunucu ve iki hesapla simülatörde tam akış, ekran görüntüleriyle.
- [x] `server/deploy/`: systemd birimi, gece yedeği, Mac'e kopya betiği, Türkçe kurulum yazısı.
- [x] Tip denetimi, lint, bütün testler.
- [ ] Kullanıcı onayıyla: sunucuya kurulum ve Funnel, iPhone'a kurulum, Android araçları ve APK.
