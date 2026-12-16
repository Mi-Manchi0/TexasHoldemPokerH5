<script setup lang="ts">
import {
	ArrowRightOutlined,
	CheckCircleFilled,
	CloseOutlined,
	CoffeeOutlined,
	CrownOutlined,
	DownloadOutlined,
	EditOutlined,
	QrcodeOutlined,
	ShopOutlined,
	TableOutlined,
	UploadOutlined,
} from "@ant-design/icons-vue"
import { message } from "ant-design-vue"
import { useBottomSheet } from "@/hooks/useBottomSheet"
import { Bell, Settings } from "lucide-vue-next"
import QrScanner from "qr-scanner"
import {
	computed,
	nextTick,
	onBeforeUnmount,
	onMounted,
	ref,
	watch,
} from "vue"
import { useRoute, useRouter } from "vue-router"
import brandMarkUrl from "@/assets/bgc.jpg"
import inBusinessIconUrl from "@/assets/Inbusiness.svg"
import outBusinessIconUrl from "@/assets/outBusiness.svg"
import TableSeatPicker from "@/components/TableSeatPicker.vue"
import {
	getApiOrderV1Orders,
	getApiCouponV1MemberCoupons,
	getApiMemberV1MembersById,
	getApiMemberV1StoredWines,
	getApiOrderV1TableSessions,
	getApiTableV1Reservations,
	getApiTicketV1Tickets,
	getApiWalletV1Accounts,
	postApiOrderV1TableSessionsCancel,
	postApiOrderV1TableSessionsCheckout,
	postApiCouponV1MemberCouponsUse,
	postApiStoreV1BusinessClose,
	postApiStoreV1BusinessOpen,
	postApiTableV1ReservationsComplete,
	postApiTableV1ReservationsArrive,
	putApiOrderV1OrdersBatchComplete,
	putApiTicketV1TicketsBatchComplete,
	type GetApiOrderV1OrdersResponse,
	type GetApiOrderV1TableSessionsResponse,
	type GetApiTableV1ReservationsResponse,
	type GetApiTicketV1TicketsResponse,
	type PostApiStoreV1BusinessCurrentResponse,
} from "@/services/basis/basis"
import { useOrgScopeStore } from "@/stores/orgScope"
import type { OrgScopeSelection } from "@/stores/orgScope"
import { useTableSeatStore } from "@/stores/tableSeat"
import type { TableSeatSelection } from "@/stores/tableSeat"
import { normalizeUrl } from "@/utils"
import {
	decodeQrFromImage,
	resolveArriveVerifyFromRaw,
	isMemberQrValue,
	parseMemberQrPayload,
	type VerifyBusinessType,
} from "@/utils/arriveVerify"
import {
	getUserInfo,
	refreshUserInfo,
	type AuthUserInfo,
} from "@/utils/auth"

type ApiOrder = NonNullable<
	GetApiOrderV1OrdersResponse["orders"]
>[number]
type ApiOrderWithTimestamps = ApiOrder & {
	createdAt?: string
	updatedAt?: string
}
type CurrentBusiness = NonNullable<
	PostApiStoreV1BusinessCurrentResponse["business"]
>
type ClosingReservation = NonNullable<
	GetApiTableV1ReservationsResponse["reservations"]
>[number]
type ClosingTicket = NonNullable<
	GetApiTicketV1TicketsResponse["tickets"]
>[number]
type ClosingOrder = NonNullable<
	GetApiOrderV1OrdersResponse["orders"]
>[number]
type ClosingTableSession = NonNullable<
	GetApiOrderV1TableSessionsResponse["sessions"]
>[number]
type ClosingCategory = "reservations" | "tickets" | "orders"
type ClosingDetailCategory = ClosingCategory | "tableSessions"
type ClosingPaymentMethod = "cash" | "wechat" | "gold" | "free"
type JsonRecord = Record<string, unknown>
type OrderStatusTone = "done" | "live" | "making" | "pending"
type MemberDetail = NonNullable<
	Awaited<ReturnType<typeof getApiMemberV1MembersById>>["member"]
>

interface MemberScanProfile {
	member: MemberDetail
	points: string
	gold: string
	storedWineQuantity: number
	couponCount: number
	timestampWarning: string
}

interface LatestOrderItem {
	key: string
	name: string
	quantity: string
	totalPrice: string
	unitPrice: string
}

interface LatestOrderCard {
	amount: string
	dailySeqLabel: string
	hasMoreItems: boolean
	items: LatestOrderItem[]
	meta: string
	status: string
	statusTone: OrderStatusTone
	time: string
	title: string
}

const HOME_LATEST_ORDER_ITEM_PREVIEW_LIMIT = 3
const HOME_LATEST_ORDER_PAGE_SIZE = 20

const router = useRouter()
const route = useRoute()
const orgScopeStore = useOrgScopeStore()
const tableSeatStore = useTableSeatStore()
const userInfo = ref<AuthUserInfo | null>(getUserInfo())
const normalizedBrandMarkUrl = normalizeUrl(brandMarkUrl)
const displayName = computed(
	() => userInfo.value?.name || userInfo.value?.phone || "玩家",
)
const selectedScope = computed(() => orgScopeStore.selected)
const currentBusiness = computed(() => orgScopeStore.currentBusiness)
const scopeCardTitle = computed(() => {
	if (orgScopeStore.loading && !selectedScope.value)
		return "组织加载中"

	return selectedScope.value?.storeName || "暂无可用门店"
})

const isTablePickerOpen = ref(false)
const isScopePickerOpen = ref(false)
const businessStatusChanging = ref(false)
const businessCardFlipping = ref(false)
const isBusinessClosingOpen = ref(false)
const businessClosingLoading = ref(false)
	const businessClosingError = ref("")
	const businessClosingAction = ref<ClosingCategory | "">("")
	const businessClosingDetail = ref<ClosingDetailCategory | "">("")
	const closingReservations = ref<ClosingReservation[]>([])
	const closingTickets = ref<ClosingTicket[]>([])
	const closingOrders = ref<ClosingOrder[]>([])
	const closingTableSessions = ref<ClosingTableSession[]>([])
	const closingTableSessionAction = ref("")
	const closingCheckoutSession = ref<ClosingTableSession | null>(null)
	const closingCheckoutPaymentMethod = ref<ClosingPaymentMethod>("cash")
const latestOrder = ref<ApiOrder | null>(null)
const latestOrderLoading = ref(false)
const latestOrderError = ref("")
const isArriveVerifyCardOpen = ref(false)
const isArriveManualOpen = ref(false)
const isArriveScannerOpen = ref(false)
const arriveVerifyCode = ref("")
const arriveManualVerifyType = ref<VerifyBusinessType>("arrive")
const arriveScanMessage = ref("")
const arriveScanning = ref(false)
const arriveImageScanning = ref(false)
const arriveVerifying = ref(false)
const memberScanLoading = ref(false)
const memberScanProfile = ref<MemberScanProfile | null>(null)
const arriveManualInputRef = ref<HTMLInputElement | null>(null)
const arriveVerifyPanelRef = ref<HTMLElement | null>(null)
const arriveScannerVideoRef = ref<HTMLVideoElement | null>(null)
const arriveImageInputRef = ref<HTMLInputElement | null>(null)
const isWineStorageCardOpen = ref(false)
const wineStoragePanelRef = ref<HTMLElement | null>(null)

let latestOrderRequestId = 0
let arriveScannerSessionId = 0
let arriveQrScanner: QrScanner | null = null

const reloadUserInfo = async () => {
	try {
		userInfo.value = await refreshUserInfo()
	} catch {
		userInfo.value = getUserInfo()
	}
}

onMounted(() => {
	void reloadUserInfo()
})

const focusArriveVerifyPanel = () => {
	void nextTick(() => {
		arriveVerifyPanelRef.value?.focus({
			preventScroll: true,
		})
	})
}

const focusArriveManualInput = () => {
	void nextTick(() => {
		arriveManualInputRef.value?.focus({
			preventScroll: true,
		})
	})
}

const focusWineStoragePanel = () => {
	void nextTick(() => {
		wineStoragePanelRef.value?.focus({
			preventScroll: true,
		})
	})
}

const normalizeText = (value: unknown) => {
	if (value === undefined || value === null) return ""

	return String(value).trim()
}

const normalizeStatus = (value: unknown) =>
	normalizeText(value).toLowerCase()

const canOperateArriveStore = (storeId: string) => {
	const scope = selectedScope.value
	const targetStoreId = normalizeText(storeId)
	if (!scope?.merchantId || !targetStoreId) return false
	if (scope.storeId === targetStoreId) return true

	return orgScopeStore.availableSelections.some(
		selection =>
			selection.merchantId === scope.merchantId &&
			selection.storeId === targetStoreId,
	)
}

const resolveArriveRawValue = (rawValue: string) =>
	resolveArriveVerifyFromRaw(rawValue, {
		canOperateStore: canOperateArriveStore,
		merchantId: selectedScope.value?.merchantId || "",
	})

const ensureArriveVerifyScope = () => {
	if (selectedScope.value?.merchantId && selectedScope.value?.storeId)
		return true

	if (!orgScopeStore.loaded && !orgScopeStore.loading) {
		void orgScopeStore.loadMyScopes().catch(() => {
			message.error("组织范围加载失败，请稍后重试")
		})
	}

	message.warning("请先选择可核验门店")
	return false
}

const ensureWineStorageScope = () => {
	if (selectedScope.value?.merchantId && selectedScope.value?.storeId)
		return true

	if (!orgScopeStore.loaded && !orgScopeStore.loading) {
		void orgScopeStore.loadMyScopes().catch(() => {
			message.error("组织范围加载失败，请稍后重试")
		})
	}

	message.warning("请先选择存取酒门店")
	return false
}

const switchArriveStore = (storeId: string) => {
	const scope = selectedScope.value
	const targetStoreId = normalizeText(storeId)

	if (!scope || !targetStoreId || scope.storeId === targetStoreId)
		return true

	const selection = orgScopeStore.findSelection(
		scope.merchantId,
		targetStoreId,
	)
	if (!selection) return false

	orgScopeStore.applySelection(selection)
	tableSeatStore.clearSelectedSeat()
	return true
}

const stopArriveScanner = () => {
	arriveScannerSessionId += 1

	if (arriveQrScanner) {
		arriveQrScanner.destroy()
		arriveQrScanner = null
	}

	const video = arriveScannerVideoRef.value
	if (video) {
		video.pause()
		video.srcObject = null
	}

	arriveScanning.value = false
}

const resetArriveVerifyCard = () => {
	stopArriveScanner()
	isArriveScannerOpen.value = false
	arriveVerifyCode.value = ""
	arriveManualVerifyType.value = "arrive"
	arriveScanMessage.value = ""
	isArriveManualOpen.value = false
}

