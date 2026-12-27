# Ports and networks

## `port` {:#port}

**Type** number | string

Destination port range. Three forms:

- `"a-b"`: a and b are positive integers less than 65536. This is a closed interval; the rule takes effect when the destination port falls within it.
- `a`: a is a positive integer less than 65536. The rule takes effect when the destination port is a.
- A mixture of the two forms above, separated by commas ",". For example: `"53,443,1000-2000"`.

## `sourcePort` {:#sourceport}

**Type** number | string

Source port. Three forms:

- `"a-b"`: a and b are positive integers less than 65536. This is a closed interval; the rule takes effect when the source port falls within it.
- `a`: a is a positive integer less than 65536. The rule takes effect when the source port is a.
- A mixture of the two forms above, separated by commas ",". For example: `"53,443,1000-2000"`.

## `localPort` {:#localport}

**Type** number | string

The local inbound port. Same format as `port`/`sourcePort`. Useful when an inbound listens on a port range.

## `network` {:#network}

**Type** "tcp" | "udp" | "icmp" | "tcp,udp,icmp"

Possible values are `tcp`, `udp` and `icmp`. They can be combined with commas or written as a string array. The rule takes effect when the connection uses one of the specified types.

A rule containing only `"network": "tcp,udp,icmp"` can be used as a catch-all that matches every network type currently supported.

Of course, other conditions that obviously match any traffic, such as ports 1-65535 or IPs 0.0.0.0/0 + ::/0, have a similar effect.

## `tcp-first-length` {:#tcp-first-length}

**Type** number | string

For example `"tcp-first-length": "96-607"`. Matches the payload length of the first parsable TCP data segment observed by the built-in TC inbound.
It accepts integers from 1 to 65535, closed ranges and comma-separated unions; `null`, an empty string, zero, reversed ranges and out-of-range values are rejected.
It matches TCP only: when `network` is omitted it still matches only TCP, and explicitly configuring another network is an error.

**eBPF mode only**: it requires an upgraded built-in TC owner,
and a plain-TCP `dokodemo-door` inbound without outer transport encryption, with `sockopt.tproxy: "ebpf"`.
Unknown or old owners, multi-segment aggregation and unsupported paths do not match; the `Read()` length is never used as a substitute.
The length is collected before routing, waiting up to 200 ms for the first segment if necessary, and then outbounds are selected in the normal rule order.
This is only length bucketing, not BT/MSE protocol identification; normal traffic such as Telegram can fall into the same range.
Hot-reloading rules alone cannot make an old eBPF owner start collecting. This condition is shared with the [firewall](/en/config/firewall.md);
see the design document `docs/design/TCP_FIRST_LENGTH.md` for the full definition.

## `ttl` {:#ttl}

**Type** number | string

Matches the IPv4 TTL or IPv6 Hop Limit observed on the first inbound packet. Supports single values, ranges and comma combinations, such as `64`, `"1-32"` or `"1,32,64-128"`; every value must be between 1 and 255. `hopLimit` is an equivalent alias, but a rule cannot set both fields. The condition also works in firewall rules, in trigger `dynamicRule`s, and in the `trigger` and `rule` of [dynamicRules](/en/config/dynamicrules.md). When TTL rules exist, inbound TTL reception for UDP/ICMP is enabled automatically, but outbound TTL inheritance is not. If the top-level [`packetTTL.enabled: false`](/en/config/packetttl.md) is set explicitly, TTL rules are rejected at startup. TCP TTL can only be matched when the inbound/eBPF data path provides that metadata. When TTL metadata is unavailable, the condition does not match.

---

[Rule field index](./#fields)
