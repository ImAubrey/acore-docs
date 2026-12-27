# Migrate to Acore

Check the executable, configuration directory and environment used by the service, then review transports and routing. The paths below follow the manual Linux installation. If the service uses `-confdir`, check the entire directory with the same option.

::: tip Check the configuration first
Before switching, check your existing configuration with Acore:

```bash
acore run -test -c /usr/local/etc/acore/config.json
```

`-test` only parses and builds the configuration; it does not start the service.
:::

## Binary, commands and paths

| Item | Acore |
| --- | --- |
| Executable | `acore` / `acore.exe` |
| Release package | `Acore-<platform>.zip` and `.dgst` |
| Binary path | `/usr/local/bin/acore` |
| Configuration | `/usr/local/etc/acore/` |
| geodata | `/usr/local/share/acore/` |
| Logs | `/var/log/acore/` |
| systemd service | `acore.service` |

- **Manual installation**. Obtain `Acore-<platform>.zip` and its matching `.dgst` from the distributor, verify them, and follow [Download and Install](/en/document/install.md).
- **Subcommand names are unchanged**; only the program name becomes `acore`: `acore run` (the default command), `acore version`, `acore api`, `acore convert pb`, `acore tls`, `acore uuid`, `acore x25519`, `acore wg`, `acore mldsa65`, `acore mlkem768`, `acore vlessenc`. See [Command Line Parameters](/en/document/command.md).
- Put `geoip.dat` and `geosite.dat` in `ACORE_LOCATION_ASSET`, which defaults to the executable directory. Outside Windows, Acore also searches `/usr/local/share/acore/`, `/usr/share/acore/` and `/opt/share/acore/` in that order.
- **Default configuration**: when `-confdir` is not given, Acore first checks whether the directory named by `ACORE_LOCATION_CONFDIR` exists and, if so, reads it as a configuration directory. If there is still no configuration file, Acore looks for `config.json`, `config.jsonc`, `config.toml`, `config.yaml` and `config.yml` in the working directory, then for `config.json` under `ACORE_LOCATION_CONFIG` (defaults to the directory of the executable); if none is found, it reads from standard input.

## Environment variables

Replace the old `XRAY_` prefix with `ACORE_` in service files, containers and startup scripts. For example, `acore.location.asset` and `ACORE_LOCATION_ASSET` are equivalent. Acore ignores the old prefix.

| Purpose | Variable |
| --- | --- |
| Assets | `ACORE_LOCATION_ASSET` |
| Configuration location | `ACORE_LOCATION_CONFIG` |
| Configuration directory | `ACORE_LOCATION_CONFDIR` |
| Certificates | `ACORE_LOCATION_CERT` |
| Vectored reads | `ACORE_BUF_READV` |
| Splice | `ACORE_BUF_SPLICE` |
| VMess padding | `ACORE_VMESS_PADDING` |
| UDP mapping | `ACORE_CONE_DISABLED` |
| Buffer size | `ACORE_RAY_BUFFER_SIZE` |
| Browser dialer | `ACORE_BROWSER_DIALER` |
| XUDP diagnostics and key | `ACORE_XUDP_SHOW` / `ACORE_XUDP_BASEKEY` |

For the full list, including variables new in Acore such as those for AXPath and the REALITY target dial limits, see [Environment Variables](/en/config/features/env.md).

## Configuration compatibility

Fix startup errors first, then look for settings the loader may ignore.

### Settings that are rejected

| Setting | What to do |
| --- | --- |
| `"network": "h2"` / `"h3"` / `"http"` | Use XHTTP (stream-one, H2/H3); see [XHTTP](/en/config/transports/xhttp.md) |
| `"network": "quic"` | Use XHTTP (stream-one, H3) |
| `"security": "xtls"` (legacy XTLS) | Use `"flow": "xtls-rprx-vision"` over TLS or REALITY |
| Top-level `transport` (global transport settings) | Move the settings into each inbound's or outbound's `streamSettings` |
| Freedom `noise` (a single object) | Change it to a `noises` array |
| Trojan `flow` | Remove it |
| TLS `serverNameToVerify` | Change it to `verifyPeerCertInNames` |

The `grpc`, `ws` and `httpupgrade` transports still work, but print a deprecation notice at startup.

### Routing and balancers

- A rule's `outboundTag` / `balancerTag` still work and are merged into the unified `destination` internally. Setting the two (or either of them and `destination`) to different values in the same rule is rejected.
- Outbounds and balancers share a tag namespace. Rename any duplicates before startup.
- Balancers can refer to each other, but not in a cycle; a cycle makes startup fail.
- A rule without any destination must set `ruleTag`.

See [Routing](/en/config/routing.md).

### observatory

`leastPing` and `leastLoad` share one [`observatory`](/en/config/observatory.md). File loading ignores a separate `burstObservatory`. Merge its fields as shown below.

| Field in `burstObservatory` | Rewrite into `observatory` as |
| --- | --- |
| `subjectSelector` | Merge into `subjectSelector` |
| `pingConfig.destination` | `probeURL` (or `testUrl`) |
| `pingConfig.interval` | `probeInterval` (or `interval`) |

`observatory` defaults: probe URL `https://connectivitycheck.gstatic.com/generate_204`, interval `10s`, retry interval after a failure (`failedInterval`) `2s`, and `failed` `1`. Set `"tcping": true` for TCP probing.

