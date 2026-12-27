# 协议与流量特征

## `protocol` {:#protocol}

**类型** \[string\]

一个数组，数组内每一项表示一种协议。当某一个协议匹配当前连接的协议类型时，此规则生效。

协议类型通常来自流量探测（sniffing）。协议识别由顶层 `sniffer` 统一控制；路由规则只消费结果，不会启动或重新开启被禁用的嗅探器。

支持的协议值、启用条件以及各协议的嗅探过程与代码执行逻辑，见 [流量探测（Sniffing）](/config/sniffing.md)。

启用[自定义协议识别](/config/protocol-definitions.md)后，可在这里使用定义的 `protocol` 名称；定义本身只描述识别特征，不创建路由动作。与内置名称一样，匹配使用下述前缀规则。已有 `sniffer.protocols` 白名单时还需加入 `custom` 分组。

额外语法：

- 匹配采用前缀策略（区分大小写），例如 `http` 会匹配 `http1` / `http2`，`postgres` 会匹配 `postgres+ssl`；
- `alpn` / `alpn:xxx` / `alpn=xxx`：基于嗅探写入的 `attrs["alpn"]`。
- `alpn`：只要连接提取到任意 ALPN 即命中；
- `alpn:xxx` / `alpn=xxx`：前缀匹配（不区分大小写），例如 `alpn:h2`、`alpn:apns-security-v3`；
- `ech:present`（旧写法 `ech`）：匹配 `attrs["ech"] == "present"`。ECH 嗅探目前已停用，嗅探器不再写入该属性，因此正向条件不会因嗅探结果命中，`!ech:present` 也不能证明没有 ECH；
- `!` 反匹配：支持 `!http`、`!alpn:h2` 等写法。匹配语义为：
  - 同时含正向与反向项时：至少命中一个正向项，且不能命中任一反向项；
  - 仅含反向项时：只要不命中反向项即命中。

