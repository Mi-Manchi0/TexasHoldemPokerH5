<script setup lang="ts">
import { message, Modal } from "ant-design-vue"
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronLeft,
  Flag,
  Hand,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Undo2,
  UserMinus,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-vue-next"
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue"
import { useRouter } from "vue-router"
import QrScanSheet from "@/components/QrScanSheet.vue"
import { useOrgScopeStore } from "@/stores/orgScope"
import { getApiMemberV1Members } from "@/services/basis/basis"
import {
  TournamentRemoteClient,
  createRemoteCommand,
  parsePairingValue,
  type RemoteCommandPayload,
  type RemoteCommandType,
  type RemoteConfig,
  type RemotePairing,
  type RemoteRosterMember,
  type RemoteState,
} from "@/services/tournament/remote"
import {
  CARD_RANKS,
  CARD_SUITS,
  formatBounty,
  normalizeConfig,
  suitGlyph,
  suitIsRed,
  type CardSuit,
  type LuckyCard,
} from "@/services/tournament/model"
import {
  activeMode,
  activeScheme,
  addMode,
  addScheme,
  removeScheme,
  schemeSummary,
  setActiveScheme,
  type TournamentLibrary,
} from "@/services/tournament/library"
import { loadH5Library, saveH5Library } from "@/services/tournament/library-store"
import { normalizeUrl } from "@/utils"

type MemberRow = NonNullable<Awaited<ReturnType<typeof getApiMemberV1Members>>["members"]>[number]
type MemberOption = {
  id: string
  name: string
  phone: string
  avatarUrl: string
}

const router = useRouter()
const orgScopeStore = useOrgScopeStore()
const pairing = ref<RemotePairing | null>(null)
const client = shallowRef<TournamentRemoteClient | null>(null)
const state = ref<RemoteState | undefined>()
const config = ref<RemoteConfig | undefined>()
const stateReceivedAt = ref(0)
const remainingAtReceipt = ref(0)
const now = ref(Date.now())
const connecting = ref(false)
const connectionError = ref("")
const busy = ref(false)
const pendingCommandId = ref("")
const scanOpen = ref(false)
const memberKeyword = ref("")
const members = ref<MemberOption[]>([])
const memberTotal = ref(0)
const memberPage = ref(1)
const memberLoading = ref(false)
const memberError = ref("")
const selectedMembers = ref<RemoteRosterMember[]>([])
const rosterDirty = ref(false)
const countsDirty = ref(false)
const settingsDirty = ref(false)
const entriesDraft = ref(0)
const playersDraft = ref(0)
const prizeDraft = ref(0)
const guaranteeDraft = ref(0)
const announcementDraft = ref("")
const library = ref<TournamentLibrary>(loadH5Library())
const addingMode = ref(false)
const addingScheme = ref(false)
const modeDraft = ref("")
const schemeDraft = ref("")
const pendingDeleteScheme = ref("")
const luckyDraft = ref<Array<{ rank: string; suit: CardSuit }>>([
  { rank: "", suit: "spades" },
  { rank: "", suit: "hearts" },
])
let pollTimer: number | undefined
let clockTimer: number | undefined
let polling = false
let disposed = false
let visibilityHandler: (() => void) | undefined

const selectedScope = computed(() => orgScopeStore.selected)
const scopeLabel = computed(() => {
  const scope = selectedScope.value
  if (!scope) return "未选择门店"
  return `${scope.merchantName || "商户"} · ${scope.storeName || "门店"}`
})
const online = computed(() => !!state.value && now.value - stateReceivedAt.value < 15_000)
const connectionLabel = computed(() => {
  if (connecting.value) return "连接中"
  if (!pairing.value) return "未连接"
  return online.value ? "大屏在线" : "大屏离线"
})
const remainingMs = computed(() => {
  const value = state.value
  if (!value) return 0
  if (value.status !== "running") return Math.max(0, value.remainingMs)
  return Math.max(0, remainingAtReceipt.value - (now.value - stateReceivedAt.value))
})
const clockText = computed(() => (state.value ? formatClock(remainingMs.value) : "--:--"))
const levelText = computed(() => {
  if (!state.value) return "等待大屏状态"
  if (state.value.isBreak) return "休息"
  return `第 ${state.value.levelNumber} / ${state.value.levelCount} 级`
})
const statusText = computed(() => {
  const value = state.value
  if (!value) return "等待连接"
  if (value.status === "finished") return "比赛结束"
  if (value.status === "idle") return "待开始"
  if (value.status === "paused") return "已暂停"
  if (value.status === "handForHand") return "同步发牌"
  return value.isBreak ? "休息中" : "进行中"
})
const blindText = computed(() => {
  const entry = state.value?.entry
  if (!entry || entry.kind === "break") return "盲注暂停"
  return `${formatChips(entry.sb || 0)} / ${formatChips(entry.bb || 0)}`
})
const anteText = computed(() => {
  const entry = state.value?.entry
  if (!entry || entry.kind === "break" || !entry.ante) return ""
  return entry.anteType === "all" ? `Ante ${formatChips(entry.ante)}` : `BB Ante ${formatChips(entry.ante)}`
})
const nextText = computed(() => {
  const entry = state.value?.next
  if (!entry) return "最后一级"
  if (entry.kind === "break") return `休息 ${Math.round(entry.durationSec / 60)} 分钟`
  return `${formatChips(entry.sb || 0)} / ${formatChips(entry.bb || 0)}${entry.ante ? ` · Ante ${formatChips(entry.ante)}` : ""}`
})
const prizeText = computed(() => {
  const value = state.value?.prizePool || 0
  return value ? formatMoney(value, String(config.value?.currency || "CNY")) : "—"
})
const selectedIds = computed(() => new Set(selectedMembers.value.map((member) => member.id)))
const libraryMode = computed(() => activeMode(library.value))
const libraryScheme = computed(() => activeScheme(library.value))
const modeText = computed(() => state.value?.mode || String(config.value?.mode || libraryMode.value.name))
const activeBounty = computed(() => Number(state.value?.entry?.bounty) || 0)
const stopReentry = computed(() => String(state.value?.entry?.label || "").includes("停止复活"))
const PROGRESS_SEGMENTS = 48
const progressRange = Array.from({ length: PROGRESS_SEGMENTS }, (_, index) => index)
const liveProgress = computed(() => {
  const value = state.value
  if (!value) return 0
  if (value.status === "finished") return 0
  if (value.status === "idle") return 1
  const duration = Math.max(1, Number(value.entry?.durationSec) || 0) * 1000
  if (!duration) return 0
  return Math.max(0, Math.min(1, remainingMs.value / duration))
})
const litSegments = computed(() => {
  if (!state.value) return 0
  if (state.value.status === "finished") return 0
  return Math.max(1, Math.round(liveProgress.value * PROGRESS_SEGMENTS))
})
const blinkSegments = computed(
  () => state.value?.status === "running" || state.value?.status === "handForHand" || !!state.value?.isBreak,
)
const luckyCards = computed(() => luckyDraft.value.filter((slot) => !!slot.rank).slice(0, 2))

