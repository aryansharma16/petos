import { describe, expect, it } from "vitest";
import { formatAge, monthsBetween } from "@/lib/age";
import { limitsPets, memberAccessSchema } from "@/modules/households/schema";
import { sexLabel } from "@/modules/pets/format";
import { createGroupSchema, petSchema } from "@/modules/pets/schema";
import { householdPermissionsOf } from "@/server/access/permissions";
import { describeAttributes, SPECIES, SPECIES_KEYS, speciesAttributesSchema, speciesOf } from "@/species/registry";

const pet = {
  name: "Milo", species: "dog", breed: "Golden Retriever", sex: "MALE", neutered: "YES",
  birthDate: "2023-08-12", birthDateApproximate: false, microchip: "", acquiredOn: "", acquiredFrom: "", notes: "",
  attributes: { coat: "Light golden", size: "LARGE" },
} as const;

describe("species registry", () => {
  it("gives every species a unique key and well-formed questions", () => {
    for (const key of SPECIES_KEYS) {
      const species = SPECIES[key];
      expect(species.key).toBe(key);
      const fieldKeys = species.fields.map((field) => field.key);
      expect(new Set(fieldKeys).size).toBe(fieldKeys.length);
      for (const field of species.fields) {
        if (field.type === "choice") expect(Object.keys(field.options).length).toBeGreaterThan(1);
      }
    }
  });

  it("keeps a species' own answers, drops empty and foreign ones, and refuses unknown choices", () => {
    const dog = speciesAttributesSchema("dog");
    expect(dog.parse({ coat: " Black ", size: "", water: "SALT" })).toEqual({ coat: "Black" });
    expect(dog.safeParse({ size: "ENORMOUS" }).success).toBe(false);
    expect(dog.safeParse({ coat: "x".repeat(81) }).success).toBe(false);
    expect(speciesAttributesSchema("fish").parse({ water: "SALT", coat: "Black" })).toEqual({ water: "SALT" });
  });

  it("shows answers with their labels, and falls back to Other for unknown species", () => {
    expect(describeAttributes(SPECIES.dog, { size: "LARGE", coat: "Black" })).toEqual([
      { key: "coat", label: "Coat and colour", value: "Black" },
      { key: "size", label: "Size", value: "Large" },
    ]);
    expect(speciesOf("dragon")).toBe(SPECIES.other);
  });
});

describe("pet forms", () => {
  it("accepts a full dog profile and reports species answers next to their field", () => {
    expect(petSchema.safeParse(pet).success).toBe(true);
    const wrong = petSchema.safeParse({ ...pet, attributes: { size: "ENORMOUS" } });
    expect(wrong.error?.issues[0].path).toEqual(["attributes", "size"]);
  });

  it("refuses missing names, unknown species and bad dates", () => {
    expect(petSchema.safeParse({ ...pet, name: "  " }).success).toBe(false);
    expect(petSchema.safeParse({ ...pet, species: "dragon" }).success).toBe(false);
    expect(petSchema.safeParse({ ...pet, birthDate: "12/08/2023" }).success).toBe(false);
    expect(petSchema.safeParse({ ...pet, birthDate: "" }).success).toBe(true);
  });

  it("needs a whole, positive count for groups", () => {
    const group = { name: "Tetra Reef", species: "fish", variety: "Neon tetra", count: 12, notes: "", attributes: { water: "FRESH" }, requestId: crypto.randomUUID() };
    expect(createGroupSchema.safeParse(group).success).toBe(true);
    for (const count of [0, 2.5, Number.NaN]) expect(createGroupSchema.safeParse({ ...group, count }).success).toBe(false);
  });
});

describe("ages", () => {
  it("counts whole months between plain dates", () => {
    expect(monthsBetween("2023-08-12", "2026-12-28")).toBe(40);
    expect(monthsBetween("2023-08-28", "2023-09-27")).toBe(0);
    expect(monthsBetween("2027-01-01", "2026-12-28")).toBeNull();
  });

  it("reads naturally", () => {
    expect(formatAge("2023-08-12", "2026-12-28")).toBe("3 yrs 4 mos");
    expect(formatAge("2023-08-12", "2026-12-28", { short: true })).toBe("3 yrs");
    expect(formatAge("2025-12-28", "2026-12-28")).toBe("1 yr");
    expect(formatAge("2026-10-01", "2026-12-28")).toBe("2 mos");
    expect(formatAge("2026-12-20", "2026-12-28")).toBe("Under 1 mo");
    expect(formatAge("2023-08-12", "2026-12-28", { approximate: true, short: true })).toBe("About 3 yrs");
    expect(formatAge(null, "2026-12-28")).toBeNull();
  });

  it("describes sex and neutering", () => {
    expect(sexLabel("MALE", "YES")).toBe("Male (neutered)");
    expect(sexLabel("FEMALE", "NO")).toBe("Female (not spayed)");
    expect(sexLabel("FEMALE", "UNKNOWN")).toBe("Female");
    expect(sexLabel("UNKNOWN", "YES")).toBeNull();
  });
});

describe("pet access", () => {
  it("lets members edit, family admins also delete, and caregivers and viewers neither", () => {
    expect(householdPermissionsOf("MEMBER")).toContain("pets.edit");
    expect(householdPermissionsOf("MEMBER")).not.toContain("pets.delete");
    expect(householdPermissionsOf("FAMILY_ADMIN")).toEqual(expect.arrayContaining(["pets.edit", "pets.delete"]));
    for (const role of ["CAREGIVER", "VIEWER"] as const) {
      expect(householdPermissionsOf(role)).not.toContain("pets.edit");
      expect(householdPermissionsOf(role)).not.toContain("pets.delete");
    }
  });

  it("limits only caregivers and viewers, and needs at least one choice", () => {
    expect(limitsPets({ role: "CAREGIVER", petScope: "SELECTED" })).toBe(true);
    expect(limitsPets({ role: "MEMBER", petScope: "SELECTED" })).toBe(false);
    const access = { role: "VIEWER", accessEndsOn: "", petScope: "SELECTED" } as const;
    expect(memberAccessSchema.safeParse(access).error?.issues[0]).toMatchObject({ path: ["petIds"] });
    expect(memberAccessSchema.safeParse({ ...access, groupIds: ["0123456789abcdef01234567"] }).success).toBe(true);
    expect(memberAccessSchema.safeParse({ ...access, role: "MEMBER" }).success).toBe(true);
  });
});
