import { beforeEach, describe, expect, it, vi } from "vitest";
import { secureChunkedStorage as storage } from "../../apps/mobile/src/lib/secureSession";

const mock = vi.hoisted(() => ({
  values: new Map<string, string>(),
  failWrite: vi.fn<(key: string) => boolean>(),
  failDelete: vi.fn<(key: string) => boolean>(),
}));

vi.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mock.values.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    if (mock.failWrite(key)) throw new Error("Écriture interrompue");
    mock.values.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    if (mock.failDelete(key)) throw new Error("Suppression interrompue");
    mock.values.delete(key);
  },
}));

const key = "test-session";

beforeEach(() => {
  mock.values.clear();
  mock.failWrite.mockReset();
  mock.failDelete.mockReset();
});

describe("stockage de session", () => {
  it("relit les sessions historiques et les convertit au prochain enregistrement", async () => {
    mock.values.set(`${key}.n`, "2");
    mock.values.set(`${key}.0`, "ancienne ");
    mock.values.set(`${key}.1`, "session");
    expect(await storage.getItem(key)).toBe("ancienne session");
    await storage.setItem(key, "session renouvelée");
    expect(await storage.getItem(key)).toBe("session renouvelée");
    expect(mock.values.has(`${key}.n`)).toBe(false);
  });

  it("préserve la dernière session complète après une écriture interrompue", async () => {
    await storage.setItem(key, "ancienne session");
    mock.failWrite.mockImplementation((name) => name === `${key}.b.1`);
    await expect(storage.setItem(key, "x".repeat(2000))).rejects.toThrow("Écriture interrompue");
    expect(await storage.getItem(key)).toBe("ancienne session");
    mock.failWrite.mockReset();
    await storage.setItem(key, "session renouvelée");
    expect(await storage.getItem(key)).toBe("session renouvelée");
    expect(mock.values.has(`${key}.b.1`)).toBe(false);
  });

  it("attend la fin de chaque écriture et respecte la taille UTF-8", async () => {
    const value = "é🐾".repeat(1000);
    const first = storage.setItem(key, "session temporaire");
    const second = storage.setItem(key, value);
    const read = storage.getItem(key);
    await Promise.all([first, second]);
    expect(await read).toBe(value);
    for (const chunk of mock.values.values()) {
      expect(Buffer.byteLength(chunk)).toBeLessThanOrEqual(1800);
    }
  });

  it("n’expose plus l’ancienne session si le nettoyage de déconnexion est interrompu", async () => {
    await storage.setItem(key, "ancienne session");
    mock.failDelete.mockImplementation((name) => name === `${key}.a.0`);
    await expect(storage.removeItem(key)).rejects.toThrow("Suppression interrompue");
    expect(await storage.getItem(key)).toBeNull();
    mock.failDelete.mockReset();
    await storage.removeItem(key);
    expect(mock.values.size).toBe(0);
  });
});
