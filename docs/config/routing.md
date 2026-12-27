# 路由

Acore 的路由模块按规则把每条入站连接交给指定的出站或负载均衡器，实现按需分流。

常见用法是分流国内外流量：用域名、IP、端口、协议等条件识别连接，再发往不同的出站。

有关路由功能的入门讲解：[路由 (routing) 功能简析](/document/level-1/routing-lv1-part1.md)。

## 规则速查 {:#fields}

| 规则主题 | 字段与示例 |
| --- | --- |
| <a id="ruleobject" data-rule-link href="/config/rules/#ruleobject">规则结构与匹配顺序</a> | `routing.rules` · `RuleObject` |
| [域名与 IP](./rules/address.md) | `domain` · `ip` · <a id="预定义域名列表" data-rule-link href="/config/rules/address.html#geosite">GeoSite</a> |
| [端口与网络](./rules/network.md) | `port` · `sourcePort` · `localPort` · `network` · `tcp-first-length` · `ttl` |
| [来源、用户与进程](./rules/source.md) | `sourceIP` · `localIP` · `user` · `vlessRoute` · `inboundTag` · `process` |
| [协议与流量特征](./rules/protocol.md) | <a id="protocol-string" data-rule-link href="/config/rules/protocol.html#protocol">protocol</a> · <a id="protocol-unknown" data-rule-link data-previous-id="unknown-匹配当前协议为空" href="/config/rules/protocol.html#protocol-unknown">unknown</a> · `alpn` · <a id="routing-attrs-field" data-rule-link href="/config/rules/protocol.html#attrs">attrs</a> · <a id="attrs-ja4-匹配语义-当前实现" data-rule-link href="/config/rules/protocol.html#ja4">JA4</a> |
| [路由目标与出口选址](./rules/destination.md) | `destination` · `reLookup` · `tcpConcurrent` · <a id="route-source-mode" data-rule-link href="/config/rules/destination.html#route-source-mode">按来源 IP 和根域名固定出口</a> |
| [规则链与标记](./rules/chain.md) | `ruleTag` · `requireRuleTag` · <a id="规则链示例-ruletag-requireruletag" data-rule-link href="/config/rules/chain.html#example">规则链示例</a> |
| <a id="负载均衡" data-rule-link href="/config/balancer.html">负载均衡</a> | 选择出站、嵌套与故障转移 |

## RoutingObject

`RoutingObject` 对应配置文件的 `routing` 项。

```json
{
  "routing": {
    "domainStrategy": "AsIs",
    "domainRecover": [
      "srcip-resolver",
      "sniffer",
      "fallback-resolver"
    ],
    "rules": [],
    "balancers": []
  }
}
```

### `domainStrategy` {:#domainstrategy}

**类型** "AsIs" | "IPIfNonMatch" | "IPOnDemand"

域名解析策略。取值不区分大小写，缺省或无法识别时按 `"AsIs"` 处理。

- `"AsIs"`：不做额外解析，只用目标地址里的域名、嗅探或域名恢复得到的域名匹配。默认值；
- `"IPIfNonMatch"`：一整轮匹配结束后没有命中任何规则、且连接有路由域名时，用内置 DNS 把域名解析成 IP，再完整匹配一轮；
- `"IPOnDemand"`：匹配过程中遇到 IP 条件时，立即把路由域名解析成 IP 参与匹配。

解析细节：

- 规则内部最后才求值 IP 条件，因此只有真正遇到 IP 条件时才会解析，以降低延迟。
- 连接本身已带有目标 IP 时（原始目标就是 IP，域名来自 `routeOnly` 嗅探或 `domainRecover`；或透明代理已给出目标 IP），IP 条件直接使用这些 IP，不会再解析路由域名。只有目标地址本身是域名时才会查询 DNS。
- 查询类型跟随客户端地址族：来源地址是 IPv4 时只查 A 记录，是 IPv6 时只查 AAAA 记录，其他情况两者都查；结果还受内置 DNS 的 `queryStrategy` 限制。
- 解析出多个 IP 时，规则会依次尝试全部 IP，任意一个符合即视为该 IP 条件命中。解析失败时 IP 条件不命中。
- 内置 DNS 自身发出的查询会跳过 `IPIfNonMatch` / `IPOnDemand` 的解析，避免回环。

无论解析与否，路由都不会改写真实的连接目标，请求仍发往原始目标。需要按路由域名重新解析并拨号时，使用规则的 `reLookup`。

### `domainRecover` {:#domainrecover}

**类型** string[]

纯 IP 目标的域名恢复器调度顺序。第一个返回有效域名的恢复器获胜，后续恢复器不再执行。字段不存在时默认值为：

```json
["srcip-resolver", "sniffer", "fallback-resolver"]
```

- `"srcip-resolver"`：查询当前源 IP 对目标 IP 的最近有效 DNS 应答。同一个目标 IP 可按客户端关联到不同域名；
- `"sniffer"`：使用当前连接自身的 SNI、HTTP Host 等嗅探结果。全局 sniffer 关闭、对应协议未启用或没有域名结果时直接跳过；
- `"fallback-resolver"`：按目标 IP 使用所有客户端中最近的有效 DNS 应答，供没有自行查询 DNS 的客户端回退；
- `[]`：关闭纯 IP 目标的域名恢复。

名称不区分大小写。旧字符串仍兼容，并严格映射为：

- `"off"` → `[]`；
- `"SnifferFirst"` → `["sniffer", "srcip-resolver", "fallback-resolver"]`；
- `"IPReDisCover"` → `["srcip-resolver", "fallback-resolver", "sniffer"]`。

为兼容旧配置，显式空字符串 `""` 和 `null` 仍按 `off` 处理；新配置应使用 `[]`。

说明：
- 该字段只影响纯 IP 目标。
- 数组中不能包含未知名称或重复项，否则配置加载失败。
- DNS 关联来自内置 DNS 的成功应答，以及经 [DNS 出站](/config/outbounds/dns.md) 返回给客户端的 A / AAAA 应答（劫持或 `direct` 转发均可）；后者还按客户端源 IP 单独记录，供 `srcip-resolver` 使用。关联按应答时间更新并受 DNS TTL 与缓存容量（`dns.cacheSize`）限制；读取关联不会刷新其新鲜度。
- 恢复出的域名写入路由目标（RouteTarget），用于路由、防火墙与连接统计，不会改写真实连接目标地址。
- 若命中的路由规则启用了 `reLookup`，后续行为仍遵循 `reLookup` 逻辑。

当存在多个候选域名时，纯 IP 目标下的优先级完全由 `domainRecover` 数组顺序决定。

### `rules`

**类型** \[[RuleObject](./rules/#ruleobject)\]

按顺序匹配连接。查看[规则结构与匹配顺序](./rules/)，了解如何组合条件、设置目标和处理未命中的流量。

### `balancers`

**类型** \[ [BalancerObject](/config/balancer.md) \]

一个数组，数组中每一项是一个负载均衡器的配置。

当一个规则指向一个负载均衡器时，Acore 会通过此负载均衡器选出一个出站，然后由它转发流量；负载均衡器选不出出站时，连接走默认出站。详见 [负载均衡（Balancer）](/config/balancer.md)。

::: tip
出站与负载均衡器共享 `destination` 命名空间：两者的 tag 不能相同。加载或热更新路由时，负载均衡器 tag 与已有出站 tag 冲突会报错；新增出站时，其 tag 与已有负载均衡器冲突也会报错。

负载均衡器的 `selector` 与 `fallbackTag` 可以指向另一个负载均衡器（嵌套），启动和重载时会检测环路（如 `A -> B -> A`），存在环路则报错。
:::