function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const pad = (value: number) => String(value).padStart(2, "0")
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
}

function formatChips(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—"
  return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format(Math.round(value))
}

function formatMoney(value: number, currency: string): string {
  const symbol = currency === "USD" ? "$" : currency === "EUR" ? "€" : "¥"
  return `${symbol}${new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format(Math.round(value || 0))}`
}

function avatar(raw: string): string {
  const value = String(raw || "").trim()
  return value ? normalizeUrl(value, true) : ""
}

function avatarText(name: string): string {
  return Array.from(String(name || "").trim())[0] || "会"
}

function syncDrafts(): void {
  const currentState = state.value
  const currentConfig = config.value
  if (!countsDirty.value && currentState) {
    entriesDraft.value = currentState.entries
    playersDraft.value = currentState.playersRemaining
  }
  if (!settingsDirty.value && currentConfig) {
    prizeDraft.value = Number(currentConfig.prizePerEntry) || 0
    guaranteeDraft.value = Number(currentConfig.guaranteedPrize) || 0
    announcementDraft.value = (currentConfig.announcements ?? []).join("\n")
  }
  if (!rosterDirty.value) {
    const configRoster = currentConfig?.roster ?? []
    const avatarById = new Map(configRoster.map((member) => [String(member.id), member.avatarUrl || ""]))
    if (currentState) {
      selectedMembers.value = currentState.roster.map((member) => ({
        id: String(member.id),
        name: String(member.name || "未命名会员"),
        ...(avatarById.get(String(member.id)) ? { avatarUrl: avatarById.get(String(member.id)) } : {}),
      }))
    } else if (configRoster.length) {
      selectedMembers.value = configRoster.map((member) => ({
        id: String(member.id),
        name: String(member.name || "未命名会员"),
        ...(member.avatarUrl ? { avatarUrl: member.avatarUrl } : {}),
      }))
    } else {
      selectedMembers.value = []
    }
  }
}

function syncLuckyDraft(): void {
  if (busy.value) return
  const hand = state.value?.luckyHand || []
  luckyDraft.value = [
    hand[0] ? { ...hand[0] } : { rank: "", suit: "spades" },
    hand[1] ? { ...hand[1] } : { rank: "", suit: "hearts" },
  ]
}

function alignLibraryWithConfig(target?: RemoteConfig): void {
  if (!target) return
  const normalized = normalizeConfig(target)
  for (const mode of library.value.modes) {
    const scheme = mode.schemes.find((item) => item.config.id === normalized.id)
    if (scheme) {
      library.value.activeModeId = mode.id
      library.value.activeSchemeId = scheme.id
      saveH5Library(library.value)
      return
    }
  }
  const mode = library.value.modes.find((item) => item.id === normalized.mode || item.name === normalized.mode)
  if (mode) {
    library.value.activeModeId = mode.id
    library.value.activeSchemeId = mode.schemes[0].id
    saveH5Library(library.value)
  }
}

function applyState(next: RemoteState | undefined): void {
  if (!next) return
  const target = pairing.value
  if (target && (next.screenId !== target.screenId || next.pairCode !== target.pairCode)) {
    connectionError.value = "配对信息与大屏不一致，请重新扫码。"
    return
  }
  state.value = next
  stateReceivedAt.value = Date.now()
  remainingAtReceipt.value = Math.max(0, next.remainingMs)
  if (pendingCommandId.value && next.lastCommandId === pendingCommandId.value) {
    pendingCommandId.value = ""
    message.success("大屏已执行")
  }
  syncDrafts()
  syncLuckyDraft()
}

function applyBundle(nextState: RemoteState | undefined, nextConfig: RemoteConfig | undefined): void {
  config.value = nextConfig
  applyState(nextState)
  alignLibraryWithConfig(nextConfig)
  syncLuckyDraft()
  if (!nextState) {
    connectionError.value = "已连接后台，但还没有收到大屏状态。请确认大屏已打开并启用手机遥控。"
  } else {
    connectionError.value = ""
  }
}

async function waitForScopeLoading(): Promise<void> {
  if (!orgScopeStore.loading) return
  await new Promise<void>((resolve) => {
    const stop = watch(
      () => orgScopeStore.loading,
      (loading) => {
        if (loading) return
        stop()
        resolve()
      },
    )
  })
}

async function ensureScopes(): Promise<void> {
  if (!orgScopeStore.loaded && !orgScopeStore.loading) {
    await orgScopeStore.loadMyScopes()
  } else if (orgScopeStore.loading) {
    await waitForScopeLoading()
  }
}

async function ensureMerchantScope(merchantId: string) {
  await ensureScopes()
  const current = orgScopeStore.selected
  if (current?.merchantId === merchantId) return current
  const candidate = orgScopeStore.availableSelections.find((item) => item.merchantId === merchantId)
  if (!candidate) return null
  orgScopeStore.selectScope(candidate.merchantId, candidate.storeId)
  return orgScopeStore.selected
}

async function connect(): Promise<void> {
  const target = pairing.value
  if (!target || connecting.value) return
  connecting.value = true
  connectionError.value = ""
  try {
    const scope = await ensureMerchantScope(target.merchantId)
    if (!scope) {
      connectionError.value = `当前账号无权访问商户 ${target.merchantId}，请切换账号或商户范围后重试。`
      return
    }
    const nextClient = new TournamentRemoteClient(target.merchantId)
    await nextClient.ensureDefinitions()
    const bundle = await nextClient.readBundle()
    client.value = nextClient
    applyBundle(bundle.state, bundle.config)
    void loadMembers(true)
    void poll()
  } catch (cause) {
    connectionError.value = (cause as Error).message || "赛事遥控连接失败"
  } finally {
    connecting.value = false
  }
}

async function poll(): Promise<void> {
  const current = client.value
  if (!current || disposed || polling || !pairing.value) return
  polling = true
  try {
    const nextState = await current.readState()
    if (nextState) {
      applyState(nextState)
      connectionError.value = ""
    } else if (!state.value) {
      connectionError.value = "还没有收到大屏状态。请确认大屏已打开并启用手机遥控。"
    }
    const configChanged = !!nextState && !!nextState.configId && nextState.configId !== String(config.value?.id || "")
    if (!config.value || configChanged) {
      const bundle = await current.readBundle()
      if (bundle.config) {
        config.value = bundle.config
        alignLibraryWithConfig(bundle.config)
        syncDrafts()
      }
      if (bundle.state) applyState(bundle.state)
    }
  } catch (cause) {
    connectionError.value = (cause as Error).message || "状态读取失败，请检查网络"
  } finally {
    polling = false
  }
}

