import {
  MODE_HUNTER,
  MODE_MTT,
  MODE_SNG,
  createDeepMttConfig,
  createHunterConfig,
  createId,
  createMttConfig,
  createSngConfig,
  createSngTurboConfig,
  createTurboMttConfig,
  normalizeConfig,
  playLevelCount,
  scheduleDurationSec,
  type TournamentConfig,
} from "./model";

export type TournamentScheme = {
  id: string;
  name: string;
  mode: string;
  description: string;
  config: TournamentConfig;
  builtin?: boolean;
  createdAt: number;
  updatedAt: number;
};

export type TournamentModeGroup = {
  /** Mode id equals its display name; built-in ids are SNG / MTT / 猎人赛. */
  id: string;
  name: string;
  builtin?: boolean;
  schemes: TournamentScheme[];
};

export type TournamentLibrary = {
  schemaVersion: 1;
  modes: TournamentModeGroup[];
  activeModeId: string;
  activeSchemeId: string;
  updatedAt: number;
};

const now = () => Date.now();

function makeBuiltinScheme(
  id: string,
  name: string,
  mode: string,
  description: string,
  config: TournamentConfig,
): TournamentScheme {
  const next = normalizeConfig(config);
  next.id = id;
  next.mode = mode;
  next.updatedAt = now();
  return {
    id,
    name,
    mode,
    description,
    config: next,
    builtin: true,
    createdAt: now(),
    updatedAt: now(),
  };
}

export function createDefaultLibrary(): TournamentLibrary {
  const hunter = makeBuiltinScheme(
    "hunter-default",
    "标准结构",
    MODE_HUNTER,
    "12 级 · 每级赏金 · 开局幸运手牌",
    createHunterConfig(),
  );
  const mttDaily = makeBuiltinScheme(
    "mtt-daily",
    "MTT 日常赛",
    MODE_MTT,
    "30,000 起始 · 20 分钟一级",
    createMttConfig(),
  );
  const mttDeep = makeBuiltinScheme(
    "mtt-deep",
    "MTT 深筹赛",
    MODE_MTT,
    "50,000 起始 · 30 分钟一级",
    createDeepMttConfig(),
  );
  const mttTurbo = makeBuiltinScheme(
    "mtt-turbo",
    "MTT 快速赛",
    MODE_MTT,
    "20,000 起始 · 10 分钟一级",
    createTurboMttConfig(),
  );
  const sngStandard = makeBuiltinScheme(
    "sng-standard",
    "SNG 标准赛",
    MODE_SNG,
    "9 人单桌 · 10 分钟一级",
    createSngConfig(),
  );
  const sngTurbo = makeBuiltinScheme(
    "sng-turbo",
    "SNG 快速赛",
    MODE_SNG,
    "9 人单桌 · 5 分钟一级",
    createSngTurboConfig(),
  );
  return {
    schemaVersion: 1,
    modes: [
      { id: MODE_SNG, name: MODE_SNG, builtin: true, schemes: [sngStandard, sngTurbo] },
      { id: MODE_MTT, name: MODE_MTT, builtin: true, schemes: [mttDaily, mttDeep, mttTurbo] },
      { id: MODE_HUNTER, name: MODE_HUNTER, builtin: true, schemes: [hunter] },
    ],
    activeModeId: MODE_HUNTER,
    activeSchemeId: hunter.id,
    updatedAt: now(),
  };
}

export function normalizeLibrary(input: unknown): TournamentLibrary {
  const raw = (input && typeof input === "object" ? input : {}) as Partial<TournamentLibrary>;
  const modes: TournamentModeGroup[] = [];
  for (const rawMode of Array.isArray(raw.modes) ? raw.modes.slice(0, 30) : []) {
    const name = String((rawMode as TournamentModeGroup)?.name || (rawMode as TournamentModeGroup)?.id || "").trim().slice(0, 40);
    if (!name || modes.some((mode) => mode.id === name)) continue;
    const schemes: TournamentScheme[] = [];
    for (const rawScheme of Array.isArray((rawMode as TournamentModeGroup)?.schemes)
      ? (rawMode as TournamentModeGroup).schemes.slice(0, 50)
      : []) {
      const id = String((rawScheme as TournamentScheme)?.id || createId("scheme")).trim().slice(0, 80);
      if (!id || schemes.some((scheme) => scheme.id === id)) continue;
      const config = normalizeConfig((rawScheme as TournamentScheme)?.config);
      config.mode = name;
      schemes.push({
        id,
        name: String((rawScheme as TournamentScheme)?.name || "未命名方案").trim().slice(0, 80) || "未命名方案",
        mode: name,
        description: String((rawScheme as TournamentScheme)?.description || "").trim().slice(0, 120),
        config,
        ...(rawScheme?.builtin ? { builtin: true } : {}),
        createdAt: Number((rawScheme as TournamentScheme)?.createdAt) || now(),
        updatedAt: Number((rawScheme as TournamentScheme)?.updatedAt) || now(),
      });
    }
    if (!schemes.length) continue;
    modes.push({
      id: name,
      name,
      ...(rawMode?.builtin ? { builtin: true } : {}),
      schemes,
    });
  }
  if (!modes.length) return createDefaultLibrary();
  const activeMode =
    modes.find((mode) => mode.id === raw.activeModeId) ||
    modes.find((mode) => mode.id === MODE_HUNTER) ||
    modes[0];
  const activeScheme =
    activeMode.schemes.find((scheme) => scheme.id === raw.activeSchemeId) ||
    activeMode.schemes[0];
  return {
    schemaVersion: 1,
    modes,
    activeModeId: activeMode.id,
    activeSchemeId: activeScheme.id,
    updatedAt: Number(raw.updatedAt) || now(),
  };
}

