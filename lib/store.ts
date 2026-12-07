import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  buildWheelSlices,
  MAX_DIRECT_WHEEL_SLICES,
  SAMPLED_WHEEL_SLICES,
  secureRandomInt,
} from "./spin";
import type {
  AppSettings,
  PaginatedParticipants,
  Participant,
  PublicSettings,
  SpinHistoryEntry,
  StorageMode,
} from "./types";

const DATA_DIR =
  process.env.VERCEL === "1"
    ? "/tmp/nrtrader10-data"
    : path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "store.json");
const WINNER_CONTROL_PATH = path.join(DATA_DIR, "winner_control.json");

const REDIS_KEYS = {
  settings: "nrtrader10:settings",
  winnerControl: "nrtrader10:winner_control",
  participants: "nrtrader10:participants",
  history: "nrtrader10:history",
} as const;

interface WinnerControlData {
  selectedWinner: string | null;
  autoClearWinner: boolean;
}

const DEFAULT_WINNER_CONTROL: WinnerControlData = {
  selectedWinner: null,
  autoClearWinner: true,
};

const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  spinnerEnabled: true,
  allowPublicEntry: true,
  autoRedirectEnabled: false,
  autoRedirectDelay: 3,
  telegramUrl: "https://t.me/traderrapit1",
};

const DEFAULT_SETTINGS: AppSettings = {
  ...DEFAULT_PUBLIC_SETTINGS,
  ...DEFAULT_WINNER_CONTROL,
};

const SEED_NAMES = [
  "Rafiq Islam",
  "Tanvir Ahmed",
  "Mehedi Hasan",
  "Sajid Khan",
  "Nusrat Jahan",
  "Ariful Haque",
  "Shakib Chowdhury",
  "Farhan Rahman",
  "Tahmid Hossain",
  "Imran Mahmud",
  "Jubayer Alam",
  "Rashedul Karim",
];

function createSeedParticipants(): Participant[] {
  const now = Date.now();
  return SEED_NAMES.map((name, idx) => ({
    id: crypto.randomUUID(),
    name,
    createdAt: new Date(now - (SEED_NAMES.length - idx) * 60_000).toISOString(),
  }));
}

interface LocalPublicStore {
  settings: PublicSettings;
  participants: Participant[];
  history: SpinHistoryEntry[];
}

function createDefaultStoreData(): LocalPublicStore {
  return {
    settings: { ...DEFAULT_PUBLIC_SETTINGS },
    participants: createSeedParticipants(),
    history: [],
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();

function withLocalLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

function normalizeName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

function normalizeTelegramUrl(raw: string | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "https://t.me/traderrapit1";
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  if (trimmed.startsWith("t.me/")) {
    return `https://${trimmed}`;
  }
  if (trimmed.startsWith("@")) {
    return `https://t.me/${trimmed.slice(1)}`;
  }
  return "https://t.me/traderrapit1";
}

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

interface RedisConfig {
  url: string;
  token: string;
}

function getRedisConfig(): RedisConfig | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_KV_REST_API_URL ||
    process.env.REDIS_REST_API_URL ||
    ""
  ).trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_KV_REST_API_TOKEN ||
    process.env.REDIS_REST_API_TOKEN ||
    ""
  ).trim();
  if (!url || !token) return null;
  if (!url.startsWith("https://") && !url.startsWith("http://")) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

export function getStorageMode(): StorageMode {
  if (getSupabaseClient()) return "supabase";
  if (getRedisConfig()) return "redis";
  if (process.env.VERCEL === "1") return "ephemeral-tmp";
  return "local-file";
}

async function redisCommand<T = unknown>(
  config: RedisConfig,
  command: (string | number)[]
): Promise<T> {
  const res = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Redis REST error (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { result?: T; error?: string };
  if (data.error) {
    throw new Error(`Redis error: ${data.error}`);
  }
  return data.result as T;
}

async function redisGetJson<T>(
  config: RedisConfig,
  key: string
): Promise<T | null> {
  const raw = await redisCommand<string | null>(config, ["GET", key]);
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "string") {
    return JSON.parse(raw) as T;
  }
  return raw as unknown as T;
}

