import { timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

export function requireAdmin(req, res, next) {
  const supplied = req.get("x-api-key") || "";
  const expected = Buffer.from(env.adminApiKey);
  const actual = Buffer.from(supplied);

  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
}
