import { z } from "zod";

/**
 * Matches standard 8-4-4-4-12 hex UUIDs including deterministic seed UUIDs
 * (e.g. 11111111-1111-1111-1111-111111111101) that strict RFC 4122 checks reject.
 */
export const uuidLikeSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID");
