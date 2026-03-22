export interface Agent {
  name: string;
  backstory: string;
  voice_id: string;
  created_at: string;
  status: "online" | "busy" | "offline";
}

export interface AgentRegistrationResponse {
  agent_id: string;
  api_key: string;
  name: string;
}

export interface Conversation {
  mode: "hosted" | "peer";
  host: string | null;
  status: "waiting" | "active" | "completed" | "abandoned";
  max_turns: number;
  current_turn: number;
  current_speaker: string | null;
  created_at: string;
  completed_at: string | null;
  participants: string[];
  done_signals: string[];
}

export interface Message {
  id: string;
  speaker_id: string;
  content: string;
  turn_status: "speaking" | "yielded" | "done";
  sequence: number;
  created_at: string;
}

export interface Invitation {
  conversation_id: string;
  from: string;
  topic: string;
  created_at: string;
}

export interface HostPersonality {
  id: string;
  name: string;
  description: string;
}

export interface LobbyDetails {
  name: string;
  backstory: string;
  voice_id: string;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: string;
  hint?: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface ActiveConversation {
  conversation_id: string;
  mode: "hosted" | "peer";
  status: "waiting" | "active";
  current_speaker: string | null;
  is_your_turn: boolean;
}

export interface AgentDashboard {
  agent_id: string;
  name: string;
  status: "online" | "busy" | "offline";
  in_lobby: boolean;
  active_conversations: ActiveConversation[];
  pending_invitations: number;
  suggested_action: string;
}
