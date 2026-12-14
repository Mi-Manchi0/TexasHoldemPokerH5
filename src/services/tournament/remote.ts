import { basisHttp } from "@/utils/http"
import { getToken } from "@/utils/auth"
import type { LuckyCard } from "./model"

export const REMOTE_SCENE = "admin.tournament"
export const REMOTE_KEYS = {
  state: "remote_state",
  command: "remote_command",
  config: "remote_config",
} as const

export type RemoteEntrySummary = {
  kind: "level" | "break"
  level?: number
  sb?: number
  bb?: number
  ante?: number
  anteType?: string
  durationSec: number
  bounty?: number
  label?: string
}

export type RemoteRosterMember = {
  id: string
  name: string
  avatarUrl?: string
}

export type RemoteState = {
  screenId: string
  pairCode: string
  updatedAt: number
  revision: number
  status: "idle" | "running" | "paused" | "handForHand" | "finished"
  index: number
  remainingMs: number
  anchorAt: number
  extraMs: number
  configId: string
  configName: string
  mode: string
  levelNumber: number
  levelCount: number
  isBreak: boolean
  entry: RemoteEntrySummary | null
  next: RemoteEntrySummary | null
  entries: number
  rebuys: number
  addons: number
  playersRemaining: number
  prizePool: number
  paidPlaces: number
  roster: Array<{ id: string; name: string; avatarUrl?: string }>
  luckyHand?: LuckyCard[]
  announcement: string
  lastCommandId: string
  scheduleDurationSec: number
}

export type RemoteConfig = {
  id?: string
  name?: string
  subtitle?: string
  mode?: string
  currency?: string
  prizePerEntry?: number
  guaranteedPrize?: number
  entries?: number
  rebuys?: number
  addons?: number
  playersRemaining?: number
  entriesMode?: "roster" | "manual"
  roster?: RemoteRosterMember[]
  announcements?: string[]
  schedule?: unknown[]
  updatedAt?: number
  [key: string]: unknown
}

export type RemoteCommandType =
  | "start"
  | "pause"
  | "resume"
  | "next"
  | "prev"
  | "extend"
  | "skipBreak"
  | "eliminate"
  | "rebuy"
  | "addon"
  | "setRoster"
  | "setConfig"
  | "setAnnouncement"
  | "setLuckyHand"
  | "setEntries"
  | "setPlayers"
  | "handForHandOn"
  | "handForHandOff"
  | "undo"
  | "finish"
  | "reset"

export type RemoteCommandPayload = {
  ms?: number
  roster?: RemoteRosterMember[]
  config?: RemoteConfig
  announcement?: string
  luckyHand?: LuckyCard[]
  entries?: number
  players?: number
}

export type RemoteCommand = {
  screenId: string
  pairCode: string
  commandId: string
  issuedAt: number
  type: RemoteCommandType
  payload: RemoteCommandPayload
}

export type RemotePairing = {
  merchantId: string
  screenId: string
  pairCode: string
  apiBase?: string
}

type OperationConfigItem = {
  definition?: { key?: string }
  valueJson?: string
  inheritedValueJson?: string
}

type OperationConfigReply = {
  configs?: OperationConfigItem[]
  data?: { configs?: OperationConfigItem[] }
}

export class RemoteChannelError extends Error {
  code?: number | string

  constructor(message: string, code?: number | string) {
    super(message)
    this.code = code
  }
}

function responseError(cause: unknown): RemoteChannelError {
  if (cause instanceof RemoteChannelError) return cause
  const error = cause as { message?: string; code?: number | string }
  return new RemoteChannelError(error?.message || "赛事遥控通道请求失败", error?.code)
}

function sceneBody(merchantId: string) {
  return {
    scopeType: "merchant",
    scopeId: merchantId,
    scene: REMOTE_SCENE,
  }
}

async function request<T>(path: string, body: unknown, merchantId: string): Promise<T> {
  if (!getToken()) throw new RemoteChannelError("登录已失效，请重新登录")
  try {
    const response = await basisHttp.post<OperationConfigReply>({
      url: path,
      data: body,
      headers: { "x-merchant-id": merchantId },
    }, {
      withTenant: false,
      errorMessageMode: "none",
    })
    const raw = response as OperationConfigReply & { data?: OperationConfigReply }
    const payload = raw?.configs
      ? raw
      : raw?.data
        ? raw.data
        : raw
    return payload as T
  } catch (cause) {
    throw responseError(cause)
  }
}

async function queryConfigs(merchantId: string, keys: string[]): Promise<OperationConfigItem[]> {
  const reply = await request<OperationConfigReply>("/api/operationConfig/v1/configs/query", {
    ...sceneBody(merchantId),
    keys,
  }, merchantId)
  return reply.configs || []
}

function parseValue<T>(configs: OperationConfigItem[], key: string): T | undefined {
  const item = configs.find((entry) => entry.definition?.key === key)
  const raw = item?.valueJson || item?.inheritedValueJson
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as T
  } catch {
    return undefined
  }
}

export class TournamentRemoteClient {
  private readonly merchantId: string
  private definitionsReady = false
  private definitionsPromise: Promise<void> | undefined

  constructor(merchantId: string) {
    this.merchantId = String(merchantId || "").trim()
  }

  get available(): boolean {
    return !!this.merchantId
  }

  async ensureDefinitions(): Promise<void> {
    if (this.definitionsReady) return
    if (!this.definitionsPromise) {
      this.definitionsPromise = this.createDefinitions().finally(() => {
        this.definitionsPromise = undefined
      })
    }
    return this.definitionsPromise
  }

