# 来源、用户与进程

## `sourceIP` {:#sourceip}

**类型** \[string\]

一个数组，数组内每一项代表一个 IP 范围，形式有 IP、CIDR、IP 范围、GeoIP 和从文件中加载 IP。当某一项匹配来源 IP 时，此规则生效。

别名: `source`（同时配置时以 `sourceIP` 为准）

## `localIP` {:#localip}

**类型** \[string\]

格式同其他 IP, 用以指定本地入站使用的 IP(使用 0.0.0.0 监听全部IP时不同的实际进入 IP 将产生不同的 localIP).

对 UDP 无效(UDP 面向报文的原因无法跟踪), 总是看到 listen 的 IP；配置该条件时启动日志会给出提示。

## `user` {:#user}

**类型** \[string\]

一个数组，数组内每一项是一个用户标识。当某一项与来源用户完全一致（区分大小写）时，此规则生效。

用户标识是入站用户的 `userTag`（`email` 是它的兼容别名）。VLESS、VMess、Trojan、Shadowsocks 的 `clients`，SOCKS / HTTP 的 `accounts`，以及 WireGuard 的 `peers` 都可以设置 `userTag`；未设置时 Acore 会在知道入站 tag 后生成稳定的默认标识（如 `<inboundTag>:client:<指纹>`），不暴露密码或 UUID。未认证的 SOCKS / HTTP 请求没有用户标识。详见设计文档 `docs/design/USER_ROUTING.md`。

以 `regexp:` 开头的项按正则表达式匹配（同样需要把 `\` 写成 `\\`，见 [`domain`](./address.md#domain) 部分的解释），语法错误的正则项会被忽略。

## `vlessRoute` {:#vlessroute}

**类型** number | string | \[string\]

VLESS 入站会允许配置的 UUID 第七和第八个字节被客户端修改为任何字节，服务端路由会将其作为 vlessRoute 数据，允许用户不更改任何外部字段的情况下根据需求自定义部分服务端路由。

```
--------------↓↓↓↓------------------
xxxxxxxx-xxxx-0000-xxxx-xxxxxxxxxxxx
```

配置中使用的是大端序编码为uint16后的数据(听不懂的话，把这四位当成一个十六进制数并化为十进制) 如 `0001→1` `000e→14` `38b2→14514`. 这么做的原因是这里的写法同 `port`, 可以像指定 port 一样自由指定许多段进行路由。

vlessRoute 的另一个来源：Hysteria 入站在用户 `auth` 是 UUID 格式时，同样取其第七、八字节。

**快速目标数组**：`vlessRoute` 也可以写成 `"端口表:出站标识"` 字符串数组，按 vlessRoute 值直接选出站：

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

- 每项冒号前的端口表语法同 `port`（单值、逗号、区间），冒号后是出站标识；
- 当前 vlessRoute 值落在某一项的端口表内时，直接使用该项的出站；
- 没有任何一项命中时，这条规则本身不选择出站，只记录 `ruleTag`，后续规则继续匹配（可用 `requireRuleTag` 承接）；
- 数组模式下不能再设置 `destination` / `outboundTag` / `balancerTag`；数组中的目标按出站标识解析，不支持负载均衡器；
- 数组模式只影响选路；需要改写发往下一跳的 VLESS UUID 字节时，用 `destination` 对象形式的 `vlessRoute`。

## `inboundTag` {:#inboundtag}

**类型** \[string\]

一个数组，数组内每一项是一个标识。当某一项匹配入站协议的标识时，此规则生效。内置 DNS 发出的查询使用 `dns.tag`，反向代理 bridge 发出的连接使用 bridge 的 `tag`，同样可以在这里匹配。

## `process` {:#process}

**类型** \[string\]

如果连接来自本机，匹配其进程。如果不来自本机则直接视作匹配失败。仅支持 TCP / UDP 连接。

目前只在 Android 上可用：需要由嵌入 Acore 的应用注册进程查询回调，此时进程名是所属应用的 UID（十进制字符串）。其他平台（包括 Linux 和 Windows）查不到连接所属的进程，该条件总是匹配失败，并在日志中记录 `unable to find local process`。

该选项为一个数组，数组内每一项有三种匹配模式。

1. 不包含斜杠，匹配进程名字。
2. 包含斜杠，不以斜杠结尾，匹配绝对路径。
3. 包含斜杠，以斜杠结尾，匹配文件夹，该文件夹下的进程都视为命中。

注：

- 所有选项均大小写敏感。
- 路径统一使用普通斜杠 `/`。
- 使用进程名匹配时核心会自动删去 `.exe` 后缀，使用绝对路径时不会。

特殊语法糖

- `self/` 用于匹配当前 Acore 进程自身（按 PID），对于避免回环路由非常有用。

---

[规则字段速查](./#fields)
