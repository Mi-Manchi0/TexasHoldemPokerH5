<script setup lang="ts">
import { message } from "ant-design-vue"
import { ImagePlus, X } from "lucide-vue-next"
import { nextTick, onBeforeUnmount, ref, watch } from "vue"
import QrScanner from "qr-scanner"

const props = withDefaults(defineProps<{
  open: boolean
  title?: string
  hint?: string
}>(), {
  title: "扫描赛事大屏二维码",
  hint: "将大屏设置中的遥控二维码放入取景框",
})

const emit = defineEmits<{
  close: []
  decoded: [value: string]
}>()

const video = ref<HTMLVideoElement>()
const fileInput = ref<HTMLInputElement>()
const scanning = ref(false)
const status = ref("")
const imageScanning = ref(false)
let scanner: QrScanner | null = null
let session = 0

function stop(): void {
  session += 1
  if (scanner) {
    scanner.destroy()
    scanner = null
  }
  scanning.value = false
}

async function start(): Promise<void> {
  const current = ++session
  status.value = "正在打开摄像头"
  await nextTick()
  if (!props.open || current !== session) return

  const hasCamera = await QrScanner.hasCamera().catch(() => false)
  if (current !== session || !props.open) return
  if (!hasCamera) {
    status.value = "当前设备不支持实时相机扫码，可从相册选择二维码"
    return
  }

  const element = video.value
  if (!element) {
    status.value = "摄像头初始化失败，请从相册选择二维码"
    return
  }
  element.muted = true
  element.setAttribute("playsinline", "true")
  element.setAttribute("webkit-playsinline", "true")

  try {
    const nextScanner = new QrScanner(
      element,
      (result) => {
        if (current !== session || !props.open) return
        const value = String(result.data || "").trim()
        if (!value) return
        stop()
        emit("decoded", value)
        emit("close")
      },
      {
        maxScansPerSecond: 12,
        onDecodeError: () => undefined,
        preferredCamera: "environment",
        returnDetailedScanResult: true,
      },
    )
    nextScanner.setInversionMode("both")
    scanner = nextScanner
    await nextScanner.start()
    if (current !== session) {
      nextScanner.destroy()
      return
    }
    scanning.value = true
    status.value = "将二维码放入取景框"
  } catch {
    stop()
    status.value = "无法打开摄像头，请从相册选择二维码"
  }
}

function close(): void {
  stop()
  status.value = ""
  emit("close")
}

async function pickImage(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ""
  if (!file) return
  if (!file.type.startsWith("image/")) {
    message.warning("请选择包含二维码的图片")
    return
  }
  imageScanning.value = true
  status.value = "正在识别图片二维码"
  try {
    const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true })
    const value = String(result.data || "").trim()
    if (!value) {
      status.value = "未识别到二维码，请换一张清晰图片"
      return
    }
    stop()
    emit("decoded", value)
    emit("close")
  } catch {
    status.value = "未识别到二维码，请换一张清晰图片"
  } finally {
    imageScanning.value = false
  }
}

function openImagePicker(): void {
  fileInput.value?.click()
}

watch(
  () => props.open,
  (open) => {
    if (open) void start()
    else stop()
  },
  { immediate: true },
)

onBeforeUnmount(stop)
</script>

<template>
  <section
    v-if="open"
    class="tr-scan-overlay"
    role="dialog"
    aria-modal="true"
    :aria-label="title"
    @click.self="close"
  >
    <div class="tr-scan-dialog">
      <header class="tr-scan-head">
        <div>
          <p>SCAN TO CONTROL</p>
          <h2>{{ title }}</h2>
        </div>
        <button class="tr-scan-close" type="button" aria-label="关闭扫码" @click="close">
          <X :size="20" />
        </button>
      </header>

      <div class="tr-scan-view">
        <video ref="video" autoplay muted playsinline></video>
        <span class="tr-scan-frame" aria-hidden="true"></span>
        <span v-if="!scanning" class="tr-scan-placeholder">相机未启动</span>
      </div>

      <p class="tr-scan-status">{{ status || hint }}</p>

      <div class="tr-scan-actions">
        <button type="button" class="tr-scan-secondary" :disabled="imageScanning" @click="openImagePicker">
          <ImagePlus :size="18" />
          {{ imageScanning ? "识别中" : "相册扫码" }}
        </button>
        <button type="button" class="tr-scan-secondary" @click="close">取消</button>
      </div>
      <input ref="fileInput" class="tr-scan-file" type="file" accept="image/*" @change="pickImage" />
    </div>
  </section>
</template>

<style scoped>
.tr-scan-overlay {
  position: fixed;
  z-index: 120;
  inset: 0;
  display: grid;
  place-items: center;
  padding: calc(var(--safe-top) + 14px) var(--page-edge)
    calc(var(--safe-bottom) + 14px);
  background: rgba(2, 8, 6, 0.6);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
}

.tr-scan-dialog {
  width: min(100%, 460px);
  max-height: 100%;
  overflow: auto;
  padding: 18px;
  border: 0;
  border-radius: var(--radius-xl);
  background:
    var(--glass-sheen),
    linear-gradient(160deg, rgba(18, 40, 32, 0.95), rgba(8, 20, 16, 0.96));
  color: var(--ink);
  box-shadow: var(--shadow-float);
  -webkit-backdrop-filter: var(--glass-blur);
  backdrop-filter: var(--glass-blur);
}

.tr-scan-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.tr-scan-head p {
  margin: 0 0 4px;
  color: var(--accent-blue);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.16em;
}

.tr-scan-head h2 {
  margin: 0;
  color: var(--ink-deep);
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.tr-scan-close {
  display: grid;
  place-items: center;
  flex: none;
  width: 38px;
  height: 38px;
  border: 0;
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--ink);
}

.tr-scan-close:active {
  background: var(--surface-3);
}

.tr-scan-view {
  position: relative;
  overflow: hidden;
  aspect-ratio: 3 / 4;
  border-radius: 20px;
  background: #050807;
}

.tr-scan-view video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tr-scan-frame {
  position: absolute;
  inset: 16% 14%;
  border: 1px solid rgba(190, 255, 225, 0.45);
  border-radius: 16px;
  box-shadow: 0 0 0 999px rgba(0, 0, 0, 0.26);
}

.tr-scan-frame::before,
.tr-scan-frame::after {
  content: "";
  position: absolute;
  width: 24px;
  height: 24px;
  border-color: #7df2ba;
  border-style: solid;
}

.tr-scan-frame::before {
  top: -1px;
  left: -1px;
  border-width: 3px 0 0 3px;
  border-radius: 16px 0 0 0;
}

.tr-scan-frame::after {
  right: -1px;
  bottom: -1px;
  border-width: 0 3px 3px 0;
  border-radius: 0 0 16px 0;
}

.tr-scan-placeholder {
  position: absolute;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  color: rgba(242, 250, 246, 0.72);
  font-size: 11px;
  white-space: nowrap;
}

.tr-scan-status {
  min-height: 34px;
  margin: 12px 0 10px;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.5;
  text-align: center;
}

.tr-scan-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.tr-scan-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 46px;
  border: 0;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 13px;
  font-weight: 500;
  transition: background-color 180ms ease, transform 150ms ease;
}

.tr-scan-secondary:active {
  background: var(--surface-3);
  transform: scale(0.98);
}

.tr-scan-secondary:disabled {
  opacity: 0.42;
}

.tr-scan-file {
  display: none;
}
</style>
