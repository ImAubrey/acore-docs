# Custom Protocol Detection

Acore can identify a TCP or UDP payload from byte patterns you define in JSON. When a pattern matches, the core reports the definition's `protocol` name. Use that name in [routing rules](/en/config/rules/protocol.md) or the [firewall](/en/config/firewall.md#protocol). Set domain and IP conditions, outbound selection and blocking actions in those rules.

You need a core that supports `/config/protocols` and a compatible acore-dash. Updating the dashboard alone cannot add detection to an older core. The 26 built-in definitions are read-only. Custom definitions cannot override them. Native decoders and PCDN classification continue to work as before.

## Add a definition in the dashboard

1. Connect acore-dash to the target core. Check the Metrics address, access key and allowed origins. If you use the [hosted rules page](https://acore.aub.ooo/#/rules), check that it offers the protocol editor.
2. Open **Protocol definitions** at the top of the rules page. Click **Add protocol** or choose an example. Each list entry represents one definition. Edit its JSON on the right and expand **Format and limits** for field help. You can inspect built-in definitions, but native fields such as `decoder` are unavailable in custom definitions. Use **Rules & Firewall** to return to the rules.
3. Change `protocol` and the matching conditions, then click **Validate**. The dashboard checks the draft format before the core validates the entire set. Validation leaves the running detectors unchanged.
4. Click **Save & apply** to replace the whole set. New detection sessions use it immediately, without a core reload. Save deletions too. Before deleting or renaming a definition, check which rules reference it.
5. Make sure the global `sniffer` is enabled and allows `custom`. Use the protocol name in a rule, then check the detected name and the rule's effect with sample traffic.

The dashboard shows the active names and version. Drafts survive page and node switches in the same tab. Save or copy them before refreshing or closing the tab. On `409`, the draft remains available. Copy your edits, select **Reload definitions**, merge the edits, validate and save again. **Read only** disables editing, validation and saving. If the core lacks the endpoint, the editor reports this and the regular rules remain available.

## Enable detection

Omitting `sniffer.protocols` enables all built-in protocols and the `custom` group by default. If you use an explicit list, keep your current selections and add `custom`. For example, this configuration enables HTTP, TLS, QUIC and all custom definitions.

```json
{
  "sniffer": {
    "enabled": true,
    "protocols": ["http", "tls", "quic", "custom"]
  }
}
```

The `custom` selector controls the group. Detectors report individual names. You cannot put those names in `sniffer.protocols` or `sniffer.excludeProtocols`. Setting `"excludeProtocols": ["custom"]` disables the group, while `"enabled": false` disables all detection. Both settings preserve the definitions. Referencing a name in a rule does not activate a detector.

## Example definitions

This complete file contains a JSON array. The examples illustrate patterns for fictitious protocols. To try them in the dashboard, paste one object at a time into the editor, omitting the outer array.

```json
[
  {
    "schemaVersion": 1,
    "revision": 1,
    "protocol": "lab-tcp",
    "rules": [
      { "network": "tcp", "match": { "at": 0, "ascii": "LTCP/1 " } }
    ]
  },
  {
    "schemaVersion": 1,
    "protocol": "lab-udp-frame",
    "rules": [
      {
        "network": "udp",
        "match": { "all": [
          { "minBytes": 8 },
          { "at": 0, "ascii": "LUDP" }
        ] }
      }
    ]
  },
  {
    "schemaVersion": 1,
    "protocol": "lab-sequence",
    "rules": [
      {
        "network": "udp",
        "sequence": [
          { "at": 0, "ascii": "LSEQ1" },
          { "at": 0, "ascii": "LSEQ2" }
        ]
      }
    ]
  }
]
```

A TCP stream starting with `LTCP/1 ` matches `lab-tcp`. The single UDP datagram `LUDP1234` matches `lab-udp-frame`. For `lab-sequence`, two consecutive datagrams in the same flow must begin with `LSEQ1` and `LSEQ2`, in that order, within the sniffing time limit. These patterns only identify payloads. They produce no domain, IP address or routing action.

The following routing rule sends `lab-udp-frame` to an existing outbound. Replace `my-outbound` with your outbound tag and consider the order of your rules.

```json
{
  "type": "field",
  "network": "udp",
  "protocol": ["lab-udp-frame"],
  "destination": "my-outbound"
}
```

To block this traffic, use a separate firewall rule.

```json
{
  "network": "udp",
  "protocol": ["lab-udp-frame"],
  "action": "block",
  "ruleTag": "block-lab-udp"
}
```

Routing and firewall rules match case-sensitive prefixes. For example, `lab-udp` also matches `lab-udp-frame`. The usual `!` exclusions and rule order apply. Check for overlapping prefixes when choosing names.

## Definition format

Each definition accepts only the fields below.

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Required. The current value is `1`. |
| `protocol` | Required. The reported name must be 1–63 characters long, start with a lowercase letter and contain only lowercase letters, digits and `-`. |
| `revision` | Optional integer from 1 to 2147483647 identifying the content revision. It has no effect on the API version token or detection priority. |
| `rules` | Required. The core tries 1–16 rules in order. Any one can match. |

Names must be unique across the set. Built-in selectors and existing output aliases are reserved, as are `custom`, `unknown`, `turn`, `socks4`, `socks5`, `http1`, `http2`, `alpn`, `bittorrent-mse`, `splice` and every name starting with `pcdn`. The dashboard and `GET /config/protocols` list the built-in selectors. The name `ech` remains reserved for older configurations.

Each rule specifies `network` as `"tcp"` or `"udp"` and one `match` expression. UDP rules may replace `match` with a `sequence` of 2–8 expressions in order. The two fields are mutually exclusive. Custom definitions cannot include `decoder`, `emit`, `from`, domains, IP addresses or actions. Native decoders and derived fields in built-in definitions are for reference only.

### Match expressions

Offsets count bytes from zero. The absolute upper bound `limit` is exclusive. Use exactly one field combination per expression. The core rejects extra fields.

| Expression | Meaning |
| --- | --- |
| `{ "at": 0, "ascii": "LAB" }` or `{ "at": 0, "hex": "4c4142" }` | Match 1–64 fixed bytes. ASCII excludes NUL. Use two hexadecimal digits per byte. |
| `{ "minBytes": 8 }`, optionally with `maxBytes` | Require a minimum length. Only complete UDP datagrams support `maxBytes`. |
| `{ "at": 4, "read": "u16be", "eq": 10 }` | Read an unsigned number, optionally apply a nonzero `mask`, then compare using one of `eq`, `in: [value, ...]` or `range: [low, high]`. Ranges include both endpoints. |
| `{ "lengthAt": 4, "read": "u16be", "add": 6 }` | Read a length and add `add` to get the required total byte count. |
| `{ "at": 4, "until": 10, "limit": 255 }` | Look for byte 10 from offset 4 up to, but excluding, offset 255. |
| `{ "start": 6, "lengthAt": 4, "read": "u16be", "limit": 512, "findHex": "4142" }` | Search for hex bytes `4142` within the declared length and `limit`. The length field must precede `start`. |
| `{ "all": [...] }`, `{ "any": [...] }`, `{ "not": {...} }` | Require all conditions, any condition or the inverse of one condition. With insufficient data, `not` leaves the outcome undecided. |

The supported `read` types are `u8`, `u16be`, `u16le`, `u32be` and `u32le`. Values must fit the read width and mask. Every possible branch of a `match` or a `sequence` step needs a positive byte condition such as fixed bytes, a field comparison or `findHex`. Length or negation alone is insufficient. Each `all` or `any` takes 1–16 items. Nest expressions at most eight levels deep.

The limit is 64 KiB per definition and 4 MiB for the entire JSON set. The core samples up to 32767 bytes in total. It checks offsets, read widths and search windows, and rejects duplicate keys, unknown fields, repeated protocols, identical matches and some detectable prefix conflicts. Validation cannot rule out every overlap. Choose distinctive fixed prefixes and test with your own samples.

## TCP segments and UDP sequences

TCP matching starts at the first byte of the connection. If a pattern spans segments, the core can wait for more bytes within the time limit. It will not confirm an incomplete match if sampling stops, the connection closes or time runs out. The first byte and later segments have separate time limits. See [Timeout and Retry Policy](/en/config/sniffing.md#_4-timeout-and-retry-policy).

A UDP `match` examines one complete datagram at a time. A `sequence` starts with the first datagram of the flow and advances at most one step per datagram. A missing or out-of-order datagram or a timeout prevents confirmation. Steps share the usual 200 ms sniffing window and the cumulative 32767-byte cap. QUIC Initial has separate timing rules. Detection follows one direction of one flow during sniffing, without tracking replies or other connections.

A conclusive built-in result takes precedence, as do certain recognized QUIC carriers. Otherwise the core checks a separate index of custom definitions in declaration order. Existing PCDN classifications and compatibility behavior remain in place. When traffic fits more than one pattern, verify the observed result. A matching byte pattern alone cannot establish the application's identity.

## Storage, API and status

The definitions file contains a JSON array like the example above. Its location depends on how the core starts.

| Startup option | File |
| --- | --- |
| `-confdir <dir>` | `<dir>/protocols/custom.json` |
| `-c <file>` | `<file>.protocols/custom.json` |

The core resolves relative paths from its startup working directory. Without a local configuration path, for example when reading from standard input or a remote URL, saving is unavailable. A local path sets `writable: true`, but the file system must still allow writes. You may supply the complete array before startup. A missing file means an empty array. Fix an invalid file before starting the core.

The endpoints use [Metrics](/en/config/metrics.md) authentication and cross-origin settings. Configure an access key and send it in the `X-Access-Key` header for reads, validation and saves. Keep the key out of definitions and example files.

1. Call `GET /config/protocols` to retrieve the full snapshot and its `version`.
2. Send `{ "version": "<version>", "definitions": [...] }` to `POST /config/protocols/validate` with the **entire** custom array. A successful response has the same snapshot format, with the expected names in `active` and an unchanged `version`. Validation leaves the file and running plan intact.
3. Send the same body to `PUT /config/protocols`. The core validates the set, writes the file, switches plans atomically and returns the new snapshot. Each save replaces all definitions. An empty array removes them all.

| Snapshot field | Meaning |
| --- | --- |
| `version` | Concurrency token for the file contents. Use the latest value for validation and saving. |
| `builtins` | Built-in selectors, including groups and compatibility categories. |
| `builtinDefinitions` | The 26 read-only definitions. Some fields are available only to built-in detectors. |
| `definitions` | Complete custom array read from disk. |
| `enabled` | Whether global sniffing and the `custom` group permit detection. |
| `active` | Custom names in the running plan, or the expected names in a validation response. |
| `writable` | Whether the core has a local path for saving definitions. |
| `pending` | `true` when the file has changed and the running plan still uses the previous version. May be omitted otherwise. |

The core does not watch the file. After an external edit, `GET` can return the new contents with `pending: true`. To activate them, use `PUT` with the latest `version` and complete array, reload the definitions in the dashboard and select **Save & apply**, or restart the core. If the file changes again, both validation and saving return `409`. Read the latest version and merge your changes before retrying. A failed validation or write leaves the old plan active. Detection sessions already in progress finish with their original plan.

## Troubleshooting

- **A saved definition never matches.** Check `enabled`, `active`, the `custom` selector and `excludeProtocols`. Check the transport and capture from the first byte, with enough data and time for the match.
- **A built-in name appears.** Check for a built-in carrier or PCDN result and for an earlier custom match.
- **A UDP sequence fails.** Verify the flow, order, arrival times and total byte count. Keep datagrams separate. A missing step or exhausted sample limit prevents confirmation.
- **Validation fails.** Check the reported definition index and field, JSON syntax, reserved names, duplicate keys, positive byte conditions, read bounds and conflicts. The core makes the final validation decision.
- **You see `409` or `pending`.** Another tab or process may have changed the file. Preserve your draft and merge it with a fresh snapshot before saving.
- **The dashboard is read-only, returns 401/403 or cannot save.** Check the startup mode, directory permissions and Metrics credentials. A local path alone does not guarantee write access.
- **The core is unsupported.** Check the node and Metrics address. Older cores without this API still support regular rules. Use a compatible core to edit and enable custom definitions.
