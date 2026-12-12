import "server-only";
import { createHash } from "node:crypto";

export const hashCode = (email: string, code: string) => createHash("sha256").update(`${email}:${code}:${process.env.FIREBASE_CLIENT_EMAIL ?? ""}`).digest("hex");