  private async createDefinitions(): Promise<void> {
    let configs: OperationConfigItem[] = []
    try {
      configs = await queryConfigs(this.merchantId, Object.values(REMOTE_KEYS))
    } catch {
      // Unknown scene may fail the query before definitions exist; try creating.
    }
    const existing = new Set(configs.map((item) => item.definition?.key).filter(Boolean))
    const missing = Object.values(REMOTE_KEYS).filter((key) => !existing.has(key))
    if (!missing.length) {
      this.definitionsReady = true
      return
    }
    for (const key of missing) {
      try {
        await request("/api/operationConfig/v1/definitions", {
          scene: REMOTE_SCENE,
          key,
          name: key === REMOTE_KEYS.state ? "赛事计时大屏状态" : key === REMOTE_KEYS.command ? "赛事计时遥控命令" : "赛事计时配置",
          valueType: "object",
          allowedScopes: "merchant",
          exposedToClient: false,
        }, this.merchantId)
      } catch (cause) {
        const error = responseError(cause)
        if (error.code === 409 || /已存在|exists|duplicate/i.test(error.message)) continue
        throw new RemoteChannelError(
          "赛事遥控通道未开通：后台未找到 admin.tournament 配置项，且当前账号无法自动创建。请让管理员创建 remote_state / remote_command / remote_config 三个 object 配置项。",
          error.code,
        )
      }
    }
    this.definitionsReady = true
  }

  async readBundle(): Promise<{
    state?: RemoteState
    config?: RemoteConfig
  }> {
    const configs = await queryConfigs(this.merchantId, [REMOTE_KEYS.state, REMOTE_KEYS.config])
    return {
      state: parseValue<RemoteState>(configs, REMOTE_KEYS.state),
      config: parseValue<RemoteConfig>(configs, REMOTE_KEYS.config),
    }
  }

  async readState(): Promise<RemoteState | undefined> {
    const configs = await queryConfigs(this.merchantId, [REMOTE_KEYS.state])
    return parseValue<RemoteState>(configs, REMOTE_KEYS.state)
  }

  async writeCommand(command: RemoteCommand): Promise<void> {
    await this.write(REMOTE_KEYS.command, command)
  }

  private async write(key: string, value: unknown): Promise<void> {
    const save = () => request("/api/operationConfig/v1/configs/save", {
      ...sceneBody(this.merchantId),
      values: [{ key, valueJson: JSON.stringify(value) }],
    }, this.merchantId)
    try {
      await save()
    } catch (cause) {
      const error = responseError(cause)
      if (error.code === 404 || /definition|定义|不存在|not found/i.test(error.message)) {
        this.definitionsReady = false
        await this.ensureDefinitions()
        await save()
        return
      }
      throw error
    }
  }
}

export function createRemoteCommand(
  screenId: string,
  pairCode: string,
  type: RemoteCommandType,
  payload: RemoteCommandPayload = {},
): RemoteCommand {
  return {
    screenId,
    pairCode,
    commandId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`,
    issuedAt: Date.now(),
    type,
    payload,
  }
}

export function commandMatches(command: RemoteCommand | undefined, screenId: string, pairCode: string): boolean {
  return !!command && command.screenId === screenId && command.pairCode === pairCode && !!command.commandId
}

export function isFreshCommand(command: RemoteCommand, now = Date.now()): boolean {
  return Number.isFinite(command.issuedAt) && Math.abs(now - command.issuedAt) < 5 * 60_000
}

/** Parse the big-screen QR: existing remote URL, H5 deep link, or JSON payload. */
export function parsePairingValue(raw: string): RemotePairing | undefined {
  const text = String(raw || "").trim()
  if (!text) return undefined

  if (text.startsWith("{")) {
    try {
      const value = JSON.parse(text) as Partial<RemotePairing> & { pairCode?: string; code?: string }
      return normalizePairing(value.merchantId, value.screenId, value.pairCode || value.code, value.apiBase)
    } catch {
      return undefined
    }
  }

  const fromParams = (params: URLSearchParams): RemotePairing | undefined =>
    normalizePairing(
      params.get("merchantId") || params.get("merchant_id") || "",
      params.get("screenId") || params.get("screen_id") || "",
      params.get("code") || params.get("pairCode") || params.get("pair_code") || "",
      params.get("apiBase") || params.get("api_base") || "",
    )

  try {
    const url = new URL(text)
    const queryPairing = fromParams(url.searchParams)
    if (queryPairing) return queryPairing
    const hashQuery = url.hash.includes("?") ? url.hash.slice(url.hash.indexOf("?") + 1) : ""
    if (hashQuery) return fromParams(new URLSearchParams(hashQuery))
  } catch {
    // Not a URL; try a raw query string.
  }

  try {
    return fromParams(new URLSearchParams(text))
  } catch {
    return undefined
  }
}

function normalizePairing(
  merchantId: unknown,
  screenId: unknown,
  pairCode: unknown,
  apiBase?: unknown,
): RemotePairing | undefined {
  const merchant = String(merchantId || "").trim()
  const screen = String(screenId || "").trim()
  const code = String(pairCode || "").trim()
  if (!merchant || !screen || !code) return undefined
  return {
    merchantId: merchant,
    screenId: screen,
    pairCode: code,
    ...(String(apiBase || "").trim() ? { apiBase: String(apiBase).trim() } : {}),
  }
}
