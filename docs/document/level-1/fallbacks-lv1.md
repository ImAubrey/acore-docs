# 回落 (fallbacks) 功能简析

在使用 Acore 的过程中，你一定无数次地听说了【回落】这个功能。本文就稍微说明一下这个功能的逻辑以及使用方式。

## 1. 回顾《小小白白话文》中的回落

如果你用了《小小白白话文》中的[Acore 配置](../level-0/ch07-acore-server.md#_7-4-配置-acore)，并完成了[HTTP 自动跳转 HTTPS 优化](../level-0/ch07-acore-server.md#_7-8-服务器优化之二-开启-http-自动跳转-https)，那么你已经有了基于 `VLESS` 协议的简易回落：

```json
{
  "inbounds": [
    {
      "port": 443,
      "protocol": "vless",
      "settings": {
        "clients": [
          // ... ...
        ],
        "decryption": "none",
        "fallbacks": [
          {
            "dest": 8080 // 默认回落到防探测的代理
          }
        ]
      },
      "streamSettings": {
        // ... ...
      }
    }
  ]
}
```

这一段配置用人话要怎么解释呢？

1. **`Acore` 的入站端口 `[inbound port]` 是 `443`**

   即由 `Acore` 负责监听 `443` 端口的 `HTTPS` 流量

2. **`Acore` 的入站协议 `[inbound protocol]` 是 `vless`**

   只有 `vless` 协议的流量才会流入 `Acore` 中做后续处理。

   ::: warning
   **注：** `VLESS` 这个轻量协议在设计之初就带有回落功能，并减少了冗余的校验和加密。Acore 中的 `trojan` 入站同样完整支持回落功能。
   :::

3. **回落目标端口 `[fallback dest]` 是 `8080`**

   `Acore` 接受 `443` 端口的访问流量后，属于 `vless` 协议的流量、由 `Acore` 进行内部处理并转发至出站模块。而其他非 `vless` 协议的流量，则转发至 `8080` 端口。

   ::: warning
   **问：到底是单数还是复数？**

   答：一定有聪明的同学发现，配置文件中，明明是复数 `inbounds`, `fallbacks`，为什么我解释的时候都是单数：`inbound`, `fallback` 呢？

   因为，配置文件中用复数，说明 `Acore` 支持 N 个同等级的元素（即 N 个入站，M 个回落等等），上面的示例解析中仅仅是其中一个，所以我用了单数。
   :::

4. **回落给 `8080` 端口的流量，由后续程序处理**

   小小白白话文中的示例，就是 `8080` 端口由 `Nginx` 处理，根据配置找到并展示小熊猫的网页。

5. **总结，小小白白话文示例中的最简单回落，完整数据路线如下：**

   ```mermaid
   graph LR;

   W(外部 HTTP:80 请求) --> N80(HTTP:80)

   subgraph Nginx 外部监听
   N80 -.- N301(301转写) -.- N443(HTTPS:443)
   end

   N443 --> X(Acore 监听 443) .- X1{入站判断}
   X1 --> |接收 VLESS 流量| X2(Acore 内部规则)
   X2 --> O(Acore Outbounds 出站)
   X1 ==> |回落 非VLESS 流量| N8080(Nginx:8080)
   N8080:::nginxclass ==> H(index.html)

   H:::nginxclass
   classDef nginxclass fill:#FFFFDE

   ```

## 2. 重新认识回落 (WHAT, HOW `v1`)

基于上面的示例，你应该就可以明白什么是回落（What）和怎么回落（How）了，简单地说就是下面这几个要素：

1. 回落的时间是流量进入 `Acore 监听端口` 后
2. 回落的依据是 `协议类型` 等流量特征
3. 回落的目标是某个 `端口`
4. 被回落的流量由监听 `回落端口` 的后续程序接手

## 3. 为什么要回落

同一个端口可以同时接收代理连接和网站请求。以前面的配置为例，Acore 处理合法的 VLESS 连接，符合回落条件的请求交给 Nginx。浏览器打开站点时，返回的页面由 Nginx 提供。

排查时分别验证两条路径。若客户端能连接但网页打不开，请确认回落端口有服务监听，并核对 Nginx 是否接受该端口上的请求。若网页正常但客户端连接失败，请先核对用户 ID、传输方式和 TLS 设置。

## 4. 重新认识【回落の完全体】 (WHAT, WHY, HOW `v2`)

为什么又要再次认识回落呢？ 因为，上面仅仅说清楚了基于“协议”的、抵抗【主动探测】的初版回落。

在上游作者 [RPRX](https://github.com/rprx) 不断开发迭代 `VLESS` 协议及 `fallback` 功能的过程中，逐渐发现，回落完全可以更加灵活强大，只要在保证抵抗【主动探测】的前提下，充分利用数据首包中的信息，其实可以做到多元素、多层次的回落。（如 `path`, `alpn` 等）

基于这个开发理念，【回落】功能才逐渐成长为现在的完全体，即完成了 `纯伪装 --> ws分流 --> 多协议多特征分流` 的进化。最终版甚至完全替代了以前要用 Web 服务器、其他工具才能完成的分流的功能。且由于上述的【回落/分流】处理都在首包判断阶段以毫秒级的速度完成、不涉及任何数据操作，所以几乎没有任何过程损耗。

**因此，现在 `Acore` 中【完整体的回落功能】，同时具备下述属性：**

- **安全：** 充分抵御主动探测攻击
- **高效：** 几乎毫无性能损失
- **灵活：** 数据灵活分流、常用端口复用（如 443）

::: tip 啰嗦君
这样多轮介绍虽然略显繁琐，但只有这样层层深入展开，才能充分的说明【回落の完全体】独有的强大！
:::

## 5. 多层回落示例及解读

理解了【回落の完全体】是什么，那就可以动手操作配置多层回落了。

### 5.1 首先，我将服务器端配置的 443 监听段摘抄如下：

```json
{
  "port": 443,
  "protocol": "vless",
  "settings": {
    "clients": [
      {
        "id": "", // 填写你的 UUID
        "flow": "xtls-rprx-vision",
        "level": 0,
        "email": "love@example.com"
      }
    ],
    "decryption": "none",
    "fallbacks": [
      {
        "dest": 1310, // 默认回落到 Acore 的 Trojan 入站
        "xver": 1
      },
      {
        "path": "/websocket", // 必须换成自定义的 PATH
        "dest": 1234,
        "xver": 1
      },
      {
        "path": "/vmesstcp", // 必须换成自定义的 PATH
        "dest": 2345,
        "xver": 1
      },
      {
        "path": "/vmessws", // 必须换成自定义的 PATH
        "dest": 3456,
        "xver": 1
      }
    ]
  },
  "streamSettings": {
    "network": "raw",
    "security": "tls",
    "tlsSettings": {
      "alpn": ["http/1.1"],
      "certificates": [
        {
          "certificateFile": "/path/to/fullchain.crt", // 换成你的证书，绝对路径
          "keyFile": "/path/to/private.key" // 换成你的私钥，绝对路径
        }
      ]
    }
  }
}
```

::: tip
- `"network": "raw"` 就是以前的 `"tcp"`，两者在 Acore 中等价；`rawSettings` 与 `tcpSettings` 同理。
- 使用了 VLESS Encryption（`decryption` 不为 `"none"`）的入站不能配置 `fallbacks`，否则启动时报错。
:::

这一段配置用人话要怎么解释呢？

1. **`Acore` 的入站端口 (`inbound port`) 是 `443`**

   即由 `Acore` 负责监听 `443` 端口的 `HTTPS` 流量，并使用 `certificates` 项下设定的 `TLS` 证书来进行验证

2. **`Acore` 的入站协议 (`inbound protocol`) 是 `vless`**

   `vless` 协议流量直接流入 `Acore` 中做后续处理

3. **非 `VLESS` 协议流量有 4 个不同的回落目标：**
   1. `path` 为 `websocket` 的流量，回落给端口 `1234` 后续处理
   2. `path` 为 `vmesstcp` 的流量，回落给端口 `2345` 后续处理
   3. `path` 为 `vmessws` 的流量，回落给端口 `3456` 后续处理
   4. 其它所有流量，回落给端口 `1310` 后续处理

   这里的“非 `VLESS` 协议流量”，具体是指 TLS 解密后首包长度不足 18 字节、协议版本无效或用户认证失败的流量。`path` 必须为空或以 `/` 开头。

4. **`xver` 为 `1` 表示开启 `proxy protocol` 功能，向后传递来源真实 IP**

   `xver` 只能是 `0`（不发送，默认）、`1` 或 `2`（PROXY protocol 的版本号），接收方需要开启 `acceptProxyProtocol`。

5. **上述回落结构如下图所示：**

   ```mermaid
   graph LR;

   W443(外部 HTTP:443 请求) --> X443(Acore-inbound: 443) .- X1{入站判断}
   X1 --> |协议 = VLESS 的流量| X2(Acore 内部规则)
   X2 --> O(Acore Outbounds 出站)

   X1 --> |path = /websocket 的流量| X1234(Acore-inbound:1234)
   X1 --> |path = /vmesstcp 的流量| X2345(Acore-inbound:2345)
   X1 --> |path = /vmessws 的流量| X3456(Acore-inbound:3456)
   X1 --> |其它所有流量| X1310(Acore-inbound:1310)

   ```

6. **网页回落不见了！**

   没错，聪明的同学应该发现了，防御【主动探测】的 `nginx回落` 不见了！！！这是为什么呢？会不会不安全？别急，我们继续分析：

### 5.2 后续监听处理的配置段摘抄如下：

::: tip
下面的示例用到了 WebSocket 传输。Acore 仍支持 WebSocket，但启动时会打印弃用提示，建议新部署改用 [XHTTP](/config/transports/xhttp.md)。
:::

1. 后续处理回落至 `1310` 端口的流量，按照下面的配置验证、处理：

   ```json
   {
     "port": 1310,
     "listen": "127.0.0.1",
     "protocol": "trojan",
     "settings": {
       "clients": [
         {
           "password": "", // 填写你的密码
           "level": 0,
           "email": "love@example.com"
         }
       ],
       "fallbacks": [
         {
           "dest": 80 // 或者回落到其它也防探测的代理
         }
       ]
     },
     "streamSettings": {
       "network": "raw",
       "security": "none",
       "rawSettings": {
         "acceptProxyProtocol": true
       }
     }
   }
   ```

   看，神奇的事情发生了， `trojan` 协议这里又出现了一个新的 `fallbacks`。前面已经说过，Acore 中的 `trojan` 入站也具有完整的回落能力，所以，此时 `trojan` 协议可以再次做判断和回落（这也就是传说中的套娃回落了）：
   - 所有 `trojan` 协议的流量，流入 `Acore` 中做后续处理
   - 所有非 `trojan` 协议的流量，转发至 `80` 端口，【主动探测】的防御，完成！

2. 后续处理回落至 `1234` 端口的流量，仔细看！它其实是 `vless+ws`：

   ```json
   {
     "port": 1234,
     "listen": "127.0.0.1",
     "protocol": "vless",
     "settings": {
       "clients": [
         {
           "id": "", // 填写你的 UUID
           "level": 0,
           "email": "love@example.com"
         }
       ],
       "decryption": "none"
     },
     "streamSettings": {
       "network": "ws",
       "security": "none",
       "wsSettings": {
         "acceptProxyProtocol": true, // 提醒：若你用 Nginx/Caddy 等反代 WS，需要删掉这行
         "path": "/websocket" // 必须换成自定义的 PATH，需要和分流的一致
       }
     }
   }
   ```

3. 后续处理回落至 `2345` 端口的流量，仔细看！它其实是 `vmess直连`：

   ```json
   {
     "port": 2345,
     "listen": "127.0.0.1",
     "protocol": "vmess",
     "settings": {
       "clients": [
         {
           "id": "", // 填写你的 UUID
           "level": 0,
           "email": "love@example.com"
         }
       ]
     },
     "streamSettings": {
       "network": "raw",
       "security": "none",
       "rawSettings": {
         "acceptProxyProtocol": true,
         "header": {
           "type": "http",
           "request": {
             "path": [
               "/vmesstcp" // 必须换成自定义的 PATH，需要和分流的一致
             ]
           }
         }
       }
     }
   }
   ```

4. 后续处理回落至 `3456` 端口的流量，再仔细看！它其实是是 `vmess+ws(+cdn)`。

   ::: warning 说明
   你没看错，这就是 v2fly 曾经推荐的组合之一，并可完整支持 `CDN`。现已加入完美回落套餐哦！
   :::

   ```json
   {
     "port": 3456,
     "listen": "127.0.0.1",
     "protocol": "vmess",
     "settings": {
       "clients": [
         {
           "id": "", // 填写你的 UUID
           "level": 0,
           "email": "love@example.com"
         }
       ]
     },
     "streamSettings": {
       "network": "ws",
       "security": "none",
       "wsSettings": {
         "acceptProxyProtocol": true, // 提醒：若你用 Nginx/Caddy 等反代 WS，需要删掉这行
         "path": "/vmessws" // 必须换成自定义的 PATH，需要和分流的一致
       }
     }
   }
   ```

5. 至此，我们就能够完整的画出模板的回落路线了：

```mermaid
    graph LR;

    W443(外部 HTTP:443 请求) --> X443(Acore-inbound: 443) .- X1{入站判断}
    X1 --> |协议 = VLESS 的流量| X2(Acore 内部规则)
    X2 --> XO(Acore Outbounds 出站)

    X1 --> |path = /websocket 的流量| X1234(Acore-inbound:1234)
    X1 --> |path = /vmesstcp 的流量| X2345(Acore-inbound:2345)
    X1 --> |path = /vmessws 的流量| X3456(Acore-inbound:3456)
    X1 --> |其它所有流量| X1310(Acore-inbound:1310)

    X1234 --> X2
    X2345 --> X2
    X3456 --> X2

    X1310 --> |协议 = trojan 的流量| X2
    X1310 --> |其他所有流量| N80(Nginx:80)

    N80:::nginxclass --> H(index.html)

    H:::nginxclass
    classDef nginxclass fill:#FFFFDE
```

## 6. 结语

至此，`Acore` 的【回落】功能就介绍完了。希望本文能够对你理解回落有所帮助。更完整的字段说明见 [回落](/config/features/fallback.md)。

## 7. 附加题

回顾本节的回落配置。哪些请求需要进入应用，哪些可以直接交给 Web 服务器？

提示：HTTP 自动跳转 HTTPS
