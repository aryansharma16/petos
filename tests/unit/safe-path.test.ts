import { expect, it } from "vitest";
import { safePath } from "@/lib/safe-path";

it("keeps paths on this site", () => {
  expect(safePath("/h/demo/pets?view=list")).toBe("/h/demo/pets?view=list");
});

it.each([null, "", "pets", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "javascript:alert(1)"])(
  "refuses %j",
  (next) => expect(safePath(next)).toBe("/"),
);
