import { describe, expect, it } from "vitest";
import { expandEthnicSearchTerms } from "../search-synonyms";
import { getApiClient } from "@/services/api";

describe("Hinglish & Indian ethnic synonym expansion", () => {
  it("expands Hinglish terms like chikan, malmal, and gotta", () => {
    expect(expandEthnicSearchTerms("chikan")).toContain("chikankari");
    expect(expandEthnicSearchTerms("malmal")).toContain("mulmul");
    expect(expandEthnicSearchTerms("gotta")).toContain("gota patti");
  });

  it("matches catalog items cleanly via mock searchCatalog", async () => {
    process.env.NEXT_PUBLIC_API_MODE = "mock";
    const api = getApiClient();

    const chikanRes = await api.catalog.searchCatalog({
      locale: "en",
      q: "chikan",
    });
    expect(chikanRes.items.some((p) => p.style_code === "KRT26AW0088")).toBe(true);

    const dressMatRes = await api.catalog.searchCatalog({
      locale: "en",
      q: "dress material",
    });
    expect(dressMatRes.items.some((p) => p.style_code === "UNS26AW0031")).toBe(true);
  });
});