const closeMemberScanProfile = () => {
	if (memberScanLoading.value) return
	memberScanProfile.value = null
}

const parseQrTimestamp = (value: string) => {
	const text = normalizeText(value)
	if (!text) return null

	if (/^\d{10,13}$/.test(text)) {
		const milliseconds = text.length === 10 ? Number(text) * 1000 : Number(text)
		const date = new Date(milliseconds)
		return Number.isNaN(date.getTime()) ? null : date
	}

	const date = new Date(text.replace(" ", "T"))
	return Number.isNaN(date.getTime()) ? null : date
}

const getMemberQrTimestampWarning = (timestamp: string) => {
	const date = parseQrTimestamp(timestamp)
	if (!date) return "会员码时间戳缺失或无法识别，请向会员确认二维码是否为当日生成"

	const today = new Date()
	if (
		date.getFullYear() === today.getFullYear() &&
		date.getMonth() === today.getMonth() &&
		date.getDate() === today.getDate()
	) {
		return ""
	}

	return "该会员码不是今日生成，请向会员确认后再继续操作"
}

const formatMemberRegistrationDate = (value?: string) => {
	const date = value ? new Date(value.replace(" ", "T")) : null
	if (!date || Number.isNaN(date.getTime())) return "--"

	return date.toLocaleDateString("zh-CN", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	})
}

const formatMemberAmount = (value: string | number | undefined) => {
	const number = Number(value)
	if (!Number.isFinite(number)) return "0"

	return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 }).format(number)
}

const formatMemberLevel = (member: MemberDetail) => {
	const levelName = normalizeText(member.level?.levelName)
	if (/\bV\s*\d+/i.test(levelName)) return levelName

	const levelNumber = Number(member.level?.sort)
	const versionLabel = Number.isFinite(levelNumber) && levelNumber >= 0
		? `V${levelNumber}`
		: "V0"

	return levelName ? `${versionLabel} ${levelName}` : `${versionLabel} 普通会员`
}

const loadMemberScanProfile = async (rawValue: string) => {
	const payload = parseMemberQrPayload(rawValue)
	if (!payload) {
		if (!isMemberQrValue(rawValue)) return false

		arriveScanMessage.value = "会员码格式不正确，请确认会员、商户和门店参数"
		message.warning(arriveScanMessage.value)
		return true
	}

	const scope = selectedScope.value
	if (!scope || payload.merchantId !== scope.merchantId || payload.storeId !== scope.storeId) {
		arriveScanMessage.value = "该会员码的商户/门店与当前扫码账号不一致"
		message.warning(arriveScanMessage.value)
		return true
	}

	stopArriveScanner()
	isArriveScannerOpen.value = false
	memberScanLoading.value = true
	arriveScanMessage.value = "正在查询会员信息"

	const requestOptions = {
		errorMessageMode: "none" as const,
		headers: { "x-store-id": scope.storeId },
	}

	try {
		const [memberResult, walletResult, wineResult, couponResult] = await Promise.all([
			getApiMemberV1MembersById({ id: payload.memberId }, requestOptions),
			getApiWalletV1Accounts(
				{ "pageRequest.page": 1, "pageRequest.pageSize": 1, memberId: payload.memberId, merchantId: scope.merchantId },
				requestOptions,
			),
			getApiMemberV1StoredWines(
				{ "pageRequest.page": 1, "pageRequest.pageSize": 1000, memberId: payload.memberId, merchantId: scope.merchantId, status: "active", storeId: scope.storeId },
				requestOptions,
			),
			getApiCouponV1MemberCoupons(
				{ "pageRequest.page": 1, "pageRequest.pageSize": 1, memberId: payload.memberId, merchantId: scope.merchantId, status: "available" },
				requestOptions,
			),
		])

		const member = memberResult.member
		if (!member || normalizeText(member.merchantId) !== scope.merchantId) {
			throw new Error("Member scope mismatch")
		}

		const wallet = walletResult.wallets?.[0]
		memberScanProfile.value = {
			member,
			points: normalizeText(wallet?.pointsBalance) || normalizeText(member.currentPoints) || "0",
			gold: normalizeText(wallet?.goldBalance) || "0",
			storedWineQuantity: (wineResult.wines ?? []).reduce(
				(total, wine) => total + (Number(wine.remainingQuantity) || 0),
				0,
			),
			couponCount: Number(couponResult.pageReply?.total) || couponResult.coupons?.length || 0,
			timestampWarning: getMemberQrTimestampWarning(payload.timestamp),
		}
		arriveScanMessage.value = ""
		return true
	} catch {
		arriveScanMessage.value = "会员信息查询失败，请确认会员码有效后重试"
		message.error(arriveScanMessage.value)
		return true
	} finally {
		memberScanLoading.value = false
	}
}

const toggleArriveVerifyCard = () => {
	if (isArriveVerifyCardOpen.value) {
		if (
			!arriveScanning.value &&
			!arriveImageScanning.value &&
			!arriveVerifying.value
		) {
			isArriveVerifyCardOpen.value = false
			resetArriveVerifyCard()
		}
		return
	}

	if (!ensureArriveVerifyScope()) return

	resetArriveVerifyCard()
	isArriveVerifyCardOpen.value = true
	focusArriveVerifyPanel()
}

const openArriveVerifyCard = () => {
	if (isArriveVerifyCardOpen.value) {
		focusArriveVerifyPanel()
		return
	}

	if (!ensureArriveVerifyScope()) return

	resetArriveVerifyCard()
	isArriveVerifyCardOpen.value = true
	focusArriveVerifyPanel()
}

const closeArriveVerifyCard = () => {
	if (
		arriveScanning.value ||
		arriveImageScanning.value ||
		arriveVerifying.value
	)
		return

	isArriveVerifyCardOpen.value = false
	resetArriveVerifyCard()
}

const closeWineStorageCard = () => {
	isWineStorageCardOpen.value = false
}

const toggleWineStorageCard = () => {
	if (isWineStorageCardOpen.value) {
		closeWineStorageCard()
		return
	}

	if (!ensureWineStorageScope()) return

	isWineStorageCardOpen.value = true
	focusWineStoragePanel()
}

const handleArriveVerifyFocusOut = (event: FocusEvent) => {
	if (
		isArriveManualOpen.value ||
		isArriveScannerOpen.value ||
		arriveScanning.value ||
		arriveImageScanning.value ||
		arriveVerifying.value
	) {
		return
	}

	const currentTarget = event.currentTarget as HTMLElement
	const nextTarget = event.relatedTarget as Node | null

	if (nextTarget && currentTarget.contains(nextTarget)) return

	window.setTimeout(() => {
		const activeElement = document.activeElement
		if (activeElement && currentTarget.contains(activeElement)) return
		if (!document.hasFocus()) return

		closeArriveVerifyCard()
	})
}

const handleWineStorageFocusOut = (event: FocusEvent) => {
	const currentTarget = event.currentTarget as HTMLElement
	const nextTarget = event.relatedTarget as Node | null

	if (nextTarget && currentTarget.contains(nextTarget)) return

	window.setTimeout(() => {
		const activeElement = document.activeElement
		if (activeElement && currentTarget.contains(activeElement)) return
		if (!document.hasFocus()) return

		closeWineStorageCard()
	})
}

const handleArriveVerifyOutsidePointerDown = (
	event: PointerEvent,
) => {
	const target = event.target as Node | null

	if (
		isArriveVerifyCardOpen.value &&
		!isArriveManualOpen.value &&
		!isArriveScannerOpen.value &&
		!arriveScanning.value &&
		!arriveImageScanning.value &&
		!arriveVerifying.value
	) {
		const panel = arriveVerifyPanelRef.value
		if (panel && (!target || !panel.contains(target))) {
			closeArriveVerifyCard()
		}
	}

	if (isWineStorageCardOpen.value) {
		const panel = wineStoragePanelRef.value
		if (panel && (!target || !panel.contains(target))) {
			closeWineStorageCard()
		}
	}
}

window.addEventListener(
	"pointerdown",
	handleArriveVerifyOutsidePointerDown,
	true,
)

onBeforeUnmount(() => {
	window.removeEventListener(
		"pointerdown",
		handleArriveVerifyOutsidePointerDown,
		true,
	)
	stopArriveScanner()
})

const openManualArriveInput = () => {
	if (!ensureArriveVerifyScope() || arriveImageScanning.value) return

	stopArriveScanner()
	isArriveScannerOpen.value = false
	isArriveManualOpen.value = true
	arriveScanMessage.value = ""
	focusArriveManualInput()
}

const closeManualArriveInput = () => {
	if (arriveVerifying.value) return

	isArriveManualOpen.value = false
	arriveVerifyCode.value = ""
	arriveScanMessage.value = ""
	focusArriveVerifyPanel()
}

const openWineStoragePage = async (mode: "deposit" | "withdraw") => {
	if (!ensureWineStorageScope()) return

	closeWineStorageCard()
	await router.push({
		name: "wine-storage",
		query: {
			mode,
		},
	})
}

const refreshHomeAfterArriveVerify = async () => {
	const scope = selectedScope.value

	if (scope) {
		await orgScopeStore
			.loadCurrentBusiness(scope)
			.catch(() => undefined)
	}

	void loadLatestOrder()
}

const submitArriveVerify = async (
	rawValue?: string,
	preferredStoreId?: string,
	selectedBusinessType?: VerifyBusinessType,
) => {
	if (!ensureArriveVerifyScope() || arriveVerifying.value) return

	const resolved = resolveArriveRawValue(
		rawValue ?? arriveVerifyCode.value,
	)

	if (resolved.status === "empty") {
		message.warning("请输入核验码")
		return
	}

	if (resolved.status === "invalid") {
		arriveScanMessage.value = resolved.message
		message.warning(resolved.message)
		return
	}

	if (resolved.storeId && !switchArriveStore(resolved.storeId)) {
		arriveScanMessage.value = "该核验码的商户/门店不在操作权限内"
		message.warning(arriveScanMessage.value)
		return
	}

	const verifyStoreId = normalizeText(
		resolved.storeId ||
			preferredStoreId ||
			selectedScope.value?.storeId,
	)
	if (!verifyStoreId) {
		message.warning("请先选择核验门店")
		return
	}

	arriveVerifying.value = true
	arriveVerifyCode.value = resolved.businessId
	const businessType = selectedBusinessType || resolved.businessType
	const isGiftCoupon = businessType === "giftCoupon"
	arriveScanMessage.value = isGiftCoupon
		? "正在核销礼品券"
		: "正在核验到店"

	try {
		const requestOptions = {
			errorMessageMode: "none" as const,
			headers: {
				"x-store-id": verifyStoreId,
			},
		}

		if (isGiftCoupon) {
			await postApiCouponV1MemberCouponsUse(
				{
					memberCouponId: resolved.businessId,
					operatorId: normalizeText(userInfo.value?.id) || undefined,
					remark: "首页扫码核销",
				},
				requestOptions,
			)
		} else {
			await postApiTableV1ReservationsArrive(
				{ id: resolved.businessId },
				requestOptions,
			)
		}
		message.success(isGiftCoupon ? "礼品券核销成功" : "到店核验成功")
		isArriveVerifyCardOpen.value = false
		resetArriveVerifyCard()
		await refreshHomeAfterArriveVerify()
	} catch {
		arriveScanMessage.value = isGiftCoupon
			? "礼品券核销失败，请确认礼品券是否有效"
			: "到店核验失败，请确认核验码是否有效"
		message.error(arriveScanMessage.value)
	} finally {
		arriveVerifying.value = false
	}
}

