import type { Workflow } from "@/types/database";

export interface WorkflowEvent {
  type: Workflow["trigger_event"];
  institutionId: string;
  entityType: string;
  entityId: string;
  timestamp: string;
  payload: Record<string, any>;
}
