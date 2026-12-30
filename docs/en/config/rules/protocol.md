# Protocols and traffic attributes

## `protocol` {:#protocol}

**Type** \[string\]

An array, where each item represents a protocol. The rule takes effect when any protocol matches the protocol type of the current connection.

The protocol type usually comes from traffic sniffing. Protocol detection is controlled centrally by the top-level `sniffer`; routing rules only consume the results and never start or re-enable a disabled detector.

For the supported protocol values, enablement conditions, and the sniffing process and code paths of each protocol, see [Sniffing](/en/config/sniffing.md).

You can also match the `protocol` name from a [custom definition](/en/config/protocol-definitions.md). The same prefix rules apply. If you set an explicit `sniffer.protocols` list, include `custom` to enable these detectors.

Extra syntax:

- Matching uses a prefix strategy (case-sensitive): for example, `http` matches `http1` / `http2`, and `postgres` matches `postgres+ssl`;
- `alpn` / `alpn:xxx` / `alpn=xxx`: based on `attrs["alpn"]` written by sniffing.
- `alpn`: matches as long as the connection has any extracted ALPN;
- `alpn:xxx` / `alpn=xxx`: prefix match (case-insensitive), for example `alpn:h2` or `alpn:apns-security-v3`;
- `ech:present` (legacy form `ech`): matches `attrs["ech"] == "present"`. ECH sniffing is currently disabled and sniffers no longer write this attribute, so the positive condition never matches from sniffing results, and `!ech:present` does not prove the absence of ECH;
- `!` negation: forms such as `!http` and `!alpn:h2` are supported. The semantics are:
  - With both positive and negated items: at least one positive item must match, and no negated item may match;
  - With only negated items: the rule matches as long as no negated item matches.