const resolveArriveScannedValue = async (rawValue: string) => {
	if (arriveVerifying.value) return true
	if (await loadMemberScanProfile(rawValue)) return true

	const resolved = resolveArriveRawValue(rawValue)

	if (resolved.status === "empty") return false

	if (resolved.status === "invalid") {
		arriveScanMessage.value = resolved.message
		message.warning(resolved.message)
		return true
	}

	if (resolved.storeId && !switchArriveStore(resolved.storeId)) {
		arriveScanMessage.value = "该核验码的商户/门店不在操作权限内"
		message.warning(arriveScanMessage.value)
		return true
	}

	arriveVerifyCode.value = resolved.businessId
	arriveScanMessage.value =
		resolved.businessType === "giftCoupon"
			? "已识别礼品券"
			: "已识别预约核验码"
	void submitArriveVerify(rawValue, resolved.storeId)
	return true
}

const calculateArriveScanRegion = (video: HTMLVideoElement) => {
	const regionSize = Math.round(Math.min(video.videoWidth, video.videoHeight) * 0.9)
	const decodeSize = Math.min(800, regionSize)

	return {
		x: Math.round((video.videoWidth - regionSize) / 2),
		y: Math.round((video.videoHeight - regionSize) / 2),
		width: regionSize,
		height: regionSize,
		downScaledWidth: decodeSize,
		downScaledHeight: decodeSize,
	}
}

const openArriveScanner = async () => {
	if (
		!ensureArriveVerifyScope() ||
		arriveScanning.value ||
		arriveImageScanning.value ||
		arriveVerifying.value
	) {
		return
	}

	stopArriveScanner()
	isArriveManualOpen.value = false
	isArriveScannerOpen.value = true
	arriveScanMessage.value = "正在打开摄像头"

	const sessionId = ++arriveScannerSessionId

	try {
		await nextTick()

		if (
			sessionId !== arriveScannerSessionId ||
			!isArriveScannerOpen.value
		)
			return

		const hasCamera = await QrScanner.hasCamera().catch(() => false)
		if (
			sessionId !== arriveScannerSessionId ||
			!isArriveScannerOpen.value
		)
			return

		if (!hasCamera) {
			arriveScanMessage.value =
				"当前浏览器不支持实时相机扫码，可从相册选择二维码"
			message.warning(arriveScanMessage.value)
			return
		}

		const video = arriveScannerVideoRef.value
		if (!video) throw new Error("Scanner video is unavailable")

		video.muted = true
		video.setAttribute("playsinline", "true")
		video.setAttribute("webkit-playsinline", "true")

		const scanner = new QrScanner(
			video,
			result => {
				if (
					sessionId !== arriveScannerSessionId ||
					!isArriveScannerOpen.value
				)
					return

				const rawValue = normalizeText(result.data)
				if (!rawValue) return

				stopArriveScanner()
				isArriveScannerOpen.value = false
				focusArriveVerifyPanel()
				void resolveArriveScannedValue(rawValue)
			},
			{
				calculateScanRegion: calculateArriveScanRegion,
				maxScansPerSecond: 12,
				onDecodeError: () => undefined,
				preferredCamera: "environment",
				returnDetailedScanResult: true,
			},
		)
		scanner.setInversionMode("both")

		arriveQrScanner = scanner
		arriveScanning.value = true
		arriveScanMessage.value = "将二维码放入取景框"

		await scanner.start()
	} catch {
		if (sessionId !== arriveScannerSessionId) return

		stopArriveScanner()
		isArriveScannerOpen.value = true
		arriveScanMessage.value =
			"无法打开摄像头，请从相册选择二维码或输入核验码"
		message.warning(arriveScanMessage.value)
	}
}

const closeArriveScanner = () => {
	if (arriveImageScanning.value || arriveVerifying.value) return

	stopArriveScanner()
	isArriveScannerOpen.value = false
	arriveScanMessage.value = ""
	focusArriveVerifyPanel()
}

const openArriveImagePicker = () => {
	if (
		!ensureArriveVerifyScope() ||
		arriveImageScanning.value ||
		arriveVerifying.value
	)
		return

	stopArriveScanner()
	arriveImageInputRef.value?.click()
}

const handleArriveImageSelected = async (event: Event) => {
	const input = event.target as HTMLInputElement
	const file = input.files?.[0]
	input.value = ""

	if (!file || arriveImageScanning.value || arriveVerifying.value)
		return
	if (!file.type.startsWith("image/")) {
		arriveScanMessage.value = "请选择包含二维码的图片"
		message.warning(arriveScanMessage.value)
		return
	}

	arriveImageScanning.value = true
	arriveScanMessage.value = "正在识别图片二维码"

	try {
		const rawValue = await decodeQrFromImage(file)
		const handled = await resolveArriveScannedValue(rawValue)

		if (!handled) {
			arriveScanMessage.value = "未识别到二维码，请换一张清晰图片"
			message.warning(arriveScanMessage.value)
		}
	} catch {
		arriveScanMessage.value = "未识别到二维码，请换一张清晰图片"
		message.warning(arriveScanMessage.value)
	} finally {
		arriveImageScanning.value = false
	}
}

const parseDateText = (value?: string) => {
	const text = normalizeText(value)
	if (!text) return null

	const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(text)
	const normalizedText = isDateOnly
		? `${text}T00:00:00`
		: text.replace(" ", "T")
	const date = new Date(normalizedText)

	if (Number.isNaN(date.getTime())) return null

	return date
}

const padDatePart = (value: number) => String(value).padStart(2, "0")

const formatDateKey = (date: Date) => {
	const year = date.getFullYear()
	const month = padDatePart(date.getMonth() + 1)
	const day = padDatePart(date.getDate())

	return `${year}-${month}-${day}`
}

const normalizeDateKey = (value?: string) => {
	const text = normalizeText(value)
	if (!text) return ""

	const dateMatch = text.match(/^(\d{4}-\d{2}-\d{2})/)
	if (dateMatch) return dateMatch[1]

	const date = parseDateText(text)

	return date ? formatDateKey(date) : ""
}

const formatBusinessDate = (value?: string) => {
	const date = parseDateText(value)
	if (!date) return "--"

	return date.toLocaleDateString("zh-CN", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	})
}

const formatBusinessTime = (value?: string) => {
	const text = normalizeText(value)
	const timeMatch = text.match(/^(\d{1,2}:\d{2})/)

	if (timeMatch) return timeMatch[1]

	const date = parseDateText(text)
	if (!date) return "--"

	return date.toLocaleTimeString("zh-CN", {
		hour: "2-digit",
		hour12: false,
		minute: "2-digit",
	})
}

const formatBusinessDateTime = (value?: string) => {
	const date = parseDateText(value)
	if (!date) return "--"

	const year = date.getFullYear()
	const month = padDatePart(date.getMonth() + 1)
	const day = padDatePart(date.getDate())
	const hours = padDatePart(date.getHours())
	const minutes = padDatePart(date.getMinutes())
	const seconds = padDatePart(date.getSeconds())

	return `${year}年${month}月${day}日 ${hours}:${minutes}:${seconds}`
}

const formatMoney = (value?: string) => {
	const cents = Number(value)
	if (!Number.isFinite(cents)) return "¥0"

	return new Intl.NumberFormat("zh-CN", {
		currency: "CNY",
		maximumFractionDigits: 2,
		minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
		style: "currency",
	}).format(cents / 100)
}

const parseCents = (value?: string) => {
	const cents = Number(value)

	return Number.isFinite(cents) ? cents : null
}

const formatQuantity = (value?: number | string) => {
	const quantity = Number(value)
	if (!Number.isFinite(quantity)) return ""

	return new Intl.NumberFormat("zh-CN", {
		maximumFractionDigits: 2,
	}).format(quantity)
}

const orderStatusMap: Record<
	string,
	{
		label: string
		tone: OrderStatusTone
	}
> = {
	cancelled: {
		label: "已取消",
		tone: "done",
	},
	completed: {
		label: "已完成",
		tone: "done",
	},
	paid: {
		label: "已支付",
		tone: "making",
	},
	pending: {
		label: "待支付",
		tone: "pending",
	},
}

const businessStatus = computed(() => {
	if (
		orgScopeStore.currentBusinessLoading &&
		!currentBusiness.value
	) {
		if (businessStatusChanging.value) {
			return {
				className: "is-idle",
				text: "未开市",
			}
		}

		return {
			className: "is-loading",
			text: "同步中",
		}
	}

	if (orgScopeStore.currentBusinessErrorMessage) {
		return {
			className: "is-error",
			text: "加载失败",
		}
	}

	const business = currentBusiness.value
	if (!business) {
		return {
			className: "is-idle",
			text: "未开市",
		}
	}

	const status = normalizeText(business.status).toLowerCase()
	if (
		business.closedAt ||
		["2", "closed", "close", "disabled", "inactive"].includes(status)
	) {
		return {
			className: "is-closed",
			text: "已打烊",
		}
	}

	return {
		className: "is-open",
		text: "营业中",
	}
})

const businessStatusIconUrl = computed(() => {
	if (businessStatus.value.className === "is-open")
		return inBusinessIconUrl
	if (
		businessStatus.value.className === "is-closed" ||
		businessStatus.value.className === "is-idle"
	)
		return outBusinessIconUrl

	return ""
})

const triggerBusinessCardFlip = async () => {
	businessCardFlipping.value = false
	await nextTick()
	businessCardFlipping.value = true
}

const changeBusinessStatus = async (shouldClose: boolean) => {
	const scope = selectedScope.value
	if (!scope?.storeId || businessStatusChanging.value) return

	businessStatusChanging.value = true

	try {
		if (shouldClose) {
			await postApiStoreV1BusinessClose({ storeId: scope.storeId })
		} else {
			await postApiStoreV1BusinessOpen({ storeId: scope.storeId })
		}

		await orgScopeStore.loadCurrentBusiness(scope)
		if (shouldClose) isBusinessClosingOpen.value = false
		await triggerBusinessCardFlip()
		message.success(shouldClose ? "门店已打烊" : "门店已开市")
		void loadLatestOrder()
	} catch {
		message.error(
			shouldClose ? "打烊失败，请稍后重试" : "开市失败，请稍后重试",
		)
	} finally {
		businessStatusChanging.value = false
	}
}

