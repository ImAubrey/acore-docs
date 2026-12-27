---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: Acore
  text: 网络代理内核
  tagline: 按应用和域名分流，管理连接与带宽，实时查看每条连接的出口。
  image:
    src: /logo.svg
    alt: Acore
  actions:
    - theme: brand
      text: 快速上手
      link: /document/
    - theme: alt
      text: 配置指南
      link: /config/
    - theme: alt
      text: 配置迁移
      link: /about/migrate.md

features:
  - title: 接入客户端
    details: 通过 SOCKS、HTTP 或 TUN 接收流量。连接远端服务器时可选用 VLESS、VMess、Trojan 或 Shadowsocks。
    link: /config/inbounds/
    linkText: 入站协议
  - title: 配置多路径传输
    details: AXPath 可将一条连接的数据分配到多条 TCP 子流上。客户端和服务端都需要启用 AXPath。
    link: /config/transports/axpath.md
    linkText: 配置 AXPath
  - title: 选择出口
    details: 按域名、来源 IP 或进程匹配规则。可指定一个出口，也可以让负载均衡器从多个出口中选择。
    link: /config/routing.md
    linkText: 路由规则
  - title: 控制连接与带宽
    details: 按来源、目标或用户限制并发连接数和速率，查看哪些流量触发了防火墙规则。
    link: /config/firewall.md
    linkText: 防火墙
  - title: 排查连接问题
    details: 通过 Metrics 查看连接、命中规则和实际出口。结合日志和访问历史定位失败的请求。
    link: /config/metrics.md
    linkText: 使用 Metrics
  - title: 管理配置
    details: 使用 JSON、JSONC、YAML 或 TOML 编写配置。把入站、路由和出站拆分到多个文件，启动前统一检查。
    link: /config/
    linkText: 配置文件
---

## Acore 是什么

Acore 在客户端和目标服务之间转发流量。入站接收连接，路由选择出口，防火墙检查准入条件，出站负责连接目标。第一次使用时，可以先按[配置运行](/document/config.md)完成一次转发，再根据需要添加分流和限速规则。

## 从这里开始

- 安装：[下载安装](/document/install.md)，使用发行方提供的 `Acore-<平台>.zip`
- 配置：[配置文件](/config/)、[环境变量](/config/features/env.md)
- [配置迁移](/about/migrate.md)
- 新手教程：[小小白白话文](/document/level-0/)
- 开发与编译：[开发指南](/development/)
- 发布：[发布记录](/about/news.md)
- 文档反馈：[GitHub Issues](https://github.com/ImAubrey/acore-docs/issues)

[许可与致谢](/about/acore.md#credits)