async function send(type: RemoteCommandType, payload: RemoteCommandPayload = {}): Promise<boolean> {
  const current = client.value
  const target = pairing.value
  if (!current || !target || busy.value) return false
  busy.value = true
  connectionError.value = ""
  const command = createRemoteCommand(target.screenId, target.pairCode, type, payload)
  pendingCommandId.value = command.commandId
  try {
    await current.writeCommand(command)
    const started = Date.now()
    while (!disposed && pendingCommandId.value === command.commandId && Date.now() - started < 4500) {
      await new Promise((resolve) => window.setTimeout(resolve, 350))
      const nextState = await current.readState()
      if (nextState) applyState(nextState)
    }
    if (pendingCommandId.value === command.commandId) {
      pendingCommandId.value = ""
      message.warning("大屏未确认，可能离线；若 5 分钟内恢复会执行该命令")
      return false
    }
    return true
  } catch (cause) {
    pendingCommandId.value = ""
    connectionError.value = (cause as Error).message || "命令发送失败"
    return false
  } finally {
    busy.value = false
  }
}

async function switchLibraryScheme(modeId: string, schemeId: string): Promise<void> {
  if (busy.value) return
  if (!setActiveScheme(library.value, modeId, schemeId)) return
  saveH5Library(library.value)
  const scheme = activeScheme(library.value)
  const ok = await send("setConfig", { config: scheme.config as unknown as RemoteConfig })
  if (!ok) return
  config.value = scheme.config as unknown as RemoteConfig
  syncDrafts()
  message.success(`已下发「${libraryMode.value.name} · ${scheme.name}」`)
}

function switchLibraryMode(modeId: string): void {
  const mode = library.value.modes.find((item) => item.id === modeId)
  if (!mode || !mode.schemes.length) return
  void switchLibraryScheme(mode.id, mode.schemes[0].id)
}

async function confirmAddMode(): Promise<void> {
  const name = modeDraft.value.trim()
  if (!name) {
    message.warning("请输入模式名称")
    return
  }
  if (library.value.modes.some((mode) => mode.id === name)) {
    message.warning("该模式已存在")
    return
  }
  const mode = addMode(library.value, name)
  saveH5Library(library.value)
  addingMode.value = false
  modeDraft.value = ""
  await switchLibraryScheme(mode.id, mode.schemes[0].id)
}

async function confirmAddScheme(): Promise<void> {
  const name = schemeDraft.value.trim() || `${libraryScheme.value.name} 副本`
  const scheme = addScheme(library.value, name)
  saveH5Library(library.value)
  addingScheme.value = false
  schemeDraft.value = ""
  await switchLibraryScheme(scheme.mode, scheme.id)
}

async function confirmDeleteScheme(schemeId: string): Promise<void> {
  const wasActive = library.value.activeSchemeId === schemeId
  if (!removeScheme(library.value, schemeId)) {
    message.warning("每个模式至少保留一个方案")
    return
  }
  saveH5Library(library.value)
  pendingDeleteScheme.value = ""
  if (wasActive) {
    await switchLibraryScheme(library.value.activeModeId, library.value.activeSchemeId)
  } else {
    message.success("已删除方案")
  }
}

async function pushLuckyHand(): Promise<void> {
  if (busy.value) return
  const cards: LuckyCard[] = luckyDraft.value
    .filter((slot) => !!slot.rank)
    .map((slot) => ({ rank: slot.rank as LuckyCard["rank"], suit: slot.suit }))
    .filter(
      (card, index, list) =>
        list.findIndex((item) => item.rank === card.rank && item.suit === card.suit) === index,
    )
    .slice(0, 2)
  const ok = await send("setLuckyHand", { luckyHand: cards })
  if (ok) message.success("幸运手牌已同步到大屏")
}

function setLuckyRank(index: number, event: Event): void {
  luckyDraft.value[index].rank = (event.target as HTMLSelectElement).value
  void pushLuckyHand()
}

function setLuckySuit(index: number, event: Event): void {
  luckyDraft.value[index].suit = (event.target as HTMLSelectElement).value as CardSuit
  void pushLuckyHand()
}

function randomLuckyHand(): void {
  if (busy.value) return
  const deck: LuckyCard[] = []
  for (const suit of CARD_SUITS) {
    for (const rank of CARD_RANKS) deck.push({ rank, suit: suit.value })
  }
  const picked: LuckyCard[] = []
  while (picked.length < 2 && deck.length) {
    const index = Math.floor(Math.random() * deck.length)
    picked.push(deck.splice(index, 1)[0])
  }
  luckyDraft.value = [
    picked[0] ? { ...picked[0] } : { rank: "", suit: "spades" },
    picked[1] ? { ...picked[1] } : { rank: "", suit: "hearts" },
  ]
  void pushLuckyHand()
}

function clearLuckyHand(): void {
  luckyDraft.value = [
    { rank: "", suit: "spades" },
    { rank: "", suit: "hearts" },
  ]
  void pushLuckyHand()
}

function toggleClock(): void {
  const status = state.value?.status
  if (status === "running") void send("pause")
  else if (status === "paused") void send("resume")
  else void send("start")
}

async function saveCounts(): Promise<void> {
  const first = await send("setEntries", { entries: Number(entriesDraft.value) || 0 })
  const second = await send("setPlayers", { players: Number(playersDraft.value) || 0 })
  if (first && second) {
    countsDirty.value = false
    message.success("人数已更新")
  }
}

async function saveRoster(): Promise<void> {
  const roster = selectedMembers.value.map((member) => ({
    id: member.id,
    name: member.name,
    ...(member.avatarUrl ? { avatarUrl: member.avatarUrl } : {}),
  }))
  const ok = await send("setRoster", { roster })
  if (ok) {
    rosterDirty.value = false
    message.success("参赛名单已保存")
  }
}

async function saveEventSettings(): Promise<void> {
  const base = config.value
  if (!base) {
    message.warning("赛事配置尚未同步，请等待大屏上线")
    return
  }
  const nextConfig: RemoteConfig = {
    ...base,
    entries: Number(entriesDraft.value) || 0,
    playersRemaining: Number(playersDraft.value) || 0,
    prizePerEntry: Number(prizeDraft.value) || 0,
    guaranteedPrize: Number(guaranteeDraft.value) || 0,
    announcements: announcementDraft.value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 6),
    updatedAt: Date.now(),
  }
  const ok = await send("setConfig", { config: nextConfig })
  if (ok) {
    settingsDirty.value = false
    countsDirty.value = false
    message.success("赛事信息已保存")
  }
}

function toggleMember(member: MemberOption): void {
  if (selectedIds.value.has(member.id)) {
    selectedMembers.value = selectedMembers.value.filter((item) => item.id !== member.id)
  } else {
    selectedMembers.value = [...selectedMembers.value, {
      id: member.id,
      name: member.name,
      ...(member.avatarUrl ? { avatarUrl: member.avatarUrl } : {}),
    }]
  }
  rosterDirty.value = true
}

function removeMember(id: string): void {
  selectedMembers.value = selectedMembers.value.filter((member) => member.id !== id)
  rosterDirty.value = true
}

