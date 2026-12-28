# Günün Karesi

İki kişilik fotoğraf uygulaması. Biri kare atar, diğeri aynı kamerayla karşılık verince ikisi birlikte açılır.

- `app/`: iPhone ve Android uygulaması (Expo)
- `server/`: kendi sunucunda çalışan servis (Node 24, SQLite)
- `docs/`: tasarım ve plan

## Bilgisayarda deneme

```sh
cd server && npm install && npm run kod && npm start
cd app && npm install && npx expo run:ios
```

`npm run kod` ilk hesabın kodunu yazar. Simülatörde kamera olmadığı için uygulamayı `EXPO_PUBLIC_FAKE_CAMERA=1` ile başlat; bu ayar yalnız geliştirme derlemesinde çalışır.

## Kontroller

```sh
cd server && npm test && npm run typecheck
cd app && npm run typecheck && npm run lint
```

Sunucuya kurulum: [server/deploy/KURULUM.md](server/deploy/KURULUM.md). Uygulamanın adı `app/app.json` içindeki `name` alanıdır.
