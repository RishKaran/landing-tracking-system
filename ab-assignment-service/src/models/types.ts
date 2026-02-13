export type Variant = 'A' | 'B';

export interface Assignment {
  visitorId: string;
  variant: Variant;
  assignedAt: string;
}

export interface ExperimentConfig {
  experimentEnabled: boolean;
  trafficSplitPercentage: number;
}

export interface AssignmentResponse {
  variant: Variant;
  visitorId: string;
}
