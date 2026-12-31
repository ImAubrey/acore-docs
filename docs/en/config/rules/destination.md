# Destinations and source IPs

## `destination` {:#destination}

**Type** string | object

The routing target: the tag of an outbound or a balancer. The core first looks it up as a balancer and, if none is found, treats it as an outbound tag.

Two forms:

- String: `"destination": "proxy"`;
- Object: `"destination": { "tag": "proxy", "vlessRoute": "0xffff" }`.
  - `tag`: required, the outbound or balancer tag;
  - `vlessRoute`: optional, 0–65535. When the finally selected outbound is VLESS, this value is written big-endian into the 7th and 8th bytes of the UUID before the request is sent, so the next hop can route by `vlessRoute`; it has no effect when the final outbound is not VLESS. It can be a number or a string; strings may use `0x`-prefixed hexadecimal (hexadecimal must be quoted in JSON). Strings are parsed by prefix: `0x` is hexadecimal, `0o` or a leading `0` is octal, `0b` is binary, and anything else is decimal. So when copying four hex digits from a UUID, add `0x` (`"0010"` is octal 8; `"0x0010"` is 16).

Without `vlessRoute`, the object form is equivalent to the string form.

Compatibility fields: `outboundTag` / `balancerTag` still work, resolved in the order `destination` → `outboundTag` → `balancerTag`. Setting more than one of them in the same rule with different values makes the configuration fail to load; a `balancerTag` pointing to a non-existent balancer is also an error.

If none of the three is set (and the `vlessRoute` fast-target array is not used), `ruleTag` is required (for rule-chain marking).

### Choose a source IP per route {:#route-source-mode}

`destination` accepts `mode:tag`. To give each client IP a stable source address per registrable domain for VRChat, place this rule before broader matches such as `geosite:category-games`. Replace `w_idc_lb` with an existing outbound or balancer tag. Your `geosite.dat` must include the `vrchat` category.

```json
{
  "ruleTag": "vrchat-src-root",
  "domain": ["geosite:vrchat"],
  "destination": "src-root-hash:w_idc_lb",
  "reLookup": true
}
```

Omitting `sourceIP` lets the rule match every client. The `src-root-hash` key still includes the client's source IP. For one client IP and one pool, `api.vrchat.cloud` and `pipeline.vrchat.cloud` use the same source address. A different registrable domain such as `vrchat.com` gets a separate mapping. Switching between IPv4 and IPv6 client addresses also changes the key.

Use `"destination": "random:w_idc_lb"` on another rule to pick a random address per connection from the same pool. A plain `"destination": "w_idc_lb"` inherits the outbound setting. To map by inbound user instead of client IP, use [`user:`, `user-hash:` or `user-root-hash:`](../outbound.md#source-by-user). `reLookup` independently controls whether the outbound resolves the target name again before dialing.

At load time, a literal tag takes precedence, even if it contains a colon. Otherwise, a recognized [selection mode](../outbound.md#source-selection) must point to an existing target. Balancers choose an outbound as usual. The override applies to CIDR pools only when the final outbound is `freedom` or `direct`. Other protocols ignore it. Fixed IPs stay fixed. Changing the pool or egress address family can change the mapping.

## `reLookup` {:#relookup}

**Type** bool

When `true` and this rule matches, if the routing target (RouteTarget) is a domain, the outbound's actual destination is changed to that domain, and the outbound re-resolves it before dialing (if the outbound has no `domainStrategy`, it resolves with `UseIP`). This is commonly used when `routeOnly` or `domainRecover` yields a domain and you want to connect using the domain's latest resolution.

It has no effect when the routing target is not a domain.

## `tcpConcurrent` {:#tcpconcurrent}

**Type** true | false

Optional. When this rule matches, overrides the chosen direct (`freedom`) outbound's `tcpConcurrent` for this TCP connection. Unset keeps the outbound's own setting (enabled when the outbound leaves it unset); `false` dials serially and `true` races candidates for this connection only. It also applies when a balancer picks the direct outbound.

It only affects TCP dials of a `freedom` outbound without `dialerProxy`, AXPath or Mux. A proxy outbound dialing its own server, UDP and preconnect pools keep the outbound setting. It is independent of `reLookup`:

- Without `reLookup`, for a real IP target (for example with `routeOnly`), `false` dials only the original IP and does not resolve the routing domain to widen the candidate set.
- With `reLookup`, `false` still resolves with the outbound's address-family strategy, dials the preferred family first and then the other family once, and binds the `sendThrough` source as usual.

Only rules with an outbound target (`outboundTag`, `balancerTag` or a `vlessRoute` fast target) may set it; firewall rules and dynamic rule `trigger`s do not support it.

---

[Rule field index](./#fields)
