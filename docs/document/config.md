# 配置运行

[下载并安装](./install.md) Acore 之后，你需要对它进行一下配置。

为了演示，这里只介绍最简单的配置方式。如需配置更复杂的功能，请参考 [配置文件](/config/) 中的说明。

::: tip
沿用已有配置时，先按[迁移清单](/about/migrate.md)检查 `network` 和 `streamSettings`。旧的 `h2`、`http` 和 `quic` 传输名称会导致启动失败。
:::

::: danger
为了避免你的流量被解密，<br>
你应该使用 `acore uuid` 或 `uuidgen` 生成一个独一无二的 UUID <br>
在服务端上，放入 `inbounds[0].settings.clients[0].id` 内 <br>
在客户端内，放入 `outbounds[0].settings.vnext[0].users[0].id` 内 <br>
:::

## 服务端配置

你需要一台防火墙外的服务器，来运行服务端的 Acore。配置如下：

```json
{
  "inbounds": [
    {
      "port": 10086, // 服务器监听端口
      "protocol": "vmess",
      "settings": {
        "clients": [
          {
            "id": "b831381d-6324-4d53-ad4f-8cda48b30811" // 记得替换这个字段，使用 `acore uuid` 或 `uuidgen` 生成
          }
        ]
      }
    }
  ],
  "outbounds": [
    {
      "protocol": "freedom"
    }
  ]
}
```

服务端的配置中需要确保 `id` 和端口与客户端一致，就可以正常连接了。

## 客户端配置

在你的 PC（或手机）中，需要用以下配置运行 Acore：

```json
{
  "inbounds": [
    {
      "port": 1080, // SOCKS 代理端口，在浏览器中需配置代理并指向这个端口
      "listen": "127.0.0.1",
      "protocol": "socks",
      "settings": {
        "udp": true
      }
    }
  ],
  "outbounds": [
    {
      "protocol": "vmess",
      "settings": {
        "vnext": [
          {
            "address": "server", // 服务器地址，请修改为你自己的服务器 IP 或域名
            "port": 10086, // 服务器端口
            "users": [
              {
                "id": "b831381d-6324-4d53-ad4f-8cda48b30811" // 记得替换这个字段，使用 `acore uuid` 或 `uuidgen` 生成
              }
            ]
          }
        ]
      }
    },
    {
      "protocol": "freedom",
      "tag": "direct"
    }
  ],
  "routing": {
    "domainStrategy": "IPOnDemand",
    "rules": [
      {
        "ip": ["geoip:private", "geoip:cn"], // 绕过局域网和国内 IP 段
        "destination": "direct"
      }
    ]
  }
}
```

上述配置唯一要更改的地方是你的服务器 IP 和用户 UUID，配置中已注明。上述配置会把除局域网（比如访问路由器）和国内 IP 段（比如访问 bilibili、acfun）以外的所有流量转发至你的服务器。

::: tip
规则用 [`destination`](/config/routing.md) 指向出站或负载均衡器，两者不能重名。旧字段 `outboundTag` 和 `balancerTag` 仍可使用。同一条规则中多个目标字段的值必须相同。
:::

配置文件可以带 `//` 注释；除 JSON 外也可以写成 YAML 或 TOML，见 [命令参数](./command.md)。

## 运行

- Windows 和 macOS 中，配置文件通常是与 Acore 程序同目录的 `config.json`。
  - 在该目录下直接运行 `acore`（Windows 为 `acore.exe`）即可。不带参数时，Acore 先在当前工作目录查找 `config.json`（以及 `config.jsonc`、`config.toml`、`config.yaml`、`config.yml`），找不到再查找程序所在目录的 `config.json`，完整顺序见 [命令参数](./command.md#acore-run)。
- Linux 中，配置文件建议放在 `/usr/local/etc/acore/config.json`。
  - 运行 `acore run -c /usr/local/etc/acore/config.json`
  - 或按照 [下载安装](./install.md) 中的方法，用 systemd 让 Acore 作为服务在后台运行。

修改配置后，可以先用 `acore run -test -c <配置文件>` 检查配置能否加载，再启动或重启服务。

更多详细的说明可以参考 [配置文档](/config/) 和 [小小白白话文](./level-0/)。
