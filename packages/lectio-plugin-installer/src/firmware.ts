/** A SHA-256 as 64 lower-case hex digits, or undefined if `value` isn't one. */
export function normalizeSha256(value: string): string | undefined {
  const hex = value.trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(hex) ? hex : undefined;
}

export async function sha256(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Fetch `url` whole, reporting progress from 0 to 1 — or `undefined` when
 * the server doesn't say how big the file is.
 */
export async function download(
  url: string,
  onProgress: (fraction: number | undefined) => void,
  signal: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url} answered ${response.status} ${response.statusText}`.trim());

  // A compressed response reports its compressed size, so the fraction can
  // pass 1 before the end; it is capped.
  const total = Number(response.headers.get('content-length')) || undefined;
  if (!response.body) {
    const data = new Uint8Array(await response.arrayBuffer());
    onProgress(1);
    return data;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    onProgress(total ? Math.min(received / total, 1) : undefined);
  }

  const data = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return data;
}
