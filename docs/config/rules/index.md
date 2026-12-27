# 规则结构与匹配顺序

`routing.rules` 是一个有序数组。每条规则用匹配条件筛选连接，再选择目标或写入标记。

## 最小示例

下面的规则把访问 `example.com` 及其子域名的 TCP 443 连接交给 `direct`。请将 `direct` 换成已有的出站标签。三个条件必须同时满足。

```json
{
  "domain": ["domain:example.com"],
  "network": "tcp",
  "port": 443,
  "destination": "direct"
}
```

## 规则速查 {:#fields}

| 规则主题 | 字段与示例 |
| --- | --- |
| [域名与 IP](./address.md) | [`domain`](./address.md#domain) · [`ip`](./address.md#ip) |
| [端口与网络](./network.md) | [`port`](./network.md#port) · [`sourcePort`](./network.md#sourceport) · [`localPort`](./network.md#localport) · [`network`](./network.md#network) · [`tcp-first-length`](./network.md#tcp-first-length) · [`ttl`](./network.md#ttl) |
| [来源、用户与进程](./source.md) | [`sourceIP`](./source.md#sourceip) · [`localIP`](./source.md#localip) · [`user`](./source.md#user) · [`vlessRoute`](./source.md#vlessroute) · [`inboundTag`](./source.md#inboundtag) · [`process`](./source.md#process) |
| [协议与流量特征](./protocol.md) | [`protocol`](./protocol.md#protocol) · [`alpn`](./protocol.md#alpn) · [`attrs`](./protocol.md#attrs) |
| [路由目标与出口选址](./destination.md) | [`destination`](./destination.md#destination) · [`reLookup`](./destination.md#relookup) · [`tcpConcurrent`](./destination.md#tcpconcurrent) |
| [规则链与标记](./chain.md) | [`ruleTag`](./chain.md#ruletag) · [`requireRuleTag`](./chain.md#requireruletag) |

## 匹配顺序 {:#order}

对应一个数组，数组中每一项是一个规则。

对于每一个连接，路由将根据这些规则从上到下依次进行判断。当遇到第一个**带目标**且生效的规则时，即将这个连接转发至它所指定的 `destination`（可指向出站或负载均衡器）。

规则也可以**不带目标**，仅用于写入 `ruleTag`（规则标记），供后续 `requireRuleTag` 规则进行链式匹配。

求值顺序：

1. 先求值防火墙触发器激活的动态路由规则（[`firewall` 触发器的 `dynamicRule`](/config/firewall.md#connectiontrigger)），按激活顺序；
2. 再按配置顺序求值静态规则。[动态规则（dynamicRules）](/config/dynamicrules.md) 中 `target: "routing"` 的规则族按各自的 `position` 插在静态规则之间（默认在全部静态规则之前），走到时，当前连接有对应的实例就执行，否则跳过。实际顺序可以从 Metrics `GET /rules` 的 `ruleOrder` 查看。

核心会按 `inboundTag` 与 `network` 为规则建立候选索引，以减少大规则集的开销；索引不会改变上述顺序，也不缓存选路结果。

::: tip
当没有匹配到任何规则时，流量由默认出站（`outbounds` 中的第一个）发出。

规则指定的出站标识不存在时，连接会被直接关闭，不会改走默认出站（例如反向代理的 portal 尚未就绪时）。
:::

## RuleObject

下方列出一条规则可以使用的字段。实际配置只需选择相关条件。

```json
{
  "domain": ["baidu.com", "qq.com", "geosite:cn"],
  "ip": ["0.0.0.0/8", "10.0.0.0/8", "fc00::/7", "fe80::/10", "geoip:cn"],
  "port": "53,443,1000-2000",
  "sourcePort": "53,443,1000-2000",
  "localPort": "53,443,1000-2000",
  "network": "tcp",
  "ttl": "1-64",
  "sourceIP": ["10.0.0.1"],
  "localIP": ["192.168.0.25"],
  "user": ["customer:alice"],
  "vlessRoute": "53,443,1000-2000",
  "inboundTag": ["tag-vmess"],
  "protocol": ["http", "tls", "quic", "bittorrent"],
  "alpn": ["h2"],
  "attrs": { ":method": "GET" },
  "process": ["curl"],
  "destination": "direct",
  "ruleTag": "+rule name",
  "requireRuleTag": ["mark-a", "!blocked"],
  "reLookup": false,
  "tcpConcurrent": false
}
```

::: danger
当多个属性同时指定时，这些属性需要**同时**满足，才可以使当前规则生效。
:::

规则至少要包含一个匹配条件（`requireRuleTag` 也算；使用 `vlessRoute` 快速目标数组的规则除外），只有 `destination` / `ruleTag` / `reLookup` 而没有任何条件的规则会使配置加载失败。需要兜底规则时，可写 `"network": "tcp,udp"` 等明显匹配全部流量的条件。

旧配置中的 `"type": "field"` 会被忽略，可以省略。
