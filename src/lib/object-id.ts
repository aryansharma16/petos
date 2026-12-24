import { z } from "zod";

/** A MongoDB id as text. Checked before use, so a query never receives anything else. */
export const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/, "That link or button is out of date. Reload the page.");
