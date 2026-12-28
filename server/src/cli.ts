// Kullanım: npm run kod           ilk hesap için kod, hesap varsa kişileri listeler
//           npm run kod -- 2      2 numaralı kişi için yeni telefon kodu
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createCode, type User } from './auth.ts';
import { openDb } from './db.ts';

const dataDir = resolve(process.env.DATA_DIR ?? 'data');
mkdirSync(dataDir, { recursive: true });
const db = openDb(join(dataDir, 'kare.db'));
const users = db.prepare('SELECT id, name FROM users ORDER BY id').all() as User[];
const arg = process.argv[2];

if (users.length === 0) {
  console.log(`İlk hesap kodu (7 gün geçerli): ${createCode(db, 'owner', null, Date.now())}`);
} else if (!arg) {
  for (const u of users) console.log(`${u.id}  ${u.name}`);
  console.log('Telefon değiştirme kodu için: npm run kod -- <numara>');
} else {
  const user = users.find((u) => String(u.id) === arg);
  if (!user) {
    console.error('Bu numarada kimse yok.');
    process.exitCode = 1;
  } else {
    console.log(`${user.name} için kod (7 gün geçerli): ${createCode(db, 'login', user.id, Date.now())}`);
  }
}
db.close();