### Settings the loader may ignore

- Configure parallel dialing with `tcpConcurrent` and `tcpConcurrentTimeout` on the [outbound](/en/config/outbound.md).
- Put Hysteria obfuscation and QUIC parameters in `hysteriaSettings` and mKCP `header` and `seed` in `kcpSettings`. TCP fragmentation and UDP noise apply only to connections forwarded by [Freedom](/en/config/outbounds/freedom.md) itself.

The loader silently ignores unknown fields, so settings such as `finalmask`, `happyEyeballs` and `burstObservatory` **are not rejected but have no effect**; `"network": "masque"` / `"xdrive"`, on the other hand, fail with an unknown-transport error. Fix configurations generated by v2rayN / v2rayNG by hand as described in this section: the compatibility rewrite below does not apply when files are loaded with `acore run -c` / `-confdir`.

### API and protobuf

- Regenerate clients from the `.proto` files under `go-main/`. Service names use the `acore.` prefix, as in `acore.app.stats.command.StatsService`.
- Regenerate `.pb` files from the source configuration with `acore convert pb`.

### `version.min` / `version.max`

Run `acore version` and compare its output with [`version.min` and `version.max`](/en/config/version.md). Releases since v2026.11.29 use dates. An old upper bound such as `25.12.8` can prevent startup.

<span id="xray-26-configuration-compatibility"></span>

## Client-generated JSON {:#client-json}

When the environment variable `ACORE_XRAY26_COMPAT=1` (or `true`) is set, Acore's JSON loader rewrites the configuration before decoding it: whatever can be expressed is converted to the Acore form, items that are dropped or merged produce a warning, and anything that cannot be expressed is an error. The rewrite only touches the `streamSettings` of each outbound in `outbounds`, plus the top-level `burstObservatory` / `observatory`; inbounds are not rewritten. When the variable is not set, the configuration is loaded as is. YAML / TOML / protobuf configurations are not rewritten.

::: warning No effect when files are loaded from the command line
In the current code, the rewrite only happens at entry points that hand the JSON to `core.LoadConfig("json", …)` as a byte stream: programs that embed Acore as a Go library and call `core.StartInstance("json", …)`, the mobile binding `go-main/mobile` (since v2026.11.21-mux.1), and the step that builds outbounds after each refresh of a runtime-mode subscription. `acore run -c <file>`, `-c stdin:` and `-confdir` go through the file-merging path in `infra/conf/serial` and are **not rewritten**; the same goes for `-test`, `-dump` and reloads triggered through Metrics. This may be a bug in the code and has been reported separately. For the full list of entry points, see [Environment Variables](/en/config/features/env.md#client-json). When you run such a configuration from the command line, change it by hand according to the table below.
:::

| Input | Result |
| --- | --- |
| `sockopt.happyEyeballs` | Removed, with a warning |
| `"network": "masque"` / `"xdrive"` | Error |
| `finalmask.quicParams` (`hysteria` transport only) | Written into `hysteriaSettings`: `congestion`, `brutalUp` → `up`, `brutalDown` → `down`, `udpHop.ports` / `udpHop.interval` → `udphop.port` / `udphop.interval`; fields with the same name, such as the receive windows and the idle timeout, are copied as is; other keys are ignored with a warning; an error when used with any other transport |
| `salamander` in `finalmask.udp` (`hysteria` only) | `hysteriaSettings.obfs = "salamander"` and `obfsPassword` |
| `mkcp-legacy` in `finalmask.udp` (`kcp` only) | `kcpSettings.header` (`wechat` becomes `wechat-video`, `value` becomes `domain`) or `kcpSettings.seed` |
| `noise` in `finalmask.udp` | Freedom `noises` |
| `fragment` in `finalmask.tcp` | Freedom `fragment` (`packets`, `length`, `maxSplit`; `delay` → `interval`) |
| Any other `finalmask` type | Error |
| `quicParams`, `salamander` or `mkcp-legacy` when the transport is written as an alias (`hysteria2`, `hy2`, `mkcp`) | Error: the adapter compares the literal `network` value and only recognizes `hysteria` and `kcp` |
| `burstObservatory` | Merged into `observatory` (see above), with a warning |
| `observatory.enableConcurrency` | Removed |

In Acore, `fragment` and `noise` belong to the Freedom outbound, so the adapter appends a Freedom outbound (tagged `acore-fragment`, then `acore-fragment-2` and so on when the settings differ) and points the original outbound's `sockopt.dialerProxy` at it. If the original outbound already sets `dialerProxy`, this step is skipped with a warning.

**In the current code, fragmentation and noise do not take effect after this rewrite**: when `dialerProxy` points at a Freedom outbound, Acore only takes that outbound's `sockopt`, `sendThrough`, `targetStrategy`, `domainStrategy` and `redirect` and then dials directly, without running Freedom's forwarding path, so `fragment` / `noises` are not applied (`prepareFreedomDialerProxy` in `transport/internet/dialer.go`). The rewritten configuration loads and dials normally; it just has no fragmentation or noise.

The implementation is in `go-main/main/json/xray26.go` and `go-main/infra/conf/xray26/adapt.go` in the repository.