function mapMember(member: MemberRow): MemberOption {
  return {
    id: String(member.id || "").trim(),
    name: String(member.nickname || "").trim() || "未命名会员",
    phone: String(member.phone || "").trim(),
    avatarUrl: avatar(String(member.avatarUrl || "")),
  }
}

async function loadMembers(reset = false): Promise<void> {
  const target = pairing.value
  if (!target || memberLoading.value) return
  if (reset) {
    memberPage.value = 1
    members.value = []
  }
  memberLoading.value = true
  memberError.value = ""
  try {
    const scope = await ensureMerchantScope(target.merchantId)
    if (!scope) {
      memberError.value = `当前账号无权访问商户 ${target.merchantId}`
      return
    }
    const result = await getApiMemberV1Members({
      "pageRequest.page": memberPage.value,
      "pageRequest.pageSize": 20,
      merchantId: target.merchantId,
      phone: memberKeyword.value.trim() || undefined,
      status: 1,
    })
    const rows = (result.members ?? []).map(mapMember).filter((member) => member.id)
    const known = new Set(members.value.map((member) => member.id))
    members.value = [...members.value, ...rows.filter((member) => !known.has(member.id))]
    memberTotal.value = Number(result.pageReply?.total) || members.value.length
  } catch {
    memberError.value = "会员列表加载失败，请重试"
    if (memberPage.value > 1) memberPage.value -= 1
  } finally {
    memberLoading.value = false
  }
}

function searchMembers(): void {
  void loadMembers(true)
}

function loadMoreMembers(): void {
  memberPage.value += 1
  void loadMembers(false)
}

function handleDecoded(value: string): void {
  const next = parsePairingValue(value)
  if (!next) {
    message.warning("这不是赛事遥控配对码，请扫描大屏设置中的遥控二维码")
    return
  }
  scanOpen.value = false
  disconnect(false)
  pairing.value = next
  void connect()
}

function rescan(): void {
  disconnect(true)
  scanOpen.value = true
}

function disconnect(clearPairing = true): void {
  client.value = null
  state.value = undefined
  config.value = undefined
  pendingCommandId.value = ""
  connectionError.value = ""
  selectedMembers.value = []
  rosterDirty.value = false
  countsDirty.value = false
  settingsDirty.value = false
  entriesDraft.value = 0
  playersDraft.value = 0
  prizeDraft.value = 0
  guaranteeDraft.value = 0
  announcementDraft.value = ""
  memberKeyword.value = ""
  members.value = []
  memberTotal.value = 0
  memberPage.value = 1
  addingMode.value = false
  addingScheme.value = false
  modeDraft.value = ""
  schemeDraft.value = ""
  pendingDeleteScheme.value = ""
  luckyDraft.value = [
    { rank: "", suit: "spades" },
    { rank: "", suit: "hearts" },
  ]
  if (clearPairing) pairing.value = null
}

function confirmFinish(): void {
  Modal.confirm({
    title: "结束比赛？",
    content: "结束大屏上的当前赛事计时，结束后仍可重置。",
    okText: "结束比赛",
    okType: "danger",
    cancelText: "取消",
    onOk: async () => {
      await send("finish")
    },
  })
}

function confirmReset(): void {
  Modal.confirm({
    title: "重置计时？",
    content: "将当前级别和倒计时重置到第一级，人数与奖池保留。",
    okText: "重置",
    okType: "danger",
    cancelText: "取消",
    onOk: async () => {
      await send("reset")
    },
  })
}

function back(): void {
  if (window.history.length > 1) router.back()
  else void router.replace({ name: "mine" })
}

async function bootstrap(): Promise<void> {
  const fromUrl = parsePairingValue(window.location.href)
  if (fromUrl) {
    pairing.value = fromUrl
    await connect()
  }
}

watch(
  () => state.value,
  () => syncDrafts(),
)
watch(
  () => config.value,
  () => syncDrafts(),
)

onMounted(() => {
  now.value = Date.now()
  clockTimer = window.setInterval(() => {
    now.value = Date.now()
  }, 250)
  pollTimer = window.setInterval(() => void poll(), 1500)
  visibilityHandler = () => {
    if (document.visibilityState === "visible") {
      now.value = Date.now()
      void poll()
    }
  }
  document.addEventListener("visibilitychange", visibilityHandler)
  void bootstrap()
})

onBeforeUnmount(() => {
  disposed = true
  window.clearInterval(clockTimer)
  window.clearInterval(pollTimer)
  if (visibilityHandler) document.removeEventListener("visibilitychange", visibilityHandler)
  client.value = null
})
</script>

