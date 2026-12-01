import { afterEach, describe, expect, it, vi } from "vitest";
import { createGeocoder, parseNominatim } from "@shared/map/geocode";

const result = { display_name: "Parc, Ville", lat: "0", lon: "0" };

afterEach(() => vi.useRealTimers());

describe("recherche de lieux", () => {
  it("ignore les résultats incomplets et les coordonnées hors limites", () => {
    expect(parseNominatim([null, {}, { ...result, lat: "" }, { ...result, lon: "181" }, {
      ...result, boundingbox: ["abc", "def", "0", "1"],
    }])).toEqual([{ lat: 0, lng: 0, label: "Parc, Ville", suggestedRadius: 500 }]);
    expect(() => parseNominatim({ error: "service indisponible" })).toThrow("réponse invalide");
  });

  it("regroupe les demandes identiques et espace les autres en parallèle", async () => {
    vi.useFakeTimers().setSystemTime(0);
    const calls: { url: string; at: number }[] = [];
    const fetchImpl: typeof fetch = async (url) => {
      calls.push({ url: String(url), at: Date.now() });
      return Response.json([result]);
    };
    const search = createGeocoder({ url: "https://geo.example.test/search?region=fr", userAgent: "ManHunt-test", fetchImpl });
    const requests = Promise.all([search("Parc  public"), search("parc public"), search("Lyon"), search("Nantes")]);
    await vi.advanceTimersByTimeAsync(2200);
    await requests;
    expect(calls.map((call) => call.at)).toEqual([0, 1100, 2200]);
    const first = new URL(calls[0].url);
    expect(first.searchParams.get("region")).toBe("fr");
    expect(first.searchParams.get("q")).toBe("Parc public");
    await search("lyon");
    expect(calls).toHaveLength(3);
  });

  it("annule une requête bloquée et laisse réessayer la même recherche", async () => {
    vi.useFakeTimers().setSystemTime(0);
    const fetchImpl = vi.fn<typeof fetch>();
    fetchImpl.mockImplementationOnce(async (_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    })).mockResolvedValueOnce(Response.json([result]));
    const search = createGeocoder({ userAgent: "ManHunt-test", fetchImpl });
    const timeout = expect(search("Paris")).rejects.toThrow("pris trop de temps");
    await vi.advanceTimersByTimeAsync(10_000);
    await timeout;
    expect(await search("Paris")).toHaveLength(1);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
