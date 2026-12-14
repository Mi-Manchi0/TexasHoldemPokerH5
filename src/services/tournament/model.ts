export type TournamentMode = string;
export type AnteType = "none" | "bb" | "all";

export const MODE_SNG = "SNG";
export const MODE_MTT = "MTT";
export const MODE_HUNTER = "猎人赛";
export const CARD_RANKS = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"] as const;
export type CardRank = (typeof CARD_RANKS)[number];
export type CardSuit = "spades" | "hearts" | "diamonds" | "clubs";
export type LuckyCard = { rank: CardRank; suit: CardSuit };

export const CARD_SUITS: Array<{ value: CardSuit; label: string; glyph: string; red: boolean }> = [
  { value: "spades", label: "黑桃", glyph: "♠", red: false },
  { value: "hearts", label: "红桃", glyph: "♥", red: true },
  { value: "diamonds", label: "方块", glyph: "♦", red: true },
  { value: "clubs", label: "梅花", glyph: "♣", red: false },
];

export function suitGlyph(suit: CardSuit): string {
  return CARD_SUITS.find((item) => item.value === suit)?.glyph || "♠";
}

export function suitIsRed(suit: CardSuit): boolean {
  return suit === "hearts" || suit === "diamonds";
}

export type LevelEntry = {
  kind: "level";
  level: number;
  sb: number;
  bb: number;
  ante: number;
  anteType: AnteType;
  durationSec: number;
  /** Bounty awarded for this level in bounty-hunter formats. */
  bounty?: number;
  label?: string;
};

export type BreakEntry = {
  kind: "break";
  durationSec: number;
  label?: string;
  colorUp?: boolean;
  addon?: boolean;
};

export type ScheduleEntry = LevelEntry | BreakEntry;

export type PayoutRule =
  | { kind: "percent"; percents: number[]; roundTo: number }
  | { kind: "amounts"; amounts: number[] }
  | { kind: "preset"; paidPercent: number; roundTo: number };

export type RosterMember = {
  id: string;
  name: string;
  avatarUrl?: string;
};

/** Manually recorded top-three finisher, shown on the final ranking popup. */
export type Finisher = {
  place: number;
  /** Participant roster member id; when present the display uses the latest member name/avatar. */
  memberId?: string;
  name: string;
  avatarUrl?: string;
};

export type TournamentConfig = {
  schemaVersion: 1;
  id: string;
  name: string;
  subtitle: string;
  mode: TournamentMode;
  currency: string;
  prizePerEntry: number;
  feePerEntry: number;
  startingStack: number;
  addonStack: number;
  addonPrice: number;
  entriesMode: "roster" | "manual";
  entries: number;
  rebuys: number;
  addons: number;
  playersRemaining: number;
  guaranteedPrize: number;
  payout: PayoutRule;
  lateRegThroughLevel: number;
  reEntryThroughLevel: number;
  schedule: ScheduleEntry[];
  autoAdvance: boolean;
  roster: RosterMember[];
  finishers: Finisher[];
  announcements: string[];
  updatedAt: number;
};

export type TournamentPrefs = {
  soundEnabled: boolean;
  volume: number;
  voice: boolean;
  voiceURI: string;
  voiceRate: number;
  voicePitch: number;
  voiceVolume: number;
  theme: "felt" | "ink";
  keepAwake: boolean;
  showPayouts: boolean;
  /** Today's lucky hole cards shown on the display. Empty when not drawn yet. */
  luckyHand: LuckyCard[];
};

export type TournamentTemplate = {
  id: string;
  name: string;
  mode: TournamentMode;
  description: string;
  build: () => TournamentConfig;
};

const DEFAULT_PAYOUT: Extract<PayoutRule, { kind: "percent" }> = {
  kind: "percent",
  percents: [40, 25, 15, 12, 8],
  roundTo: 100,
};

let idSeed = 0;