<template>
  <main class="trm-page">
    <header class="trm-head">
      <button type="button" class="trm-icon-button" aria-label="返回" @click="back">
        <ArrowLeft :size="20" />
      </button>
      <span class="trm-brand-mark" aria-hidden="true"></span>
      <div class="trm-head-copy">
        <p>TOURNAMENT REMOTE</p>
        <h1>赛事遥控</h1>
      </div>
      <span class="trm-connection" :class="{ 'is-online': online, 'is-error': !online && !!pairing }">
        <Wifi v-if="online" :size="15" />
        <WifiOff v-else :size="15" />
        {{ connectionLabel }}
      </span>
    </header>

    <section v-if="!pairing" class="trm-landing">
      <span class="trm-eyebrow">SCAN TO CONNECT</span>
      <h2>扫描大屏二维码</h2>
      <p>在大屏左上角品牌区打开“赛事计时设置”，找到“手机遥控”二维码，扫描后即可控制计时、人数和参赛名单。</p>
      <button type="button" class="trm-primary" @click="scanOpen = true">
        <Camera :size="20" />
        扫码连接
      </button>
      <p class="trm-scope">当前范围：{{ scopeLabel }}</p>
      <p v-if="connectionError" class="trm-alert">{{ connectionError }}</p>
    </section>

    <template v-else>
      <section class="trm-timer-card" :class="{ 'is-break': state?.isBreak, 'is-paused': state?.status === 'paused' }">
        <div class="trm-timer-head">
          <div class="trm-timer-id">
            <span>{{ state?.configName || config?.name || "赛事大屏" }}</span>
            <small>{{ modeText }}</small>
          </div>
          <button type="button" class="trm-rescan" @click="rescan">
            <RefreshCw :size="14" />重新扫码
          </button>
        </div>
        <p class="trm-level">{{ levelText }}</p>
        <div class="trm-clock">{{ clockText }}</div>
        <div class="trm-progress" aria-hidden="true">
          <span
            v-for="index in progressRange"
            :key="index"
            :class="{ lit: index < litSegments, 'next-out': index === litSegments - 1 && blinkSegments }"
          ></span>
        </div>
        <div class="trm-blind">
          <strong>{{ blindText }}</strong>
          <span v-if="anteText">{{ anteText }}</span>
          <span v-if="activeBounty" class="trm-bounty">本级赏金 {{ formatBounty(activeBounty) }}</span>
          <span v-else-if="stopReentry" class="trm-bounty is-note">停止复活</span>
        </div>
        <p class="trm-next">下一级 {{ nextText }}</p>
        <div class="trm-timer-foot">
          <span>{{ statusText }}</span>
          <span>{{ scopeLabel }}</span>
        </div>
        <div class="trm-timer-stats">
          <div><span>参赛</span><strong>{{ state?.entries ?? "—" }}</strong></div>
          <div><span>剩余</span><strong>{{ state?.playersRemaining ?? "—" }}</strong></div>
          <div><span>奖池</span><strong>{{ prizeText }}</strong></div>
          <div><span>钱圈</span><strong>{{ state?.paidPlaces ?? "—" }}</strong></div>
        </div>
      </section>

      <p v-if="connectionError" class="trm-alert">
        {{ connectionError }}
        <button type="button" class="trm-link-button" @click="connect">重试</button>
      </p>

      <section class="trm-section">
        <header class="trm-section-head">
          <h2>模式与方案</h2>
          <span>{{ libraryMode.name }}</span>
        </header>
        <div class="trm-mode-list">
          <button
            v-for="mode in library.modes"
            :key="mode.id"
            type="button"
            class="trm-mode"
            :class="{ 'is-active': mode.id === library.activeModeId }"
            :disabled="busy"
            @click="switchLibraryMode(mode.id)"
          >
            {{ mode.name }}<small>{{ mode.schemes.length }}</small>
          </button>
          <button type="button" class="trm-mode is-add" :disabled="busy" @click="addingMode = !addingMode">+ 模式</button>
        </div>
        <div v-if="addingMode" class="trm-inline-add">
          <input v-model="modeDraft" maxlength="20" placeholder="新模式名称" />
          <button type="button" class="trm-primary" :disabled="busy" @click="confirmAddMode">新增</button>
          <button type="button" :disabled="busy" @click="addingMode = false">取消</button>
        </div>
        <div class="trm-scheme-list">
          <div
            v-for="scheme in libraryMode.schemes"
            :key="scheme.id"
            class="trm-scheme"
            :class="{ 'is-active': scheme.id === library.activeSchemeId }"
          >
            <button
              type="button"
              class="trm-scheme-main"
              :disabled="busy"
              @click="switchLibraryScheme(library.activeModeId, scheme.id)"
            >
              <strong>{{ scheme.name }}</strong>
              <small>{{ schemeSummary(scheme) }}</small>
            </button>
            <template v-if="pendingDeleteScheme === scheme.id">
              <button type="button" class="trm-scheme-confirm" :disabled="busy" @click="confirmDeleteScheme(scheme.id)">确认</button>
              <button type="button" class="trm-scheme-cancel" @click="pendingDeleteScheme = ''">取消</button>
            </template>
            <button
              v-else
              type="button"
              class="trm-scheme-remove"
              :disabled="busy || libraryMode.schemes.length <= 1"
              aria-label="删除方案"
              @click="pendingDeleteScheme = scheme.id"
            >
              ×
            </button>
          </div>
        </div>
        <div v-if="addingScheme" class="trm-inline-add">
          <input v-model="schemeDraft" maxlength="30" placeholder="新方案名称" />
          <button type="button" class="trm-primary" :disabled="busy" @click="confirmAddScheme">新增</button>
          <button type="button" :disabled="busy" @click="addingScheme = false">取消</button>
        </div>
        <button v-else type="button" class="trm-wide" :disabled="busy" @click="addingScheme = true">
          + 新增方案（复制当前方案）
        </button>
        <p class="trm-hint">方案保存在手机本地，切换后立即下发大屏；级别细节可在赛事控制台编辑。</p>
      </section>

      <section class="trm-section">
        <header class="trm-section-head"><h2>今日幸运手牌</h2><span>开始前选择</span></header>
        <div class="trm-lucky-form">
          <label v-for="(slot, index) in luckyDraft" :key="index">
            <span>第 {{ index + 1 }} 张</span>
            <div>
              <select :value="slot.rank" :disabled="busy" @change="setLuckyRank(index, $event)">
                <option value="">点数</option>
                <option v-for="rank in CARD_RANKS" :key="rank" :value="rank">{{ rank }}</option>
              </select>
              <select :value="slot.suit" :disabled="busy" @change="setLuckySuit(index, $event)">
                <option v-for="suit in CARD_SUITS" :key="suit.value" :value="suit.value">
                  {{ suit.glyph }} {{ suit.label }}
                </option>
              </select>
            </div>
          </label>
        </div>
        <div v-if="luckyCards.length" class="trm-lucky-preview">
          <span
            v-for="(card, index) in luckyCards"
            :key="`${card.rank}-${card.suit}-${index}`"
            class="trm-lucky-card"
            :class="[suitIsRed(card.suit) ? 'is-red' : 'is-black', `is-${index}`]"
          >
            <strong>{{ card.rank }}</strong>
            <em>{{ suitGlyph(card.suit) }}</em>
          </span>
        </div>
        <div class="trm-grid is-2">
          <button type="button" :disabled="busy" @click="randomLuckyHand">随机抽取</button>
          <button type="button" :disabled="busy || !luckyCards.length" @click="clearLuckyHand">清除</button>
        </div>
        <p class="trm-hint">选中的手牌会同步显示在大屏右上角。</p>
      </section>

      <section class="trm-section">
        <header class="trm-section-head"><h2>计时</h2><span>{{ connectionLabel }}</span></header>
        <div class="trm-grid is-2">
          <button type="button" class="trm-primary" :disabled="busy || !state" @click="toggleClock">
            <Pause v-if="state?.status === 'running'" :size="18" />
            <Play v-else :size="18" />
            {{ state?.status === "running" ? "暂停" : state?.status === "paused" ? "继续" : "开始" }}
          </button>
          <button type="button" :disabled="busy || !state" @click="send('next')">下一级</button>
          <button type="button" :disabled="busy || !state" @click="send('prev')">
            <ChevronLeft :size="16" />上一级
          </button>
          <button type="button" :disabled="busy || !state" @click="send('skipBreak')">
            <SkipForward :size="16" />跳过休息
          </button>
          <button type="button" :disabled="busy || !state" @click="send('extend', { ms: 60000 })">+1 分钟</button>
          <button type="button" :disabled="busy || !state" @click="send('extend', { ms: 300000 })">+5 分钟</button>
          <button type="button" :disabled="busy || !state" @click="send(state?.status === 'handForHand' ? 'handForHandOff' : 'handForHandOn')">
            <Hand :size="16" />
            {{ state?.status === "handForHand" ? "结束同步" : "钱圈同步" }}
          </button>
          <button type="button" :disabled="busy" @click="send('undo')"><Undo2 :size="16" />撤销</button>
        </div>
      </section>

      <section class="trm-section">
        <header class="trm-section-head"><h2>现场人数</h2><span>淘汰 / 重购 / 增购</span></header>
        <div class="trm-grid is-3">
          <button type="button" :disabled="busy" @click="send('eliminate', { players: 1 })"><UserMinus :size="16" />淘汰 -1</button>
          <button type="button" :disabled="busy" @click="send('rebuy', { entries: 1 })"><UserPlus :size="16" />重购 +1</button>
          <button type="button" :disabled="busy" @click="send('addon', { entries: 1 })">增购 +1</button>
        </div>
        <div class="trm-fields">
          <label><span>报名人数</span><input v-model.number="entriesDraft" type="number" min="0" inputmode="numeric" @input="countsDirty = true" /></label>
          <label><span>剩余人数</span><input v-model.number="playersDraft" type="number" min="0" inputmode="numeric" @input="countsDirty = true" /></label>
        </div>
        <button type="button" class="trm-wide" :disabled="busy" @click="saveCounts">保存人数</button>
      </section>

      <section class="trm-section">
        <header class="trm-section-head">
          <h2><Users :size="16" />会员名单</h2>
          <span>{{ selectedMembers.length }} 人</span>
        </header>
        <div class="trm-search">
          <input v-model="memberKeyword" type="search" inputmode="search" placeholder="搜索会员手机号" @keyup.enter="searchMembers" />
          <button type="button" :disabled="memberLoading" @click="searchMembers">{{ memberLoading ? "加载中" : "搜索" }}</button>
        </div>
        <p v-if="memberError" class="trm-inline-error">{{ memberError }}</p>
        <div class="trm-member-list">
          <button
            v-for="member in members"
            :key="member.id"
            type="button"
            class="trm-member"
            :class="{ 'is-selected': selectedIds.has(member.id) }"
            @click="toggleMember(member)"
          >
            <span class="trm-avatar">
              <img v-if="member.avatarUrl" :src="member.avatarUrl" alt="" />
              <b v-else>{{ avatarText(member.name) }}</b>
            </span>
            <span class="trm-member-copy">
              <strong>{{ member.name }}</strong>
              <small>{{ member.phone || "未留手机号" }}</small>
            </span>
            <span class="trm-member-check">
              <Check v-if="selectedIds.has(member.id)" :size="16" />
              <span v-else>选择</span>
            </span>
          </button>
          <p v-if="!members.length && !memberLoading" class="trm-empty">搜索并选择参赛会员</p>
        </div>
        <button v-if="members.length < memberTotal" type="button" class="trm-wide is-ghost" :disabled="memberLoading" @click="loadMoreMembers">
          加载更多（{{ members.length }} / {{ memberTotal }}）
        </button>
        <div v-if="selectedMembers.length" class="trm-chips">
          <span v-for="member in selectedMembers" :key="member.id" class="trm-chip">
            {{ member.name }}
            <button type="button" aria-label="移除" @click="removeMember(member.id)"><X :size="12" /></button>
          </span>
        </div>
        <button type="button" class="trm-primary trm-wide" :disabled="busy || !selectedMembers.length" @click="saveRoster">
          保存参赛名单（{{ selectedMembers.length }} 人）
        </button>
        <p v-if="rosterDirty" class="trm-hint">名单有未保存修改</p>
      </section>

      <section class="trm-section">
        <header class="trm-section-head"><h2>赛事信息</h2><span>奖池 / 公告</span></header>
        <div class="trm-fields">
          <label><span>每份奖池</span><input v-model.number="prizeDraft" type="number" min="0" inputmode="numeric" @input="settingsDirty = true" /></label>
          <label><span>保底奖池</span><input v-model.number="guaranteeDraft" type="number" min="0" inputmode="numeric" @input="settingsDirty = true" /></label>
        </div>
        <label class="trm-field-block">
          <span>公告（每行一条）</span>
          <textarea v-model="announcementDraft" rows="3" @input="settingsDirty = true"></textarea>
        </label>
        <button type="button" class="trm-wide" :disabled="busy || !config" @click="saveEventSettings">保存赛事信息</button>
        <p v-if="settingsDirty" class="trm-hint">赛事信息有未保存修改</p>
      </section>

      <section class="trm-section">
        <header class="trm-section-head"><h2>结束</h2><span>谨慎操作</span></header>
        <div class="trm-grid is-2">
          <button type="button" :disabled="busy" @click="confirmFinish"><Flag :size="16" />结束比赛</button>
          <button type="button" :disabled="busy" @click="confirmReset"><RotateCcw :size="16" />重置计时</button>
        </div>
      </section>

      <footer class="trm-foot">
        <p>手机只发送控制命令，计时与数据保存在大屏本机；断网时大屏继续计时。</p>
        <p v-if="!online">大屏超过 15 秒未更新，请检查大屏网络或重新扫码。</p>
      </footer>
    </template>

    <QrScanSheet
      :open="scanOpen"
      @close="scanOpen = false"
      @decoded="handleDecoded"
    />
  </main>
