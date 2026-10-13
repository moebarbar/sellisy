import { describe, it, expect } from "vitest";
import { ageFromAttestation, checkAgeAttestation, MIN_AGE } from "../shared/age";

const NOW = new Date("2026-10-13T12:00:00Z"); // October 2026

describe("ageFromAttestation (month+year, conservative)", () => {
  it("counts a birthday month that has fully passed", () => {
    expect(ageFromAttestation({ birthYear: 2013, birthMonth: 9 }, NOW)).toBe(13);
  });
  it("assumes the birthday has NOT passed in the birth month itself", () => {
    expect(ageFromAttestation({ birthYear: 2013, birthMonth: 10 }, NOW)).toBe(12);
  });
  it("assumes the birthday has not passed for a later month", () => {
    expect(ageFromAttestation({ birthYear: 2013, birthMonth: 12 }, NOW)).toBe(12);
  });
});

describe("checkAgeAttestation", () => {
  it("accepts someone clearly over the minimum", () => {
    expect(checkAgeAttestation({ birthYear: 1990, birthMonth: 5 }, NOW)).toEqual({ ok: true });
  });
  it("accepts exactly 13 once the birth month has passed", () => {
    expect(checkAgeAttestation({ birthYear: 2013, birthMonth: 9 }, NOW).ok).toBe(true);
  });
  it("rejects a 13th birthday that may not have happened yet", () => {
    const r = checkAgeAttestation({ birthYear: 2013, birthMonth: 10 }, NOW);
    expect(r).toMatchObject({ ok: false, code: "UNDER_AGE" });
  });
  it("rejects children", () => {
    expect(checkAgeAttestation({ birthYear: 2019, birthMonth: 1 }, NOW)).toMatchObject({ ok: false, code: "UNDER_AGE" });
  });
  it("rejects a future birth date as under age", () => {
    expect(checkAgeAttestation({ birthYear: 2030, birthMonth: 1 }, NOW)).toMatchObject({ ok: false, code: "UNDER_AGE" });
  });
  it("demands an attestation when it is missing or malformed", () => {
    for (const raw of [undefined, null, true, "13+", { birthYear: "1990", birthMonth: 5 }, { birthYear: 1990, birthMonth: 13 }, { birthYear: 1990 }]) {
      expect(checkAgeAttestation(raw, NOW)).toMatchObject({ ok: false, code: "AGE_REQUIRED" });
    }
  });
  it("uses COPPA's threshold", () => {
    expect(MIN_AGE).toBe(13);
  });
});
