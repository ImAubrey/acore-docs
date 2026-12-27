# Sources, users and processes

## `sourceIP` {:#sourceip}

**Type** \[string\]

An array, where each item represents an IP range. Forms include IP, CIDR, IP range, GeoIP and loading IPs from a file. The rule takes effect when any item matches the source IP.

Alias: `source` (if both are set, `sourceIP` wins)

## `localIP` {:#localip}

**Type** \[string\]

Same format as the other IP fields. Specifies the IP used by the local inbound (when listening on 0.0.0.0 for all IPs, different actual incoming IPs produce different localIPs).

Ineffective for UDP (UDP is message-oriented, so it cannot be tracked); it always sees the listening IP. A hint is logged at startup when this condition is configured.

## `user` {:#user}

**Type** \[string\]

An array, where each item is a user identifier. The rule takes effect when any item exactly equals the source user (case-sensitive).

The user identifier is the inbound user's `userTag` (`email` is its compatibility alias). `clients` of VLESS, VMess, Trojan and Shadowsocks, `accounts` of SOCKS / HTTP, and `peers` of WireGuard can all set `userTag`. When it is not set, Acore generates a stable default identifier once the inbound tag is known (such as `<inboundTag>:client:<fingerprint>`), without exposing passwords or UUIDs. Unauthenticated SOCKS / HTTP requests have no user identifier. See the design document `docs/design/USER_ROUTING.md`.

Items starting with `regexp:` are matched as regular expressions (likewise, write `\` as `\\`; see the explanation in the [`domain`](./address.md#domain) section). Items with invalid regular expression syntax are ignored.

## `vlessRoute` {:#vlessroute}

**Type** number | string | \[string\]

A VLESS inbound allows the client to change the 7th and 8th bytes of the configured UUID to any value. Server-side routing treats them as vlessRoute data, so users can customize parts of the server's routing without changing any external fields.

```
--------------↓↓↓↓------------------
xxxxxxxx-xxxx-0000-xxxx-xxxxxxxxxxxx
```

The configuration uses the value encoded big-endian as a uint16 (if that is unclear, treat these four hex digits as one hexadecimal number and convert it to decimal), e.g. `0001→1`, `000e→14`, `38b2→14514`. The syntax is the same as `port`, so you can freely specify many segments for routing, just as with ports.

Another source of vlessRoute: a Hysteria inbound uses the 7th and 8th bytes of the user `auth` when it is in UUID format.

**Fast-target array**: `vlessRoute` can also be written as an array of `"port-list:outbound-tag"` strings, selecting the outbound directly by the vlessRoute value:

```json
{
  "inboundTag": ["vless-in"],
  "ruleTag": "vless-fast",
  "vlessRoute": [
    "53:direct",
    "443,1000-2000:proxy"
  ]
}
```

- The port list before the colon uses the same syntax as `port` (single values, commas, ranges); after the colon is the outbound tag;
- When the current vlessRoute value falls within an item's port list, that item's outbound is used directly;
- When no item matches, the rule itself selects no outbound and only records its `ruleTag`; later rules continue to match (they can pick it up with `requireRuleTag`);
- In array mode, `destination` / `outboundTag` / `balancerTag` cannot be set; targets in the array are resolved as outbound tags, and balancers are not supported;
- Array mode only affects routing. To rewrite the VLESS UUID bytes sent to the next hop, use the `vlessRoute` of the `destination` object form.

## `inboundTag` {:#inboundtag}

**Type** \[string\]

An array, where each item is a tag. The rule takes effect when any item matches the tag of the inbound. Queries sent by the built-in DNS use `dns.tag`, and connections initiated by a reverse-proxy bridge use the bridge's `tag`; both can be matched here as well.

## `process` {:#process}

**Type** \[string\]

If the connection originates from the local machine, match its process. If it does not originate locally, the condition simply fails. Only TCP / UDP connections are supported.

Currently only available on Android: the app embedding Acore must register a process lookup callback, and the process name is then the UID of the owning app (a decimal string). On other platforms, including Linux and Windows, the process owning a connection cannot be found, so the condition always fails and `unable to find local process` is logged.

This option is an array, where each item uses one of three matching modes.

1. No slash: matches the process name.
2. Contains a slash and does not end with one: matches the absolute path.
3. Contains a slash and ends with one: matches a folder; every process under that folder matches.

Notes:

- All items are case-sensitive.
- Paths always use the forward slash `/`.
- When matching by process name, the core automatically strips the `.exe` suffix; with absolute paths it does not.

Special syntax sugar:

- `self/` matches the current Acore process itself (by PID), which is very useful for avoiding routing loops.

---

[Rule field index](./#fields)
