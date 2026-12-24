import { z } from "zod";

const envSchema = z.object({
  MONGODB_URI: z
    .string({ error: "is missing" })
    .regex(/^mongodb(\+srv)?:\/\/\S+$/, "must start with mongodb:// or mongodb+srv://"),
  MONGODB_DB: z
    .string()
    .regex(/^[a-z0-9_-]{1,38}$/i, "may only use letters, numbers, - and _")
    .default("petos"),
  BETTER_AUTH_SECRET: z
    .string({ error: "is missing" })
    .min(32, "must be at least 32 random characters"),
  BETTER_AUTH_URL: z.url("must be a full address like https://petos.example.com").optional(),
});

export type Env = z.infer<typeof envSchema>;

/** Names the settings that are wrong, but never includes their values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`);
  throw new Error(`Check your .env file (see .env.example): ${problems.join("; ")}`);
}

let env: Env | undefined;

/** Read on first use, so building the app doesn't need any secrets. */
export function getEnv() {
  return (env ??= parseEnv(process.env));
}
