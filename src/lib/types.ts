export type AgentId = 'chief' | 'schedule' | 'docs' | 'comms' | 'insights';

export type AIProvider = 'google' | 'anthropic';

export type TaskPriority = 'calm-focus' | 'steady' | 'gentle';

export type TaskStatus =
  | 'inbox'
  | 'triaging'
  | 'working'
  | 'awaiting_approval'
  | 'approved'
  | 'completed';

export interface SubtaskItem {
  id: string;
  title: string;
  done: boolean;
}

export interface AgentRunRecord {
  id: string;
  taskId: string;
  agentId: AgentId;
  provider: AIProvider | 'intelligent-local';
  model: string;
  action: string;
  summary: string;
  timestamp: string;
  durationMs?: number;
}

export interface TaskDeliverable {
  kind: 'schedule_plan' | 'document_note' | 'message_draft' | 'insight_summary';
  title: string;
  recipientOrContext?: string;
  subjectLine?: string;
  content: string;
  keyPoints: string[];
  requiresApproval: boolean;
  approvedAt?: string;
  revisionNote?: string;
}

export interface WorkTask {
  id: string;
  rawInput: string;
  title: string;
  summary: string;
  assignedAgent: Exclude<AgentId, 'chief'>;
  supervisorRationale: string;
  priority: TaskPriority;
  status: TaskStatus;
  isFocusToday: boolean;
  estimatedMinutes: number;
  dueLabel: string;
  calmTip: string;
  subtasks: SubtaskItem[];
  deliverable?: TaskDeliverable;
  createdAt: string;
  updatedAt: string;
}

export interface MorningBriefing {
  dateKey: string;
  greeting: string;
  weatherOfMind: string;
  focusIntent: string;
  topThreeIds: string[];
  gentleReminder: string;
  generatedBy: string;
  updatedAt: string;
}

export interface WeeklyReportData {
  weekLabel: string;
  calmScore: number;
  summary: string;
  wins: string[];
  agentHighlights: { agentId: Exclude<AgentId, 'chief'>; count: number; note: string }[];
  nextWeekGentleGoal: string;
  generatedAt: string;
}

export interface WorkOSSettings {
  provider: AIProvider;
  googleModel: string;
  anthropicModel: string;
  userName: string;
  calmMode: boolean;
  dailyFocusLimit: number;
  customGoogleKey?: string;
  customAnthropicKey?: string;
}

export interface AgentProfile {
  id: AgentId;
  name: string;
  koreanTitle: string;
  englishRole: string;
  motto: string;
  accentVar: string;
  softBgVar: string;
  capabilities: string[];
  requiresHumanGate: boolean;
}
