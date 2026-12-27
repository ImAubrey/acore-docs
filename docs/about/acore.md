# 关于 Acore

## Acore 是什么

Acore 是一个网络代理内核：从入站接收连接，按路由规则和防火墙策略处理，再经出站转发。它是单个可执行文件 `acore`，配置可用 JSON/JSONC、YAML、TOML（以及 protobuf）编写。

- 版本变更见 [发布记录](/about/news.md)。
- 文档反馈见 [文档问题跟踪](https://github.com/ImAubrey/acore-docs/issues)。
- 参与开发：见 [参与与反馈](/about/sponsor.md)

## 版本与兼容性

客户端和服务端需要使用相同的协议与传输设置。使用 VLESS、VMess、Trojan 或 Shadowsocks 时，先确认两端支持所选的安全选项和传输方式。使用 AXPath 时，两端都要运行 Acore。

用 `acore version` 查看当前版本。自 v2026.11.29 起，发布版本按日期编号。[版本限制](/config/version.md)使用这个版本号。REALITY 握手中的兼容版本为 `25.12.8`，与发布编号分开。沿用已有设置时，先查看[配置迁移](/about/migrate.md)。

## 主要功能

### 路由

详见 [路由](/config/routing.md)、[负载均衡](/config/balancer.md)。

- **路由目标**。用 `destination` 指定出站或负载均衡器。可以为单条规则[选择出口源地址](/config/rules/destination.md#route-source-mode)。保留旧字段 `outboundTag` 或 `balancerTag` 时，各字段的值必须一致。
- **规则链**：规则命中时，其 `ruleTag` 会记到这条流量上；没有目标的规则只打标签，然后继续向下匹配。`requireRuleTag` 只匹配带指定标签（`!tag` 表示排除）的流量；`ruleTag` 以 `+` 开头时，命中的流量会被标记，之后没有 `requireRuleTag` 的规则都会跳过它。没有目标的规则必须设置 `ruleTag`。
- **`vlessRoute` 快速目标**：除了端口列表写法，还可以写成数组，如 `["53:direct", "443,1000-2000:proxy"]`，按 VLESS UUID 第 7、8 字节的值直接选出站；未命中时继续沿规则链匹配。这种写法不能与 `destination` / `outboundTag` / `balancerTag` 同时使用。
- **共享命名空间**：出站和负载均衡共用一个标签命名空间，重名会在启动时报错。
- **嵌套负载均衡**：负载均衡的 `selector` 和 `fallbackTag` 可以引用其他负载均衡，启动时检测环。
- **`dialerProxy` 可指向负载均衡**：解析出具体出站后再转发。
- **反向匹配**：`geosite:!cn` 表示不属于该分类；`ip` 列表中以 `!` 开头的条目表示反向匹配。
- **`domainRecover`**：为纯 IP 目标按顺序找回域名（`srcip-resolver`、`sniffer`、`fallback-resolver`）。

### 防火墙

顶层的 [`firewall`](/config/firewall.md) 模块独立于路由，在路由选出出站之后执行。它复用路由规则的匹配语法，动作有 `mark`、`allow`、`block`、`limit`、`speed`、`trigger`，支持连接数限制、限速、按连接数或带宽阈值触发的临时封禁或限速，以及按流量特征（`flow:*`）拦截。

### 嗅探

- 顶层 [`sniffer`](/config/sniffing.md) 在整个实例范围内选择启用哪些协议识别器（`protocols` / `excludeProtocols`）及附加属性（如 `ja4`），路由和防火墙共用识别结果。

### 入站

详见 [入站代理](/config/inbound.md)。

- **多个监听地址**：`listen` 可以写成数组，同一个入站监听多个地址；也可以直接写网卡名，创建入站时读取该网卡的地址。v2026.11.25 起提供。
- **`is-dns-inbound`**：专用 DNS 入站的客户端 UDP 流不进入连接跟踪，不出现在连接列表、访问历史和 flowExport 中。v2026.11.29 起提供。
- **`udpIdleTimeout`**：入站可以设置其客户端 UDP 会话的空闲时限，DNS 出站另有自己的时限（默认 5 秒），先到的一处结束会话。（v2026.11.29 之后加入）
- **VLESS `plainVision`**：受信内部链路喂入的 VLESS 入站可以在 RAW 明文连接上接受 XTLS Vision，用于中继以透明垫片终结 VLESS Encryption 后的落地服务。（v2026.11.29 之后加入）
- **[TUN 入站](/config/inbounds/tun.md)** 可在 Linux、macOS、Android 和 iOS 上创建或接管三层虚拟网卡。使用 `acore.tun.fd`（`ACORE_TUN_FD`）传入由系统或外部进程打开的文件描述符。自 v2026.11.21-mux.1 起可用。

### 传输

- **AXPath**：Acore 独有的多路径传输层，把一个逻辑连接切分到多条并行 TCP 子流上收发，接收端按序重组。在 `streamSettings` 中设置 `"axpath": true` 启用，子流可承载在 RAW、WebSocket、HTTPUpgrade 上。客户端可以配置多个入口组（`serverGroups`），按握手耗时保留最快的几组，并在补齐时多拨冗余子流、关闭低质量路径。两端都必须是 Acore。`"axpath": true` 写法和入口组从 v2026.11.21-mux.1 起提供。见 [AXPath](/config/transports/axpath.md)。
- **不支持的传输与写法**：`h2` / `h3` / `http` 传输和 `quic` 传输会报错，请改用 XHTTP（stream-one，H2/H3）；`"security": "xtls"` 会报错，请改用 TLS 或 REALITY 上的 `xtls-rprx-vision`；顶层 `transport`（全局传输配置）会报错，请写到各入站/出站的 `streamSettings` 中。

### 出站

- `sendThrough6`：与 `sendThrough` 分开指定 IPv6 源地址，支持 IPv6 地址或前缀、`srcip`、`interface`、`interface-prefix`、`interface-prefix-pd`（Linux）。
- VLESS 出站默认保持 4 条握好手的连接待用（`preConn`）；Freedom 也可以用（配合 `redirect`），`preConKeep` 设置预连接保活间隔。
- Blackhole：`response.type` 支持 `http-<状态码>`，`301`/`302` 可带跳转地址；另有 ICMP 与 UDP 响应。

### 观测与控制

- **Metrics**：[`metrics`](/config/metrics.md) 提供 HTTP 接口（连接、节点、规则、日志、DNS 缓存、配置读写与热重载、UI 状态等）和 gRPC 服务。UI 设置与状态保存在 `acore.ui.json`（YAML 配置时为 `acore.ui.yaml` / `acore.ui.yml`）。见 [UI 面板](/config/ui.md)。
- **flowExport**：以 IPFIX（版本 10）导出连接级流记录，配套独立采集器 `acore-flowd`（仓库 `tools/acore-flowd/`）。见 [流量导出](/config/flowexport.md) 和 `docs/design/NETFLOW.md`。
- **accessHistory**：标准构建内置的本地访问历史（SQLite），默认不记录，需在独立的配置文件 `access-history.json`（YAML 部署为 `access-history.yaml`）中启用，重启后生效。v2026.11.24 起提供，按时间或分组浏览和按出站、规则筛选从 v2026.11.25 起提供。见 [访问历史](/config/accesshistory.md) 和 `docs/design/ACCESS_HISTORY_DESIGN.md`。

### 配置

- 支持 JSON/JSONC/YAML/TOML，多个 `-c` 与 `-confdir` 按规则合并；`-confdir` 中不能混用 JSON 与 YAML 片段。
- [`subscription`](/config/subscription.md)：加载配置时从外部拉取出站，或订阅 `geoip.dat` / `geosite.dat` / `ja4.db` 等数据文件。
- [连接观测](/config/observatory.md)集中配置各出站的探测地址和间隔。`leastLoad` 和 `leastPing` 共用探测结果。
- [`packetTTL`](/config/packetttl.md)：Freedom（`direct`）出站所发报文的 TTL / Hop Limit 策略（`system`、`copy`、`fixed`）。
- [`ebpfTproxy`](/config/ebpftproxy.md)：Linux 上位于 nftables TPROXY 规则前的 eBPF TC 快速路径。设计见 `docs/design/EBPF_TPROXY.md`。
- 环境变量使用 `acore.*` / `ACORE_*` 前缀，见 [环境变量](/config/features/env.md)。
- 嵌入式调用可按需转换 v2rayN 和 v2rayNG 生成的 JSON。使用 `acore run -c` 或 `-confdir` 时，请按[配置迁移](/about/migrate.md)手动调整。

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `go-main/` | 内核源码、测试与资源 |
| `ui/` | `ui/web/` React 前端，`ui/dash/acore-dash/` 面板前端 |
| `tools/acore-flowd/` | IPFIX 采集器 |
| `plugins/` | OpenWrt LuCI 插件 `luci-app-acore-metrics`，以及更新出站 `sendThrough` / `sendThrough6` 并触发热重载的 `sendthrough-updater` |
| `docs/site/` | 本站（VitePress） |
| `docs/design/` | 设计与架构文档 |
| `docs/reference/` | `CONFIG_JSON.md`、`UPSTREAM_DIFF.md` |
| `docs/reports/` | 带日期的部署、测试与诊断记录 |
| `docs/ops/` | 运维说明（nftables） |

## 设计文档

仓库 `docs/design/` 下的设计文档（各文档的日期与状态见 `docs/design/README.md`）：

| 文档 | 内容 |
| --- | --- |
| `docs/design/AXPATH_ARCHITECTURE.md` | AXPath 当前架构、状态机、资源上限与扩展边界 |
| `docs/design/AXPATH_V4_CREDIT.md` | AXPath v4 线协议：接收 credit 与最终 DSN 确认 |
| `docs/design/AXPATH_MPL2_DESIGN.md` | AXPath 多流聚合的调度与修复设计及验证 |
| `docs/design/AXPATH_MPTCP_AGGREGATION.md` | AXPath 下行聚合：借鉴 MPTCP 的部分与差异 |
| `docs/design/AXPATH_EARLY_DATA.md` | AXPath 的早期数据与预热 |
| `docs/design/AXPATH_V3_DESIGN.md` | AXPath v3 简化设计（历史） |
| `docs/design/FEC_ADAPTIVE_DESIGN_2026-11-18.md` | AXPath 自适应 FEC（设计稿，未实现） |
| `docs/design/ACCESS_HISTORY_DESIGN.md` | 本地访问历史与 acore-dash 查询 |
| `docs/design/NETFLOW.md` | IPFIX 流导出与 acore-flowd |
| `docs/design/GEOIP_CLASSIFICATION.md` | GeoIP 共享分类索引 |
| `docs/design/GEOSITE_CLASSIFICATION.md` | GeoSite 共享分类索引 |
| `docs/design/EBPF_TPROXY.md` | eBPF TProxy 快速路径 |
| `docs/design/TCP_FIRST_LENGTH.md` | `tcp-first-length`：eBPF 首个 TCP 数据段长度匹配 |
| `docs/design/TRANSPARENT_SHIM.md` | 透明垫片：在中继上终结 VLESS Encryption（库） |
| `docs/design/USER_ROUTING.md` | 入站用户路由（`userTag`） |
| `docs/design/NON_TLS_THREAT_INTEGRATION.md` | 非 TLS 威胁检测接入评估（未实现） |

## 许可与致谢 {:#credits}

Acore 的部分代码源自 [XTLS/Xray-core](https://github.com/XTLS/Xray-core)（基线提交 `a54e1f2`），相关文件保留 [MPL-2.0](https://www.mozilla.org/MPL/2.0/) 许可。第三方依赖的许可见发行包。

本文档由 Acore 贡献者根据 Project X 社区的 [Xray 文档](https://github.com/XTLS/Xray-docs-next) 改编，按 Acore 的实现修订了教程和配置说明。文档沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 许可。© 2020 至今 Project X 社区及 Acore 贡献者。