export function createId(prefix = "t"): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${random}-${(idSeed++).toString(36)}`;
}

export function createLevel(
  level: number,
  sb: number,
  bb: number,
  ante = 0,
  durationSec = 1200,
  anteType: AnteType = ante > 0 ? "bb" : "none",
  label = "",
  bounty = 0,
): LevelEntry {
  return {
    kind: "level",
    level,
    sb,
    bb,
    ante,
    anteType,
    durationSec,
    ...(bounty > 0 ? { bounty: Math.round(bounty) } : {}),
    ...(label ? { label } : {}),
  };
}

export function createBreak(
  durationSec = 900,
  label = "休息",
  extra: Pick<BreakEntry, "colorUp" | "addon"> = {},
): BreakEntry {
  return { kind: "break", durationSec, label, ...extra };
}

function sngSchedule(): ScheduleEntry[] {
  const levels: Array<[number, number, number, number]> = [
    [100, 200, 0, 600],
    [200, 400, 0, 600],
    [300, 600, 0, 600],
    [400, 800, 800, 600],
    [600, 1200, 1200, 600],
    [800, 1600, 1600, 600],
    [1000, 2000, 2000, 600],
    [1500, 3000, 3000, 600],
    [2000, 4000, 4000, 600],
    [3000, 6000, 6000, 600],
  ];
  return levels.map(([sb, bb, ante], index) =>
    createLevel(index + 1, sb, bb, ante, 600, ante ? "bb" : "none"),
  );
}

function mttSchedule(): ScheduleEntry[] {
  const levels: Array<[number, number, number]> = [
    [100, 200, 0],
    [200, 400, 0],
    [300, 600, 600],
    [400, 800, 800],
    [500, 1000, 1000],
    [600, 1200, 1200],
    [800, 1600, 1600],
    [1000, 2000, 2000],
    [1500, 3000, 3000],
    [2000, 4000, 4000],
    [3000, 6000, 6000],
    [4000, 8000, 8000],
    [5000, 10000, 10000],
    [6000, 12000, 12000],
    [8000, 16000, 16000],
    [10000, 20000, 20000],
    [15000, 30000, 30000],
    [20000, 40000, 40000],
  ];
  const schedule: ScheduleEntry[] = [];
  levels.forEach(([sb, bb, ante], index) => {
    const level = index + 1;
    schedule.push(
      createLevel(level, sb, bb, ante, 1200, ante ? "bb" : "none", level === 6 ? "报名/重购截止" : ""),
    );
    if (level === 4) schedule.push(createBreak(900, "休息"));
    if (level === 8) schedule.push(createBreak(900, "休息 · 增购开放", { addon: true }));
    if (level === 12) schedule.push(createBreak(900, "休息 · 换色", { colorUp: true }));
  });
  return schedule;
}

export function createSngConfig(): TournamentConfig {
  return {
    schemaVersion: 1,
    id: createId("sng"),
    name: "SNG 标准赛",
    subtitle: "9 人单桌 · 10 分钟一级",
    mode: "SNG",
    currency: "CNY",
    prizePerEntry: 300,
    feePerEntry: 30,
    startingStack: 15000,
    addonStack: 15000,
    addonPrice: 300,
    entriesMode: "manual",
    entries: 9,
    rebuys: 0,
    addons: 0,
    playersRemaining: 9,
    guaranteedPrize: 0,
    payout: { kind: "percent", percents: [50, 30, 20], roundTo: 100 },
    lateRegThroughLevel: 4,
    reEntryThroughLevel: 4,
    schedule: sngSchedule(),
    autoAdvance: true,
    roster: [],
    finishers: [],
    announcements: ["请保管好个人筹码", "涨盲前 1 分钟提示"],
    updatedAt: Date.now(),
  };
}

export function createMttConfig(): TournamentConfig {
  return {
    schemaVersion: 1,
    id: createId("mtt"),
    name: "MTT 日常赛",
    subtitle: "30,000 起始 · 20 分钟一级",
    mode: "MTT",
    currency: "CNY",
    prizePerEntry: 500,
    feePerEntry: 50,
    startingStack: 30000,
    addonStack: 30000,
    addonPrice: 500,
    entriesMode: "manual",
    entries: 40,
    rebuys: 4,
    addons: 6,
    playersRemaining: 36,
    guaranteedPrize: 20000,
    payout: { ...DEFAULT_PAYOUT, percents: [...DEFAULT_PAYOUT.percents] },
    lateRegThroughLevel: 6,
    reEntryThroughLevel: 6,
    schedule: mttSchedule(),
    autoAdvance: true,
    roster: [],
    finishers: [],
    announcements: ["请保管好个人筹码", "第 8 级后休息 15 分钟", "第二次休息开放增购"],
    updatedAt: Date.now(),
  };
}

export function createHunterConfig(): TournamentConfig {
  // Default bounty-hunter structure from the venue memo.
  const levels: Array<[number, number, number]> = [
    [100, 200, 15000],
    [200, 400, 15000],
    [300, 600, 15000],
    [500, 1000, 25000],
    [700, 1400, 35000],
    [1000, 2000, 50000],
    [1500, 3000, 75000],
    [2000, 4000, 100000],
    [3000, 6000, 150000],
    [5000, 10000, 200000],
    [10000, 20000, 0],
    [20000, 40000, 0],
  ];
  return {
    schemaVersion: 1,
    id: createId("hunter"),
    name: "猎人赛",
    subtitle: "开局抽幸运手牌 · 暴击池每级结算",
    mode: MODE_HUNTER,
    currency: "CNY",
    prizePerEntry: 500,
    feePerEntry: 50,
    startingStack: 30000,
    addonStack: 30000,
    addonPrice: 500,
    entriesMode: "manual",
    entries: 40,
    rebuys: 4,
    addons: 0,
    playersRemaining: 36,
    guaranteedPrize: 20000,
    payout: { ...DEFAULT_PAYOUT, percents: [...DEFAULT_PAYOUT.percents] },
    lateRegThroughLevel: 6,
    reEntryThroughLevel: 10,
    schedule: levels.map(([sb, bb, bounty], index) =>
      createLevel(
        index + 1,
        sb,
        bb,
        0,
        1200,
        "none",
        index === 10 ? "停止复活" : "",
        bounty,
      ),
    ),
    autoAdvance: true,
    roster: [],
    finishers: [],
    announcements: [
      "开局抽幸运手牌！",
      "暴击池：10分 1w · 红色方块 5w · 白色方块 10w",
      "每一级别结束结算暴击池",
    ],
    updatedAt: Date.now(),
  };
}

export function createDeepMttConfig(): TournamentConfig {
  const config = createMttConfig();
  config.id = createId("mtt-deep");
  config.name = "MTT 深筹周末赛";
  config.subtitle = "50,000 起始 · 30 分钟一级";
  config.startingStack = 50000;
  config.prizePerEntry = 800;
  config.feePerEntry = 80;
  config.entries = 80;
  config.rebuys = 8;
  config.addons = 12;
  config.playersRemaining = 72;
  config.guaranteedPrize = 50000;
  config.schedule = mttSchedule().map((entry) =>
    entry.kind === "level" ? { ...entry, durationSec: 1800 } : entry.kind === "break" ? { ...entry, durationSec: 1200 } : entry,
  );
  return config;
}

export function createTurboMttConfig(): TournamentConfig {
  const config = createMttConfig();
  config.id = createId("mtt-turbo");
  config.name = "MTT 快速赛";
  config.subtitle = "20,000 起始 · 10 分钟一级";
  config.startingStack = 20000;
  config.prizePerEntry = 300;
  config.feePerEntry = 30;
  config.entries = 30;
  config.rebuys = 6;
  config.addons = 0;
  config.playersRemaining = 30;
  config.guaranteedPrize = 10000;
  config.schedule = mttSchedule().map((entry) =>
    entry.kind === "level" ? { ...entry, durationSec: 600 } : entry.kind === "break" ? { ...entry, durationSec: 600 } : entry,
  );
  return config;
}

export function createSngTurboConfig(): TournamentConfig {
  const config = createSngConfig();
  config.id = createId("sng-turbo");
  config.name = "SNG 快速赛";
  config.subtitle = "9 人单桌 · 5 分钟一级";
  config.schedule = sngSchedule().map((entry) =>
    entry.kind === "level" ? { ...entry, durationSec: 300 } : entry,
  );
  config.announcements = ["快速结构，注意盲注压力"];
  return config;
}

export const TOURNAMENT_TEMPLATES: TournamentTemplate[] = [
  { id: "hunter-default", name: "猎人赛 · 标准结构", mode: MODE_HUNTER, description: "12 级猎人赛结构，每级赏金与暴击池", build: createHunterConfig },
  { id: "mtt-daily", name: "MTT 日常赛", mode: MODE_MTT, description: "30,000 起始，20 分钟一级，12.5% 进钱圈", build: createMttConfig },
  { id: "mtt-deep", name: "MTT 深筹赛", mode: MODE_MTT, description: "50,000 起始，30 分钟一级，适合周末赛事", build: createDeepMttConfig },
  { id: "mtt-turbo", name: "MTT 快速赛", mode: MODE_MTT, description: "20,000 起始，10 分钟一级", build: createTurboMttConfig },
  { id: "sng-standard", name: "SNG 标准赛", mode: MODE_SNG, description: "15,000 起始，10 分钟一级，50/30/20", build: createSngConfig },
  { id: "sng-turbo", name: "SNG 快速赛", mode: MODE_SNG, description: "15,000 起始，5 分钟一级", build: createSngTurboConfig },
];

export const DEFAULT_PREFS: TournamentPrefs = {
  soundEnabled: true,
  volume: 60,
  voice: true,
  voiceURI: "",
  voiceRate: 0.95,
  voicePitch: 1,
  voiceVolume: 85,
  theme: "felt",
  keepAwake: true,
  showPayouts: true,
  luckyHand: [],
};

export function isLevel(entry: ScheduleEntry): entry is LevelEntry {
  return entry.kind === "level";
}

export function isBreak(entry: ScheduleEntry): entry is BreakEntry {
  return entry.kind === "break";
}

export function entryDurationMs(entry: ScheduleEntry): number {
  return Math.max(1, Math.round(entry.durationSec)) * 1000;
}

export function scheduleDurationSec(schedule: ScheduleEntry[]): number {
  return schedule.reduce((total, entry) => total + Math.max(1, entry.durationSec), 0);
}

export function playLevelCount(schedule: ScheduleEntry[]): number {
  return schedule.filter(isLevel).length;
}

export function levelNumberAt(schedule: ScheduleEntry[], index: number): number {
  return schedule.slice(0, Math.max(0, Math.min(index, schedule.length - 1)) + 1).filter(isLevel).length;
}

export function findLevelIndex(schedule: ScheduleEntry[], level: number): number {
  return schedule.findIndex((entry) => isLevel(entry) && entry.level === level);
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

type RawScheduleEntry = {
  kind?: unknown;
  durationSec?: unknown;
  label?: unknown;
  colorUp?: unknown;
  addon?: unknown;
  sb?: unknown;
  bb?: unknown;
  ante?: unknown;
  anteType?: unknown;
  bounty?: unknown;
};

export function normalizeSchedule(input: unknown): ScheduleEntry[] {
  const raw = Array.isArray(input) ? input : [];
  const normalized: ScheduleEntry[] = [];
  let level = 0;
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const entry = item as RawScheduleEntry;
    const durationSec = Math.round(clampNumber(entry.durationSec, 1, 7200, 1200));
    if (entry.kind === "break") {
      normalized.push({
        kind: "break",
        durationSec,
        label: String(entry.label ?? "休息").slice(0, 24),
        ...(entry.colorUp ? { colorUp: true } : {}),
        ...(entry.addon ? { addon: true } : {}),
      });
      continue;
    }
    level += 1;
    const sb = Math.round(clampNumber(entry.sb, 1, 100_000_000, 100));
    const rawBb = Number(entry.bb);
    const bb = Math.round(Number.isFinite(rawBb) && rawBb > 0
      ? clampNumber(rawBb, sb, 200_000_000, sb * 2)
      : sb * 2);
    const ante = Math.round(clampNumber(entry.ante, 0, 200_000_000, 0));
    const bounty = Math.round(clampNumber(entry.bounty, 0, 1_000_000_000, 0));
    const anteType: AnteType = entry.anteType === "all" ? "all" : entry.anteType === "bb" ? "bb" : ante > 0 ? "bb" : "none";
    normalized.push({
      kind: "level",
      level,
      sb,
      bb,
      ante: anteType === "none" ? 0 : ante,
      anteType: anteType === "none" ? "none" : anteType,
      durationSec,
      ...(bounty > 0 ? { bounty } : {}),
      label: String(entry.label ?? "").slice(0, 24),
    });
  }
  if (!normalized.some(isLevel)) return sngSchedule();
  if (normalized[0] && isBreak(normalized[0])) {
    normalized.unshift(createLevel(1, 100, 200));
    let levelNo = 0;
    for (const entry of normalized) {
      if (isLevel(entry)) entry.level = ++levelNo;
    }
  }
  return normalized;
}

type RawPayout = {
  kind?: unknown;
  percents?: unknown[];
  amounts?: unknown[];
  roundTo?: unknown;
  paidPercent?: unknown;
};

export function normalizePayout(input: unknown): PayoutRule {
  const raw = (input && typeof input === "object" ? input : {}) as RawPayout;
  const roundTo = Math.round(clampNumber(raw.roundTo, 1, 100_000, 100));
  if (raw.kind === "amounts" && Array.isArray(raw.amounts)) {
    const amounts = raw.amounts.map((amount) => Math.max(0, Math.round(Number(amount) || 0))).filter((amount) => amount > 0);
    if (amounts.length) return { kind: "amounts", amounts: amounts.slice(0, 100) };
  }
  if (raw.kind === "preset") {
    return {
      kind: "preset",
      paidPercent: clampNumber(raw.paidPercent, 1, 100, 12.5),
      roundTo,
    };
  }
  const percents = Array.isArray(raw.percents)
    ? raw.percents.map((percent) => clampNumber(percent, 0, 100, 0)).filter((percent) => percent > 0)
    : [];
  return {
    kind: "percent",
    percents: percents.length ? percents.slice(0, 100) : [50, 30, 20],
    roundTo,
  };
}

export function normalizeConfig(input: unknown): TournamentConfig {
  const raw = (input && typeof input === "object" ? input : {}) as Partial<TournamentConfig>;
  const schedule = normalizeSchedule(raw.schedule);
  const roster = Array.isArray(raw.roster)
    ? raw.roster
        .map((member) => ({
          id: String((member as RosterMember)?.id ?? "").trim(),
          name: String((member as RosterMember)?.name ?? "").trim() || "未命名会员",
          ...(String((member as RosterMember)?.avatarUrl ?? "").trim()
            ? { avatarUrl: String((member as RosterMember)?.avatarUrl).trim() }
            : {}),
        }))
        .filter((member) => member.id)
        .slice(0, 500)
    : [];
  const uniqueRoster = Array.from(new Map(roster.map((member) => [member.id, member])).values());
  const finishers: Finisher[] = Array.isArray(raw.finishers)
    ? raw.finishers
        .map((item) => {
          const entry = (item && typeof item === "object" ? item : {}) as Partial<Finisher>;
          const place = Math.round(Number(entry.place));
          const name = String(entry.name ?? "").trim().slice(0, 24);
          if (!Number.isInteger(place) || place < 1 || place > 3 || !name) return undefined;
          const memberId = String(entry.memberId ?? "").trim().slice(0, 80);
          const avatarUrl = String(entry.avatarUrl ?? "").trim();
          return {
            place,
            name,
            ...(memberId ? { memberId } : {}),
            ...(avatarUrl ? { avatarUrl } : {}),
          } satisfies Finisher;
        })
        .filter((entry): entry is Finisher => !!entry)
    : [];
  const uniqueFinishers = finishers
    .filter((finisher, index) => finishers.findIndex((item) => item.place === finisher.place) === index)
    .sort((left, right) => left.place - right.place);
  const entriesMode = raw.entriesMode === "roster" ? "roster" : "manual";
  const entries = Math.round(
    clampNumber(entriesMode === "roster" ? uniqueRoster.length : raw.entries, 0, 100_000, uniqueRoster.length || 9),
  );
  const rebuys = Math.round(clampNumber(raw.rebuys, 0, 100_000, 0));
  const maxPlayers = entries + rebuys;
  const playersRemaining = Math.round(clampNumber(raw.playersRemaining, 0, maxPlayers, maxPlayers));
  const levelCount = playLevelCount(schedule);
  const mode = String(raw.mode || MODE_MTT).trim().slice(0, 40) || MODE_MTT;
  return {
    schemaVersion: 1,
    id: String(raw.id || createId("cfg")).slice(0, 80),
    name: String(raw.name || "赛事计时").slice(0, 80),
    subtitle: String(raw.subtitle || "").slice(0, 120),
    mode,
    currency: String(raw.currency || "CNY").slice(0, 8),
    prizePerEntry: Math.round(clampNumber(raw.prizePerEntry, 0, 100_000_000, 0)),
    feePerEntry: Math.round(clampNumber(raw.feePerEntry, 0, 100_000_000, 0)),
    startingStack: Math.round(clampNumber(raw.startingStack, 1, 100_000_000, 30000)),
    addonStack: Math.round(clampNumber(raw.addonStack, 0, 100_000_000, 30000)),
    addonPrice: Math.round(clampNumber(raw.addonPrice, 0, 100_000_000, 0)),
    entriesMode,
    entries,
    rebuys,
    addons: Math.round(clampNumber(raw.addons, 0, 100_000, 0)),
    playersRemaining,
    guaranteedPrize: Math.round(clampNumber(raw.guaranteedPrize, 0, 1_000_000_000, 0)),
    payout: normalizePayout(raw.payout),
    lateRegThroughLevel: Math.round(clampNumber(raw.lateRegThroughLevel, 0, levelCount, levelCount)),
    reEntryThroughLevel: Math.round(clampNumber(raw.reEntryThroughLevel, 0, levelCount, levelCount)),
    schedule,
    autoAdvance: raw.autoAdvance !== false,
    roster: uniqueRoster,
    finishers: uniqueFinishers,
    announcements: Array.isArray(raw.announcements)
      ? raw.announcements.map((line) => String(line).slice(0, 200)).filter(Boolean).slice(0, 6)
      : [],
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

export function normalizeLuckyHand(input: unknown): LuckyCard[] {
  const source = Array.isArray(input) ? input : [];
  const cards: LuckyCard[] = [];
  for (const item of source) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Partial<LuckyCard>;
    const rank = String(raw.rank || "").trim().toUpperCase();
    const suit = String(raw.suit || "").trim() as CardSuit;
    if (!CARD_RANKS.includes(rank as CardRank)) continue;
    if (!CARD_SUITS.some((entry) => entry.value === suit)) continue;
    if (cards.some((card) => card.rank === rank && card.suit === suit)) continue;
    cards.push({ rank: rank as CardRank, suit });
    if (cards.length === 2) break;
  }
  return cards;
}

export function normalizePrefs(input: unknown): TournamentPrefs {
  const raw = (input && typeof input === "object" ? input : {}) as Partial<TournamentPrefs>;
  return {
    soundEnabled: raw.soundEnabled !== false,
    volume: Math.round(clampNumber(raw.volume, 0, 100, DEFAULT_PREFS.volume)),
    voice: typeof raw.voice === "boolean" ? raw.voice : true,
    voiceURI: String(raw.voiceURI || "").slice(0, 300),
    voiceRate: clampNumber(raw.voiceRate, 0.8, 1.2, DEFAULT_PREFS.voiceRate),
    voicePitch: clampNumber(raw.voicePitch, 0.8, 1.2, DEFAULT_PREFS.voicePitch),
    voiceVolume: Math.round(clampNumber(raw.voiceVolume, 0, 100, DEFAULT_PREFS.voiceVolume)),
    theme: raw.theme === "ink" ? "ink" : "felt",
    keepAwake: raw.keepAwake !== false,
    showPayouts: raw.showPayouts !== false,
    luckyHand: normalizeLuckyHand(raw.luckyHand),
  };
}

const moneyFormatter = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 });
const chipFormatter = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 });

export function currencySymbol(currency: string): string {
  if (currency === "USD") return "$";
  if (currency === "EUR") return "€";
  if (currency === "JPY") return "¥";
  return "¥";
}

export function formatMoney(value: number, currency = "CNY"): string {
  return `${currencySymbol(currency)}${moneyFormatter.format(Math.max(0, Math.round(value)))}`;
}

export function formatChips(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return chipFormatter.format(Math.round(value));
}

export function formatBounty(value?: number): string {
  const amount = Math.max(0, Math.round(Number(value) || 0));
  if (!amount) return "—";
  if (amount >= 10000) {
    const wan = amount / 10000;
    return `${Number.isInteger(wan) ? wan : wan.toFixed(1)}w`;
  }
  return formatChips(amount);
}

export function modeLabel(mode: string): string {
  if (mode === MODE_SNG) return "SNG 单桌赛";
  if (mode === MODE_MTT) return "MTT 多桌赛";
  if (mode === MODE_HUNTER) return "猎人赛";
  return mode || "赛事计时";
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function formatDuration(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return seconds ? `${minutes}分${String(seconds).padStart(2, "0")}秒` : `${minutes}分钟`;
}

export function formatBlind(entry: ScheduleEntry): string {
  return isLevel(entry) ? `${formatChips(entry.sb)} / ${formatChips(entry.bb)}` : "休息";
}

export function formatAnte(entry: ScheduleEntry): string {
  if (!isLevel(entry) || entry.ante <= 0) return "";
  return entry.anteType === "all" ? `Ante ${formatChips(entry.ante)}` : `BB Ante ${formatChips(entry.ante)}`;
}

export function levelLabel(entry: ScheduleEntry): string {
  return isLevel(entry) ? `第 ${entry.level} 级` : entry.label || "休息";
}

export function totalEntries(config: TournamentConfig): number {
  return Math.max(0, config.entries) + Math.max(0, config.rebuys);
}

export function chipsInPlay(config: TournamentConfig): number {
  return totalEntries(config) * config.startingStack + Math.max(0, config.addons) * (config.addonStack || config.startingStack);
}

export function averageStack(config: TournamentConfig): number {
  const players = Math.max(0, config.playersRemaining);
  if (!players) return 0;
  return Math.floor(chipsInPlay(config) / players / 100) * 100;
}
