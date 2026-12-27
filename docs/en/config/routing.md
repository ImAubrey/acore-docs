# Routing

The Acore routing module hands each inbound connection to a specified outbound or balancer according to rules, so that traffic can be split as needed.

A common use is splitting domestic and foreign traffic: connections are identified by conditions such as domain, IP, port and protocol, and then sent to different outbounds.

For an introductory walkthrough of routing, see [A Brief Analysis of Routing](/en/document/level-1/routing-lv1-part1.md).

## Rule reference {:#fields}

| Topic | Fields and examples |
| --- | --- |
| <a id="ruleobject" data-rule-link href="/en/config/rules/#ruleobject">Rule structure and order</a> | `routing.rules` · `RuleObject` |
| [Domains and IPs](./rules/address.md) | `domain` · `ip` · <a id="predefined-domain-list" data-rule-link href="/en/config/rules/address.html#geosite">GeoSite</a> |
| [Ports and networks](./rules/network.md) | `port` · `sourcePort` · `localPort` · `network` · `tcp-first-length` · `ttl` |
| [Sources, users and processes](./rules/source.md) | `sourceIP` · `localIP` · `user` · `vlessRoute` · `inboundTag` · `process` |
| [Protocols and traffic attributes](./rules/protocol.md) | <a id="protocol-string" data-rule-link href="/en/config/rules/protocol.html#protocol">protocol</a> · <a id="protocol-unknown" data-rule-link data-previous-id="unknown-matching-an-empty-protocol" href="/en/config/rules/protocol.html#protocol-unknown">unknown</a> · `alpn` · <a id="routing-attrs-field" data-rule-link href="/en/config/rules/protocol.html#attrs">attrs</a> · <a id="attrs-ja4-matching-semantics-current-implementation" data-rule-link href="/en/config/rules/protocol.html#ja4">JA4</a> |
| [Destinations and source IPs](./rules/destination.md) | `destination` · `reLookup` · `tcpConcurrent` · <a id="route-source-mode" data-rule-link href="/en/config/rules/destination.html#route-source-mode">Select a stable IP per client and registrable domain</a> |
| [Rule chains and tags](./rules/chain.md) | `ruleTag` · `requireRuleTag` · <a id="rule-chain-example-ruletag-requireruletag" data-rule-link href="/en/config/rules/chain.html#example">Rule chain example</a> |
| <a id="load-balancing" data-rule-link href="/en/config/balancer.html">Load balancing</a> | Selection, nesting and failover |

## RoutingObject

`RoutingObject` corresponds to the `routing` item in the configuration file.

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

**Type** "AsIs" | "IPIfNonMatch" | "IPOnDemand"

Domain resolution strategy. Values are case-insensitive; an omitted or unrecognized value is treated as `"AsIs"`.

- `"AsIs"`: No extra resolution. Only the domain in the destination address, or the domain obtained from sniffing or domain recovery, is used for matching. Default value.
- `"IPIfNonMatch"`: When a full round of matching hits no rule and the connection has a routing domain, the built-in DNS resolves the domain to IPs and a second full round of matching is performed.
- `"IPOnDemand"`: As soon as an IP condition is encountered during matching, the routing domain is resolved to IPs for that condition.

Resolution details:

- Within a rule, IP conditions are evaluated last, so resolution only happens when an IP condition is actually reached. This keeps latency low.
- When the connection already carries a destination IP (the original destination is an IP and the domain comes from `routeOnly` sniffing or `domainRecover`, or a transparent proxy supplies the destination IP), IP conditions use those IPs directly and the routing domain is not resolved. DNS is only queried when the destination address itself is a domain.
- The query type follows the client address family: an IPv4 source queries only A records, an IPv6 source queries only AAAA records, and anything else queries both. The result is further limited by the built-in DNS `queryStrategy`.
- When resolution returns multiple IPs, the rule tries all of them; the IP condition matches if any one of them matches. If resolution fails, the IP condition does not match.
- Queries sent by the built-in DNS itself skip the `IPIfNonMatch` / `IPOnDemand` resolution to avoid loops.

Whether or not resolution happens, routing never rewrites the actual connection destination; the request still goes to the original destination. To re-resolve and dial by the routing domain, use the rule's `reLookup`.

### `domainRecover` {:#domainrecover}

**Type** string[]

Ordered domain recovery for IP-only destinations. The first resolver that returns a valid domain wins; later resolvers are not run. If the field is omitted, the order defaults to:

```json
["srcip-resolver", "sniffer", "fallback-resolver"]
```

- `"srcip-resolver"`: uses the latest valid DNS answer for the current source IP and destination IP. Different clients can therefore associate the same destination IP with different domains.
- `"sniffer"`: uses the SNI, HTTP Host or other domain sniffed from this connection. It is skipped when the global sniffer is disabled, the corresponding protocol is not enabled, or sniffing produced no domain.
- `"fallback-resolver"`: uses the latest valid DNS answer for the destination IP across all clients, as a fallback for clients that do not do their own DNS lookups.
- `[]`: disables domain recovery for IP-only destinations.

Names are case-insensitive. Legacy strings remain supported and map strictly as follows:

- `"off"` → `[]`;
- `"SnifferFirst"` → `["sniffer", "srcip-resolver", "fallback-resolver"]`;
- `"IPReDisCover"` → `["srcip-resolver", "fallback-resolver", "sniffer"]`.

For compatibility with old configurations, an explicit empty string `""` and `null` still mean `off`; new configurations should use `[]`.

Notes:
- This field only affects IP-only destinations.
- The array must not contain unknown names or duplicates; otherwise the configuration fails to load.
- DNS associations come from successful answers of the built-in DNS, and from A / AAAA answers returned to clients through the [DNS outbound](/en/config/outbounds/dns.md) (whether hijacked or forwarded `direct`); the latter are also recorded per client source IP for `srcip-resolver`. Associations are updated by answer time and are bounded by DNS TTL and cache capacity (`dns.cacheSize`); reading an association does not refresh it.
- The recovered domain is written to the routing target (RouteTarget) and is used for routing, the firewall and connection statistics. It does not rewrite the actual connection destination.
- If the matched routing rule enables `reLookup`, subsequent behavior still follows the `reLookup` logic.

When several candidate domains exist, the priority for IP-only destinations is determined entirely by the order of the `domainRecover` array.

### `rules`

**Type** \[[RuleObject](./rules/#ruleobject)\]

Rules match connections in order. See [rule structure and order](./rules/) for combining conditions, choosing destinations and handling unmatched traffic.

### `balancers`

**Type** \[ [BalancerObject](/en/config/balancer.md) \]

An array, where each item is a load balancer configuration.

When a rule points to a load balancer, Acore uses that balancer to pick an outbound and then forwards the traffic through it. If the balancer cannot pick an outbound, the connection goes through the default outbound. See [Load Balancing (Balancer)](/en/config/balancer.md).

::: tip
Outbounds and balancers share the `destination` namespace: their tags must not be the same. Loading or hot-reloading routing fails if a balancer tag clashes with an existing outbound tag; adding an outbound whose tag clashes with an existing balancer also fails.

A balancer's `selector` and `fallbackTag` may point to another balancer (nesting). Cycles (such as `A -> B -> A`) are detected at startup and on reload, and are reported as errors.
:::
