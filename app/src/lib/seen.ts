import { File, Paths } from 'expo-file-system';

// Açılış anı her telefonda bir kez yaşansın diye görülen buluşmalar.
const file = () => new File(Paths.document, 'gorulen.json');

export function loadSeen(): Set<number> {
  try {
    const f = file();
    return new Set(f.exists ? (JSON.parse(f.textSync()) as number[]) : []);
  } catch {
    return new Set();
  }
}

export function saveSeen(seen: Set<number>): void {
  const f = file();
  if (!f.exists) f.create();
  f.writeSync(JSON.stringify([...seen].slice(-300)));
}
