import { UploadType, type File } from 'expo-file-system';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787').replace(/\/+$/, '');

export class ApiError extends Error {
  /** Sunucunun kural kodu; bağlantı yoksa 'baglanti'. */
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const offline = () => new ApiError('baglanti', 'Bağlantı kurulamadı. İnterneti kontrol edip yeniden dene.');

function readBody(status: number, body: string): unknown {
  let json: any = null;
  try {
    json = JSON.parse(body);
  } catch {
    // Araya giren vekil sunucu HTML döndürebilir; geçici bağlantı sorunu sayılır.
  }
  if (status >= 200 && status < 300 && json !== null) return json;
  if (json === null || typeof json.error !== 'string') throw offline();
  throw new ApiError(json.error, json.message);
}

export async function request<T>(token: string | null, method: string, path: string, body?: object): Promise<T> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15_000);
  let status: number;
  let text: string;
  try {
    const res = await fetch(API_URL + path, {
      method,
      signal: abort.signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    status = res.status;
    text = await res.text();
  } catch {
    throw offline();
  } finally {
    clearTimeout(timer);
  }
  return readBody(status, text) as T;
}

export async function uploadFrame(token: string, file: File, fields: Record<string, string>): Promise<void> {
  let res: { status: number; body: string };
  // Yarım kalan bağlantı kuyruğu kilitlemesin; tekrar gönderim aynı clientId ile güvenli.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 90_000);
  try {
    res = await file.upload(`${API_URL}/frames`, {
      httpMethod: 'POST',
      uploadType: UploadType.MULTIPART,
      fieldName: 'photo',
      mimeType: 'image/jpeg',
      parameters: fields,
      headers: { Authorization: `Bearer ${token}` },
      signal: abort.signal,
    });
  } catch {
    throw offline();
  } finally {
    clearTimeout(timer);
  }
  readBody(res.status, res.body);
}
