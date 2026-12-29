import { describe, expect, it } from "vitest";
import { csvEscape } from "@/lib/admin-crm";

describe("csvEscape", () => {
  it.each([
    ["=1+1", "'=1+1"],
    ["+359888000123", "'+359888000123"],
    ["-2+3", "'-2+3"],
    ["@SUM(A1)", "'@SUM(A1)"],
    ["  =1+1", "'  =1+1"],
    ["\t=1+1", "'\t=1+1"],
    ['=HYPERLINK("http://x.test","a")', `"'=HYPERLINK(""http://x.test"",""a"")"`],
  ])("neutralises formula cell %j", (input, expected) => {
    expect(csvEscape(input)).toBe(expected);
  });

  it("leaves ordinary values unchanged", () => {
    expect(csvEscape("Ivan Petrov")).toBe("Ivan Petrov");
    expect(csvEscape("ivan@example.com")).toBe("ivan@example.com");
    expect(csvEscape("a, b")).toBe('"a, b"');
    expect(csvEscape(-5)).toBe("-5");
    expect(csvEscape(null)).toBe("");
    expect(csvEscape(new Date("2026-01-02T03:04:05.000Z"))).toBe("2026-01-02T03:04:05.000Z");
  });
});
