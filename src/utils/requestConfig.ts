export interface RuntimeRequestConfig {
	apiBaseUrl: string
	apiPrefix: string
}

const runtimeRequestConfigStorageKey = "APP_REQUEST_CONFIG"
const defaultApiBaseUrl = String(import.meta.env.VITE_API_BASE_URL ?? "").trim()
const defaultApiPrefix = String(import.meta.env.VITE_API_PREFIX ?? "/basic_api")
const defaultSocketBaseUrl = String(import.meta.env.VITE_SOCKET_URL ?? "").trim()
const defaultOssBaseUrl = String(import.meta.env.VITE_OSS_BASE_URL ?? "").trim()
const absoluteHttpUrlRegex = /^https?:\/\//i
let memoryRuntimeRequestConfig: RuntimeRequestConfig | null = null

const getBrowserWindow = () =>
	typeof window === "undefined" ? undefined : window

const hasOwn = (source: object, key: string) =>
	Object.prototype.hasOwnProperty.call(source, key)

const trimRightSlashes = (value: string) => {
	if (value === "/") return "/"
	return value.replace(/\/+$/, "")
}

const trimSlashes = (value: string) => value.replace(/^\/+|\/+$/g, "")

export const getDefaultRuntimeRequestConfig = (): RuntimeRequestConfig => ({
	apiBaseUrl: trimRightSlashes(
		defaultApiBaseUrl ||
			getBrowserWindow()?.location?.origin ||
			globalThis.location?.origin ||
			"",
	),
	apiPrefix: normalizeApiPrefix(defaultApiPrefix),
})

export const normalizeApiBaseUrl = (value: unknown) =>
	trimRightSlashes(String(value ?? "").trim())

export const normalizeApiPrefix = (value: unknown) => {
	const text = String(value ?? "").trim()
	if (!text || text === "/") return ""

	return `/${trimSlashes(text)}`
}

const getRuntimeStorage = () => {
	try {
		return getBrowserWindow()?.localStorage ?? globalThis.localStorage ?? null
	} catch {
		return null
	}
}

const readStoredRuntimeRequestConfig = () => {
	try {
		const value = getRuntimeStorage()?.getItem(runtimeRequestConfigStorageKey)
		if (!value) return null

		const parsed = JSON.parse(value)
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
			return null

		return parsed as Partial<RuntimeRequestConfig>
	} catch {
		return null
	}
}

export const getRuntimeRequestConfig = (): RuntimeRequestConfig => {
	const defaults = getDefaultRuntimeRequestConfig()
	if (memoryRuntimeRequestConfig) return memoryRuntimeRequestConfig

	const stored = readStoredRuntimeRequestConfig()

	if (!stored) return defaults

	return {
		apiBaseUrl: normalizeApiBaseUrl(stored.apiBaseUrl) || defaults.apiBaseUrl,
		apiPrefix: hasOwn(stored, "apiPrefix")
			? normalizeApiPrefix(stored.apiPrefix)
			: defaults.apiPrefix,
	}
}

export const saveRuntimeRequestConfig = (
	config: RuntimeRequestConfig,
): RuntimeRequestConfig => {
	const defaults = getDefaultRuntimeRequestConfig()
	const storage = getRuntimeStorage()
	if (!storage) {
		throw new Error("当前环境不支持本地存储")
	}

	const nextConfig = {
		apiBaseUrl: normalizeApiBaseUrl(config.apiBaseUrl) || defaults.apiBaseUrl,
		apiPrefix: normalizeApiPrefix(config.apiPrefix),
	}

	storage.setItem(runtimeRequestConfigStorageKey, JSON.stringify(nextConfig))
	memoryRuntimeRequestConfig = nextConfig

	return nextConfig
}

export const clearRuntimeRequestConfig = () => {
	getRuntimeStorage()?.removeItem(runtimeRequestConfigStorageKey)
	memoryRuntimeRequestConfig = null
	return getDefaultRuntimeRequestConfig()
}