async function redisSetJson(
  config: RedisConfig,
  key: string,
  value: unknown
): Promise<void> {
  await redisCommand(config, ["SET", key, JSON.stringify(value)]);
}

async function redisReadPublicSettings(
  config: RedisConfig
): Promise<PublicSettings> {
  const stored = await redisGetJson<Partial<PublicSettings>>(
    config,
    REDIS_KEYS.settings
  );
  if (!stored) {
    await redisSetJson(config, REDIS_KEYS.settings, DEFAULT_PUBLIC_SETTINGS);
    return { ...DEFAULT_PUBLIC_SETTINGS };
  }
  return {
    ...DEFAULT_PUBLIC_SETTINGS,
    ...stored,
    telegramUrl: normalizeTelegramUrl(stored.telegramUrl),
  };
}

async function redisReadWinnerControl(
  config: RedisConfig
): Promise<WinnerControlData> {
  const stored = await redisGetJson<Partial<WinnerControlData>>(
    config,
    REDIS_KEYS.winnerControl
  );
  if (!stored) {
    await redisSetJson(config, REDIS_KEYS.winnerControl, DEFAULT_WINNER_CONTROL);
    return { ...DEFAULT_WINNER_CONTROL };
  }
  return {
    selectedWinner:
      typeof stored.selectedWinner === "string" && stored.selectedWinner.trim()
        ? stored.selectedWinner.trim()
        : null,
    autoClearWinner:
      typeof stored.autoClearWinner === "boolean"
        ? stored.autoClearWinner
        : true,
  };
}

async function redisReadParticipants(
  config: RedisConfig
): Promise<Participant[]> {
  const stored = await redisGetJson<Participant[]>(
    config,
    REDIS_KEYS.participants
  );
  if (stored === null) {
    const seeded = createSeedParticipants();
    await redisSetJson(config, REDIS_KEYS.participants, seeded);
    return seeded;
  }
  return Array.isArray(stored) ? stored : [];
}

async function redisReadHistory(
  config: RedisConfig
): Promise<SpinHistoryEntry[]> {
  const stored = await redisGetJson<SpinHistoryEntry[]>(
    config,
    REDIS_KEYS.history
  );
  return Array.isArray(stored) ? stored : [];
}

async function readLocalStore(): Promise<LocalPublicStore> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalPublicStore>;
    return {
      settings: {
        ...DEFAULT_PUBLIC_SETTINGS,
        ...(parsed.settings ?? {}),
        telegramUrl: normalizeTelegramUrl(parsed.settings?.telegramUrl),
      },
      participants: Array.isArray(parsed.participants)
        ? parsed.participants
        : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    const initial = createDefaultStoreData();
    await writeLocalStore(initial);
    return initial;
  }
}

async function writeLocalStore(data: LocalPublicStore): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpPath, STORE_PATH);
}

