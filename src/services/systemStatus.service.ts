import "server-only";
import { SystemStatusModel, type SystemStatusRecord } from "@/models/systemStatus.model";
import { formatIstDateTime } from "@/lib/time";

export interface SystemHealthSummary {
  ok: boolean;
  checkedAtIst: string;
  platform: SystemStatusRecord;
}

export const SystemStatusService = {
  getHealthSummary(now: Date = new Date()): SystemHealthSummary {
    const snapshot = SystemStatusModel.getSnapshot();
    return {
      ok: true,
      checkedAtIst: formatIstDateTime(now),
      platform: snapshot,
    };
  },
};
