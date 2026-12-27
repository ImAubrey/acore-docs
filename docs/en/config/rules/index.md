# Rule structure and order

`routing.rules` is an ordered array. Each rule matches a connection and then selects a destination or assigns a tag.

## Minimal example

This rule sends TCP connections on port 443 for `example.com` and its subdomains to `direct`. Use an existing outbound tag in place of `direct`. All three conditions must match.

```json
{
  "domain": ["domain:example.com"],
  "network": "tcp",
  "port": 443,
  "destination": "direct"
}
```

## Rule reference {:#fields}

| Topic | Fields and examples |
| --- | --- |
| [Domains and IPs](./address.md) | [`domain`](./address.md#domain) · [`ip`](./address.md#ip) |
| [Ports and networks](./network.md) | [`port`](./network.md#port) · [`sourcePort`](./network.md#sourceport) · [`localPort`](./network.md#localport) · [`network`](./network.md#network) · [`tcp-first-length`](./network.md#tcp-first-length) · [`ttl`](./network.md#ttl) |
| [Sources, users and processes](./source.md) | [`sourceIP`](./source.md#sourceip) · [`localIP`](./source.md#localip) · [`user`](./source.md#user) · [`vlessRoute`](./source.md#vlessroute) · [`inboundTag`](./source.md#inboundtag) · [`process`](./source.md#process) |
| [Protocols and traffic attributes](./protocol.md) | [`protocol`](./protocol.md#protocol) · [`alpn`](./protocol.md#alpn) · [`attrs`](./protocol.md#attrs) |
| [Destinations and source IPs](./destination.md) | [`destination`](./destination.md#destination) · [`reLookup`](./destination.md#relookup) · [`tcpConcurrent`](./destination.md#tcpconcurrent) |
| [Rule chains and tags](./chain.md) | [`ruleTag`](./chain.md#ruletag) · [`requireRuleTag`](./chain.md#requireruletag) |

## Evaluation order {:#order}

An array, where each item is a rule.

For each connection, routing evaluates these rules from top to bottom. When the first effective rule **with a destination** is found, the connection is forwarded to the `destination` it specifies (an outbound or a balancer).

A rule may also have **no destination** and only write a `ruleTag` (rule mark), which later rules can chain on with `requireRuleTag`.

Evaluation order:

1. Dynamic routing rules activated by firewall triggers ([`dynamicRule` of a `firewall` trigger](/en/config/firewall.md#connectiontrigger)) are evaluated first, in activation order;
2. Static rules are then evaluated in configuration order. Families of [Dynamic Rules (dynamicRules)](/en/config/dynamicrules.md) with `target: "routing"` are spliced between static rules at their `position` (by default ahead of all static rules); when evaluation reaches one, it runs if the current connection has a matching instance and is skipped otherwise. Metrics `GET /rules` shows the actual order in `ruleOrder`.

The core builds a candidate index for rules by `inboundTag` and `network` to reduce the cost of large rule sets. The index does not change the order above and does not cache routing decisions.

::: tip
When no rule matches, traffic is sent through the default outbound (the first one in `outbounds`).

If the outbound tag specified by a rule does not exist, the connection is closed; it does not fall back to the default outbound (for example, while a reverse-proxy portal is not ready yet).
:::

## RuleObject

The example lists the available fields. Include only the conditions you need in a real rule.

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
When multiple attributes are specified, they must **all** be satisfied for the rule to take effect.
:::

A rule must contain at least one match condition (`requireRuleTag` counts; rules using the `vlessRoute` fast-target array are exempt). A rule that has only `destination` / `ruleTag` / `reLookup` and no condition makes the configuration fail to load. For a catch-all rule, use a condition that obviously matches all traffic, such as `"network": "tcp,udp"`.

Acore ignores `"type": "field"` in older configurations. You can omit it.