</template>

<style scoped>
.trm-page {
  width: 100%;
  height: var(--app-height);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: calc(var(--safe-top) + 10px) var(--page-edge)
    calc(var(--safe-bottom) + 28px);
  background:
    radial-gradient(52% 36% at 16% 34%, rgba(53, 201, 140, 0.14) 0%, transparent 70%),
    radial-gradient(46% 32% at 88% 58%, rgba(47, 185, 160, 0.12) 0%, transparent 70%),
    radial-gradient(95% 55% at 88% -10%, rgba(95, 227, 176, 0.2) 0%, transparent 60%),
    radial-gradient(70% 45% at 4% 2%, rgba(47, 185, 160, 0.14) 0%, transparent 55%),
    linear-gradient(180deg, #0c1814 0%, var(--canvas) 44%, #040908 100%);
  color: var(--ink);
  font-family: var(--font-sans);
}

.trm-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-inline: calc(var(--page-edge) * -1);
  padding: 8px var(--page-edge) 12px;
  background: transparent;
}

.trm-icon-button {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--ink);
  transition: background-color 180ms ease, color 180ms ease;
}

.trm-icon-button:active {
  background: var(--surface-3);
}

.trm-brand-mark {
  flex: none;
  width: 28px;
  height: 28px;
  background: linear-gradient(150deg, #9af7c8, #35c98c);
  -webkit-mask: url("/scalebar-mark.svg") center / contain no-repeat;
  mask: url("/scalebar-mark.svg") center / contain no-repeat;
  filter: drop-shadow(0 0 10px rgba(53, 201, 140, 0.55));
}

.trm-head-copy {
  min-width: 0;
  flex: 1;
}

.trm-head-copy p {
  margin: 0 0 2px;
  color: var(--accent-blue);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.16em;
}

.trm-head-copy h1 {
  margin: 0;
  color: var(--ink-deep);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1;
}

.trm-connection {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 6px 10px;
  border: 0;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--ink-soft);
  font-size: 10px;
  font-weight: 500;
  white-space: nowrap;
}

.trm-connection.is-online {
  background: rgba(125, 242, 186, 0.14);
  color: var(--success);
}

.trm-connection.is-error {
  background: rgba(255, 107, 122, 0.14);
  color: var(--danger);
}

