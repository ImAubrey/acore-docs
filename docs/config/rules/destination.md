# 路由目标与出口选址

## `destination` {:#destination}

**类型** string | object

路由目标，指向一个出站或负载均衡器的标识。核心先按负载均衡器查找，找不到再作为出站标识。

两种写法：

- 字符串：`"destination": "proxy"`；
- 对象：`"destination": { "tag": "proxy", "vlessRoute": "0xffff" }`。
  - `tag`：必填，出站或负载均衡器标识；
  - `vlessRoute`：可选，0–65535。最终选中的出站是 VLESS 时，发送请求前把该值以大端序写入 UUID 的第七、八字节，供下一跳按 `vlessRoute` 分流；最终出站不是 VLESS 时无效。可写成数字或字符串，字符串可用 `0x` 前缀的十六进制（JSON 中十六进制必须加引号）。字符串按前缀识别进制：`0x` 十六进制、`0o` 或前导 `0` 八进制、`0b` 二进制，其余为十进制，因此照抄 UUID 里的四位十六进制时要加 `0x`（`"0010"` 是八进制 8，`"0x0010"` 才是 16）。

省略 `vlessRoute` 时，对象写法与字符串写法等价。

兼容字段：`outboundTag` / `balancerTag` 仍可用，解析顺序为 `destination` → `outboundTag` → `balancerTag`。同一规则里同时填写且取值不同会使配置加载失败；`balancerTag` 指向不存在的负载均衡器时也会报错。

如果三者均未设置（且没有使用 `vlessRoute` 快速目标数组），则必须填写 `ruleTag`（用于规则链标记）。

### 按路由选择出口源地址 {:#route-source-mode}

`destination` 支持 `模式:tag`。例如，要让所有来源访问 VRChat 时按来源 IP 和可注册域名固定出口，把下面的规则放在 `geosite:category-games` 等更宽泛的规则之前。将 `w_idc_lb` 换成已有的出站或负载均衡器标签，确认 `geosite.dat` 包含 `vrchat` 分类。

```json
{
  "ruleTag": "vrchat-src-root",
  "domain": ["geosite:vrchat"],
  "destination": "src-root-hash:w_idc_lb",
  "reLookup": true
}
```

省略 `sourceIP` 表示所有来源都可以匹配。`src-root-hash` 仍把来源 IP 计入哈希，因此每个来源独立选址。对于同一来源，`api.vrchat.cloud` 和 `pipeline.vrchat.cloud` 在同一地址池中选出相同的出口 IP。`vrchat.com` 是另一个可注册域名，单独计算。同一设备切换 IPv4 和 IPv6 来源时也会重新计算。

`"destination": "random:w_idc_lb"` 可让另一条规则在同一地址池中逐连接随机选址。只写 `"destination": "w_idc_lb"` 则继承出站配置。要按入站用户而不是来源 IP 固定出口，使用 [`user:`、`user-hash:` 或 `user-root-hash:`](../outbound.md#source-by-user)。`reLookup` 单独控制拨号前是否重新解析目标域名。

加载时优先查找完整标签，包括含冒号的标签。若未找到，才解析[选址模式](../outbound.md#source-selection)。已识别的模式必须引用存在的目标。负载均衡器照常选择出站，只有最终选中 `freedom` / `direct` 时才对该连接的 CIDR 地址池应用覆盖。其他协议忽略覆盖。固定 IP 保持不变。切换地址池或出口地址族后，原映射可能改变。

## `reLookup` {:#relookup}

**类型** bool

为 `true` 且命中本规则时，如果路由目标（RouteTarget）是域名，就把出站的真实目标改成这个域名，由出站在拨号前重新解析（出站未设置 `domainStrategy` 时按 `UseIP` 解析）。常用于 `routeOnly` 或 `domainRecover` 得到域名、但希望按域名的最新解析结果连接的场景。

路由目标不是域名时无效。

## `tcpConcurrent` {:#tcpconcurrent}

**类型** true | false

可选。命中本规则时，覆盖所选直连（`freedom`）出站本次 TCP 连接的 `tcpConcurrent`。不填继承出站自己的设置（出站未设置时默认开启）；`false` 本次串行拨号，`true` 本次竞速拨号。经负载均衡选中的直连出站同样生效。

只作用于没有 `dialerProxy`、AXPath 和 Mux 的 `freedom` 出站的 TCP 拨号；代理出站连接自己服务器、UDP、预连接池都仍按出站设置。与 `reLookup` 互相独立：

- 未开 `reLookup`、目标是真实 IP（如 `routeOnly`）时，`false` 只拨原 IP，不再为竞速解析路由域名、扩展同域名的其他地址。
- 开了 `reLookup` 时，`false` 仍按出站的地址族策略解析，先拨首选地址族，失败后再拨另一族一次，源地址（`sendThrough`）照常绑定。

只有带出站目标（`outboundTag`、`balancerTag` 或 `vlessRoute` 快速目标）的规则能设置它；防火墙规则和动态规则的 `trigger` 不支持。

---

[规则字段速查](./#fields)