`ech:present` is kept in the rule syntax only so that old configurations still load. It shares the matcher with the firewall and is not a global sniffer protocol name.
For why it was disabled and compatibility notes, see [ECH extension evidence](/en/config/sniffing.md#ech).

### `unknown`: Matching an Empty Protocol {:#protocol-unknown}

`"protocol": ["unknown"]` is a reserved value of the rule matcher. It means exactly that
`routing.Context.GetProtocol()` returns an empty string at rule evaluation time. `"protocol": ["!unknown"]`
means the protocol field is non-empty. The keyword must be written in lowercase `unknown` and is not an ordinary protocol-name prefix;
it does not match non-empty protocol values such as a literal `unknown` or `unknown-wire`.

| Configuration | Matches when |
| --- | --- |
| `["unknown"]` | protocol is empty |
| `["!unknown"]` | protocol is non-empty |
| `["unknown", "bittorrent"]` | protocol is empty, or identified as BitTorrent |
| `["!unknown", "!tls", "!http"]` | protocol is non-empty and is neither TLS nor HTTP |
| `["unknown", "!unknown"]` | never matches; negated exclusion wins |

- Normal dispatch performs rule matching after global sniffing finishes or is skipped, and after domain recovery. `unknown`
  does not extend sampling, read extra data or wait for bidirectional traffic, and does not cause established connections to be re-routed.
- Sniffing disabled, protocol not enabled, timeouts, insufficient payload or no match can all leave the protocol empty.
  `unknown` **does not guarantee that every detector has fully inspected the traffic, nor does it indicate malicious traffic**.
- Connection management displays an empty protocol as `unknown` without writing it back into the underlying protocol field; the inbound name is shown separately.
  Non-empty `flow:*` values are still non-empty protocols and do not count as `unknown`. Mixed groups show `mixed`; check the individual connections.
- Domain, ALPN / JA4 attributes and inbound type are independent of the empty protocol. A domain recovered from DNS associations does not mean the protocol was identified;
  to also require no domain, add `"domain": ["!"]`.
- Already written non-empty classifications such as `fakedns` are not `unknown`. The panel's `dokodemo-door`
  is a fallback display of the inbound type and cannot replace an empty-protocol condition.
- This is a rule condition shared by routing and the firewall, not a sniffer or `flow:` detector;
  it cannot be put in `sniffer.protocols` / `sniffer.excludeProtocols`. Internally the protocol stays an empty string
  and is not rewritten to `unknown`, which preserves the admission logic of existing flow detection.
- Works for TCP, UDP and ordinary TProxy; eBPF is not required. Matching adds no connection state, timers, locks or goroutines;
  the attribute table is only read when the rule contains an `alpn` condition.

Changing `["!tls", "!http"]` to `["unknown"]` narrows the scope: already identified SSH, MMTLS,
BitTorrent and so on are no longer matched by the condition. To block identified BT, keep the BT rule or use the union form from the table above.

For full ALPN examples and notes, see [Sniffing / ALPN Matching](/en/config/sniffing.md#sniffing-alpn-section).

Example (match "ALPN other than h2"):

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

**Type** \[string\]

Shorthand for ALPN conditions. Each item automatically gets an `alpn:` prefix (items already written as `alpn`, `alpn:xxx` or `alpn=xxx` are kept as is), `!` negation is supported, and the items are then **merged into this rule's `protocol` list**. For example, `"alpn": ["h2", "!h3"]` is equivalent to appending `"alpn:h2", "!alpn:h3"` to `protocol`.

Because they are merged into the same list, positive items in `alpn` and positive items in `protocol` are combined with `OR`, and negated items still veto the whole protocol condition. To express "TLS and ALPN is h2", use `protocol: ["tls"]` together with `attrs: {"alpn": "^h2$"}`. Empty items, or items consisting only of `!`, make the configuration fail to load.

## `attrs` {:#attrs}

**Type** object

A JSON object whose keys and values are strings, used to match the connection's attribute table. The rule matches when the attribute table contains all specified keys and each key's value matches the corresponding regular expression. Keys are case-insensitive; values are regular expressions (RE2 syntax) evaluated as "contains" matches, so write `^...$` for an exact match. Values must be valid regular expressions.

`attrs` is a match condition of the routing rule itself (configured in `routing.rules.attrs`); attribute values are written at runtime by inbounds, sniffing and the dispatcher:

- HTTP request headers (keys are lowercase header names) and the pseudo-headers `:method` and `:path`: provided directly for non-CONNECT requests on the HTTP inbound; other inbounds need the global sniffer to enable `http` and recognize an HTTP/1.x request (HTTP/2 provides no request headers);
- `alpn`: the ALPN from TLS / DoT / QUIC / HTTP sniffing results;
- `tls_sni` (`1`: the ClientHello contains SNI; `0`: no SNI) and `tls_version` (such as `1.2` / `1.3`): written by TLS sniffing, useful for routing by TLS version;
- `ja4`: the JA4 fingerprint of the TLS / QUIC ClientHello, computed when the global `sniffer.attributes` selects `ja4` (selected by default), regardless of whether any rule references it;
- `ja4_tag`: the tag of the JA4 fingerprint in `ja4.db` (tags referenced by rules take precedence, otherwise one is chosen automatically).

### `attrs.ja4` Matching Semantics (Current Implementation) {:#ja4}

`routing.rules.attrs.ja4` is parsed uniformly according to these rules:

1. If the value is a standard JA4 fingerprint (like `t13d1516h2_8daaf6152771_e5627efa2ab1`), it is matched as an **exact fingerprint** (case-insensitive).
2. If the value is not a fingerprint, it is treated as a **tag match**; by default the fingerprint set for that tag is looked up in `ja4.db` in the asset directory (hash matching, no large regex scans).
3. If the value is already an internally encoded reference (`acore.internal.ja4db...`), it is matched directly by the encoded content (advanced use).

Notes:

- Tag matching is case-insensitive (tags are normalized to lowercase internally).
- The old forms `ja4:tag` / `ext-ja4:file:tag` are no longer parsed; the whole string is looked up as a tag name. Just write the tag itself.
- For example, `"ja4": "threat:malware"` means "match every fingerprint under the `threat:malware` tag in `ja4.db`".
- An empty string `""` matches any connection that has a JA4 fingerprint.
- `ja4.db` is not included in the release package. You have to provide a precompiled binary JA4 database yourself: put it in the asset directory, or download it with the `ja4` type of [`subscription.database`](/en/config/subscription.md#ja4-subscription-compile-flow). The subscription only validates the binary file and writes it as is; it does not compile JSON or text into `ja4.db` (`sourceType: "json"` is rejected; see `PrepareForSubscription` in `common/ja4db`). If a tag referenced by a rule does not exist in `ja4.db`, or the file is missing, the configuration fails to load.

Examples:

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

For the full list of `routing.rules.attrs` sources and more examples (including TLS/JA4), see [Sniffing / attrs (Readable by Routing)](/en/config/sniffing.md#sniffing-attrs-section). Reading the two pages together is recommended.

---

[Rule field index](./#fields)