/* landing */
.trm-landing {
  margin-top: 12px;
  padding: 22px 18px;
  border: 0;
  border-radius: var(--radius-xl);
  background:
    var(--glass-sheen),
    linear-gradient(160deg, rgba(95, 227, 176, 0.16) 0%, var(--glass-base) 64%);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: var(--glass-blur);
  backdrop-filter: var(--glass-blur);
}

.trm-eyebrow {
  color: var(--accent-blue);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.16em;
}

.trm-landing h2 {
  margin: 8px 0 10px;
  color: var(--ink-deep);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.05;
}

.trm-landing p {
  margin: 0 0 18px;
  color: var(--ink-soft);
  font-size: 13px;
  font-weight: 400;
  line-height: 1.65;
}

.trm-primary,
.trm-grid button,
.trm-wide,
.trm-search button,
.trm-inline-add button,
.trm-scheme-confirm,
.trm-scheme-cancel {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 46px;
  padding: 10px 16px;
  border: 0;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.15;
  transition:
    transform 150ms cubic-bezier(0.22, 1, 0.36, 1),
    background-color 180ms ease,
    box-shadow 180ms ease;
}

.trm-primary,
.trm-grid button.trm-primary {
  border: 0;
  background: linear-gradient(135deg, #9af7c8 0%, #35c98c 100%);
  color: #04160f;
  font-weight: 600;
  box-shadow:
    0 16px 34px rgba(53, 201, 140, 0.26),
    inset 0 1px 0 rgba(255, 255, 255, 0.28);
}

.trm-primary:active,
.trm-grid button:active,
.trm-wide:active,
.trm-search button:active,
.trm-inline-add button:active {
  transform: scale(0.98);
}

.trm-primary:not(:disabled):active {
  background: linear-gradient(135deg, #8cf0bd 0%, #2bb87e 100%);
}

.trm-page button:disabled {
  opacity: 0.42;
}

.trm-scope {
  margin: 12px 0 0 !important;
  color: var(--ink-faint) !important;
  font-size: 11px !important;
  font-weight: 400 !important;
  text-align: center;
}

/* timer */
.trm-timer-card {
  margin-top: 4px;
  padding: 18px;
  border: 0;
  border-radius: var(--radius-xl);
  background:
    var(--glass-sheen),
    radial-gradient(90% 70% at 50% -10%, rgba(95, 227, 176, 0.2) 0%, transparent 68%),
    linear-gradient(160deg, rgba(16, 36, 29, 0.78), rgba(8, 20, 16, 0.72));
  color: var(--ink);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: var(--glass-blur);
  backdrop-filter: var(--glass-blur);
}

.trm-timer-card.is-break {
  background:
    var(--glass-sheen),
    radial-gradient(90% 70% at 50% -10%, rgba(47, 185, 160, 0.22) 0%, transparent 68%),
    linear-gradient(160deg, rgba(14, 34, 36, 0.8), rgba(8, 20, 18, 0.72));
}

.trm-timer-card.is-paused {
  box-shadow:
    var(--glass-shadow),
    inset 0 0 0 1px rgba(255, 107, 122, 0.45);
}

.trm-timer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--ink-soft);
  font-size: 11px;
  font-weight: 500;
}

