# 迁移到 Acore

迁移时先核对服务使用的程序、配置目录和环境变量，再检查传输与路由。下面的路径采用 Linux 手动安装示例。若服务使用 `-confdir`，请用相同的目录参数检查全部配置。

::: tip 先检查配置
替换前先用 Acore 检查现有配置：

```bash
acore run -test -c /usr/local/etc/acore/config.json
```

`-test` 只解析和构建配置，不启动服务。
:::

## 二进制、命令与路径

| 项目 | Acore |
| --- | --- |
| 可执行文件 | `acore` / `acore.exe` |
| 发布包 | `Acore-<平台>.zip` 与 `.dgst` |
| 二进制路径 | `/usr/local/bin/acore` |
| 配置 | `/usr/local/etc/acore/` |
| geodata | `/usr/local/share/acore/` |
| 日志 | `/var/log/acore/` |
| systemd 服务 | `acore.service` |

- **手动安装**。从发行方取得 `Acore-<平台>.zip` 和同版本的 `.dgst`，校验后按 [下载安装](/document/install.md) 的步骤安装。
- **子命令名称不变**，只是程序名换成 `acore`：`acore run`（默认命令）、`acore version`、`acore api`、`acore convert pb`、`acore tls`、`acore uuid`、`acore x25519`、`acore wg`、`acore mldsa65`、`acore mlkem768`、`acore vlessenc`。见 [命令参数](/document/command.md)。
- **资源文件**。将 `geoip.dat` 和 `geosite.dat` 放在 `ACORE_LOCATION_ASSET` 指定的目录，默认使用可执行文件所在目录。非 Windows 系统还会依次查找 `/usr/local/share/acore/`、`/usr/share/acore/` 和 `/opt/share/acore/`。
- **默认配置**：未指定 `-confdir` 时，先看 `ACORE_LOCATION_CONFDIR` 指向的目录是否存在，存在就按配置目录读取。仍然没有任何配置文件时，Acore 依次查找工作目录下的 `config.json`、`config.jsonc`、`config.toml`、`config.yaml`、`config.yml`，再找 `ACORE_LOCATION_CONFIG`（默认是可执行文件所在目录）下的 `config.json`，都没有则从标准输入读取。

## 环境变量

在服务文件、容器和启动脚本中把旧前缀 `XRAY_` 改成 `ACORE_`。例如，`acore.location.asset` 与 `ACORE_LOCATION_ASSET` 等效。旧前缀会被忽略。

| 用途 | 环境变量 |
| --- | --- |
| 资源目录 | `ACORE_LOCATION_ASSET` |
| 配置位置 | `ACORE_LOCATION_CONFIG` |
| 配置目录 | `ACORE_LOCATION_CONFDIR` |
| 证书目录 | `ACORE_LOCATION_CERT` |
| 向量读取 | `ACORE_BUF_READV` |
| 数据转发 | `ACORE_BUF_SPLICE` |
| VMess 填充 | `ACORE_VMESS_PADDING` |
| UDP 映射 | `ACORE_CONE_DISABLED` |
| 缓冲区大小 | `ACORE_RAY_BUFFER_SIZE` |
| 浏览器转发 | `ACORE_BROWSER_DIALER` |
| XUDP 调试和密钥 | `ACORE_XUDP_SHOW` / `ACORE_XUDP_BASEKEY` |

完整列表（含 AXPath、REALITY 目标拨号限制等 Acore 新增变量）见 [环境变量](/config/features/env.md)。

## 配置兼容性

先处理会导致启动失败的字段，再查找加载器可能忽略的设置。

### 会报错的写法

| 写法 | 处理 |
| --- | --- |
| `"network": "h2"` / `"h3"` / `"http"` | 改用 XHTTP（stream-one，H2/H3），见 [XHTTP](/config/transports/xhttp.md) |
| `"network": "quic"` | 改用 XHTTP（stream-one，H3） |
| `"security": "xtls"`（旧 XTLS） | 改用 TLS 或 REALITY 上的 `"flow": "xtls-rprx-vision"` |
| 顶层 `transport`（全局传输配置） | 写到各入站/出站的 `streamSettings` 中 |
| Freedom 的 `noise`（单个对象） | 改为 `noises` 数组 |
| Trojan 的 `flow` | 删除 |
| TLS 的 `serverNameToVerify` | 改为 `verifyPeerCertInNames` |

`grpc`、`ws`、`httpupgrade` 传输仍可使用，启动时会打印弃用提示。

### 路由与负载均衡

- 规则的 `outboundTag` / `balancerTag` 仍然可用，内部会并入统一的 `destination`。同一条规则里两者（或与 `destination`）取值不同会报错。
- 出站与负载均衡器共用标签命名空间。启动前请解决重名。
- 负载均衡之间可以互相引用，但不能成环，成环会启动失败。
- 没有任何目标的规则必须设置 `ruleTag`。

详见 [路由](/config/routing.md)。

### observatory

`leastPing` 和 `leastLoad` 共用 [`observatory`](/config/observatory.md)。加载文件时会忽略独立的 `burstObservatory`，请按下表合并设置。

| `burstObservatory` 中的字段 | 改写到 `observatory` |
| --- | --- |
| `subjectSelector` | 合并进 `subjectSelector` |
| `pingConfig.destination` | `probeURL`（或 `testUrl`） |
| `pingConfig.interval` | `probeInterval`（或 `interval`） |

