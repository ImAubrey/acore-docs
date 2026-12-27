# Domains and IPs

## `domain` {:#domain}

**Type** \[string\]

An array, where each item is a domain match. The rule takes effect when any item matches the target domain. The target domain is the routing target (the domain obtained by sniffing, `domainRecover` or `routeOnly`); if there is none, the domain in the connection destination is used. Available forms:

- Pure string: same as the substring form below, but the `"keyword:"` prefix can be omitted.
- Regular expression: starts with `"regexp:"`, the rest is a regular expression. The rule takes effect when the regular expression matches the target domain. For example, "regexp:\\\\.goo.\*\\\\.com\$" matches "www.google.com" and "fonts.googleapis.com", but not "google.com".
- Subdomain (recommended): starts with `"domain:"`, the rest is a domain. The rule takes effect when this domain is the target domain or one of its subdomains. For example, "domain:example.com" matches "www.example.com" and "example.com", but not "wexample.com".
- Substring: starts with `"keyword:"`, the rest is a string. The rule takes effect when this string matches any part of the target domain. For example, "keyword:sina.com" matches "sina.com", "sina.com.cn" and "www.sina.com", but not "sina.cn".
- Full match: starts with `"full:"`, the rest is a domain. The rule takes effect when this domain exactly matches the target domain. For example, "full:example.com" matches "example.com" but not "www.example.com".
- Dotless domain: starts with `"dotless:"`, the rest is a string that must not contain `.`. The rule takes effect when the domain contains no `.` and this string matches any part of the target domain. For example, "dotless:pc-" matches "pc-alice" and "mypc-alice". Useful for intranet NetBIOS names and similar.
- Predefined domain list: starts with `"geosite:"`, the rest is a category name, such as `geosite:google` or `geosite:cn`. See [Predefined Domain List](#geosite) for names and domain lists.
  - Attribute filter: `geosite:category@attribute`, for example `geosite:google@cn`; `@a@b` requires the same entry to carry both attributes.
  - Negation: `geosite:!cn` means "not cn".
  - `geosite:all` matches domains in any category of the data file, and `geosite:!all` matches non-empty domains that belong to no category. Both work even if the data file has no `ALL` category.
- Load domains from a file: in the form `"ext:file:tag"`. It must start with `ext:` (lowercase), followed by the file name and the category name. The file is stored in the [asset directory](/en/config/features/env.md#resource-file-path), uses the same format as `geosite.dat`, and the category must exist in the file. `ext-domain:file:tag` is an equivalent form.
  Negation: `ext:file:!tag`.
- Empty domain: a single `"!"` item matches connections that have "no routing domain" (IP-only destination with no recovered domain). When it appears together with other items, connections without a domain match directly, and connections with a domain are matched against the other items.

::: tip
`"ext:geosite.dat:cn"` is equivalent to `"geosite:cn"`.
:::

::: tip
Before matching, the target domain is lowercased, and so are the `full:` and `domain:` values. `regexp:`, `keyword:` (including pure strings) and `dotless:` values are not converted, so write them in lowercase.
:::

Alias: `domains`

::: tip
Negated domain entries (such as `geosite:!cn` or `ext:file:!tag`) act as exclusions and take precedence over positive matches. If only negated entries are configured, the condition means "match everything except these domains". Connections without a routing domain never match `geosite:` conditions.
:::

## `ip` {:#ip}

**Type** \[string\]

An array, where each item represents an IP range. The rule takes effect when any item matches the target IP. Available forms:

- IP: like `"127.0.0.1"`.
- [CIDR](https://en.wikipedia.org/wiki/Classless_Inter-Domain_Routing): like `"10.0.0.0/8"`. You can also use `"0.0.0.0/0"` or `"::/0"` to specify all IPv4 or IPv6 addresses.
- Inclusive IP range: like `"192.168.69.100-192.168.69.200"`. Both endpoints must be in the same address family; IPv4 and IPv6 are both supported. A leading `!` (for example `"!192.168.69.100-192.168.69.200"`) negates it. This form also works in `source`, `sourceIP` and `localIP`.
- Predefined IP list: the release package ships `geoip.dat` (from [Loyalsoldier/v2ray-rules-dat](https://github.com/Loyalsoldier/v2ray-rules-dat)). Use it like `"geoip:cn"`. It must start with `geoip:` (lowercase), followed by a two-letter country code or another category name in the data file. Category names are case-insensitive; a category that does not exist makes the configuration fail to load.
  - Special value: `"geoip:private"`, which includes all private addresses, such as `127.0.0.1`.
  - Negation with `!`: `"geoip:!cn"` means results not in geoip:cn. Multiple negated items are combined with `AND`, while positive items, and positive items versus all negated items, are combined with `OR`. For example, `ip: ["geoip:!cn", "geoip:!us", "geoip:telegram"]` matches IPs that are neither from China nor from the US, or that are Telegram IPs.
- Negated IP/CIDR: `"!1.2.3.4"` or `"!10.0.0.0/8"` excludes that IP or network. All hand-written negated IPs/CIDRs/ranges in the same list form a single "not in these" condition, which is likewise `OR`-ed with the positive items. To "exclude a small range from a larger network", put the excluded range in an earlier rule.
- Load IPs from a file: in the form `"ext:file:tag"`. It must start with `ext:` (lowercase), followed by the file name and the category name. The file is stored in the [asset directory](/en/config/features/env.md#resource-file-path), uses the same format as `geoip.dat`, and the category must exist in the file. `ext-ip:file:tag` is an equivalent form, and `ext:file:!tag` negation is supported.

::: tip
`"ext:geoip.dat:cn"` is equivalent to `"geoip:cn"`.
:::

## Predefined domain lists {:#geosite}

The release package ships `geosite.dat` (from [Loyalsoldier/v2ray-rules-dat](https://github.com/Loyalsoldier/v2ray-rules-dat), based on [v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)), placed in the asset directory. The file contains some common domain names. Usage: `geosite:category`, e.g. `geosite:google` applies routing or DNS filtering to the domains in the `google` category of the file.

Common categories include:

- `category-ads`: common advertising domains.
- `category-ads-all`: common advertising domains, plus domains of advertising providers.
- `cn`: the union of `geolocation-cn` and `tld-cn`.
- `apple`: the vast majority of Apple domains.
- `google`: the vast majority of Google domains.
- `microsoft`: the vast majority of Microsoft domains.
- `facebook`: the vast majority of Facebook domains.
- `twitter`: the vast majority of Twitter domains.
- `telegram`: the vast majority of Telegram domains.
- `geolocation-cn`: common mainland China site domains.
- `geolocation-!cn`: common non-mainland-China site domains.
- `tld-cn`: top-level domains managed by CNNIC for mainland China, such as domains ending in `.cn` or `.中国`.
- `tld-!cn`: top-level domains not used in mainland China, such as domains ending in `.tw` (Taiwan), `.jp` (Japan), `.sg` (Singapore), `.us` (USA), `.ca` (Canada), etc.

Besides the categories in the data file, Acore also provides the virtual category `all` (see the `domain` section above).

GeoSite builds a shared index at configuration time: each flow with a domain is classified only once, and routing, the firewall, DNS and connection statistics reuse the same classification result. After replacing the data file, reload the configuration or restart. For implementation details, see the design documents `docs/design/GEOSITE_CLASSIFICATION.md` and `docs/design/GEOIP_CLASSIFICATION.md`.

You can also view the complete domain list here: [Domain list community](https://github.com/v2fly/domain-list-community).

---

[Rule field index](./#fields)
