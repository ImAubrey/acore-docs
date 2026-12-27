# About Acore

## What is Acore

Acore is a network proxy core: it accepts connections on inbounds, processes them according to routing rules and firewall policy, and forwards them through outbounds. It ships as a single executable, `acore`, and its configuration can be written in JSON/JSONC, YAML, TOML (or protobuf).

- See the [release notes](/en/about/news.md) for version changes.
- Send documentation feedback to the [documentation issue tracker](https://github.com/ImAubrey/acore-docs/issues).
- Contributing: see [Contributing and Feedback](/en/about/sponsor.md)

## Versions and compatibility

Match the protocol, security and transport settings on both ends. Clients that support those settings can connect over VLESS, VMess, Trojan or Shadowsocks. AXPath requires Acore on both ends.

Run `acore version` to check the installed version. Since v2026.11.29, release numbers use the release date. [Version limits](/en/config/version.md) use this number. The REALITY handshake carries a separate compatibility version, `25.12.8`. For existing deployments, see [Migrate a configuration](/en/about/migrate.md).

## Main features

### Routing

See [Routing](/en/config/routing.md) and [Balancers](/en/config/balancer.md).

- **Routing destinations**. Set `destination` to an outbound or balancer. You can [select a source IP per rule](/en/config/rules/destination.md#route-source-mode). Legacy `outboundTag` and `balancerTag` values must agree with `destination`.
- **Rule chains**: when a rule matches, its `ruleTag` is recorded on the traffic; a rule without a destination only adds the tag and matching continues with the next rule. `requireRuleTag` matches only traffic that carries the given tag (`!tag` excludes it); when a `ruleTag` starts with `+`, the matched traffic is marked and every later rule without `requireRuleTag` skips it. A rule without a destination must set `ruleTag`.
- **`vlessRoute` fast destinations**: besides the port-list form, `vlessRoute` can be an array such as `["53:direct", "443,1000-2000:proxy"]`, which selects the outbound directly from the value of bytes 7 and 8 of the VLESS UUID; if nothing matches, matching continues down the rule chain. This form cannot be combined with `destination` / `outboundTag` / `balancerTag`.
- **Shared namespace**: outbounds and balancers share one tag namespace; duplicate tags are rejected at startup.
- **Nested balancers**: a balancer's `selector` and `fallbackTag` can refer to other balancers; cycles are detected at startup.
- **`dialerProxy` can point to a balancer**: it is resolved to a concrete outbound before forwarding.
- **Negated matching**: `geosite:!cn` means "not in this category"; entries in an `ip` list that start with `!` are negated matches.
- **`domainRecover`**: recovers a domain name for IP-only destinations, trying `srcip-resolver`, `sniffer` and `fallback-resolver` in order.

### Firewall

The top-level [`firewall`](/en/config/firewall.md) module is separate from routing and runs after routing has selected an outbound. It reuses the matching syntax of routing rules, and its actions are `mark`, `allow`, `block`, `limit`, `speed` and `trigger`. It supports connection limits, rate limiting, temporary blocking or rate limiting triggered by connection-count or bandwidth thresholds, and blocking by traffic signature (`flow:*`).

### Sniffing

- The top-level [`sniffer`](/en/config/sniffing.md) selects, for the whole instance, which protocol detectors are enabled (`protocols` / `excludeProtocols`) and which extra attributes are computed (such as `ja4`). Routing and the firewall share the results.

### Inbounds

See [Inbounds](/en/config/inbound.md).

- **Multiple listen addresses**: `listen` can be an array, so one inbound listens on several addresses; it can also be an interface name, whose addresses are read when the inbound is created. Available since v2026.11.25.
- **`is-dns-inbound`**: client UDP flows of a dedicated DNS inbound are not tracked as connections, so they do not appear in the connection list, access history or flowExport. Available since v2026.11.29.
- **`udpIdleTimeout`**: an inbound can set the idle limit of its client UDP sessions, and the DNS outbound has its own limit (5 seconds by default); whichever is reached first ends the session. (Added after v2026.11.29.)
- **VLESS `plainVision`**: a VLESS inbound fed by a trusted internal link can accept XTLS Vision on RAW plaintext connections, for the landing service behind a relay that terminates VLESS Encryption with the transparent shim. (Added after v2026.11.29.)
- **[TUN inbound](/en/config/inbounds/tun.md)** creates or takes over a layer 3 interface on Linux, macOS, Android and iOS. Pass an open file descriptor with `acore.tun.fd` (`ACORE_TUN_FD`). Available since v2026.11.21-mux.1.

### Transports

- **AXPath**: a multipath transport layer unique to Acore that splits one logical connection across several parallel TCP subflows and reassembles it in order on the receiving side. Enable it with `"axpath": true` in `streamSettings`; subflows can run over RAW, WebSocket or HTTPUpgrade. A client can configure several ingress groups (`serverGroups`) and keep the groups with the fastest handshakes; when refilling, it can dial spare subflows and close low-quality paths. Both ends must be Acore. The `"axpath": true` form and ingress groups are available since v2026.11.21-mux.1. See [AXPath](/en/config/transports/axpath.md).
- **Unsupported transports and settings**: the `h2` / `h3` / `http` transports and the `quic` transport are rejected; use XHTTP (stream-one, H2/H3) instead. `"security": "xtls"` is rejected; use `xtls-rprx-vision` over TLS or REALITY instead. A top-level `transport` (global transport settings) is rejected; put the settings in each inbound's or outbound's `streamSettings`.

### Outbounds

- `sendThrough6`: sets the IPv6 source address separately from `sendThrough`; accepts an IPv6 address or prefix, `srcip`, `interface`, `interface-prefix`, or `interface-prefix-pd` (Linux).
- VLESS outbounds keep 4 connections with the handshakes already done by default (`preConn`); Freedom can do the same (used with `redirect`), and `preConKeep` sets the keepalive interval of those pre-connections.
- Blackhole: `response.type` accepts `http-<status code>`, and `301`/`302` can carry a redirect location; ICMP and UDP responses are also available.

### Observability and control

- **Metrics**: [`metrics`](/en/config/metrics.md) provides an HTTP interface (connections, nodes, rules, logs, DNS cache, configuration read/write and hot reload, UI state and more) and gRPC services. UI settings and state are stored in `acore.ui.json` (`acore.ui.yaml` / `acore.ui.yml` with a YAML configuration). See [UI Panel](/en/config/ui.md).
- **flowExport**: exports connection-level flow records as IPFIX (version 10), with a separate collector, `acore-flowd` (`tools/acore-flowd/` in the repository). See [Flow Export](/en/config/flowexport.md) and `docs/design/NETFLOW.md`.
- **accessHistory**: a local access history (SQLite) built into the standard build. Nothing is recorded by default; enable it in the separate configuration file `access-history.json` (`access-history.yaml` for YAML deployments). Changes take effect after a restart. Available since v2026.11.24; browsing by time or group and filtering by outbound and rule are available since v2026.11.25. See [Access History](/en/config/accesshistory.md) and the `docs/design/ACCESS_HISTORY_DESIGN.md`.

### Configuration

- JSON/JSONC/YAML/TOML are supported, and multiple `-c` and `-confdir` are merged according to fixed rules; JSON and YAML fragments cannot be mixed in one `-confdir`.
- [`subscription`](/en/config/subscription.md): fetches outbounds from external sources when the configuration is loaded, or subscribes to data files such as `geoip.dat` / `geosite.dat` / `ja4.db`.
- Configure probe endpoints and intervals in [Observatory](/en/config/observatory.md). Both `leastLoad` and `leastPing` use the results.
- [`packetTTL`](/en/config/packetttl.md): the TTL / Hop Limit policy (`system`, `copy`, `fixed`) for packets sent by the Freedom (`direct`) outbound.
- [`ebpfTproxy`](/en/config/ebpftproxy.md): an eBPF TC fast path on Linux that sits in front of the nftables TPROXY rules. The design is described in `docs/design/EBPF_TPROXY.md`.
- Environment variables use the `acore.*` / `ACORE_*` prefix; see [Environment Variables](/en/config/features/env.md).
- Embedded clients can convert JSON generated by v2rayN and v2rayNG. For `acore run -c` or `-confdir`, follow the [migration guide](/en/about/migrate.md) to update files manually.

## Repository layout

| Path | Contents |
| --- | --- |
| `go-main/` | core source code, tests and resources |
| `ui/` | `ui/web/` React frontend, `ui/dash/acore-dash/` dashboard frontend |
| `tools/acore-flowd/` | IPFIX collector |
| `plugins/` | OpenWrt LuCI plugin `luci-app-acore-metrics`, and `sendthrough-updater`, which updates outbound `sendThrough` / `sendThrough6` and triggers a hot reload |
| `docs/site/` | This site (VitePress) |
| `docs/design/` | Design and architecture documents |
| `docs/reference/` | `CONFIG_JSON.md`, `UPSTREAM_DIFF.md` |
| `docs/reports/` | Dated deployment, test and diagnostic records |
| `docs/ops/` | Operations notes (nftables) |

## Design documents

Design documents under `docs/design/` in the repository (dates and status of each document are listed in `docs/design/README.md`):

| Document | Contents |
| --- | --- |
| `docs/design/AXPATH_ARCHITECTURE.md` | Current AXPath architecture, state machines, resource limits and extension boundaries |
| `docs/design/AXPATH_V4_CREDIT.md` | AXPath v4 wire protocol: receive credit and final DSN acknowledgement |
| `docs/design/AXPATH_MPL2_DESIGN.md` | Scheduling and repair design for AXPath multi-stream aggregation, and its validation |
| `docs/design/AXPATH_MPTCP_AGGREGATION.md` | AXPath downlink aggregation: what it borrows from MPTCP and how it differs |
| `docs/design/AXPATH_EARLY_DATA.md` | AXPath early data and warm-up |
| `docs/design/AXPATH_V3_DESIGN.md` | Simplified AXPath v3 design (historical) |
| `docs/design/FEC_ADAPTIVE_DESIGN_2026-11-18.md` | Adaptive FEC for AXPath (draft, not implemented) |
| `docs/design/ACCESS_HISTORY_DESIGN.md` | Local access history and acore-dash queries |
| `docs/design/NETFLOW.md` | IPFIX flow export and acore-flowd |
| `docs/design/GEOIP_CLASSIFICATION.md` | Shared GeoIP classification index |
| `docs/design/GEOSITE_CLASSIFICATION.md` | Shared GeoSite classification index |
| `docs/design/EBPF_TPROXY.md` | eBPF TProxy fast path |
| `docs/design/TCP_FIRST_LENGTH.md` | `tcp-first-length`: matching the length of the first TCP data segment in eBPF |
| `docs/design/TRANSPARENT_SHIM.md` | Transparent shim: terminating VLESS Encryption on a relay (library) |
| `docs/design/USER_ROUTING.md` | Inbound user routing (`userTag`) |
| `docs/design/NON_TLS_THREAT_INTEGRATION.md` | Assessment of non-TLS threat detection integration (not implemented) |

## Licenses and credits {:#credits}

Parts of Acore derive from [XTLS/Xray-core](https://github.com/XTLS/Xray-core) (base commit `a54e1f2`). Those files retain their [MPL-2.0](https://www.mozilla.org/MPL/2.0/) license. See the distribution for third-party notices.

Acore contributors adapted the [Xray documentation](https://github.com/XTLS/Xray-docs-next) by the Project X community, revising the guides and configuration reference for Acore. The documentation remains under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). © 2020–present Project X community and Acore contributors.
