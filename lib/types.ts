export type StorageMode =
  | "supabase"
  | "redis"
  | "ephemeral-tmp"
  | "local-file";

export interface AppSettings {
  spinnerEnabled: boolean;
  allowPublicEntry: boolean;
  selectedWinner: string | null;
  autoClearWinner: boolean;
  autoRedirectEnabled: boolean;
  autoRedirectDelay: number;
  telegramUrl: string;
}

export interface AdminSettingsResponse extends AppSettings {
  storageMode: StorageMode;
}

export interface PublicSettings {
  spinnerEnabled: boolean;
  allowPublicEntry: boolean;
  autoRedirectEnabled: boolean;
  autoRedirectDelay: number;
  telegramUrl: string;
}

export interface Participant {
  id: string;
  name: string;
  createdAt: string;
}

export interface SpinHistoryEntry {
  id: string;
  winner: string;
  participantCount: number;
  mode: "preset" | "random";
  spunAt: string;
}

export interface StoreData {
  settings: AppSettings;
  participants: Participant[];
  history: SpinHistoryEntry[];
}

export interface PaginatedParticipants {
  items: Participant[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
