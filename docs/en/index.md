---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: Acore
  text: Network proxy core
  tagline: Route traffic by application and domain, set connection and bandwidth limits, and see which outbound each connection uses.
  image:
    src: /logo.svg
    alt: Acore
  actions:
    - theme: brand
      text: Quick Start
      link: /en/document/
    - theme: alt
      text: Configuration Guide
      link: /en/config/
    - theme: alt
      text: Migrate a configuration
      link: /en/about/migrate.md

features:
  - title: Connect clients
    details: Accept traffic through SOCKS, HTTP or TUN. Reach remote servers with VLESS, VMess, Trojan or Shadowsocks.
    link: /en/config/inbounds/
    linkText: Inbound protocols
  - title: Use multiple paths
    details: AXPath distributes data from one connection across parallel TCP streams. Enable AXPath on both ends.
    link: /en/config/transports/axpath.md
    linkText: Configure AXPath
  - title: Choose an outbound
    details: Match a domain, source IP or process. Select a specific outbound or let a balancer choose one.
    link: /en/config/routing.md
    linkText: Routing rules
  - title: Limit connections and bandwidth
    details: Set connection or rate limits for clients, destinations and users. Find out which traffic triggered a firewall rule.
    link: /en/config/firewall.md
    linkText: Firewall
  - title: Trace a connection
    details: Use Metrics to see the matched rule and actual outbound. Check logs and access history to investigate failed requests.
    link: /en/config/metrics.md
    linkText: Use Metrics
  - title: Manage configuration
    details: Write JSON, JSONC, YAML or TOML. Split inbounds, routes and outbounds across files and check them together before startup.
    link: /en/config/
    linkText: Configuration files
---

## What is Acore

Acore forwards traffic between clients and services. An inbound accepts the connection, routing chooses an outbound, and the firewall checks whether to allow it. Follow [Configure and run](/en/document/config.md) to forward your first connection, then add routing rules and limits.

## Getting started

- Install: [Download and Install](/en/document/install.md) using the `Acore-<platform>.zip` supplied by the distributor
- Configure: [Configuration](/en/config/), [Environment Variables](/en/config/features/env.md)
- [Migrate a configuration](/en/about/migrate.md)
- Beginner tutorial: [Absolute Beginner's Plain Guide](/en/document/level-0/)
- Development and building: [Developer Guide](/en/development/)
- Releases: [Release notes](/en/about/news.md)
- Documentation feedback: [GitHub Issues](https://github.com/ImAubrey/acore-docs/issues)

[Licenses and credits](/en/about/acore.md#credits)
