import { describe, expect, it } from "vitest";
import { parseEnv } from "@/server/env";

const uri = "mongodb+srv://user:secret-word@example.mongodb.net/";
const BETTER_AUTH_SECRET = "x".repeat(32);

describe("environment settings", () => {
  it("uses the petos database unless told otherwise", () => {
    expect(parseEnv({ MONGODB_URI: uri, BETTER_AUTH_SECRET }).MONGODB_DB).toBe("petos");
    expect(parseEnv({ MONGODB_URI: uri, BETTER_AUTH_SECRET, MONGODB_DB: "petos-test" }).MONGODB_DB).toBe("petos-test");
  });

  it("names a missing setting", () => {
    expect(() => parseEnv({})).toThrow(/MONGODB_URI is missing; BETTER_AUTH_SECRET is missing/);
  });

  it("never repeats a secret in the error", () => {
    expect.assertions(2);
    try {
      parseEnv({ MONGODB_URI: `https://user:secret-word@host` });
    } catch (error) {
      expect(String(error)).toContain("MONGODB_URI");
      expect(String(error)).not.toContain("secret-word");
    }
  });
});
