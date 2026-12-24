import mongoose from "mongoose";
import { afterAll, inject } from "vitest";

process.env.MONGODB_URI = inject("mongoUri");
process.env.MONGODB_DB = `test-${process.pid}-${Date.now().toString(36)}`;
process.env.BETTER_AUTH_SECRET = "test-only-secret-that-is-long-enough";
process.env.BETTER_AUTH_URL = "http://localhost:3000";

afterAll(() => mongoose.disconnect());