const businessClosingCount = computed(
	() =>
		closingReservations.value.length +
		closingTickets.value.length +
		closingOrders.value.length +
		closingTableSessions.value.length,
)

const normalizeApiDateTime = (value?: string) =>
	normalizeText(value).replace("T", " ").slice(0, 19)

const BUSINESS_CLOSING_PAGE_SIZE = 100
const BUSINESS_CLOSING_MAX_PAGES = 20

const closingPaymentMethods: Array<{
	id: ClosingPaymentMethod
	label: string
}> = [
	{ id: "cash", label: "现金" },
	{ id: "wechat", label: "微信" },
	{ id: "gold", label: "金币" },
	{ id: "free", label: "免支付" },
]

const isClosingTableSessionEmpty = (session: ClosingTableSession) =>
	Number(session.activeItemCount ?? 0) <= 0 &&
	(parseCents(session.totalAmount) ?? 0) <= 0

const closingTicketTypeLabels: Record<string, string> = {
	points_deposit: "积分存入",
	points_withdraw: "积分提取",
	member_wine_deposit: "会员存酒",
	member_wine_withdraw: "会员取酒",
}

const getClosingMemberName = (item: {
	member?: { id?: string; name?: string; phone?: string }
	memberId?: string
}) =>
	item.member?.name ||
	item.member?.phone ||
	`会员 #${item.member?.id || item.memberId || "--"}`

const getClosingMemberPhone = (item: {
	member?: { phone?: string }
}) => item.member?.phone || "未提供手机号"

const getClosingTicketType = (type?: string) =>
	closingTicketTypeLabels[normalizeText(type)] ||
	normalizeText(type) ||
	"未分类工单"

const parseClosingJsonRecord = (value: unknown): JsonRecord | null => {
	if (value && typeof value === "object" && !Array.isArray(value))
		return value as JsonRecord

	const text = normalizeText(value)
	if (!text) return null

	try {
		const parsed = JSON.parse(text) as unknown
		return parsed && typeof parsed === "object" && !Array.isArray(parsed)
			? (parsed as JsonRecord)
			: null
	} catch {
		return null
	}
}

const getClosingTicketPoints = (ticket: ClosingTicket) => {
	if (!["points_deposit", "points_withdraw"].includes(normalizeText(ticket.type)))
		return ""

	const records = [
		parseClosingJsonRecord(ticket.entityJson),
		parseClosingJsonRecord(ticket.payload),
	].filter((record): record is JsonRecord => Boolean(record))
	const keys =
		ticket.type === "points_deposit"
			? ["depositPoints", "deposit_points", "points", "originalPoints", "original_points"]
			: ["points", "withdrawPoints", "withdraw_points", "amount", "pointAmount", "originalPoints", "original_points", "depositPoints", "deposit_points"]

	for (const record of records) {
		for (const key of keys) {
			const text = normalizeText(record[key])
			if (!text) continue
			const numberValue = Number(text.replace(/,/g, ""))
			if (Number.isFinite(numberValue))
				return `${new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format(Math.abs(numberValue))} 积分`
		}
	}

	return "积分数额未提供"
}

const getClosingTicketSummary = (ticket: ClosingTicket) => {
	const points = getClosingTicketPoints(ticket)
	return points ? `${getClosingTicketType(ticket.type)} · ${points}` : getClosingTicketType(ticket.type)
}

const loadAllClosingReservations = async () => {
	const scope = selectedScope.value
	if (!scope) return []

	const reservationDate = normalizeDateKey(
		currentBusiness.value?.businessDate,
	)
	const statuses = ["pending", "arrived"]
	const items: ClosingReservation[] = []
	for (const status of statuses) {
		for (
			let page = 1;
			page <= BUSINESS_CLOSING_MAX_PAGES;
			page += 1
		) {
			const result = await getApiTableV1Reservations({
				"pageRequest.page": page,
				"pageRequest.pageSize": BUSINESS_CLOSING_PAGE_SIZE,
				merchantId: scope.merchantId,
				storeId: scope.storeId,
				reservationDate: reservationDate || undefined,
				status,
			})
			const pageItems = result.reservations ?? []
			items.push(...pageItems)
			if (pageItems.length < BUSINESS_CLOSING_PAGE_SIZE) break
		}
	}

	return items
}

const loadAllClosingTickets = async () => {
	const scope = selectedScope.value
	if (!scope) return []

	const items: ClosingTicket[] = []
	for (let page = 1; page <= BUSINESS_CLOSING_MAX_PAGES; page += 1) {
		const result = await getApiTicketV1Tickets({
			"pageRequest.page": page,
			"pageRequest.pageSize": BUSINESS_CLOSING_PAGE_SIZE,
			merchantId: scope.merchantId,
			storeId: scope.storeId,
			status: "pending",
			startTime:
				normalizeApiDateTime(currentBusiness.value?.openedAt) ||
				undefined,
		})
		const pageItems = result.tickets ?? []
		items.push(...pageItems)
		if (pageItems.length < BUSINESS_CLOSING_PAGE_SIZE) break
	}

	return items
}

const loadAllClosingOrders = async () => {
	const scope = selectedScope.value
	if (!scope) return []

	const statuses = ["pending", "paid"]
	const items: ClosingOrder[] = []
	for (const status of statuses) {
		for (
			let page = 1;
			page <= BUSINESS_CLOSING_MAX_PAGES;
			page += 1
		) {
			const result = await getApiOrderV1Orders({
				"pageRequest.page": page,
				"pageRequest.pageSize": BUSINESS_CLOSING_PAGE_SIZE,
				merchantId: scope.merchantId,
				storeId: scope.storeId,
				orderType: "consume",
				startTime:
					normalizeApiDateTime(currentBusiness.value?.openedAt) ||
					undefined,
				status,
			})
			const pageItems = result.orders ?? []
			items.push(...pageItems)
			if (pageItems.length < BUSINESS_CLOSING_PAGE_SIZE) break
		}
	}

	return items
}

const loadAllClosingTableSessions = async () => {
	const scope = selectedScope.value
	if (!scope) return []

	const items: ClosingTableSession[] = []
	for (let page = 1; page <= BUSINESS_CLOSING_MAX_PAGES; page += 1) {
		const result = await getApiOrderV1TableSessions({
			"pageRequest.page": page,
			"pageRequest.pageSize": BUSINESS_CLOSING_PAGE_SIZE,
			merchantId: scope.merchantId,
			storeId: scope.storeId,
			status: "open",
		})
		const pageItems = result.sessions ?? []
		items.push(...pageItems)
		if (pageItems.length < BUSINESS_CLOSING_PAGE_SIZE) break
	}

	return items
}

const loadBusinessClosingData = async () => {
	if (!selectedScope.value || businessClosingLoading.value) return

	businessClosingLoading.value = true
	businessClosingError.value = ""

	try {
		const [reservations, tickets, orders, tableSessions] = await Promise.all([
			loadAllClosingReservations(),
			loadAllClosingTickets(),
			loadAllClosingOrders(),
			loadAllClosingTableSessions(),
		])
		closingReservations.value = reservations
		closingTickets.value = tickets
		closingOrders.value = orders
		closingTableSessions.value = tableSessions
	} catch {
		businessClosingError.value = "营业数据加载失败，请重试"
	} finally {
		businessClosingLoading.value = false
	}
}

const openBusinessClosing = () => {
	isBusinessClosingOpen.value = true
	businessClosingDetail.value = ""
	void loadBusinessClosingData()
}

const closeBusinessClosing = () => {
	if (
		businessClosingAction.value ||
		closingTableSessionAction.value ||
		businessStatusChanging.value
	)
		return
	isBusinessClosingOpen.value = false
	businessClosingDetail.value = ""
}

const openClosingTableCheckout = (session: ClosingTableSession) => {
	if (!session.id || closingTableSessionAction.value) return
	closingCheckoutPaymentMethod.value = "cash"
	closingCheckoutSession.value = session
}

const closeClosingTableCheckout = () => {
	if (closingTableSessionAction.value) return
	closingCheckoutSession.value = null
}

const checkoutClosingTableSession = async () => {
	const session = closingCheckoutSession.value
	const sessionId = normalizeText(session?.id)
	if (!sessionId || closingTableSessionAction.value) return

	closingTableSessionAction.value = sessionId
	try {
		await postApiOrderV1TableSessionsCheckout({
			paymentMethod: closingCheckoutPaymentMethod.value,
			remark: "营业收口桌位结账",
			tableSessionId: sessionId,
		})
		message.success(`${session?.table?.name || "桌位"} 已结账`)
		closingCheckoutSession.value = null
		await loadBusinessClosingData()
	} catch {
		message.error("桌位结账失败，请检查账单后重试")
	} finally {
		closingTableSessionAction.value = ""
	}
}

const cancelClosingEmptyTableSession = async (session: ClosingTableSession) => {
	const sessionId = normalizeText(session.id)
	if (!sessionId || closingTableSessionAction.value) return
	if (!isClosingTableSessionEmpty(session)) {
		message.warning("该桌位存在挂账，请先结账")
		return
	}
	if (!window.confirm(`确认取消 ${session.table?.name || "该桌位"} 的空台记录？`))
		return

	closingTableSessionAction.value = sessionId
	try {
		await postApiOrderV1TableSessionsCancel({
			cancelReason: "营业收口空台取消",
			tableSessionId: sessionId,
		})
		message.success(`${session.table?.name || "桌位"} 已取消开台`)
		await loadBusinessClosingData()
	} catch {
		message.error("空台取消失败，请稍后重试")
	} finally {
		closingTableSessionAction.value = ""
	}
}

const completeBusinessClosingCategory = async (
	category: ClosingCategory,
) => {
	if (businessClosingAction.value) return

	const ids =
		category === "reservations"
			? closingReservations.value
					.map(item => item.id)
					.filter((id): id is string => Boolean(id))
			: category === "tickets"
			? closingTickets.value
					.map(item => item.id)
					.filter((id): id is string => Boolean(id))
			: closingOrders.value
					.map(item => item.id)
					.filter((id): id is string => Boolean(id))
	if (!ids.length) return

	businessClosingAction.value = category

	try {
		if (category === "reservations") {
			const results = await Promise.allSettled(
				ids.map(id => postApiTableV1ReservationsComplete({ id })),
			)
			const failedCount = results.filter(
				result => result.status === "rejected",
			).length
			if (failedCount)
				message.warning(`${failedCount} 条预约未能完成`)
		} else if (category === "tickets") {
			await putApiTicketV1TicketsBatchComplete({
				ids,
				reviewRemark: "营业打烊一键完成",
			})
		} else {
			await putApiOrderV1OrdersBatchComplete({ ids })
		}

		message.success("营业数据已更新")
		await loadBusinessClosingData()
		void loadLatestOrder()
	} catch {
		message.error("一键完成失败，请检查数据后重试")
	} finally {
		businessClosingAction.value = ""
	}
}

