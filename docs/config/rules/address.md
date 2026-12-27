# 域名与 IP

## `domain` {:#domain}

**类型** \[string\]

一个数组，数组内每一项是一个域名的匹配。当某一项匹配目标域名时，此规则生效。目标域名取路由目标（嗅探、`domainRecover` 或 `routeOnly` 得到的域名），没有时取连接目标里的域名。有以下几种形式：

- 纯字符串：同下面的子串，但可以省略前面的 `"keyword:"` 开头。
- 正则表达式：由 `"regexp:"` 开始，余下部分是一个正则表达式。当此正则表达式匹配目标域名时，该规则生效。例如 "regexp:\\\\.goo.\*\\\\.com\$" 匹配 "www.google.com"、"fonts.googleapis.com"，但不匹配 "google.com"。
- 子域名 (推荐)：由 `"domain:"` 开始，余下部分是一个域名。当此域名是目标域名或其子域名时，该规则生效。例如 "domain:example.com" 匹配 "www.example.com" 与 "example.com"，但不匹配 "wexample.com"。
- 子串：由 `"keyword:"` 开始，余下部分是一个字符串。当此字符串匹配目标域名中任意部分，该规则生效。例如 "keyword:sina.com" 可以匹配 "sina.com"、"sina.com.cn" 和 "www.sina.com"，但不匹配 "sina.cn"。
- 完整匹配：由 `"full:"` 开始，余下部分是一个域名。当此域名完整匹配目标域名时，该规则生效。例如 "full:example.com" 匹配 "example.com" 但不匹配 "www.example.com"。
- 无点域名：由 `"dotless:"` 开头，余下部分是一个不能含有 `.` 的字符串。当域名不含 `.` 且此字符串匹配目标域名中任意部分，该规则生效。例如 "dotless:pc-" 可以匹配 "pc-alice"、"mypc-alice"，适用于内网 NetBIOS 域等。
- 预定义域名列表：由 `"geosite:"` 开头，余下部分是一个分类名，如 `geosite:google` 或者 `geosite:cn`。名称及域名列表参考 [预定义域名列表](#geosite)。
  - 属性筛选：`geosite:分类@属性`，例如 `geosite:google@cn`；`@a@b` 要求同一条记录同时具备两项属性。
  - 反选语法：`geosite:!cn` 表示“非 cn”。
  - `geosite:all` 匹配数据文件中任意分类的域名，`geosite:!all` 匹配不属于任何分类的非空域名；即使数据文件没有 `ALL` 分类也可使用。
- 从文件中加载域名：形如 `"ext:file:tag"`，必须以 `ext:`（小写）开头，后面跟文件名和分类名，文件存放在 [资源目录](/config/features/env.md#资源文件路径) 中，文件格式与 `geosite.dat` 相同，分类必须在文件中存在。`ext-domain:file:tag` 是等价写法。
  反选语法：`ext:file:!tag`。
- 空域名：单独一项 `"!"` 匹配“没有路由域名”的连接（纯 IP 目标且未恢复出域名）。与其他项同时出现时，没有域名的连接直接命中，有域名的连接按其他项匹配。

::: tip
`"ext:geosite.dat:cn"` 等价于 `"geosite:cn"`。
:::

::: tip
匹配前目标域名会被转为小写，`full:` 与 `domain:` 的写法也会转为小写；`regexp:`、`keyword:`（及纯字符串）与 `dotless:` 不做转换，请用小写书写。
:::

别名: `domains`

::: tip
反向域名规则（如 `geosite:!cn` 或 `ext:file:!tag`）会作为排除项，优先于正向匹配；如果仅配置反向规则，则表示“除这些域名以外全部匹配”。没有路由域名的连接不会命中 `geosite:` 类条件。
:::

## `ip` {:#ip}

**类型** \[string\]

一个数组，数组内每一项代表一个 IP 范围。当某一项匹配目标 IP 时，此规则生效。有以下几种形式：

- IP：形如 `"127.0.0.1"`。
- [CIDR](https://en.wikipedia.org/wiki/Classless_Inter-Domain_Routing)：形如 `"10.0.0.0/8"`，也可以用 `"0.0.0.0/0"` `"::/0"` 来指定所有 IPv4 或者 IPv6.
- 包含两端的 IP 范围：形如 `"192.168.69.100-192.168.69.200"`。两端必须属于同一地址族，IPv4 和 IPv6 均支持；前置 `!`（例如 `"!192.168.69.100-192.168.69.200"`）表示反选。该写法同样适用于 `source`、`sourceIP` 和 `localIP`。
- 预定义 IP 列表：发布包中附带 `geoip.dat`（来自 [Loyalsoldier/v2ray-rules-dat](https://github.com/Loyalsoldier/v2ray-rules-dat)）。使用方式形如 `"geoip:cn"`，必须以 `geoip:`（小写）开头，后面跟双字符国家代码或数据文件中的其他分类名，分类名不区分大小写，不存在的分类会使配置加载失败。
  - 特殊值：`"geoip:private"`，包含所有私有地址，如 `127.0.0.1`。
  - 反选 `!` 功能，`"geoip:!cn"` 表示非 geoip:cn 中的结果。多个反选项之间是 `AND` 关系，而正选项、正选项和所有的反选项之间是 `OR` 关系，例如 `ip: ["geoip:!cn", "geoip:!us", "geoip:telegram"]` 匹配非美国并且非中国的 IP，或者是 telegram 的 IP。
- 反选 IP/CIDR：`"!1.2.3.4"` 或 `"!10.0.0.0/8"` 表示排除该 IP/网段。同一列表里所有自写的反选 IP/CIDR/范围合为一组“不在其中”的条件，与正选项之间同样是 `OR` 关系；需要“某网段中排除一小段”时，请把排除的小段写成更靠前的规则。
- 从文件中加载 IP：形如 `"ext:file:tag"`，必须以 `ext:`（小写）开头，后面跟文件名和分类名，文件存放在 [资源目录](/config/features/env.md#资源文件路径) 中，文件格式与 `geoip.dat` 相同，分类必须在文件中存在。`ext-ip:file:tag` 是等价写法，支持 `ext:file:!tag` 反选。

::: tip
`"ext:geoip.dat:cn"` 等价于 `"geoip:cn"`。
:::

## 预定义域名列表 {:#geosite}

发布包中附带 `geosite.dat`（来自 [Loyalsoldier/v2ray-rules-dat](https://github.com/Loyalsoldier/v2ray-rules-dat)，基于 [v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)），放在资源目录中。这个文件包含了一些常见的域名，使用方式：`geosite:分类名`，如 `geosite:google` 表示对文件内符合 `google` 内包含的域名，进行路由筛选或 DNS 筛选。

常见的域名有：

- `category-ads`：包含了常见的广告域名。
- `category-ads-all`：包含了常见的广告域名，以及广告提供商的域名。
- `cn`：相当于 `geolocation-cn` 和 `tld-cn` 的合集。
- `apple`：包含了 Apple 旗下绝大部分域名。
- `google`：包含了 Google 旗下绝大部分域名。
- `microsoft`：包含了 Microsoft 旗下绝大部分域名。
- `facebook`：包含了 Facebook 旗下绝大部分域名。
- `twitter`：包含了 Twitter 旗下绝大部分域名。
- `telegram`：包含了 Telegram 旗下绝大部分域名。
- `geolocation-cn`：包含了常见的大陆站点域名。
- `geolocation-!cn`：包含了常见的非大陆站点域名。
- `tld-cn`：包含了 CNNIC 管理的用于中国大陆的顶级域名，如以 `.cn`、`.中国` 结尾的域名。
- `tld-!cn`：包含了非中国大陆使用的顶级域名，如以 `.tw`（台湾）、`.jp`（日本）、`.sg`（新加坡）、`.us`（美国）`.ca`（加拿大）等结尾的域名。

除数据文件中的分类外，Acore 还提供虚拟分类 `all`（见上文 `domain` 一节）。

GeoSite 在配置阶段构建共享索引，每条有域名的流量只分类一次，路由、防火墙、DNS 与连接统计复用同一份分类结果。替换数据文件后需要重新加载配置或重启。实现细节见设计文档 `docs/design/GEOSITE_CLASSIFICATION.md` 与 `docs/design/GEOIP_CLASSIFICATION.md`。

你也可以在这里查看完整的域名列表 [Domain list community](https://github.com/v2fly/domain-list-community)。

---

[规则字段速查](./#fields)