`ech:present` 保留在规则语法中，只为旧配置能继续加载；它与防火墙共用匹配器，不是全局 sniffer 协议名。
停用原因与兼容说明见 [ECH 扩展证据](/config/sniffing.md#ech)。

### `unknown`：匹配当前协议为空 {:#protocol-unknown}

`"protocol": ["unknown"]` 是规则匹配器的保留值，精确表示本次规则判定时
`routing.Context.GetProtocol()` 返回空字符串。`"protocol": ["!unknown"]`
表示协议字段非空。该关键字必须写为小写 `unknown`，不是普通协议名前缀；
不会匹配字面量 `unknown`、`unknown-wire` 等非空协议值。

| 配置 | 匹配条件 |
| --- | --- |
| `["unknown"]` | 协议为空 |
| `["!unknown"]` | 协议非空 |
| `["unknown", "bittorrent"]` | 协议为空，或者已识别为 BitTorrent |
| `["!unknown", "!tls", "!http"]` | 协议非空，且不是 TLS / HTTP |
| `["unknown", "!unknown"]` | 永不命中，反向排除优先 |

- 正常分发在全局嗅探完成或跳过、域名恢复之后进行路由匹配。不为 `unknown`
  延长采样、读取额外数据或等待双向流量，也不因此对已建立连接重新分流。
- 嗅探关闭、协议未启用、超时、载荷不足或未命中都可能留下空协议。
  `unknown` **不保证所有识别器已充分检查，也不表示恶意流量**。
- 连接管理将空协议展示为 `unknown`，不会写回底层协议字段；入站名称独立展示。
  非空的 `flow:*` 仍是非空协议，不归入 `unknown`。混合分组显示 `mixed`，应查看单条连接。
- 域名、ALPN / JA4 属性、入站类型与空协议独立。DNS 关联出域名并不代表已识别协议；
  如需同时限定无域名，另加 `"domain": ["!"]`。
- `fakedns` 等已写入的非空分类不属于 `unknown`。面板的 `dokodemo-door`
  是入站类型回退显示，不能用来替代空协议条件。
- 这是 routing / firewall 共用的规则条件，不是 sniffer 或 `flow:` 检测器；
  不能放入 `sniffer.protocols` / `sniffer.excludeProtocols`。内部协议仍保持空字符串，
  不会被改写成 `unknown`，以保留现有 flow 检测的准入逻辑。
- 适用于 TCP、UDP 和普通 TProxy，不要求 eBPF。匹配不增加连接状态、计时器、锁或协程；
  只有规则包含 `alpn` 条件时才读取属性表。

把 `["!tls", "!http"]` 改为 `["unknown"]` 会缩小范围：已识别的 SSH、MMTLS、
BitTorrent 等不再由该条件命中。需要拦截明确 BT 时，保留 BT 规则或使用上表的并集写法。

完整 ALPN 示例与说明见 [流量探测（Sniffing）/ ALPN 匹配](/config/sniffing.md#sniffing-alpn-section)。

示例（匹配“非 h2 ALPN”）：

```json
{
  "routing": {
    "rules": [
      {
        "protocol": ["!alpn:h2"],
        "destination": "non-h2-upstream"
      }
    ]
  }
}
```

## `alpn` {:#alpn}

**类型** \[string\]

ALPN 条件的简写。每一项会自动补上 `alpn:` 前缀（已写成 `alpn`、`alpn:xxx`、`alpn=xxx` 的保持原样），支持 `!` 反选，然后**并入本规则的 `protocol` 列表**。例如 `"alpn": ["h2", "!h3"]` 等价于在 `protocol` 里追加 `"alpn:h2", "!alpn:h3"`。

由于并入同一个列表，`alpn` 中的正向项与 `protocol` 中的正向项是 `OR` 关系，反向项仍会否决整条协议条件。需要“TLS 且 ALPN 为 h2”时，用 `protocol: ["tls"]` 加 `attrs: {"alpn": "^h2$"}`。空项或只有 `!` 的项会使配置加载失败。

## `attrs` {:#attrs}

**类型** object

一个 json object，键名字和值皆为字符串，用于匹配连接的属性表。属性表中包含所有指定的键、并且每个键的值都匹配对应的正则表达式时，命中此规则。键大小写不敏感；值是正则表达式（RE2 语法），按“包含匹配”求值，需要精确匹配时写成 `^...$`。值必须是合法的正则表达式。

`attrs` 是路由规则本身的匹配条件（配置在 `routing.rules.attrs`）；属性值由入站、嗅探与 dispatcher 在运行时写入：

- HTTP 请求头（键为小写头名）与伪头部 `:method`、`:path`：HTTP 入站的非 CONNECT 请求直接提供；其他入站需要全局 sniffer 启用 `http` 并识别出 HTTP/1.x 请求（HTTP/2 不提供请求头）；
- `alpn`：TLS / DoT / QUIC / HTTP 嗅探结果中的 ALPN；
- `tls_sni`（`1`：ClientHello 包含 SNI；`0`：无 SNI）与 `tls_version`（如 `1.2` / `1.3`）：TLS 嗅探写入，可用于细分 TLS 版本路由；
- `ja4`：TLS / QUIC ClientHello 的 JA4 指纹，在全局 `sniffer.attributes` 选中 `ja4` 时计算（缺省即选中），与规则是否引用无关；
- `ja4_tag`：JA4 指纹在 `ja4.db` 中的标签（规则引用的标签优先，其次自动选择）。

### `attrs.ja4` 匹配语义（当前实现） {:#ja4}

`routing.rules.attrs.ja4` 现在统一按以下规则解析：

1. 如果值是标准 JA4 指纹（形如 `t13d1516h2_8daaf6152771_e5627efa2ab1`），按**指纹精确匹配**（不区分大小写）。
2. 如果值不是指纹，则按**标签匹配**处理，默认从资源目录的 `ja4.db` 查询该标签对应的指纹集合（哈希匹配，不走大范围正则扫描）。
3. 如果值已经是内部编码引用（`acore.internal.ja4db...`），则按编码内容直接匹配（高级用法）。

说明：

- 标签匹配大小写不敏感（内部会归一化为小写）。
- 旧写法 `ja4:tag` / `ext-ja4:file:tag` 不再解析，整串会被当作标签名查找；直接写标签本身即可。
- 例如写 `"ja4": "threat:malware"`，即表示“匹配 `ja4.db` 中 `threat:malware` 标签下的全部指纹”。
- 空字符串 `""` 匹配任何带有 JA4 指纹的连接。
- `ja4.db` 不在发布包中，需要自行提供预先编译好的二进制 JA4 数据库：放进资源目录，或通过 [`subscription.database`](/config/subscription.md#ja4-subscription-compile-flow) 的 `ja4` 类型下载。订阅只校验并原样写入二进制文件，不会把 JSON 或文本编译成 `ja4.db`（`sourceType: "json"` 会报错，见 `common/ja4db` 的 `PrepareForSubscription`）。规则引用的标签在 `ja4.db` 中不存在或文件缺失时，配置加载失败。

示例：

```json
{
  "attrs": {
    "ja4": "t13d1516h2_8daaf6152771_e5627efa2ab1"
  },
  "destination": "direct"
}
```

```json
{
  "attrs": {
    "ja4": "threat:malware"
  },
  "destination": "block"
}
```

```json
{
  "attrs": {
    "ja4": "ua:family:chromium-597"
  },
  "destination": "proxy"
}
```

`routing.rules.attrs` 的完整来源说明与示例（含 TLS/JA4）见 [流量探测（Sniffing）/ attrs：路由可读](/config/sniffing.md#sniffing-attrs-section) 页面，建议配合阅读。

---

[规则字段速查](./#fields)
