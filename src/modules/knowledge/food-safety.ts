/**
 * The food safety lookup. Every entry says only what its cited page says, checked on 2026-12-28.
 * To add an entry, read its source first and cite it; never add advice from memory. Species not
 * covered by a source have no verdict, and the page tells people to ask their vet.
 */
import type { SpeciesKey } from "@/species/registry";

export const SOURCES = {
  aspca: {
    title: "People Foods to Avoid Feeding Your Pets (ASPCA)",
    url: "https://www.aspca.org/pet-care/aspca-poison-control/people-foods-avoid-feeding-your-pets",
  },
  rabbitVegetables: {
    title: "Best Vegetables for Rabbits: A Healthy Diet Guide (rabbit.org)",
    url: "https://rabbit.org/suggested-vegetables-and-fruits-for-a-rabbit-diet/",
  },
  rabbitHay: { title: "The Importance of Hay (rabbit.org)", url: "https://rabbit.org/care/diet/the-importance-of-hay/" },
  rabbitTreats: { title: "Treat Foods (rabbit.org)", url: "https://rabbit.org/care/diet/treat-foods/" },
} as const;
export type SourceKey = keyof typeof SOURCES;

export const VERDICTS = {
  AVOID: "Avoid",
  LIMIT: "Only a little",
  SAFE: "Safe",
} as const;
export type Verdict = keyof typeof VERDICTS;

/** `all` is for advice a source gives about pets in general, without naming a species. */
export type Audience = SpeciesKey | "all";

export type FoodEntry = {
  name: string;
  /** Other names people search for. */
  aliases: string[];
  advice: { for: Audience[]; verdict: Verdict; note: string; source: SourceKey }[];
};

const aspca = (forWhom: Audience[], verdict: Verdict, note: string) => ({ for: forWhom, verdict, note, source: "aspca" as const });
const rabbit = (verdict: Verdict, note: string, source: SourceKey = "rabbitVegetables") => ({ for: ["rabbit" as const], verdict, note, source });