`observatory` 的默认值：探测地址 `https://connectivitycheck.gstatic.com/generate_204`，间隔 `10s`，失败重试间隔（`failedInterval`）`2s`，`failed` 为 `1`。需要 TCP 探测时设置 `"tcping": true`。

### 容易被忽略的设置

- 在[出站](/config/outbound.md)上使用 `tcpConcurrent` 和 `tcpConcurrentTimeout` 控制并发拨号。
- 将 Hysteria 混淆和 QUIC 参数放在 `hysteriaSettings`，将 mKCP 的 `header` 和 `seed` 放在 `kcpSettings`。TCP 分片与 UDP 噪声只对 [Freedom](/config/outbounds/freedom.md) 自己转发的连接生效。

加载器会静默忽略未知字段，所以 `finalmask`、`happyEyeballs`、`burstObservatory` 这类写法**不报错但不生效**；`"network": "masque"` / `"xdrive"` 则会报未知传输的错误。由 v2rayN / v2rayNG 生成的配置请按本节手动修改：下面的兼容改写在 `acore run -c` / `-confdir` 加载文件时不生效。

### API 与 protobuf

- 用 Acore 的 `go-main/` 中的 `.proto` 重新生成客户端。服务名使用 `acore.` 前缀，例如 `acore.app.stats.command.StatsService`。
- 使用 `acore convert pb` 从原始配置重新生成 `.pb` 文件。

### `version.min` / `version.max`

执行 `acore version`，按输出的版本号检查 [`version.min` 和 `version.max`](/config/version.md)。自 v2026.11.29 起版本号使用发布日期。旧配置中的上限（如 `25.12.8`）可能阻止新版本启动。

<span id="xray-26-配置兼容"></span>

## 客户端生成的 JSON {:#client-json}

设置环境变量 `ACORE_XRAY26_COMPAT=1`（或 `true`）后，Acore 的 JSON 加载器在解码之前先做一次改写：能表达的换成 Acore 写法，被丢弃或合并的项打印告警，不能表达的直接报错。改写只处理 `outbounds` 中各出站的 `streamSettings`，以及顶层的 `burstObservatory` / `observatory`；入站不做改写。未设置时配置原样加载。YAML / TOML / protobuf 配置不做改写。

::: warning 命令行加载文件时不生效
按当前代码，改写只发生在把 JSON 以字节流交给 `core.LoadConfig("json", …)` 的入口：以 Go 库方式调用 `core.StartInstance("json", …)` 的嵌入程序、移动端绑定 `go-main/mobile`（v2026.11.21-mux.1 起），以及运行时模式订阅刷新后构建出站的那一步。`acore run -c <文件>`、`-c stdin:` 和 `-confdir` 走 `infra/conf/serial` 的文件合并流程，**不做改写**，`-test`、`-dump` 和 Metrics 触发的重载也一样。这可能是代码缺陷，已另行报告。完整的入口列表见 [环境变量](/config/features/env.md#client-json)。用命令行运行这类配置时，请对照下表手动修改。
:::

| 原配置 | 改写结果 |
| --- | --- |
| `sockopt.happyEyeballs` | 删除，告警 |
| `"network": "masque"` / `"xdrive"` | 报错 |
| `finalmask.quicParams`（仅 `hysteria` 传输） | 写入 `hysteriaSettings`：`congestion`、`brutalUp` → `up`、`brutalDown` → `down`、`udpHop.ports` / `udpHop.interval` → `udphop.port` / `udphop.interval`，接收窗口、空闲超时等同名字段原样复制；其他键告警后忽略；用于其他传输时报错 |
| `finalmask.udp` 的 `salamander`（仅 `hysteria`） | `hysteriaSettings.obfs = "salamander"` 与 `obfsPassword` |
| `finalmask.udp` 的 `mkcp-legacy`（仅 `kcp`） | `kcpSettings.header`（`wechat` 改为 `wechat-video`，`value` 作为 `domain`）或 `kcpSettings.seed` |
| `finalmask.udp` 的 `noise` | Freedom 的 `noises` |
| `finalmask.tcp` 的 `fragment` | Freedom 的 `fragment`（`packets`、`length`、`maxSplit`，`delay` → `interval`） |
| 其他 `finalmask` 类型 | 报错 |
| 传输写成别名（`hysteria2`、`hy2`、`mkcp`）时的 `quicParams`、`salamander`、`mkcp-legacy` | 报错：适配器按 `network` 的原文比较，只认 `hysteria` 和 `kcp` |
| `burstObservatory` | 合并进 `observatory`（见上文），告警 |
| `observatory.enableConcurrency` | 删除 |

`fragment` 和 `noise` 在 Acore 中属于 Freedom 出站，因此适配器会追加一个 Freedom 出站（标签 `acore-fragment`，设置不同时依次为 `acore-fragment-2`……），并把原出站的 `sockopt.dialerProxy` 指向它。如果原出站已经设置了 `dialerProxy`，则跳过这一步并告警。

**按当前代码，这样改写后分片和噪声并不生效**：`dialerProxy` 指向 Freedom 出站时，Acore 只采用该出站的 `sockopt`、`sendThrough`、`targetStrategy`、`domainStrategy` 与 `redirect`，然后直接拨号，不执行 Freedom 的转发流程，`fragment` / `noises` 不会被应用（`transport/internet/dialer.go` 的 `prepareFreedomDialerProxy`）。改写后的配置照常加载和拨号，只是没有分片和噪声。

实现见仓库 `go-main/main/json/xray26.go` 与 `go-main/infra/conf/xray26/adapt.go`。