const confirmBusinessClose = async () => {
	if (businessClosingCount.value > 0) {
		message.warning("请先完成全部待处理营业数据")
		return
	}

	await changeBusinessStatus(true)
	isBusinessClosingOpen.value = false
}

const toggleBusinessStatus = () => {
	if (
		!selectedScope.value ||
		businessStatusChanging.value ||
		orgScopeStore.currentBusinessLoading
	)
		return

	const shouldClose = businessStatus.value.className === "is-open"
	if (shouldClose) {
		openBusinessClosing()
		return
	}

	void changeBusinessStatus(false)
}

const businessDateText = computed(() => {
	if (orgScopeStore.currentBusinessLoading && !currentBusiness.value)
		return businessStatusChanging.value ? "--" : "同步中"

	return formatBusinessDate(currentBusiness.value?.businessDate)
})

const businessOpenedAtText = computed(() => {
	if (orgScopeStore.currentBusinessLoading && !currentBusiness.value)
		return businessStatusChanging.value ? "--" : "同步中"

	return formatBusinessTime(currentBusiness.value?.openedAt)
})

const scopeCardSubtitle = computed(() => {
	if (orgScopeStore.loading && !selectedScope.value)
		return "正在获取商户与门店"
	if (!selectedScope.value) return "请联系管理员分配组织范围"

	return `营业时间：${businessDateText.value}，${businessOpenedAtText.value}`
})

const isBusinessForScope = (
	business: CurrentBusiness | null,
	scope: OrgScopeSelection,
) => {
	const businessMerchantId = normalizeText(
		business?.merchantId || business?.merchant?.id,
	)
	const businessStoreId = normalizeText(
		business?.storeId || business?.store?.id,
	)

	if (businessMerchantId && businessMerchantId !== scope.merchantId)
		return false
	if (businessStoreId && businessStoreId !== scope.storeId)
		return false

	return true
}

const getOrderCreatedAt = (order: ApiOrder) =>
	normalizeText((order as ApiOrderWithTimestamps).createdAt)

const getOrderUpdatedAt = (order: ApiOrder) =>
	normalizeText((order as ApiOrderWithTimestamps).updatedAt)

const getOrderSortTime = (order: ApiOrder) => {
	const timeCandidates = [
		getOrderCreatedAt(order),
		normalizeText(order.paidAt),
		normalizeText(order.completedAt),
		getOrderUpdatedAt(order),
		normalizeText(order.businessDate || order.business?.businessDate),
	]

	return Math.max(
		0,
		...timeCandidates.map(
			value => parseDateText(value)?.getTime() ?? 0,
		),
	)
}

const getOrderDailySeqNumber = (order: ApiOrder) => {
	const dailySeqNumber = Number(normalizeText(order.dailySeq))

	return Number.isFinite(dailySeqNumber) ? dailySeqNumber : 0
}

const compareLatestOrder = (left: ApiOrder, right: ApiOrder) => {
	const seqDelta =
		getOrderDailySeqNumber(right) - getOrderDailySeqNumber(left)
	if (seqDelta !== 0) return seqDelta

	const timeDelta = getOrderSortTime(right) - getOrderSortTime(left)
	if (timeDelta !== 0) return timeDelta

	return 0
}

const isOrderInCurrentBusiness = (
	order: ApiOrder,
	business: CurrentBusiness,
	scope: OrgScopeSelection,
) => {
	const orderMerchantId = normalizeText(
		order.merchantId || order.merchant?.id,
	)
	const orderStoreId = normalizeText(order.storeId || order.store?.id)

	if (orderMerchantId && orderMerchantId !== scope.merchantId)
		return false
	if (orderStoreId && orderStoreId !== scope.storeId) return false

	const businessId = normalizeText(business.id)
	const orderBusinessId = normalizeText(
		order.businessId || order.business?.id,
	)

	if (businessId && orderBusinessId)
		return businessId === orderBusinessId

	const businessDate = normalizeDateKey(business.businessDate)
	const orderBusinessDate = normalizeDateKey(
		order.businessDate || order.business?.businessDate,
	)

	return Boolean(
		businessDate &&
			orderBusinessDate &&
			businessDate === orderBusinessDate,
	)
}

const getLatestOrderFromPage = (
	orders: ApiOrder[],
	business: CurrentBusiness,
	scope: OrgScopeSelection,
) =>
	orders
		.filter(order => isOrderInCurrentBusiness(order, business, scope))
		.sort(compareLatestOrder)[0] ?? null

const requestLatestOrderPage = async (
	page: number,
	scope: OrgScopeSelection,
) =>
	getApiOrderV1Orders({
		"pageRequest.page": page,
		"pageRequest.pageSize": HOME_LATEST_ORDER_PAGE_SIZE,
		merchantId: scope.merchantId,
		storeId: scope.storeId,
	})

const fetchLatestOrderForBusiness = async (
	business: CurrentBusiness,
	scope: OrgScopeSelection,
) => {
	const firstPageResult = await requestLatestOrderPage(1, scope)
	const firstPageOrders = firstPageResult.orders ?? []
	const total = Number(firstPageResult.pageReply?.total)
	const lastPage = Number.isFinite(total)
		? Math.ceil(total / HOME_LATEST_ORDER_PAGE_SIZE)
		: 1

	if (lastPage <= 1) {
		return getLatestOrderFromPage(firstPageOrders, business, scope)
	}

	const lastPageResult = await requestLatestOrderPage(lastPage, scope)
	const lookupOrders = [
		...firstPageOrders,
		...(lastPageResult.orders ?? []),
	]

	return getLatestOrderFromPage(lookupOrders, business, scope)
}

const loadLatestOrder = async () => {
	const requestId = ++latestOrderRequestId
	const scope = selectedScope.value
	const business = currentBusiness.value

	latestOrderError.value = ""
	latestOrder.value = null

	if (!scope) {
		latestOrderLoading.value = false
		return
	}

	if (
		orgScopeStore.currentBusinessLoading &&
		(!business || !isBusinessForScope(business, scope))
	) {
		latestOrderLoading.value = true
		return
	}

	if (
		orgScopeStore.currentBusinessErrorMessage ||
		!business ||
		!isBusinessForScope(business, scope)
	) {
		latestOrderLoading.value = false
		return
	}

	latestOrderLoading.value = true

	try {
		const order = await fetchLatestOrderForBusiness(business, scope)

		if (requestId !== latestOrderRequestId) return

		latestOrder.value = order
	} catch {
		if (requestId !== latestOrderRequestId) return

		latestOrderError.value = "订单信息加载失败"
	} finally {
		if (requestId === latestOrderRequestId) {
			latestOrderLoading.value = false
		}
	}
}

const getStatusConfig = (order: ApiOrder) => {
	const status = normalizeStatus(order.status)

	return (
		orderStatusMap[status] ?? {
			label: status || "处理中",
			tone: "live" as const,
		}
	)
}

const getOrderTitle = (order: ApiOrder) => {
	const orderType = normalizeStatus(order.orderType)
	const tableName = normalizeText(order.table?.name)
	const memberName = normalizeText(order.member?.name)

	if (orderType === "recharge") {
		return memberName ? `${memberName} 充值订单` : "充值订单"
	}

	if (tableName) return `${tableName} 消费订单`
	if (memberName) return `${memberName} 消费订单`

	return "消费订单"
}

const getOrderItemTotalCents = (
	item: NonNullable<ApiOrder["items"]>[number],
) => {
	const totalCents =
		parseCents(item.payableSubtotal) ??
		parseCents(item.subtotal) ??
		parseCents(item.originalSubtotal)

	if (totalCents !== null) return totalCents

	const priceCents = parseCents(item.price)
	const quantity = Number(item.quantity ?? 0)

	if (priceCents === null || !Number.isFinite(quantity)) return null

	return Math.round(priceCents * quantity)
}

const getOrderItemUnitPriceCents = (
	item: NonNullable<ApiOrder["items"]>[number],
) => {
	const priceCents = parseCents(item.price)
	if (priceCents !== null) return priceCents

	const totalCents = getOrderItemTotalCents(item)
	const quantity = Number(item.quantity ?? 0)

	if (
		totalCents === null ||
		!Number.isFinite(quantity) ||
		quantity <= 0
	)
		return null

	return Math.round(totalCents / quantity)
}

const getOrderItemName = (
	item: NonNullable<ApiOrder["items"]>[number],
) => {
	const name =
		normalizeText(item.dishName) || normalizeText(item.dish?.name)

	return name || "未命名菜品"
}

const getOrderItems = (order: ApiOrder): LatestOrderItem[] =>
	(order.items ?? []).map((item, index) => {
		const name = getOrderItemName(item)
		const itemKey =
			normalizeText(item.dishId) ||
			normalizeText(item.dish?.id) ||
			normalizeText(item.dishName) ||
			name
		const quantity = Number(item.quantity ?? 0)
		const unitPriceCents = getOrderItemUnitPriceCents(item)
		const totalPriceCents = getOrderItemTotalCents(item)

		return {
			key: `${itemKey}-${index}`,
			name,
			quantity: formatQuantity(quantity) || "0",
			totalPrice:
				totalPriceCents === null
					? "--"
					: formatMoney(String(totalPriceCents)),
			unitPrice:
				unitPriceCents === null
					? "--"
					: formatMoney(String(unitPriceCents)),
		}
	})

const getOrderMeta = (order: ApiOrder) => {
	const memberName = normalizeText(order.member?.name)
	const memberPhone = normalizeText(order.member?.phone)
	const memberInfo = [memberName, memberPhone]
		.filter(Boolean)
		.join(" ")

	return memberInfo ? `会员 ${memberInfo}` : ""
}

const getOrderAmount = (order: ApiOrder) =>
	formatMoney(
		order.payableAmount ||
			order.totalAmount ||
			order.originalAmount ||
			order.rechargeSummary?.rechargeAmount,
	)

const getOrderTime = (order: ApiOrder) => {
	const timeText =
		getOrderCreatedAt(order) ||
		normalizeText(order.paidAt) ||
		normalizeText(order.completedAt) ||
		getOrderUpdatedAt(order)

	if (timeText) return formatBusinessDateTime(timeText)

	return formatBusinessDateTime(
		order.businessDate || order.business?.businessDate,
	)
}

const latestOrderCard = computed<LatestOrderCard | null>(() => {
	const order = latestOrder.value
	if (!order) return null

	const statusConfig = getStatusConfig(order)
	const items = getOrderItems(order)

	return {
		amount: getOrderAmount(order),
		dailySeqLabel:
			normalizeText(order.dailySeq || order.orderNo) || "--",
		hasMoreItems: items.length > HOME_LATEST_ORDER_ITEM_PREVIEW_LIMIT,
		items: items.slice(0, HOME_LATEST_ORDER_ITEM_PREVIEW_LIMIT),
		meta: getOrderMeta(order),
		status: statusConfig.label,
		statusTone: statusConfig.tone,
		time: getOrderTime(order),
		title: getOrderTitle(order),
	}
})

