import { describe, expect, test } from "vitest";
import {
  decodeTake,
  encodeTake,
  shareMessage,
  takeFromHash,
  takeUrl,
} from "./share-code";
import { MAX_HITS, type Take } from "./take";

const scale: Take = [
  { note: 0, delay: 0 },
  { note: 1, delay: 250 },
  { note: 2, delay: 250 },
  { note: 3, delay: 0 },
  { note: 7, delay: 4000 },
];

describe("encodeTake / decodeTake", () => {
  test("a compact code: the key of each bar and its gap in tens of ms", () => {
    expect(encodeTake(scale)).toBe("as25d25fk400");
  });

  test("decoding gives back the same take", () => {
    expect(decodeTake(encodeTake(scale))).toEqual(scale);
  });

  test("a full take of 16 hits survives the round trip", () => {
    const full: Take = Array.from({ length: MAX_HITS }, (_, index) => ({
      note: ((index * 3) % 8) as Take[number]["note"],
      delay: index === 0 ? 0 : 10 * index,
    }));
    const code = encodeTake(full);
    expect(code.length).toBeLessThanOrEqual(64);
    expect(decodeTake(code)).toEqual(full);
  });

  test("the first hit never waits, even if the code says so", () => {
    expect(decodeTake("a90s10")).toEqual([
      { note: 0, delay: 0 },
      { note: 1, delay: 100 },
    ]);
  });

  test("upper case and surrounding spaces are accepted", () => {
    expect(decodeTake(" AS25 ")).toEqual([
      { note: 0, delay: 0 },
      { note: 1, delay: 250 },
    ]);
  });

  test.each([
    ["empty", ""],
    ["unknown key", "az10"],
    ["starts with a number", "10as"],
    ["gap over the limit", "as401"],
    ["too many digits", "as1000"],
    ["too many hits", "a".repeat(MAX_HITS + 1)],
    ["script", "<script>"],
  ])("rejects %s", (_, code) => {
    expect(decodeTake(code)).toBeNull();
  });
});

describe("takeFromHash", () => {
  test("a fragment with a valid take", () => {
    expect(takeFromHash("#r=as25")).toEqual({
      status: "ok",
      take: [
        { note: 0, delay: 0 },
        { note: 1, delay: 250 },
      ],
    });
  });

  test("no fragment, or one without the take, is nothing to load", () => {
    expect(takeFromHash("")).toEqual({ status: "none" });
    expect(takeFromHash("#")).toEqual({ status: "none" });
    expect(takeFromHash("#contenido")).toEqual({ status: "none" });
  });

  test("a broken take is invalid, not an error", () => {
    expect(takeFromHash("#r=")).toEqual({ status: "invalid" });
    expect(takeFromHash("#r=zzz")).toEqual({ status: "invalid" });
    expect(takeFromHash("r=%E0%A4%A")).toEqual({ status: "invalid" });
  });
});

describe("sharing", () => {
  test("the URL points to the home page with the take in the fragment", () => {
    expect(takeUrl("https://marimba.ediloaz.com", scale)).toBe(
      "https://marimba.ediloaz.com/#r=as25d25fk400",
    );
  });

  test("the message invites a reply and ends with the link", () => {
    const message = shareMessage("https://marimba.ediloaz.com/#r=as");
    expect(message).toContain("¡Te mando un ritmo");
    expect(message).toContain("respondeme con el tuyo");
    expect(message.endsWith("\nhttps://marimba.ediloaz.com/#r=as")).toBe(true);
  });
});
