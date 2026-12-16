import "server-only";
import { z } from "zod";
import { SystemStatusService } from "@/services/systemStatus.service";
import { AppError, toErrorResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

const healthQuerySchema = z.object({
  includeAdapters: z.enum(["true", "false"]).optional().default("true"),
});

export const SystemStatusController = {
  getHealth(rawQuery?: Record<string, string | undefined>) {
    try {
      const parsed = healthQuerySchema.safeParse(rawQuery ?? {});
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid request details.");
      }

      const summary = SystemStatusService.getHealthSummary();
      const data =
        parsed.data.includeAdapters === "false"
          ? {
              ok: summary.ok,
              checkedAtIst: summary.checkedAtIst,
              appName: summary.platform.appName,
              demoMode: summary.platform.demoMode,
            }
          : summary;

      return { status: 200, body: data };
    } catch (error) {
      logger.error("System check failed", { error: error instanceof Error ? error.message : "unknown" });
      return toErrorResponse(error);
    }
  },
};