export function activeMode(library: TournamentLibrary): TournamentModeGroup {
  return library.modes.find((mode) => mode.id === library.activeModeId) || library.modes[0];
}

export function activeScheme(library: TournamentLibrary): TournamentScheme {
  const mode = activeMode(library);
  return mode.schemes.find((scheme) => scheme.id === library.activeSchemeId) || mode.schemes[0];
}

export function configCopy(scheme: TournamentScheme): TournamentConfig {
  return normalizeConfig(JSON.parse(JSON.stringify(scheme.config)));
}

export function schemeSummary(scheme: TournamentScheme): string {
  const levels = playLevelCount(scheme.config.schedule);
  const total = scheduleDurationSec(scheme.config.schedule);
  const hours = Math.floor(total / 3600);
  const minutes = Math.round((total % 3600) / 60);
  return `${levels} 级 · ${hours ? `${hours} 小时 ${minutes} 分` : `${minutes} 分钟`}`;
}

export function cloneScheme(
  source: TournamentScheme,
  name: string,
  mode: string,
  description = "本地方案",
): TournamentScheme {
  const id = createId("scheme");
  const config = configCopy(source);
  config.id = id;
  config.name = name;
  config.mode = mode;
  config.updatedAt = now();
  return {
    id,
    name,
    mode,
    description,
    config,
    createdAt: now(),
    updatedAt: now(),
  };
}

export function addScheme(library: TournamentLibrary, name: string): TournamentScheme {
  const mode = activeMode(library);
  const base = activeScheme(library);
  const scheme = cloneScheme(base, name, mode.id);
  mode.schemes.push(scheme);
  library.activeSchemeId = scheme.id;
  library.updatedAt = now();
  return scheme;
}

export function removeScheme(library: TournamentLibrary, schemeId: string): boolean {
  const mode = library.modes.find((item) => item.schemes.some((scheme) => scheme.id === schemeId));
  if (!mode || mode.schemes.length <= 1) return false;
  const index = mode.schemes.findIndex((scheme) => scheme.id === schemeId);
  if (index < 0) return false;
  mode.schemes.splice(index, 1);
  if (library.activeSchemeId === schemeId) {
    library.activeModeId = mode.id;
    library.activeSchemeId = mode.schemes[Math.max(0, index - 1)].id;
  }
  library.updatedAt = now();
  return true;
}

export function addMode(library: TournamentLibrary, name: string): TournamentModeGroup {
  const clean = name.trim().slice(0, 40);
  const existing = library.modes.find((mode) => mode.id === clean);
  if (existing) return existing;
  const base = activeScheme(library);
  const scheme = cloneScheme(base, "标准结构", clean, "新建模式 · 标准结构");
  scheme.config.name = clean;
  const mode: TournamentModeGroup = {
    id: clean,
    name: clean,
    schemes: [scheme],
  };
  library.modes.push(mode);
  library.activeModeId = clean;
  library.activeSchemeId = scheme.id;
  library.updatedAt = now();
  return mode;
}

export function setActiveScheme(library: TournamentLibrary, modeId: string, schemeId: string): boolean {
  const mode = library.modes.find((item) => item.id === modeId);
  const scheme = mode?.schemes.find((item) => item.id === schemeId);
  if (!mode || !scheme) return false;
  library.activeModeId = mode.id;
  library.activeSchemeId = scheme.id;
  library.updatedAt = now();
  return true;
}

export function updateActiveSchemeConfig(library: TournamentLibrary, config: TournamentConfig): void {
  const scheme = activeScheme(library);
  const next = normalizeConfig(config);
  next.mode = scheme.mode;
  scheme.config = next;
  scheme.updatedAt = now();
  library.updatedAt = now();
}

export function defaultLibraryConfig(): TournamentConfig {
  return configCopy(activeScheme(createDefaultLibrary()));
}
