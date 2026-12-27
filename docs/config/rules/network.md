# 端口与网络

## `port` {:#port}

**类型** number | string

目标端口范围，有三种形式：

- `"a-b"`：a 和 b 均为正整数，且小于 65536。这个范围是一个前后闭合区间，当目标端口落在此范围内时，此规则生效。
- `a`：a 为正整数，且小于 65536。当目标端口为 a 时，此规则生效。
- 以上两种形式的混合，以逗号 "," 分隔。形如：`"53,443,1000-2000"`。

## `sourcePort` {:#sourceport}

**类型** number | string

来源端口，有三种形式：

- `"a-b"`：a 和 b 均为正整数，且小于 65536。这个范围是一个前后闭合区间，当来源端口落在此范围内时，此规则生效。
- `a`：a 为正整数，且小于 65536。当来源端口为 a 时，此规则生效。
- 以上两种形式的混合，以逗号 "," 分隔。形如：`"53,443,1000-2000"`。

## `localPort` {:#localport}

**类型** number | string

本地入站的端口，格式和 `port`/`sourcePort` 一致，在入站监听一个端口范围时可能有用。

## `network` {:#network}

**类型** "tcp" | "udp" | "icmp" | "tcp,udp,icmp"

可选值包含 `tcp`、`udp` 和 `icmp`，可用逗号组合，也可写成字符串数组；当连接方式是指定类型时规则生效。

一个仅包含 `"network": "tcp,udp,icmp"` 条件的路由可用于 catch all 匹配当前支持的网络类型。

当然其他很明显能匹配任何流量的写法比如指定 1-65535 的 port 或者 0.0.0.0/0 + ::/0 的 ip 也有类似作用

## `tcp-first-length` {:#tcp-first-length}

**类型** number | string

例如 `"tcp-first-length": "96-607"`，按内置 TC 入站首次观测到的可解析 TCP 数据段载荷长度匹配。
支持 1–65535 的整数、闭区间和逗号分隔并集；`null`、空串、零、反向区间和超范围值会被拒绝。
只匹配 TCP：省略 `network` 时也只匹配 TCP，显式配置其他网络会报错。

**仅限 eBPF 模式**：需升级内置 TC owner，
并使用普通 TCP、无外层传输加密的 `dokodemo-door` 入站及 `sockopt.tproxy: "ebpf"`。
未知、旧 owner、多段聚合或不受支持路径不命中；不会用 `Read()` 长度替代。
采集在选路之前，必要时最多等待首段 200 ms，随后按原有规则顺序选出口。
这只是长度分组，不是 BT/MSE 协议识别；正常 Telegram 等业务也可能落入相同范围。
只热更新规则不能让旧 eBPF owner 开始采集。该条件与 [防火墙](/config/firewall.md) 共用，
完整定义见设计文档 `docs/design/TCP_FIRST_LENGTH.md`。

## `ttl` {:#ttl}

**类型** number | string

匹配入站首包观察到的 IPv4 TTL 或 IPv6 Hop Limit。支持单值、范围和逗号组合，例如 `64`、`"1-32"`、`"1,32,64-128"`；所有值必须在 1 到 255 之间。`hopLimit` 是等价别名，但同一规则不能同时配置两个字段。该条件同样适用于 firewall、trigger 的 `dynamicRule`，以及 [dynamicRules](/config/dynamicrules.md) 的 `trigger` 和 `rule`。存在 TTL 规则时会自动启用 UDP/ICMP 入站 TTL 接收，但不会自动启用出站 TTL 继承；若显式配置顶层 [`packetTTL.enabled: false`](/config/packetttl.md)，启动时会拒绝 TTL 规则。TCP TTL 仅在入站/eBPF 数据路径能提供该元数据时可匹配。无法获得 TTL 元数据时该条件不会匹配。

---

[规则字段速查](./#fields)