export const FOODS: FoodEntry[] = [
  { name: "Alcohol", aliases: ["beer", "wine"], advice: [aspca(["all"], "AVOID", "Can cause vomiting, diarrhoea and loss of coordination, and can be fatal.")] },
  { name: "Raw yeast dough", aliases: ["bread dough", "dough"], advice: [aspca(["all"], "AVOID", "It can rise inside the stomach, bloating it and possibly twisting it.")] },
  {
    name: "Chocolate",
    aliases: ["cocoa"],
    advice: [
      aspca(["all"], "AVOID", "Contains methylxanthines: vomiting, abnormal heart rhythm, tremors, seizures, even death. Darker chocolate is more dangerous."),
      rabbit("AVOID", "Poisonous to most pets."),
    ],
  },
  { name: "Coffee and caffeine", aliases: ["coffee", "caffeine", "tea", "energy drink"], advice: [aspca(["all"], "AVOID", "Contains methylxanthines, like chocolate.")] },
  { name: "Avocado", aliases: ["guacamole"], advice: [aspca(["bird", "rabbit"], "AVOID", "Contains persin, which can damage the heart and kill birds and rabbits.")] },
  { name: "Citrus", aliases: ["orange", "lemon", "lime", "grapefruit"], advice: [aspca(["all"], "LIMIT", "Stems, leaves, peel and seeds can irritate. The fruit itself usually causes only a minor upset stomach.")] },
  {
    name: "Grapes and raisins",
    aliases: ["grape", "raisin", "sultana", "currant"],
    advice: [
      aspca(["dog"], "AVOID", "Can damage the kidneys."),
      rabbit("LIMIT", "An occasional raisin as a sweet treat; too much fruit causes sugar problems.", "rabbitTreats"),
    ],
  },
  {
    name: "Onion, garlic and chives",
    aliases: ["onion", "garlic", "chives", "leek", "shallot"],
    advice: [
      aspca(["cat", "dog"], "AVOID", "Irritates the gut and can damage red blood cells (anaemia). Cats are most at risk."),
      rabbit("AVOID", "Weakens the immune system."),
    ],
  },
  { name: "Milk and dairy", aliases: ["milk", "cheese", "yoghurt", "yogurt", "ice cream"], advice: [aspca(["all"], "LIMIT", "Pets lack the enzyme that digests milk sugar, so dairy can cause diarrhoea.")] },
  { name: "Macadamia nuts", aliases: ["macadamia"], advice: [aspca(["dog"], "AVOID", "Weakness, vomiting, tremors and overheating, usually for one to three days.")] },
  { name: "Nuts", aliases: ["almond", "pecan", "walnut"], advice: [aspca(["all"], "AVOID", "High in fat: vomiting, diarrhoea and possibly pancreatitis.")] },
  { name: "Coconut", aliases: ["coconut oil", "coconut milk"], advice: [aspca(["all"], "LIMIT", "Small amounts are unlikely to harm; the flesh and milk can upset the stomach.")] },
  {
    name: "Raw meat, raw eggs and bones",
    aliases: ["raw meat", "raw egg", "bone", "bones"],
    advice: [
      aspca(["all"], "AVOID", "Raw meat and eggs can carry Salmonella and E. coli; raw egg can block a vitamin from being absorbed."),
      aspca(["dog", "cat"], "AVOID", "Bones can splinter, injure the gut or block it."),
    ],
  },
  { name: "Xylitol", aliases: ["sugar-free gum", "sweetener", "birch sugar"], advice: [aspca(["all"], "AVOID", "Causes low blood sugar and possibly liver failure within a day.")] },
  { name: "Salt and salty foods", aliases: ["salt", "crisps", "chips", "pretzels"], advice: [aspca(["all"], "AVOID", "Too much salt causes thirst, vomiting, tremors, seizures, even death.")] },
  { name: "Grass hay", aliases: ["timothy", "hay", "orchard grass", "meadow hay", "oat hay"], advice: [rabbit("SAFE", "Should be about 80% of the diet: timothy, orchard, oat, brome and other grass hays.", "rabbitHay")] },
  {
    name: "Pellets",
    aliases: ["rabbit pellets"],
    advice: [
      rabbit("LIMIT", "About 5% of the diet.", "rabbitHay"),
      rabbit("LIMIT", "Restrict them, and choose high-fibre (20–25%), low-protein (14–15%), low-calcium (under 1%) pellets.", "rabbitTreats"),
    ],
  },
  {
    name: "Leafy greens",
    aliases: ["romaine", "green leaf lettuce", "coriander", "cilantro", "parsley", "kale", "dandelion", "bok choy", "rocket", "arugula", "spinach"],
    advice: [rabbit("SAFE", "Most of the daily fresh food: romaine, green leaf lettuce, coriander, parsley, kale, dandelion greens, bok choy, rocket, spinach.")],
  },
  {
    name: "Vegetables",
    aliases: ["carrot", "bell pepper", "broccoli", "cauliflower", "celery", "cucumber", "pumpkin"],
    advice: [rabbit("SAFE", "Fresh vegetables are about 10% of the diet, around one packed cup per 2 lb (900 g) of rabbit a day. Includes carrot, bell pepper, broccoli, celery, cucumber, pumpkin.")],
  },
  { name: "Tomato", aliases: ["tomatoes"], advice: [rabbit("LIMIT", "The ripe fruit only; unripe fruit and the green parts are toxic.")] },
  {
    name: "Fruit",
    aliases: ["apple", "banana", "berries"],
    advice: [
      rabbit("LIMIT", "A treat: less than 5% of the diet. Apple is on the list of edible plants."),
      rabbit("LIMIT", "Banana makes an occasional sweet snack; too much fruit causes sugar problems.", "rabbitTreats"),
    ],
  },
  { name: "Iceberg lettuce", aliases: ["iceberg"], advice: [rabbit("AVOID", "Mostly water with little nutrition.")] },
  {
    name: "Potato, corn and beans",
    aliases: ["potato", "corn", "sweetcorn", "beans", "bamboo shoots", "cassava"],
    advice: [rabbit("AVOID", "Potatoes, corn, raw dried beans, bamboo shoots and cassava are on the list of foods to avoid.")],
  },
  { name: "Seed and nut mixes", aliases: ["muesli", "seed mix", "sweets", "candy"], advice: [rabbit("AVOID", "Seed and nut muesli mixes and sugary sweets are on the list of foods to avoid.", "rabbitTreats")] },
];

const normalise = (text: string) => text.trim().toLowerCase();

/** Entries matching the search, with only the advice that applies to the species (or all of it). */
export function searchFoods(query: string, species: SpeciesKey | "") {
  const words = normalise(query);
  return FOODS.filter((food) => !words || [food.name, ...food.aliases].some((name) => normalise(name).includes(words)))
    .map((food) => ({ ...food, advice: food.advice.filter((item) => !species || item.for.includes(species) || item.for.includes("all")) }))
    .filter((food) => food.advice.length > 0);
}