watch(
	() => [
		selectedScope.value?.merchantId,
		selectedScope.value?.storeId,
		currentBusiness.value?.id,
		currentBusiness.value?.businessDate,
		orgScopeStore.currentBusinessLoading,
		orgScopeStore.currentBusinessErrorMessage,
	],
	() => {
		void loadLatestOrder()
	},
	{ immediate: true },
)

watch(
	() => [
		route.query.action,
		selectedScope.value?.merchantId,
		selectedScope.value?.storeId,
		orgScopeStore.loading,
	],
	([action]) => {
		const actionValue = Array.isArray(action) ? action[0] : action
		if (actionValue !== "arrive-verify") return
		if (orgScopeStore.loading) return

		openArriveVerifyCard()
	},
	{ immediate: true },
)

const openTablePicker = () => {
	isTablePickerOpen.value = true
}

const handleTableSeatSelected = (_selection: TableSeatSelection) => {
	void router.push({ name: "menu" })
}

const openScopePicker = () => {
	isScopePickerOpen.value = true

	if (!orgScopeStore.loaded && !orgScopeStore.loading) {
		void orgScopeStore.loadMyScopes().catch(() => {
			message.error("组织范围加载失败，请稍后重试")
		})
	}
}

const closeScopePicker = () => {
	isScopePickerOpen.value = false
}

const businessClosingSheet = useBottomSheet({
	close: closeBusinessClosing,
	sheetSelector: ".business-closing-sheet",
})
const scopePickerSheet = useBottomSheet({
	close: closeScopePicker,
	sheetSelector: ".scope-picker-sheet",
})

const selectScope = (merchantId?: string, storeId?: string) => {
	if (!merchantId || !storeId) return

	const previousScope = selectedScope.value
	const selection = orgScopeStore.selectScope(merchantId, storeId)

	if (!selection) {
		message.warning("该组织暂不可用")
		return
	}

	if (
		previousScope?.merchantId !== selection.merchantId ||
		previousScope?.storeId !== selection.storeId
	) {
		tableSeatStore.clearSelectedSeat()
	}

	message.success(
		`已切换至 ${selection.merchantName} / ${selection.storeName}`,
	)
	closeScopePicker()
}
</script>