async function readWinnerControl(): Promise<WinnerControlData> {
  try {
    const raw = await fs.readFile(WINNER_CONTROL_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<WinnerControlData>;
    return {
      selectedWinner:
        typeof parsed.selectedWinner === "string" && parsed.selectedWinner.trim()
          ? parsed.selectedWinner.trim()
          : null,
      autoClearWinner:
        typeof parsed.autoClearWinner === "boolean"
          ? parsed.autoClearWinner
          : true,
    };
  } catch {
    await writeWinnerControl(DEFAULT_WINNER_CONTROL);
    return { ...DEFAULT_WINNER_CONTROL };
  }
}

async function writeWinnerControl(data: WinnerControlData): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpPath = `${WINNER_CONTROL_PATH}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpPath, WINNER_CONTROL_PATH);
}

export function toPublicSettings(settings: PublicSettings): PublicSettings {
  return {
    spinnerEnabled: settings.spinnerEnabled,
    allowPublicEntry: settings.allowPublicEntry,
    autoRedirectEnabled: settings.autoRedirectEnabled,
    autoRedirectDelay: settings.autoRedirectDelay,
    telegramUrl: normalizeTelegramUrl(settings.telegramUrl),
  };
}

export async function getSettings(): Promise<AppSettings> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("app_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase settings error: ${error.message}`);
    }

    if (!data) {
      await supabase.from("app_settings").upsert({
        id: 1,
        spinner_enabled: DEFAULT_SETTINGS.spinnerEnabled,
        allow_public_entry: DEFAULT_SETTINGS.allowPublicEntry,
        selected_winner: DEFAULT_SETTINGS.selectedWinner,
        auto_clear_winner: DEFAULT_SETTINGS.autoClearWinner,
        auto_redirect_enabled: DEFAULT_SETTINGS.autoRedirectEnabled,
        auto_redirect_delay: DEFAULT_SETTINGS.autoRedirectDelay,
        telegram_url: DEFAULT_SETTINGS.telegramUrl,
      });
      return { ...DEFAULT_SETTINGS };
    }

    return {
      spinnerEnabled: Boolean(data.spinner_enabled),
      allowPublicEntry: Boolean(data.allow_public_entry),
      selectedWinner: data.selected_winner ?? null,
      autoClearWinner: Boolean(data.auto_clear_winner),
      autoRedirectEnabled: Boolean(data.auto_redirect_enabled),
      autoRedirectDelay: Number(data.auto_redirect_delay) || 3,
      telegramUrl: normalizeTelegramUrl(data.telegram_url),
    };
  }

  const redis = getRedisConfig();
  if (redis) {
    const [pub, control] = await Promise.all([
      redisReadPublicSettings(redis),
      redisReadWinnerControl(redis),
    ]);
    return { ...pub, ...control };
  }

  return withLocalLock(async () => {
    const [store, control] = await Promise.all([
      readLocalStore(),
      readWinnerControl(),
    ]);
    return {
      ...store.settings,
      ...control,
    };
  });
}