.trm-timer-id {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.trm-timer-id > span {
  overflow: hidden;
  color: var(--ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trm-timer-id small {
  flex: none;
  padding: 3px 8px;
  border: 0;
  border-radius: 999px;
  background: rgba(125, 242, 186, 0.14);
  color: var(--success);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.08em;
}

.trm-rescan {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 32px !important;
  padding: 4px 10px !important;
  border: 0 !important;
  border-radius: 999px !important;
  background: rgba(255, 255, 255, 0.06) !important;
  color: var(--ink-soft) !important;
  font-size: 10px !important;
  font-weight: 500 !important;
}

.trm-level {
  margin: 12px 0 0;
  color: var(--success);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.14em;
}

.trm-clock {
  margin: 2px 0 0;
  color: var(--ink-deep);
  font-family: var(--font-sans);
  font-size: clamp(64px, 19vw, 88px);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  letter-spacing: -0.05em;
  line-height: 0.98;
  text-shadow: 0 0 40px rgba(53, 201, 140, 0.28);
}

.trm-progress {
  display: flex;
  gap: 3px;
  width: 100%;
  height: 6px;
  margin: 12px 0 10px;
}

.trm-progress span {
  flex: 1;
  height: 100%;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
}

.trm-progress span.lit {
  background: linear-gradient(90deg, #9af7c8, #35c98c);
  box-shadow: 0 0 10px rgba(53, 201, 140, 0.35);
}

.trm-progress span.next-out {
  background: #9af7c8;
  box-shadow: 0 0 12px rgba(125, 242, 186, 0.6);
  animation: trm-next-out 1.15s ease-in-out infinite;
}

.trm-blind {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  margin-top: 8px;
}

.trm-blind strong {
  color: var(--ink-deep);
  font-family: var(--font-sans);
  font-size: 26px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.trm-blind span {
  padding: 4px 9px;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  color: var(--ink-soft);
  font-size: 10px;
  font-weight: 500;
}

.trm-blind .trm-bounty {
  background: rgba(125, 242, 186, 0.14);
  color: var(--success);
}

.trm-blind .trm-bounty.is-note {
  background: rgba(255, 255, 255, 0.06);
  color: var(--ink-faint);
}

.trm-next {
  margin: 8px 0 0;
  color: var(--ink-faint);
  font-size: 11px;
  font-weight: 400;
}

.trm-timer-foot {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--divider);
  color: var(--ink-faint);
  font-size: 10px;
  font-weight: 500;
}

.trm-timer-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.trm-timer-stats div {
  padding: 10px 12px;
  border: 0;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.045);
}

.trm-timer-stats span {
  display: block;
  color: var(--ink-faint);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.08em;
}

.trm-timer-stats strong {
  display: block;
  margin-top: 2px;
  overflow: hidden;
  color: var(--ink-deep);
  font-family: var(--font-sans);
  font-size: 18px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* sections */
.trm-section {
  margin-top: 12px;
  padding: 16px;
  border: 0;
  border-radius: var(--radius-lg);
  background:
    var(--glass-sheen),
    linear-gradient(170deg, rgba(255, 255, 255, 0.05) 0%, var(--glass-base) 58%);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: var(--glass-blur);
  backdrop-filter: var(--glass-blur);
}

.trm-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.trm-section-head h2 {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--ink-deep);
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.trm-section-head h2::before {
  content: "";
  width: 6px;
  height: 6px;
  margin-right: 4px;
  border-radius: 50%;
  background: var(--success);
  box-shadow: 0 0 10px rgba(125, 242, 186, 0.7);
}

.trm-section-head > span {
  color: var(--ink-faint);
  font-size: 11px;
  font-weight: 400;
}

.trm-grid {
  display: grid;
  gap: 8px;
}

.trm-grid.is-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.trm-grid.is-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.trm-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 10px;
}

.trm-fields label,
.trm-field-block {
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: var(--ink-faint);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.06em;
}

.trm-field-block {
  margin-top: 10px;
}

.trm-page input,
.trm-page textarea,
.trm-lucky-form select,
.trm-inline-add input {
  width: 100%;
  padding: 12px 14px;
  border: 0;
  border-radius: 14px;
  background: var(--surface-2);
  color: var(--ink);
  font: inherit;
  font-size: 16px;
  font-weight: 500;
}

.trm-page textarea {
  resize: vertical;
  line-height: 1.55;
}

.trm-page input::placeholder,
.trm-page textarea::placeholder,
.trm-inline-add input::placeholder {
  color: var(--ink-faint);
}

.trm-page input:focus,
.trm-page textarea:focus,
.trm-lucky-form select:focus,
.trm-inline-add input:focus {
  outline: none;
  box-shadow: 0 0 0 2px rgba(125, 242, 186, 0.38);
}

.trm-wide {
  width: 100%;
  margin-top: 10px;
}

.trm-wide.is-ghost {
  background: rgba(255, 255, 255, 0.045);
  color: var(--ink-soft);
}

.trm-alert {
  margin: 10px 0 0;
  padding: 12px 14px;
  border: 0;
  border-radius: 16px;
  background: rgba(255, 107, 122, 0.12);
  color: var(--danger);
  font-size: 11px;
  font-weight: 400;
  line-height: 1.55;
}

.trm-link-button {
  margin-left: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--success);
  font-size: 11px;
  font-weight: 500;
  text-decoration: underline;
}

.trm-search {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}

.trm-search button {
  min-height: 46px;
  padding: 0 16px;
}

/* members */
.trm-member-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  max-height: 280px;
  margin-top: 10px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.trm-member {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 58px !important;
  padding: 10px 4px !important;
  border: 0;
  border-bottom: 1px solid var(--divider);
  border-radius: 0;
  background: transparent;
  color: var(--ink);
  text-align: left;
}

.trm-member.is-selected {
  border-color: transparent !important;
  border-radius: 16px;
  background: rgba(125, 242, 186, 0.1) !important;
}

.trm-avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 38px;
  height: 38px;
  overflow: hidden;
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
}

.trm-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.trm-member-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.trm-member-copy strong {
  overflow: hidden;
  color: var(--ink);
  font-size: 15px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trm-member-copy small {
  color: var(--ink-faint);
  font-size: 12px;
  font-weight: 400;
}

.trm-member-check {
  display: grid;
  place-items: center;
  flex: none;
  color: var(--ink-faint);
  font-size: 10px;
  font-weight: 500;
}

.trm-member.is-selected .trm-member-check {
  color: var(--success);
}

.trm-empty {
  margin: 16px 0;
  color: var(--ink-faint);
  font-size: 12px;
  text-align: center;
}

.trm-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.trm-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border: 0;
  border-radius: 999px;
  background: rgba(125, 242, 186, 0.12);
  color: var(--success);
  font-size: 11px;
  font-weight: 500;
}

.trm-chip button {
  display: grid;
  place-items: center;
  min-height: 18px !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  color: var(--success) !important;
}

.trm-hint,
.trm-inline-error {
  margin: 10px 0 0;
  color: var(--ink-faint);
  font-size: 11px;
  font-weight: 400;
}

.trm-inline-error {
  color: var(--danger);
}

.trm-foot {
  margin: 18px 0 0;
  color: var(--ink-faint);
  font-size: 11px;
  font-weight: 400;
  line-height: 1.65;
  text-align: center;
}

.trm-foot p {
  margin: 4px 0;
}

/* modes & schemes */
.trm-mode-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.trm-mode {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 13px;
  border: 0;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 500;
}

.trm-mode small {
  color: var(--ink-faint);
  font-size: 9px;
}

.trm-mode.is-active {
  background: linear-gradient(135deg, #9af7c8 0%, #35c98c 100%);
  color: #04160f;
  font-weight: 600;
  box-shadow: 0 10px 24px rgba(53, 201, 140, 0.22);
}

.trm-mode.is-active small {
  color: rgba(4, 22, 15, 0.6);
}

.trm-mode.is-add {
  background: rgba(125, 242, 186, 0.1);
  color: var(--success);
}

.trm-scheme-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.trm-scheme {
  display: flex;
  align-items: stretch;
  gap: 6px;
  padding: 4px;
  border: 0;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.04);
}

.trm-scheme.is-active {
  background: rgba(125, 242, 186, 0.12);
}

.trm-scheme-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  padding: 9px 12px;
  border: 0;
  border-radius: 14px;
  background: transparent;
  color: var(--ink);
  text-align: left;
}

.trm-scheme-main strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trm-scheme-main small {
  overflow: hidden;
  color: var(--ink-faint);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trm-scheme-remove {
  flex: none;
  width: 38px;
  min-height: 42px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-faint);
  font-size: 20px;
  line-height: 1;
}

.trm-scheme-remove:active {
  background: rgba(255, 107, 122, 0.16);
  color: var(--danger);
}

.trm-scheme-confirm,
.trm-scheme-cancel {
  flex: none;
  min-height: 40px;
  padding: 0 12px;
  font-size: 11px;
}

.trm-scheme-confirm {
  background: linear-gradient(135deg, #9af7c8 0%, #35c98c 100%);
  color: #04160f;
  font-weight: 600;
}

.trm-scheme-cancel {
  background: var(--surface-2);
  color: var(--ink-soft);
}

.trm-inline-add {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.trm-inline-add input {
  flex: 1;
  min-width: 150px;
  min-height: 42px;
  padding: 10px 14px;
  font-size: 13px;
}

.trm-inline-add button {
  min-height: 42px;
  padding: 0 14px;
  font-size: 12px;
}

/* lucky hand */
.trm-lucky-form {
  display: grid;
  gap: 10px;
}

.trm-lucky-form label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--ink-soft);
  font-size: 12px;
}

.trm-lucky-form label > div {
  display: flex;
  gap: 6px;
}

.trm-lucky-form select {
  min-width: 90px;
  min-height: 38px;
  padding: 6px 10px;
  font-size: 12px;
}

.trm-lucky-preview {
  display: flex;
  gap: 10px;
  margin: 14px 0 10px;
}

.trm-lucky-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 76px;
  border: 0;
  border-radius: 10px;
  background: linear-gradient(158deg, #fffdf7, #e8e3d8);
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.4);
  color: #101010;
}

.trm-lucky-card.is-red {
  color: #d20800;
}

.trm-lucky-card.is-0 {
  transform: rotate(-6deg);
}

.trm-lucky-card.is-1 {
  transform: rotate(5deg) translateY(3px);
}

.trm-lucky-card strong {
  position: absolute;
  top: 5px;
  left: 6px;
  font-size: 14px;
  line-height: 1;
}

.trm-lucky-card em {
  font-size: 25px;
  font-style: normal;
  line-height: 1;
}

@keyframes trm-next-out {
  0%,
  100% {
    opacity: 0.15;
  }
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .trm-progress span.next-out {
    animation: none;
  }
}
</style>