export const getRuntimeApiBaseUrl = () =>
	getRuntimeRequestConfig().apiBaseUrl

export const getRuntimeApiPrefix = () => getRuntimeRequestConfig().apiPrefix

export const buildRuntimeRequestUrl = (
	config: RuntimeRequestConfig,
	path: string,
) => {
	const apiBaseUrl =
		normalizeApiBaseUrl(config.apiBaseUrl) ||
		getDefaultRuntimeRequestConfig().apiBaseUrl
	const apiPrefix = normalizeApiPrefix(config.apiPrefix)
	const requestPath = trimSlashes(path)
	const requestSuffix = [apiPrefix, requestPath]
		.map(trimSlashes)
		.filter(Boolean)
		.join("/")

	if (!apiBaseUrl) return requestSuffix ? `/${requestSuffix}` : ""
	if (apiBaseUrl === "/") return requestSuffix ? `/${requestSuffix}` : "/"
	return requestSuffix
		? `${trimRightSlashes(apiBaseUrl)}/${requestSuffix}`
		: trimRightSlashes(apiBaseUrl)
}

const buildUrlWithPath = (baseUrl: string, path: string) =>
	buildRuntimeRequestUrl(
		{
			apiBaseUrl: baseUrl,
			apiPrefix: "",
		},
		path,
	)

export const getRuntimeSocketBaseUrl = () => {
	const { apiBaseUrl } = getRuntimeRequestConfig()
	const defaultConfig = getDefaultRuntimeRequestConfig()
	const normalizedDefaultSocketBaseUrl = normalizeApiBaseUrl(
		defaultSocketBaseUrl,
	)

	if (
		!normalizedDefaultSocketBaseUrl ||
		normalizedDefaultSocketBaseUrl === defaultConfig.apiBaseUrl
	) {
		return apiBaseUrl
	}

	return normalizedDefaultSocketBaseUrl
}

export const getRuntimeOssBaseUrl = () => {
	const { apiBaseUrl } = getRuntimeRequestConfig()
	const defaultConfig = getDefaultRuntimeRequestConfig()
	const normalizedDefaultOssBaseUrl = normalizeApiBaseUrl(defaultOssBaseUrl)
	const defaultDerivedOssBaseUrl = buildUrlWithPath(
		defaultConfig.apiBaseUrl,
		"/oss",
	)

	if (
		!normalizedDefaultOssBaseUrl ||
		normalizedDefaultOssBaseUrl === defaultDerivedOssBaseUrl
	) {
		return buildUrlWithPath(apiBaseUrl, "/oss")
	}

	return normalizedDefaultOssBaseUrl
}

export const validateRuntimeRequestConfig = (
	config: RuntimeRequestConfig,
) => {
	const apiBaseUrl = normalizeApiBaseUrl(config.apiBaseUrl)
	const apiPrefix = String(config.apiPrefix ?? "").trim()

	if (/\s/.test(apiBaseUrl)) return "请求地址不能包含空格"
	if (apiBaseUrl.includes("?") || apiBaseUrl.includes("#")) {
		return "请求地址不能包含查询参数"
	}

	if (
		apiBaseUrl &&
		!absoluteHttpUrlRegex.test(apiBaseUrl) &&
		(!apiBaseUrl.startsWith("/") || apiBaseUrl.startsWith("//"))
	) {
		return "请求地址需以 http://、https:// 或 / 开头"
	}

	if (absoluteHttpUrlRegex.test(apiBaseUrl)) {
		try {
			const url = new URL(apiBaseUrl)
			if (!["http:", "https:"].includes(url.protocol)) {
				return "请求地址仅支持 http 或 https"
			}
		} catch {
			return "请求地址格式不正确"
		}
	}

	if (/\s/.test(apiPrefix)) return "请求前缀不能包含空格"
	if (/^https?:\/\//i.test(apiPrefix)) return "请求前缀只填写路径"
	if (apiPrefix.includes("?") || apiPrefix.includes("#")) {
		return "请求前缀不能包含查询参数"
	}

	return ""
}
