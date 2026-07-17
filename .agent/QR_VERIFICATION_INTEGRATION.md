# 二维码生成与后端验码对接文档

## 1. 文档目的

本文档用于说明当前小程序中二维码的统一生成规则、字段定义、示例载荷，以及后端扫码验码接口的对接建议。

当前覆盖的二维码类型：

- 到店核验码
- 礼品券核销码

## 2. 当前前端实现位置

二维码载荷统一生成逻辑位于：

- `utils/qrPayload.js`

业务使用位置：

- 到店核验码：`pages/desk/desk.js`
- 礼品券核销码：`subpackage/pages/coupon/coupon.js`

## 3. 二维码内容格式

二维码承载内容为查询串风格的纯文本，不是 JSON，也不是图片地址。

统一格式如下：

```text
type=<二维码类型>&id=<业务ID>&m=<merchantId>&s=<storeId>&u=<memberId>
```

前端对每个字段值都会执行 `encodeURIComponent` 编码。

## 4. 字段说明

| 字段 | 是否必填 | 含义 | 说明 |
| --- | --- | --- | --- |
| `type` | 是 | 二维码业务类型 | 用于后端分流到不同验码逻辑 |
| `id` | 是 | 业务主键 ID | 到店码对应预约 ID；礼品券对应会员券 ID |
| `m` | 是 | 商户 ID | 优先取业务数据，缺失时退回当前业务上下文 |
| `s` | 是 | 门店 ID | 优先取业务数据，缺失时退回当前业务上下文 |
| `u` | 是 | 会员 ID | 优先取业务数据，缺失时退回当前登录用户 |

## 5. type 定义

| type | 含义 | id 对应业务字段 |
| --- | --- | --- |
| `arrive` | 到店核验码 | `reservationId` |
| `giftCoupon` | 礼品券核销码 | `memberCouponId` |

## 6. 当前前端生成规则

### 6.1 到店核验码

生成规则：

```text
type=arrive&id=<reservationId>&m=<merchantId>&s=<storeId>&u=<memberId>
```

说明：

- `id` 使用预约记录的 `id`
- `type` 固定为 `arrive`
- 其余字段取预约记录或当前业务上下文

示例：

```text
type=arrive&id=123456&m=10001&s=20001&u=30001
```

### 6.2 礼品券核销码

生成规则：

```text
type=giftCoupon&id=<memberCouponId>&m=<merchantId>&s=<storeId>&u=<memberId>
```

说明：

- `id` 使用会员券记录的 `memberCouponId`
- `type` 固定为 `giftCoupon`
- 其余字段取礼品券记录或当前业务上下文

示例：

```text
type=giftCoupon&id=987654&m=10001&s=20001&u=30001
```

## 7. 后端验码对接建议

建议后端提供统一扫码验码接口，先解析二维码内容，再按 `type` 分流处理。

### 7.1 接口建议

```http
POST /app/verification/v1/verifyQrCode
Content-Type: application/json
```

### 7.2 请求体建议

```json
{
  "qrPayload": "type=arrive&id=123456&m=10001&s=20001&u=30001",
  "operatorId": "当前操作员ID",
  "storeId": "当前操作门店ID"
}
```

字段说明：

| 字段 | 是否必填 | 含义 |
| --- | --- | --- |
| `qrPayload` | 是 | 扫码结果原文 |
| `operatorId` | 否 | 当前执行验码的操作员 ID |
| `storeId` | 是 | 当前执行验码的门店 ID |

## 8. 后端处理流程建议

建议处理流程如下：

1. 接收扫码原文 `qrPayload`
2. 解析查询串内容
3. 校验必填字段是否完整：`type`、`id`、`m`、`s`、`u`
4. 按 `type` 路由到具体业务逻辑
5. 校验商户、门店、会员与业务记录是否匹配
6. 校验当前业务状态是否允许验码
7. 执行业务更新
8. 返回验码结果

## 9. 按类型的后端校验规则建议

### 9.1 到店核验码：`type=arrive`

建议后端校验：

1. 根据 `id` 查询预约记录
2. 校验预约记录是否存在
3. 校验预约状态是否允许到店核验
4. 校验二维码中的 `m`、`s`、`u` 是否与预约记录一致
5. 校验当前操作门店是否具备核验权限
6. 核验成功后更新预约状态，例如到店、已签到或已核验

### 9.2 礼品券核销码：`type=giftCoupon`

建议后端校验：

1. 根据 `id` 查询会员券记录
2. 校验券记录是否存在
3. 校验券类型是否为礼品券
4. 校验券状态是否允许核销，例如未使用、未过期、未作废
5. 校验二维码中的 `m`、`s`、`u` 是否与券记录一致
6. 校验当前操作门店是否具备核销权限
7. 核销成功后更新券状态为已核销

## 10. 返回体建议

### 10.1 成功返回示例

```json
{
  "success": true,
  "type": "arrive",
  "id": "123456",
  "message": "核验成功"
}
```

### 10.2 失败返回示例

```json
{
  "success": false,
  "code": "QR_INVALID",
  "message": "二维码无效或已失效"
}
```

## 11. 错误码建议

| 错误码 | 含义 |
| --- | --- |
| `QR_INVALID` | 二维码格式错误或缺少必填字段 |
| `QR_TYPE_UNSUPPORTED` | 不支持的二维码类型 |
| `QR_BIZ_NOT_FOUND` | 对应业务记录不存在 |
| `QR_BIZ_MISMATCH` | 二维码信息与业务记录不匹配 |
| `QR_STATUS_INVALID` | 当前状态不可验码或不可核销 |
| `QR_EXPIRED` | 业务已过期 |
| `QR_ALREADY_USED` | 已核销或已完成验码 |
| `QR_NO_PERMISSION` | 当前门店或操作员无权限处理 |

## 12. 安全性说明

当前二维码为明文业务参数二维码，特点如下：

- 前端直接拼接业务字段
- 当前未附加签名字段
- 后端不能仅信任二维码中的业务参数，必须以数据库真实记录为准

如果后续需要增强防伪能力，建议新增以下字段：

- `ts`：时间戳
- `nonce`：随机串
- `sign`：签名

增强后的思路可以是：

```text
type=<type>&id=<id>&m=<merchantId>&s=<storeId>&u=<memberId>&ts=<timestamp>&nonce=<nonce>&sign=<signature>
```

由后端执行签名校验、时效校验和重放校验。

## 13. 对接注意事项

1. 前端当前输出的是纯文本二维码，扫码端需按查询串格式解析
2. 后端应兼容 URL 编码后的字段值
3. 后端验码逻辑必须以 `type + id` 查询真实业务记录，再校验 `m/s/u`
4. 如果后端后续要求加签，前端和后端需要同步升级二维码格式
5. 当前礼品券核销码与到店核验码的生成规则完全一致，仅 `type` 与 `id` 的业务含义不同