export async function getPublicSettings(): Promise<PublicSettings> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("app_settings")
      .select(
        "spinner_enabled, allow_public_entry, auto_redirect_enabled, auto_redirect_delay, telegram_url"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase public settings error: ${error.message}`);
    }

    if (!data) {
      return { ...DEFAULT_PUBLIC_SETTINGS };
    }

    return {
      spinnerEnabled: Boolean(data.spinner_enabled),
      allowPublicEntry: Boolean(data.allow_public_entry),
      autoRedirectEnabled: Boolean(data.auto_redirect_enabled),
      autoRedirectDelay: Number(data.auto_redirect_delay) || 3,
      telegramUrl: normalizeTelegramUrl(data.telegram_url),
    };
  }

  const redis = getRedisConfig();
  if (redis) {
    return toPublicSettings(await redisReadPublicSettings(redis));
  }

  return withLocalLock(async () => {
    const store = await readLocalStore();
    return toPublicSettings(store.settings);
  });
}

export async function updateSettings(
  patch: Partial<AppSettings>
): Promise<AppSettings> {
  const cleanWinner =
    patch.selectedWinner === undefined
      ? undefined
      : patch.selectedWinner === null
      ? null
      : normalizeName(patch.selectedWinner) || null;

  const cleanDelay =
    patch.autoRedirectDelay === undefined
      ? undefined
      : Math.max(1, Math.min(60, Math.round(Number(patch.autoRedirectDelay) || 3)));

  const cleanTelegramUrl =
    patch.telegramUrl === undefined
      ? undefined
      : normalizeTelegramUrl(patch.telegramUrl);

  const supabase = getSupabaseClient();
  if (supabase) {
    const current = await getSettings();
    const next: AppSettings = {
      spinnerEnabled: patch.spinnerEnabled ?? current.spinnerEnabled,
      allowPublicEntry: patch.allowPublicEntry ?? current.allowPublicEntry,
      selectedWinner:
        cleanWinner !== undefined ? cleanWinner : current.selectedWinner,
      autoClearWinner: patch.autoClearWinner ?? current.autoClearWinner,
      autoRedirectEnabled:
        patch.autoRedirectEnabled ?? current.autoRedirectEnabled,
      autoRedirectDelay: cleanDelay ?? current.autoRedirectDelay,
      telegramUrl: cleanTelegramUrl ?? current.telegramUrl,
    };

    if (next.selectedWinner) {
      await addParticipantsBulk([next.selectedWinner]);
    }

    const { error } = await supabase.from("app_settings").upsert({
      id: 1,
      spinner_enabled: next.spinnerEnabled,
      allow_public_entry: next.allowPublicEntry,
      selected_winner: next.selectedWinner,
      auto_clear_winner: next.autoClearWinner,
      auto_redirect_enabled: next.autoRedirectEnabled,
      auto_redirect_delay: next.autoRedirectDelay,
      telegram_url: next.telegramUrl,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      throw new Error(`Supabase updateSettings error: ${error.message}`);
    }

    return next;
  }

  const redis = getRedisConfig();
  if (redis) {
    const [currentPublic, currentControl] = await Promise.all([
      redisReadPublicSettings(redis),
      redisReadWinnerControl(redis),
    ]);

    const nextPublic: PublicSettings = {
      spinnerEnabled: patch.spinnerEnabled ?? currentPublic.spinnerEnabled,
      allowPublicEntry:
        patch.allowPublicEntry ?? currentPublic.allowPublicEntry,
      autoRedirectEnabled:
        patch.autoRedirectEnabled ?? currentPublic.autoRedirectEnabled,
      autoRedirectDelay: cleanDelay ?? currentPublic.autoRedirectDelay,
      telegramUrl: cleanTelegramUrl ?? currentPublic.telegramUrl,
    };

    const nextControl: WinnerControlData = {
      selectedWinner:
        cleanWinner !== undefined ? cleanWinner : currentControl.selectedWinner,
      autoClearWinner:
        patch.autoClearWinner ?? currentControl.autoClearWinner,
    };

    const tasks: Promise<unknown>[] = [
      redisSetJson(redis, REDIS_KEYS.settings, nextPublic),
      redisSetJson(redis, REDIS_KEYS.winnerControl, nextControl),
    ];

    if (nextControl.selectedWinner) {
      tasks.push(addParticipantsBulk([nextControl.selectedWinner]));
    }

    await Promise.all(tasks);
    return { ...nextPublic, ...nextControl };
  }

  return withLocalLock(async () => {
    const [store, control] = await Promise.all([
      readLocalStore(),
      readWinnerControl(),
    ]);
    const nextPublic: PublicSettings = {
      spinnerEnabled: patch.spinnerEnabled ?? store.settings.spinnerEnabled,
      allowPublicEntry:
        patch.allowPublicEntry ?? store.settings.allowPublicEntry,
      autoRedirectEnabled:
        patch.autoRedirectEnabled ?? store.settings.autoRedirectEnabled,
      autoRedirectDelay: cleanDelay ?? store.settings.autoRedirectDelay,
      telegramUrl: cleanTelegramUrl ?? store.settings.telegramUrl,
    };
    const nextControl: WinnerControlData = {
      selectedWinner:
        cleanWinner !== undefined ? cleanWinner : control.selectedWinner,
      autoClearWinner: patch.autoClearWinner ?? control.autoClearWinner,
    };

    if (nextControl.selectedWinner) {
      const winnerLower = nextControl.selectedWinner.toLowerCase();
      const exists = store.participants.some(
        (p) => p.name.toLowerCase() === winnerLower
      );
      if (!exists) {
        store.participants.unshift({
          id: crypto.randomUUID(),
          name: nextControl.selectedWinner,
          createdAt: new Date().toISOString(),
        });
      }
    }

    store.settings = nextPublic;
    await Promise.all([
      writeLocalStore(store),
      writeWinnerControl(nextControl),
    ]);
    return {
      ...nextPublic,
      ...nextControl,
    };
  });
}

export async function getPublicWheelData(): Promise<{
  sliceNames: string[];
  totalParticipants: number;
}> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { count, error: countErr } = await supabase
      .from("participants")
      .select("id", { count: "exact", head: true });

    if (countErr) {
      throw new Error(`Supabase participant count error: ${countErr.message}`);
    }

    const total = count ?? 0;
    if (total === 0) {
      return { sliceNames: [], totalParticipants: 0 };
    }

    const fetchLimit =
      total <= MAX_DIRECT_WHEEL_SLICES
        ? MAX_DIRECT_WHEEL_SLICES
        : SAMPLED_WHEEL_SLICES;

    const maxOffset = Math.max(0, total - fetchLimit);
    const offset = maxOffset > 0 ? secureRandomInt(maxOffset + 1) : 0;

    const { data, error } = await supabase
      .from("participants")
      .select("name")
      .order("created_at", { ascending: false })
      .range(offset, offset + fetchLimit - 1);

    if (error) {
      throw new Error(`Supabase wheel fetch error: ${error.message}`);
    }

    const names = (data ?? []).map((row) => String(row.name));
    const { sliceNames } = buildWheelSlices(names);
    return { sliceNames, totalParticipants: total };
  }

  const redis = getRedisConfig();
  if (redis) {
    const participants = await redisReadParticipants(redis);
    const names = participants.map((p) => p.name);
    const { sliceNames } = buildWheelSlices(names);
    return { sliceNames, totalParticipants: names.length };
  }

  return withLocalLock(async () => {
    const store = await readLocalStore();
    const names = store.participants.map((p) => p.name);
    const { sliceNames } = buildWheelSlices(names);
    return { sliceNames, totalParticipants: names.length };
  });
}

export async function addParticipant(
  rawName: string
): Promise<
  | { ok: true; participant: Participant; totalParticipants: number }
  | { ok: false; error: string }
> {
  const name = normalizeName(rawName);
  if (!name) {
    return { ok: false, error: "নাম লিখুন।" };
  }
  if (name.length > 60) {
    return { ok: false, error: "নাম সর্বোচ্চ ৬০ অক্ষরের মধ্যে হতে হবে।" };
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const nameLower = name.toLowerCase();
    const { data: existing } = await supabase
      .from("participants")
      .select("id")
      .eq("name_lower", nameLower)
      .maybeSingle();

    if (existing) {
      return { ok: false, error: "এই নামটি ইতোমধ্যে তালিকায় রয়েছে।" };
    }

    const createdAt = new Date().toISOString();
    const { data, error } = await supabase
      .from("participants")
      .insert({ name, name_lower: nameLower, created_at: createdAt })
      .select("id, name, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return { ok: false, error: "এই নামটি ইতোমধ্যে তালিকায় রয়েছে।" };
      }
      throw new Error(`Supabase addParticipant error: ${error.message}`);
    }

    const { count } = await supabase
      .from("participants")
      .select("id", { count: "exact", head: true });

    return {
      ok: true,
      participant: {
        id: String(data.id),
        name: String(data.name),
        createdAt: String(data.created_at),
      },
      totalParticipants: count ?? 1,
    };
  }

  const redis = getRedisConfig();
  if (redis) {
    const participants = await redisReadParticipants(redis);
    const nameLower = name.toLowerCase();
    if (participants.some((p) => p.name.toLowerCase() === nameLower)) {
      return { ok: false, error: "এই নামটি ইতোমধ্যে তালিকায় রয়েছে।" };
    }

    const participant: Participant = {
      id: crypto.randomUUID(),
      name,
      createdAt: new Date().toISOString(),
    };
    const next = [participant, ...participants];
    await redisSetJson(redis, REDIS_KEYS.participants, next);

    return {
      ok: true,
      participant,
      totalParticipants: next.length,
    };
  }

  return withLocalLock(async () => {
    const store = await readLocalStore();
    const nameLower = name.toLowerCase();
    const exists = store.participants.some(
      (p) => p.name.toLowerCase() === nameLower
    );
    if (exists) {
      return { ok: false, error: "এই নামটি ইতোমধ্যে তালিকায় রয়েছে।" };
    }

    const participant: Participant = {
      id: crypto.randomUUID(),
      name,
      createdAt: new Date().toISOString(),
    };
    store.participants.unshift(participant);
    await writeLocalStore(store);

    return {
      ok: true,
      participant,
      totalParticipants: store.participants.length,
    };
  });
}

export async function addParticipantsBulk(
  rawNames: string[]
): Promise<{ added: number; skipped: number; totalParticipants: number }> {
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const raw of rawNames) {
    const name = normalizeName(raw);
    if (!name || name.length > 60) continue;
    const lower = name.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    cleaned.push(name);
  }

  if (cleaned.length === 0) {
    const page = await getParticipantsPage(1, 1, "");
    return { added: 0, skipped: rawNames.length, totalParticipants: page.total };
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const { count: beforeCount } = await supabase
      .from("participants")
      .select("id", { count: "exact", head: true });

    const CHUNK = 1000;
    const baseTime = Date.now();

    for (let i = 0; i < cleaned.length; i += CHUNK) {
      const slice = cleaned.slice(i, i + CHUNK).map((name, idx) => ({
        name,
        name_lower: name.toLowerCase(),
        created_at: new Date(baseTime - (i + idx)).toISOString(),
      }));

      const { error } = await supabase
        .from("participants")
        .upsert(slice, { onConflict: "name_lower", ignoreDuplicates: true });

      if (error) {
        throw new Error(`Supabase bulk upsert error: ${error.message}`);
      }
    }

    const { count: afterCount } = await supabase
      .from("participants")
      .select("id", { count: "exact", head: true });

    const before = beforeCount ?? 0;
    const after = afterCount ?? before;
    const added = Math.max(0, after - before);
    return {
      added,
      skipped: Math.max(0, rawNames.length - added),
      totalParticipants: after,
    };
  }

  const redis = getRedisConfig();
  if (redis) {
    const participants = await redisReadParticipants(redis);
    const existingSet = new Set(participants.map((p) => p.name.toLowerCase()));
    const toInsert: Participant[] = [];
    const now = Date.now();

    for (let i = 0; i < cleaned.length; i++) {
      const name = cleaned[i];
      const lower = name.toLowerCase();
      if (existingSet.has(lower)) continue;
      existingSet.add(lower);
      toInsert.push({
        id: crypto.randomUUID(),
        name,
        createdAt: new Date(now - i).toISOString(),
      });
    }

    const next = [...toInsert, ...participants];
    await redisSetJson(redis, REDIS_KEYS.participants, next);

    return {
      added: toInsert.length,
      skipped: Math.max(0, rawNames.length - toInsert.length),
      totalParticipants: next.length,
    };
  }

  return withLocalLock(async () => {
    const store = await readLocalStore();
    const existingSet = new Set(
      store.participants.map((p) => p.name.toLowerCase())
    );
    const toInsert: Participant[] = [];
    const now = Date.now();

    for (let i = 0; i < cleaned.length; i++) {
      const name = cleaned[i];
      const lower = name.toLowerCase();
      if (existingSet.has(lower)) continue;
      existingSet.add(lower);
      toInsert.push({
        id: crypto.randomUUID(),
        name,
        createdAt: new Date(now - i).toISOString(),
      });
    }

    store.participants = [...toInsert, ...store.participants];
    await writeLocalStore(store);

    return {
      added: toInsert.length,
      skipped: Math.max(0, rawNames.length - toInsert.length),
      totalParticipants: store.participants.length,
    };
  });
}

function paginateInMemory(
  participants: Participant[],
  safePage: number,
  safeSize: number,
  q: string
): PaginatedParticipants {
  const qLower = q.toLowerCase();
  const filtered = qLower
    ? participants.filter((p) => p.name.toLowerCase().includes(qLower))
    : participants;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const boundedPage = Math.min(safePage, totalPages);
  const start = (boundedPage - 1) * safeSize;
  const items = filtered.slice(start, start + safeSize);

  return {
    items,
    total,
    page: boundedPage,
    pageSize: safeSize,
    totalPages,
  };
}

export async function getParticipantsPage(
  page = 1,
  pageSize = 50,
  search = ""
): Promise<PaginatedParticipants> {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.max(1, Math.min(200, Math.floor(pageSize)));
  const q = normalizeName(search);

  const supabase = getSupabaseClient();
  if (supabase) {
    const from = (safePage - 1) * safeSize;
    const to = from + safeSize - 1;

    let query = supabase
      .from("participants")
      .select("id, name, created_at", { count: "exact" })
      .order("created_at", { ascending: false });

    if (q) {
      query = query.ilike("name", `%${q}%`);
    }

    const { data, count, error } = await query.range(from, to);
    if (error) {
      throw new Error(`Supabase participants query error: ${error.message}`);
    }

    const total = count ?? 0;
    return {
      items: (data ?? []).map((row) => ({
        id: String(row.id),
        name: String(row.name),
        createdAt: String(row.created_at),
      })),
      total,
      page: safePage,
      pageSize: safeSize,
      totalPages: Math.max(1, Math.ceil(total / safeSize)),
    };
  }

  const redis = getRedisConfig();
  if (redis) {
    const participants = await redisReadParticipants(redis);
    return paginateInMemory(participants, safePage, safeSize, q);
  }

  return withLocalLock(async () => {
    const store = await readLocalStore();
    return paginateInMemory(store.participants, safePage, safeSize, q);
  });
}

export async function deleteParticipant(id: string): Promise<number> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase.from("participants").delete().eq("id", id);
    if (error) {
      throw new Error(`Supabase deleteParticipant error: ${error.message}`);
    }
    const { count } = await supabase
      .from("participants")
      .select("id", { count: "exact", head: true });
    return count ?? 0;
  }

  const redis = getRedisConfig();
  if (redis) {
    const participants = await redisReadParticipants(redis);
    const next = participants.filter((p) => p.id !== id);
    await redisSetJson(redis, REDIS_KEYS.participants, next);
    return next.length;
  }

  return withLocalLock(async () => {
    const store = await readLocalStore();
    store.participants = store.participants.filter((p) => p.id !== id);
    await writeLocalStore(store);
    return store.participants.length;
  });
}

export async function clearAllParticipants(): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase
      .from("participants")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) {
      throw new Error(`Supabase clearAllParticipants error: ${error.message}`);
    }
    return;
  }

  const redis = getRedisConfig();
  if (redis) {
    await redisSetJson(redis, REDIS_KEYS.participants, []);
    return;
  }

  return withLocalLock(async () => {
    const store = await readLocalStore();
    store.participants = [];
    await writeLocalStore(store);
  });
}

export async function getSpinHistory(limit = 50): Promise<SpinHistoryEntry[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("spin_history")
      .select("id, winner, participant_count, mode, spun_at")
      .order("spun_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(`Supabase spin_history error: ${error.message}`);
    }

    return (data ?? []).map((row) => ({
      id: String(row.id),
      winner: String(row.winner),
      participantCount: Number(row.participant_count) || 0,
      mode: row.mode === "preset" ? "preset" : "random",
      spunAt: String(row.spun_at),
    }));
  }

  const redis = getRedisConfig();
  if (redis) {
    const history = await redisReadHistory(redis);
    return history.slice(0, limit);
  }

  return withLocalLock(async () => {
    const store = await readLocalStore();
    return store.history.slice(0, limit);
  });
}

export async function clearSpinHistory(): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase
      .from("spin_history")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) {
      throw new Error(`Supabase clearSpinHistory error: ${error.message}`);
    }
    return;
  }

  const redis = getRedisConfig();
  if (redis) {
    await redisSetJson(redis, REDIS_KEYS.history, []);
    return;
  }

  return withLocalLock(async () => {
    const store = await readLocalStore();
    store.history = [];
    await writeLocalStore(store);
  });
}

/**
 * Resolves a spin on the server.
 * Never leaks whether a winner was admin-selected or random to public callers.
 */
export async function resolveSpin(): Promise<{
  winner: string;
  sliceNames: string[];
  targetIndex: number;
  totalParticipants: number;
}> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const settings = await getSettings();
    const { count, error: countErr } = await supabase
      .from("participants")
      .select("id", { count: "exact", head: true });

    if (countErr) {
      throw new Error(`Supabase count error: ${countErr.message}`);
    }

    const totalParticipants = count ?? 0;
    const presetWinner = settings.selectedWinner
      ? normalizeName(settings.selectedWinner)
      : null;

    if (totalParticipants === 0 && !presetWinner) {
      throw new Error("NO_PARTICIPANTS");
    }

    let winner = presetWinner;
    let poolNames: string[] = [];

    if (totalParticipants <= MAX_DIRECT_WHEEL_SLICES) {
      const { data, error } = await supabase
        .from("participants")
        .select("name")
        .order("created_at", { ascending: false })
        .limit(MAX_DIRECT_WHEEL_SLICES);

      if (error) throw new Error(error.message);
      poolNames = (data ?? []).map((r) => String(r.name));
      if (!winner && poolNames.length > 0) {
        winner = poolNames[secureRandomInt(poolNames.length)];
      }
    } else {
      if (!winner) {
        const randOffset = secureRandomInt(totalParticipants);
        const { data: winnerRow, error: wErr } = await supabase
          .from("participants")
          .select("name")
          .range(randOffset, randOffset)
          .single();
        if (wErr) throw new Error(wErr.message);
        winner = String(winnerRow.name);
      }

      const windowSize = 250;
      const maxOffset = Math.max(0, totalParticipants - windowSize);
      const offset = maxOffset > 0 ? secureRandomInt(maxOffset + 1) : 0;
      const { data: sampleRows, error: sErr } = await supabase
        .from("participants")
        .select("name")
        .range(offset, offset + windowSize - 1);
      if (sErr) throw new Error(sErr.message);
      poolNames = (sampleRows ?? []).map((r) => String(r.name));
    }

    if (!winner) {
      throw new Error("NO_PARTICIPANTS");
    }

    const { sliceNames, targetIndex } = buildWheelSlices(poolNames, winner);

    await supabase.from("spin_history").insert({
      winner,
      participant_count: Math.max(totalParticipants, sliceNames.length),
      mode: presetWinner ? "preset" : "random",
      spun_at: new Date().toISOString(),
    });

    if (presetWinner && settings.autoClearWinner) {
      await supabase
        .from("app_settings")
        .update({ selected_winner: null, updated_at: new Date().toISOString() })
        .eq("id", 1);
    }

    return {
      winner,
      sliceNames,
      targetIndex,
      totalParticipants: Math.max(totalParticipants, sliceNames.length),
    };
  }

  const redis = getRedisConfig();
  if (redis) {
    const [participants, control, history] = await Promise.all([
      redisReadParticipants(redis),
      redisReadWinnerControl(redis),
      redisReadHistory(redis),
    ]);

    const presetWinner = control.selectedWinner
      ? normalizeName(control.selectedWinner)
      : null;

    if (participants.length === 0 && !presetWinner) {
      throw new Error("NO_PARTICIPANTS");
    }

    const allNames = participants.map((p) => p.name);
    const chosenWinner =
      presetWinner ?? allNames[secureRandomInt(allNames.length)];

    const { sliceNames, targetIndex } = buildWheelSlices(allNames, chosenWinner);

    const spinEntry: SpinHistoryEntry = {
      id: crypto.randomUUID(),
      winner: chosenWinner,
      participantCount: Math.max(allNames.length, sliceNames.length),
      mode: presetWinner ? "preset" : "random",
      spunAt: new Date().toISOString(),
    };

    const nextHistory: SpinHistoryEntry[] = [spinEntry, ...history].slice(
      0,
      200
    );

    const tasks: Promise<unknown>[] = [
      redisSetJson(redis, REDIS_KEYS.history, nextHistory),
    ];

    if (presetWinner && control.autoClearWinner) {
      tasks.push(
        redisSetJson(redis, REDIS_KEYS.winnerControl, {
          ...control,
          selectedWinner: null,
        })
      );
    }

    await Promise.all(tasks);

    return {
      winner: chosenWinner,
      sliceNames,
      targetIndex,
      totalParticipants: Math.max(allNames.length, sliceNames.length),
    };
  }

  return withLocalLock(async () => {
    const [store, control] = await Promise.all([
      readLocalStore(),
      readWinnerControl(),
    ]);
    const presetWinner = control.selectedWinner
      ? normalizeName(control.selectedWinner)
      : null;

    if (store.participants.length === 0 && !presetWinner) {
      throw new Error("NO_PARTICIPANTS");
    }

    const allNames = store.participants.map((p) => p.name);
    const chosenWinner =
      presetWinner ?? allNames[secureRandomInt(allNames.length)];

    const { sliceNames, targetIndex } = buildWheelSlices(allNames, chosenWinner);

    store.history.unshift({
      id: crypto.randomUUID(),
      winner: chosenWinner,
      participantCount: Math.max(allNames.length, sliceNames.length),
      mode: presetWinner ? "preset" : "random",
      spunAt: new Date().toISOString(),
    });
    if (store.history.length > 200) {
      store.history = store.history.slice(0, 200);
    }

    await writeLocalStore(store);

    if (presetWinner && control.autoClearWinner) {
      await writeWinnerControl({
        ...control,
        selectedWinner: null,
      });
    }

    return {
      winner: chosenWinner,
      sliceNames,
      targetIndex,
      totalParticipants: Math.max(allNames.length, sliceNames.length),
    };
  });
}