<template>
	<main class="tab-page home-page" aria-label="首页">
		<section class="home-topbar">
			<div class="home-wordmark">
				<span>WULIN SCALE</span>
				<strong>無鳞</strong>
			</div>

			<div class="home-topbar-actions">
				<RouterLink
					class="home-icon-button"
					:to="{ name: 'messages' }"
					aria-label="消息"
				>
					<Bell />
				</RouterLink>
				<RouterLink
					class="home-icon-button"
					:to="{ name: 'settings' }"
					aria-label="设置"
				>
					<Settings />
				</RouterLink>
			</div>
		</section>

		<section class="home-hero" aria-label="無鳞首页">
			<div class="home-hero-mark" aria-hidden="true">
				<img :src="normalizedBrandMarkUrl" alt="" />
			</div>

			<div class="home-hero-copy">
				<p>THE SCALE BAR</p>
				<h1>欢迎回来，{{ displayName }}</h1>
				<span>今晚的牌桌已经亮起</span>
			</div>
		</section>

		<section class="home-action-grid" aria-label="快捷入口">
			<button
				class="home-action-tile home-action-button"
				type="button"
				aria-haspopup="dialog"
				:aria-expanded="isTablePickerOpen"
				@click="openTablePicker"
			>
				<TableOutlined class="home-action-icon" />
				<span>TABLE</span>
				<strong>开台</strong>
			</button>

			<section
				id="home-arrive-verify-card"
				class="home-action-tile home-action-button home-arrive-verify-tile"
				:class="{ 'is-open': isArriveVerifyCardOpen }"
				aria-label="到店核验"
				@focusout="handleArriveVerifyFocusOut"
			>
				<button
					class="home-arrive-verify-trigger"
					type="button"
					aria-controls="home-arrive-verify-actions"
					:aria-expanded="isArriveVerifyCardOpen"
					:disabled="
						arriveScanning || arriveImageScanning || arriveVerifying
					"
					@click="toggleArriveVerifyCard"
				>
					<QrcodeOutlined class="home-action-icon" />
					<span>VERIFY</span>
					<strong>核验</strong>
				</button>

				<div
					v-if="isArriveVerifyCardOpen"
					id="home-arrive-verify-actions"
					ref="arriveVerifyPanelRef"
					class="home-arrive-action-panel"
					tabindex="-1"
				>
					<div class="home-arrive-action-grid">
						<button
							class="home-arrive-action"
							type="button"
							aria-controls="home-arrive-scanner-dialog"
							aria-haspopup="dialog"
							:aria-expanded="isArriveScannerOpen"
							:disabled="
								arriveScanning ||
								arriveImageScanning ||
								arriveVerifying
							"
							@click="openArriveScanner"
						>
							<QrcodeOutlined />
							<span>
								<strong>
									{{
										arriveScanning
											? "扫码中"
											: arriveVerifying
											? "核验中"
											: "扫码核验"
									}}
								</strong>
							</span>
						</button>

						<button
							class="home-arrive-action"
							type="button"
							aria-controls="home-arrive-manual-dialog"
							:aria-expanded="isArriveManualOpen"
							aria-haspopup="dialog"
							:disabled="
								arriveScanning ||
								arriveImageScanning ||
								arriveVerifying
							"
							@click="openManualArriveInput"
						>
							<EditOutlined />
							<span>
								<strong>输入核验码</strong>
							</span>
						</button>
					</div>

					<p
						v-if="arriveScanMessage && !isArriveManualOpen"
						class="home-arrive-message"
					>
						{{ arriveScanMessage }}
					</p>
				</div>
			</section>
		</section>

		<section
			v-if="isArriveScannerOpen"
			class="table-picker-overlay home-arrive-scanner-overlay"
			role="dialog"
			aria-modal="true"
			aria-labelledby="home-arrive-scanner-title"
			@click.self="closeArriveScanner"
			@keydown.esc="closeArriveScanner"
		>
			<div
				id="home-arrive-scanner-dialog"
				class="home-arrive-scanner-dialog"
			>
				<header class="table-picker-head home-arrive-scanner-head">
					<div>
						<p>VERIFY QR</p>
						<h2 id="home-arrive-scanner-title">扫码核验</h2>
					</div>

					<button
						class="table-picker-close"
						type="button"
						aria-label="关闭"
						:disabled="arriveVerifying"
						@click="closeArriveScanner"
					>
						<CloseOutlined />
					</button>
				</header>

				<div class="home-arrive-scanner-view">
					<video
						ref="arriveScannerVideoRef"
						autoplay
						muted
						playsinline
					></video>
					<span
						class="home-arrive-scanner-frame"
						aria-hidden="true"
					></span>
				</div>

				<p v-if="arriveScanMessage" class="home-arrive-message">
					{{ arriveScanMessage }}
				</p>

				<div class="home-arrive-scanner-actions">
					<button
						class="home-arrive-submit"
						type="button"
						:disabled="arriveImageScanning || arriveVerifying"
						@click="openArriveImagePicker"
					>
						<UploadOutlined />
						<span>
							{{ arriveImageScanning ? "识别中" : "相册扫码" }}
						</span>
					</button>

					<button
						class="home-arrive-submit"
						type="button"
						:disabled="arriveImageScanning || arriveVerifying"
						@click="openManualArriveInput"
					>
						<EditOutlined />
						<span>输入核验码</span>
					</button>
				</div>
			</div>
		</section>

		<section
			v-if="memberScanProfile"
			class="table-picker-overlay home-member-profile-overlay"
			role="dialog"
			aria-modal="true"
			aria-labelledby="home-member-profile-title"
			@click.self="closeMemberScanProfile"
			@keydown.esc="closeMemberScanProfile"
		>
			<article class="home-member-profile-dialog">
				<div
					v-if="memberScanProfile.timestampWarning"
					class="home-member-profile-warning"
					role="alert"
				>
					<strong>会员码日期提醒</strong>
					<span>{{ memberScanProfile.timestampWarning }}</span>
				</div>

				<header class="home-member-profile-head">
					<div class="home-member-profile-identity">
						<img
							v-if="memberScanProfile.member.avatarUrl"
							:src="normalizeUrl(memberScanProfile.member.avatarUrl)"
							alt=""
						/>
						<span v-else aria-hidden="true">
							{{ (memberScanProfile.member.nickname || "会").slice(0, 1) }}
						</span>
						<div class="home-member-profile-copy">
							<p>会员核验</p>
							<h2 id="home-member-profile-title">
								{{ memberScanProfile.member.nickname || "未设置昵称" }}
							</h2>
							<div class="home-member-profile-meta">
								<strong>
									<CrownOutlined />
									{{ formatMemberLevel(memberScanProfile.member) }}
								</strong>
							</div>
						</div>
					</div>

					<button
						class="table-picker-close"
						type="button"
						aria-label="关闭会员信息"
						@click="closeMemberScanProfile"
					>
						<CloseOutlined />
					</button>
				</header>

				<div class="home-member-profile-details">
					<div>
						<span>会员手机号</span>
						<strong>{{ memberScanProfile.member.phone || "未登记手机号" }}</strong>
					</div>
					<div>
						<span>注册日期</span>
						<strong>{{ formatMemberRegistrationDate(memberScanProfile.member.createdAt) }}</strong>
					</div>
				</div>

				<dl class="home-member-profile-stats">
					<div>
						<dt>成长值</dt>
						<dd>{{ formatMemberAmount(memberScanProfile.member.totalGrowth) }}</dd>
					</div>
					<div>
						<dt>积分</dt>
						<dd>{{ formatMemberAmount(memberScanProfile.points) }}</dd>
					</div>
					<div>
						<dt>金币</dt>
						<dd>{{ formatMemberAmount(memberScanProfile.gold) }}</dd>
					</div>
					<div>
						<dt>存酒</dt>
						<dd>{{ formatMemberAmount(memberScanProfile.storedWineQuantity) }}<small>瓶</small></dd>
					</div>
					<div>
						<dt>优惠券</dt>
						<dd>{{ formatMemberAmount(memberScanProfile.couponCount) }}<small>张</small></dd>
					</div>
				</dl>

				<button class="home-member-profile-done" type="button" @click="closeMemberScanProfile">
					确认
				</button>
			</article>
		</section>

		<input
			ref="arriveImageInputRef"
			class="home-arrive-image-input"
			type="file"
			accept="image/*"
			@change="handleArriveImageSelected"
		/>

		<section
			v-if="isArriveManualOpen"
			class="table-picker-overlay home-arrive-manual-overlay"
			role="dialog"
			aria-modal="true"
			aria-labelledby="home-arrive-manual-title"
			@click.self="closeManualArriveInput"
			@keydown.esc="closeManualArriveInput"
		>
			<form
				id="home-arrive-manual-dialog"
				class="home-arrive-manual home-arrive-manual-dialog"
				@submit.prevent="
					submitArriveVerify(
						undefined,
						undefined,
						arriveManualVerifyType,
					)
				"
			>
				<header class="home-arrive-manual-head">
					<p>VERIFY CODE</p>
					<h2 id="home-arrive-manual-title">输入核验码</h2>
				</header>

				<label class="home-arrive-input-field">
					<span>核验码</span>
					<input
						v-model="arriveVerifyCode"
						ref="arriveManualInputRef"
						autocomplete="off"
						:placeholder="
							arriveManualVerifyType === 'giftCoupon'
								? '输入礼品券券码'
								: '输入预约 ID 或核验码'
						"
						:disabled="arriveVerifying"
					/>
				</label>

				<fieldset
					class="home-arrive-type-field"
					:disabled="arriveVerifying"
				>
					<legend>核验类型</legend>
					<div class="home-arrive-type-options">
						<label
							:class="{
								'is-active': arriveManualVerifyType === 'arrive',
							}"
						>
							<input
								v-model="arriveManualVerifyType"
								type="radio"
								value="arrive"
							/>
							<span>预约到店</span>
						</label>
						<label
							:class="{
								'is-active': arriveManualVerifyType === 'giftCoupon',
							}"
						>
							<input
								v-model="arriveManualVerifyType"
								type="radio"
								value="giftCoupon"
							/>
							<span>礼品券</span>
						</label>
					</div>
				</fieldset>

				<button
					class="home-arrive-submit"
					type="submit"
					:disabled="arriveVerifying"
				>
					<CheckCircleFilled />
					<span>
						{{
							arriveVerifying
								? "核验中"
								: arriveManualVerifyType === "giftCoupon"
								? "确认核销"
								: "确认核验"
						}}
					</span>
				</button>

				<p v-if="arriveScanMessage" class="home-arrive-message">
					{{ arriveScanMessage }}
				</p>
			</form>
		</section>

		<section
			class="home-account-card home-scope-card"
			:class="{ 'is-open': isScopePickerOpen }"
			aria-label="当前门店信息"
		>
			<button
				class="home-account-avatar home-scope-avatar"
				type="button"
				aria-label="选择门店"
				aria-haspopup="dialog"
				:aria-expanded="isScopePickerOpen"
				@click="openScopePicker"
			>
				<ShopOutlined />
			</button>
			<span class="home-account-copy">
				<strong>{{ scopeCardTitle }}</strong>
				<small>{{ scopeCardSubtitle }}</small>
			</span>
			<span class="home-scope-action">
				<button
					v-if="selectedScope && businessStatusIconUrl"
					class="home-business-status-button"
					:class="{ 'is-status-flipping': businessCardFlipping }"
					type="button"
					:aria-label="`${businessStatus.text}，点击${
						businessStatus.className === 'is-open' ? '打烊' : '开市'
					}`"
					:disabled="
						businessStatusChanging ||
						orgScopeStore.currentBusinessLoading
					"
					@click="toggleBusinessStatus"
					@animationend.self="businessCardFlipping = false"
				>
					<img
						class="home-business-status-icon"
						:src="businessStatusIconUrl"
						:alt="businessStatus.text"
					/>
				</button>
				<span
					v-else-if="selectedScope"
					class="home-business-status-tag"
					:class="businessStatus.className"
				>
					{{ businessStatus.text }}
				</span>
			</span>
		</section>

		<Teleport to="body">
			<Transition :css="false" @enter="businessClosingSheet.onEnter" @leave="businessClosingSheet.onLeave">
			<section
				v-if="isBusinessClosingOpen"
				class="table-picker-overlay business-closing-overlay"
				role="dialog"
				aria-modal="true"
				aria-labelledby="business-closing-title"
				@click.self="closeBusinessClosing"
			>
				<div class="business-closing-sheet">
					<span class="sheet-grabber" aria-hidden="true"></span>
					<header class="table-picker-head business-closing-head">
						<div>
							<p>BUSINESS CLOSE</p>
							<h2 id="business-closing-title">营业数据收口</h2>
							<small>{{ selectedScope?.storeName }}</small>
						</div>
						<button
							class="table-picker-close"
							type="button"
							aria-label="关闭"
							:disabled="
								Boolean(businessClosingAction) ||
								businessStatusChanging
							"
							@click="closeBusinessClosing"
						>
							<CloseOutlined />
						</button>
					</header>

					<p
						v-if="businessClosingLoading"
						class="business-closing-message"
					>
						正在核对当前营业数据
					</p>
					<p
						v-else-if="businessClosingError"
						class="business-closing-message is-error"
					>
						{{ businessClosingError }}
						<button type="button" @click="loadBusinessClosingData">
							重新查询
						</button>
					</p>

					<div v-else class="business-closing-cards">
						<section class="business-closing-card">
							<button
								type="button"
								class="business-closing-card-main"
								@click="businessClosingDetail = 'reservations'"
							>
								<span>
									<strong>预约记录</strong>
									<small>待到店 / 已到店</small>
								</span>
								<em>{{ closingReservations.length }}</em>
							</button>
							<button
								type="button"
								class="business-closing-complete"
								:disabled="
									!closingReservations.length ||
									Boolean(businessClosingAction)
								"
								@click="
									completeBusinessClosingCategory('reservations')
								"
							>
								{{
									businessClosingAction === "reservations"
										? "处理中"
										: "一键完成"
								}}
							</button>
						</section>

						<section class="business-closing-card">
							<button
								type="button"
								class="business-closing-card-main"
								@click="businessClosingDetail = 'tickets'"
							>
								<span>
									<strong>待处理工单</strong>
									<small>待审核工单</small>
								</span>
								<em>{{ closingTickets.length }}</em>
							</button>
							<button
								type="button"
								class="business-closing-complete"
								:disabled="
									!closingTickets.length ||
									Boolean(businessClosingAction)
								"
								@click="completeBusinessClosingCategory('tickets')"
							>
								{{
									businessClosingAction === "tickets"
										? "处理中"
										: "一键完成"
								}}
							</button>
						</section>

						<section class="business-closing-card">
							<button
								type="button"
								class="business-closing-card-main"
								@click="businessClosingDetail = 'orders'"
							>
								<span>
									<strong>待处理订单</strong>
									<small>待支付 / 已支付</small>
								</span>
								<em>{{ closingOrders.length }}</em>
							</button>
							<button
								type="button"
								class="business-closing-complete"
								:disabled="
									!closingOrders.length ||
									Boolean(businessClosingAction)
								"
								@click="completeBusinessClosingCategory('orders')"
							>
								{{
									businessClosingAction === "orders"
										? "处理中"
										: "一键完成"
								}}
							</button>
						</section>

						<section class="business-closing-card">
							<button
								type="button"
								class="business-closing-card-main"
								@click="businessClosingDetail = 'tableSessions'"
							>
								<span>
									<strong>开台中桌位</strong>
									<small>需逐桌结账或空台取消</small>
								</span>
								<em>{{ closingTableSessions.length }}</em>
							</button>
							<button
								type="button"
								class="business-closing-complete is-detail"
								:disabled="!closingTableSessions.length"
								@click="businessClosingDetail = 'tableSessions'"
							>
								逐条处理
							</button>
						</section>
					</div>

					<footer class="business-closing-footer">
						<span>
							待处理合计
							<strong>{{ businessClosingCount }}</strong>
						</span>
						<button
							type="button"
							:disabled="
								businessClosingLoading ||
								Boolean(businessClosingError) ||
								businessClosingCount > 0 ||
								Boolean(businessClosingAction) ||
								businessStatusChanging
							"
							@click="confirmBusinessClose"
						>
							{{ businessStatusChanging ? "正在打烊" : "确认打烊" }}
						</button>
					</footer>

					<section
						v-if="businessClosingDetail"
						class="business-closing-detail"
						role="dialog"
						aria-modal="true"
					>
						<header>
							<div>
								<small>营业收口详情</small>
								<h3>
									{{
										businessClosingDetail === "reservations"
											? "预约记录"
										: businessClosingDetail === "tickets"
										? "待处理工单"
										: businessClosingDetail === "tableSessions"
										? "开台中桌位"
										: "待处理订单"
									}}
								</h3>
							</div>
							<button
								type="button"
								aria-label="关闭详情"
								@click="businessClosingDetail = ''"
							>
								<CloseOutlined />
							</button>
						</header>

						<div class="business-closing-detail-list">
							<template
								v-if="businessClosingDetail === 'reservations'"
							>
								<article
									v-for="item in closingReservations"
									:key="item.id"
								>
									<strong>{{ getClosingMemberName(item) }}</strong>
									<span>
										{{
											item.table?.name ||
											item.tableName ||
											item.tableGroup?.name ||
											"未分配桌位"
										}}
									</span>
									<small>
										{{ getClosingMemberPhone(item) }} ·
										{{
											item.status === "arrived" ? "已到店" : "待到店"
										}}
									</small>
									<small>到店时间：{{ item.arriveAt || "--" }}</small>
								</article>
							</template>
							<template
								v-else-if="businessClosingDetail === 'tickets'"
							>
								<article
									v-for="item in closingTickets"
									:key="item.id"
								>
									<strong>{{ getClosingMemberName(item) }}</strong>
									<span>{{ getClosingTicketSummary(item) }}</span>
									<small>{{ getClosingMemberPhone(item) }} · {{ item.target?.name || "未提供业务对象" }}</small>
									<small>申请时间：{{ item.createdAt || "--" }}</small>
								</article>
							</template>
							<template
								v-else-if="businessClosingDetail === 'tableSessions'"
							>
								<article
									v-for="item in closingTableSessions"
									:key="item.id"
									class="business-closing-table-session"
								>
									<strong>{{ item.table?.name || "未命名桌位" }}</strong>
									<span>{{ formatMoney(item.totalAmount) }}</span>
									<small>
										{{ item.guestCount || 0 }} 人 ·
										{{ item.activeItemCount || 0 }} 项挂账 ·
										{{ item.sessionNo || "无会话编号" }}
									</small>
									<small>开台时间：{{ item.openedAt || "--" }}</small>
									<div class="business-closing-table-actions">
										<button
											type="button"
											class="is-cancel"
											:disabled="
												!isClosingTableSessionEmpty(item) ||
												Boolean(closingTableSessionAction)
											"
											@click="cancelClosingEmptyTableSession(item)"
										>
											{{
												closingTableSessionAction === item.id
													? "处理中"
													: "空台取消"
											}}
										</button>
										<button
											type="button"
											class="is-checkout"
											:disabled="Boolean(closingTableSessionAction)"
											@click="openClosingTableCheckout(item)"
										>
											结账
										</button>
									</div>
								</article>
							</template>
							<template v-else>
								<article v-for="item in closingOrders" :key="item.id">
									<strong>{{ getClosingMemberName(item) }}</strong>
									<span>{{ formatMoney(item.totalAmount) }}</span>
									<small>{{ getClosingMemberPhone(item) }} · {{ item.table?.name || "未关联桌位" }}</small>
									<small>{{ item.status === "paid" ? "已支付" : "待支付" }} · 营业日期：{{ item.businessDate || "--" }}</small>
								</article>
							</template>
							<p
								v-if="
									businessClosingDetail === 'reservations'
										? !closingReservations.length
										: businessClosingDetail === 'tickets'
										? !closingTickets.length
										: businessClosingDetail === 'tableSessions'
										? !closingTableSessions.length
										: !closingOrders.length
								"
							>
								暂无待处理数据
							</p>
						</div>

						<section
							v-if="closingCheckoutSession"
							class="business-closing-checkout"
							role="dialog"
							aria-modal="true"
							aria-labelledby="closing-table-checkout-title"
						>
							<header>
								<div>
									<small>桌位结账</small>
									<h4 id="closing-table-checkout-title">
										{{ closingCheckoutSession.table?.name || "未命名桌位" }}
									</h4>
								</div>
								<button
									type="button"
									aria-label="关闭结账"
									:disabled="Boolean(closingTableSessionAction)"
									@click="closeClosingTableCheckout"
								>
									<CloseOutlined />
								</button>
							</header>
							<div class="business-closing-checkout-summary">
								<span>应结金额</span>
								<strong>{{ formatMoney(closingCheckoutSession.totalAmount) }}</strong>
								<small>
									{{ closingCheckoutSession.activeItemCount || 0 }} 项挂账 ·
									{{ closingCheckoutSession.guestCount || 0 }} 人
								</small>
							</div>
							<div class="business-closing-payment-methods" aria-label="支付方式">
								<button
									v-for="method in closingPaymentMethods"
									:key="method.id"
									type="button"
									:class="{ 'is-selected': closingCheckoutPaymentMethod === method.id }"
									:aria-pressed="closingCheckoutPaymentMethod === method.id"
									:disabled="Boolean(closingTableSessionAction)"
									@click="closingCheckoutPaymentMethod = method.id"
								>
									{{ method.label }}
								</button>
							</div>
							<footer>
								<button
									type="button"
									class="is-secondary"
									:disabled="Boolean(closingTableSessionAction)"
									@click="closeClosingTableCheckout"
								>
									返回
								</button>
								<button
									type="button"
									class="is-primary"
									:disabled="Boolean(closingTableSessionAction)"
									@click="checkoutClosingTableSession"
								>
									{{ closingTableSessionAction ? "结账中" : "确认结账" }}
								</button>
							</footer>
						</section>
					</section>
				</div>
			</section>
		</Transition>
		</Teleport>

		<section class="home-mini-grid" aria-label="服务入口">
			<RouterLink
				class="home-mini-card"
				:to="{ name: 'points-deposit' }"
			>
				<span>
					<strong>存积分</strong>
					<small>POINTS</small>
				</span>
				<CrownOutlined class="home-mini-icon" />
			</RouterLink>

			<section
				class="home-mini-card home-wine-storage-card"
				:class="{ 'is-open': isWineStorageCardOpen }"
				aria-label="存取酒"
				@focusout="handleWineStorageFocusOut"
			>
				<button
					class="home-wine-storage-trigger"
					type="button"
					aria-controls="home-wine-storage-actions"
					:aria-expanded="isWineStorageCardOpen"
					@click="toggleWineStorageCard"
				>
					<span>
						<strong>存取酒</strong>
						<small>WINE</small>
					</span>
					<CoffeeOutlined class="home-mini-icon" />
				</button>

				<div
					v-if="isWineStorageCardOpen"
					id="home-wine-storage-actions"
					ref="wineStoragePanelRef"
					class="home-wine-storage-panel"
					tabindex="-1"
				>
					<div class="home-arrive-action-grid">
						<button
							class="home-arrive-action"
							type="button"
							@click="openWineStoragePage('deposit')"
						>
							<UploadOutlined />
							<span>
								<strong>存酒</strong>
							</span>
						</button>

						<button
							class="home-arrive-action"
							type="button"
							@click="openWineStoragePage('withdraw')"
						>
							<DownloadOutlined />
							<span>
								<strong>取酒</strong>
							</span>
						</button>
					</div>
				</div>
			</section>
		</section>

		<RouterLink
			class="home-latest-order-card"
			:to="{ name: 'orders' }"
			aria-label="查看最新订单"
		>
			<div class="home-latest-order-copy">
				<template v-if="latestOrderCard">
					<p>{{ latestOrderCard.time }}</p>
					<div class="home-latest-order-head">
						<span class="home-latest-order-seq">
							<strong>#{{ latestOrderCard.dailySeqLabel }}</strong>
							<em>{{ latestOrderCard.amount }}</em>
						</span>
						<span
							class="home-latest-order-status"
							:class="`is-${latestOrderCard.statusTone}`"
						>
							{{ latestOrderCard.status }}
						</span>
					</div>
					<strong class="home-latest-order-title">
						{{ latestOrderCard.title }}
					</strong>
					<span v-if="latestOrderCard.meta">
						{{ latestOrderCard.meta }}
					</span>
					<div class="home-latest-order-items">
						<div
							v-for="item in latestOrderCard.items"
							:key="item.key"
							class="home-latest-order-item"
						>
							<span class="home-latest-order-item-name">
								{{ item.name }}
							</span>
							<span class="home-latest-order-item-quantity">
								x{{ item.quantity }}
							</span>
							<span class="home-latest-order-item-unit">
								单价 {{ item.unitPrice }}
							</span>
							<strong class="home-latest-order-item-total">
								总价 {{ item.totalPrice }}
							</strong>
						</div>
						<span v-if="!latestOrderCard.items.length">
							暂无菜品明细
						</span>
						<span
							v-else-if="latestOrderCard.hasMoreItems"
							class="home-latest-order-more"
						>
							前往订单页查看详情
						</span>
					</div>
				</template>

				<template v-else-if="latestOrderLoading">
					<p>最新订单</p>
					<strong class="home-latest-order-title">
						正在加载订单
					</strong>
					<span>{{ selectedScope?.storeName || "当前门店" }}</span>
				</template>

				<template v-else-if="latestOrderError">
					<p>最新订单</p>
					<strong class="home-latest-order-title">
						订单加载失败
					</strong>
					<span>{{ latestOrderError }}</span>
				</template>

				<template
					v-else-if="orgScopeStore.currentBusinessErrorMessage"
				>
					<p>最新订单</p>
					<strong class="home-latest-order-title">
						营业记录加载失败
					</strong>
					<span>请稍后重新进入首页</span>
				</template>

				<template v-else-if="!selectedScope">
					<p>最新订单</p>
					<strong class="home-latest-order-title">
						暂无可用门店
					</strong>
					<span>请联系管理员分配组织范围</span>
				</template>

				<template v-else-if="!currentBusiness">
					<p>最新订单</p>
					<strong class="home-latest-order-title">暂无营业日</strong>
					<span>开市后展示最新订单</span>
				</template>

				<template v-else>
					<p>最新订单</p>
					<strong class="home-latest-order-title">暂无订单</strong>
					<span>{{ businessDateText }} 尚无订单</span>
				</template>
			</div>
			<ArrowRightOutlined class="home-card-arrow" />
		</RouterLink>

		<TableSeatPicker
			v-model:open="isTablePickerOpen"
			@selected="handleTableSeatSelected"
		/>

		<Teleport to="body">
			<Transition :css="false" @enter="scopePickerSheet.onEnter" @leave="scopePickerSheet.onLeave">
			<section
				v-if="isScopePickerOpen"
				class="table-picker-overlay home-scope-picker-overlay"
				role="dialog"
				aria-modal="true"
				aria-label="切换组织"
				@click.self="closeScopePicker"
			>
				<div class="table-picker-sheet scope-picker-sheet">
					<span class="sheet-grabber" aria-hidden="true"></span>
					<header class="table-picker-head">
						<div>
							<p>ORGANIZATION</p>
							<h2>切换组织</h2>
						</div>

						<button
							class="table-picker-close"
							type="button"
							aria-label="关闭"
							@click="closeScopePicker"
						>
							<CloseOutlined />
						</button>
					</header>

					<div class="table-picker-stats" aria-label="组织概览">
						<span>
							<strong>{{ orgScopeStore.scopes.length }}</strong>
							<small>商户</small>
						</span>
						<span>
							<strong>{{ orgScopeStore.storeCount }}</strong>
							<small>门店</small>
						</span>
					</div>

					<div class="table-group-list scope-group-list">
						<p v-if="orgScopeStore.loading" class="scope-empty-text">
							正在加载组织
						</p>
						<p
							v-else-if="!orgScopeStore.storeCount"
							class="scope-empty-text"
						>
							暂无可用组织
						</p>

						<template v-else>
							<section
								v-for="scope in orgScopeStore.scopes"
								:key="scope.merchant?.id || scope.merchant?.name"
								class="table-group scope-group"
							>
								<header class="table-group-head">
									<div>
										<span>MERCHANT</span>
										<h3>
											{{ scope.merchant?.name || "未命名商户" }}
										</h3>
									</div>
									<small>
										{{ scope.stores?.length ?? 0 }} 个门店
									</small>
								</header>

								<div class="scope-store-list">
									<button
										v-for="store in scope.stores"
										:key="`${scope.merchant?.id}-${store.id}`"
										class="scope-store-card"
										:class="{
											'is-selected':
												selectedScope?.merchantId ===
													scope.merchant?.id &&
												selectedScope?.storeId === store.id,
										}"
										type="button"
										:aria-pressed="
											selectedScope?.merchantId ===
												scope.merchant?.id &&
											selectedScope?.storeId === store.id
										"
										@click="selectScope(scope.merchant?.id, store.id)"
									>
										<span class="scope-store-copy">
											<strong>
												{{ store.name || "未命名门店" }}
											</strong>
											<small>
												{{ scope.merchant?.name || "未命名商户" }}
											</small>
										</span>
										<CheckCircleFilled
											v-if="
												selectedScope?.merchantId ===
													scope.merchant?.id &&
												selectedScope?.storeId === store.id
											"
											class="scope-store-check"
										/>
									</button>
								</div>
							</section>
						</template>
					</div>
				</div>
			</section>
		</Transition>
		</Teleport>
	</main>
</template>
