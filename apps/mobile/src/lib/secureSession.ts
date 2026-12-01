import * as SecureStore from "expo-secure-store";

const CHUNK_BYTES = 1800;
const MAX_CHUNKS = 128;
const banks = ["a", "b"] as const;
type Bank = typeof banks[number];

function split(value: string): string[] {
  const chunks: string[] = [];
  let chunk = "";
  let size = 0;
  for (const char of value) {
    const code = char.codePointAt(0)!;
    const bytes = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
    if (size + bytes > CHUNK_BYTES) {
      chunks.push(chunk);
      chunk = "";
      size = 0;
    }
    chunk += char;
    size += bytes;
  }
  chunks.push(chunk);
  if (chunks.length > MAX_CHUNKS) throw new Error("Session trop volumineuse pour le stockage sécurisé.");
  return chunks;
}

async function readCount(prefix: string): Promise<number | null> {
  const raw = await SecureStore.getItemAsync(`${prefix}.n`);
  if (raw === null || !/^\d+$/.test(raw)) return null;
  const count = Number(raw);
  return count <= MAX_CHUNKS ? count : null;
}

async function readChunks(prefix: string): Promise<string | null> {
  const count = await readCount(prefix);
  if (count === null) return null;
  const chunks: string[] = [];
  for (let i = 0; i < count; i++) {
    const chunk = await SecureStore.getItemAsync(`${prefix}.${i}`);
    if (chunk === null) return null;
    chunks.push(chunk);
  }
  return chunks.join("");
}

async function eraseChunks(prefix: string) {
  const count = await readCount(prefix);
  for (let i = 0; i < (count ?? 0); i++) await SecureStore.deleteItemAsync(`${prefix}.${i}`);
  await SecureStore.deleteItemAsync(`${prefix}.n`);
}

const pending = new Map<string, Promise<unknown>>();

function serialize<T>(key: string, operation: (prefix: string) => Promise<T>): Promise<T> {
  const prefix = key.replace(/[^A-Za-z0-9._-]/g, "_");
  const previous = pending.get(prefix);
  const next = previous ? previous.catch(() => undefined).then(() => operation(prefix)) : operation(prefix);
  pending.set(prefix, next);
  const clear = () => { if (pending.get(prefix) === next) pending.delete(prefix); };
  void next.then(clear, clear);
  return next;
}

/** Bascule la référence après écriture complète. Les sessions de l'ancien format restent lisibles. */
export const secureChunkedStorage = {
  getItem(key: string) {
    return serialize(key, async (prefix) => {
      const current = await SecureStore.getItemAsync(`${prefix}.head`);
      if (current === null) return readChunks(prefix);
      return current === "a" || current === "b" ? readChunks(`${prefix}.${current}`) : null;
    });
  },

  setItem(key: string, value: string) {
    return serialize(key, async (prefix) => {
      const head = `${prefix}.head`;
      const current = await SecureStore.getItemAsync(head);
      const bank: Bank = current === "a" ? "b" : "a";
      const target = `${prefix}.${bank}`;
      const chunks = split(value);
      await eraseChunks(target);
      // Enregistre le nombre de morceaux avant leur écriture pour reprendre le nettoyage après interruption.
      await SecureStore.setItemAsync(`${target}.n`, String(chunks.length));
      for (let i = 0; i < chunks.length; i++) await SecureStore.setItemAsync(`${target}.${i}`, chunks[i]);
      await SecureStore.setItemAsync(head, bank);
      await eraseChunks(`${prefix}.${bank === "a" ? "b" : "a"}`).catch(() => undefined);
      await eraseChunks(prefix).catch(() => undefined);
    });
  },

  removeItem(key: string) {
    return serialize(key, async (prefix) => {
      const head = `${prefix}.head`;
      // Le marqueur empêche une ancienne session de réapparaître pendant le nettoyage.
      await SecureStore.setItemAsync(head, "removed");
      await eraseChunks(prefix);
      for (const bank of banks) await eraseChunks(`${prefix}.${bank}`);
      await SecureStore.deleteItemAsync(head);
    });
  },
};
