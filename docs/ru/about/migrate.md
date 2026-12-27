# Переход на Acore

Проверьте исполняемый файл, каталог конфигурации и переменные среды службы, затем параметры транспорта и маршрутизации. Пути ниже соответствуют ручной установке в Linux. Если служба использует `-confdir`, проверьте весь каталог с тем же параметром.

::: tip Сначала проверьте конфигурацию
Перед заменой проверьте существующую конфигурацию с помощью Acore:

```bash
acore run -test -c /usr/local/etc/acore/config.json
```

`-test` только разбирает и собирает конфигурацию, не запуская службу.
:::

## Исполняемый файл, команды и пути

| Что | Acore |
| --- | --- |
| Исполняемый файл | `acore` / `acore.exe` |
| Пакет релиза | `Acore-<платформа>.zip` и `.dgst` |
| Путь к исполняемому файлу | `/usr/local/bin/acore` |
| Конфигурация | `/usr/local/etc/acore/` |
| geodata | `/usr/local/share/acore/` |
| Журналы | `/var/log/acore/` |
| Служба systemd | `acore.service` |

- **Ручная установка**. Получите у поставщика `Acore-<платформа>.zip` и соответствующий `.dgst`, проверьте их и следуйте инструкции [Загрузка и установка](/ru/document/install.md).
- **Названия подкоманд не изменились**, меняется только имя программы на `acore`: `acore run` (команда по умолчанию), `acore version`, `acore api`, `acore convert pb`, `acore tls`, `acore uuid`, `acore x25519`, `acore wg`, `acore mldsa65`, `acore mlkem768`, `acore vlessenc`. См. [Командные аргументы](/ru/document/command.md).
- Поместите `geoip.dat` и `geosite.dat` в каталог `ACORE_LOCATION_ASSET`. По умолчанию это каталог программы. Вне Windows Acore затем проверяет `/usr/local/share/acore/`, `/usr/share/acore/` и `/opt/share/acore/` в указанном порядке.
- **Конфигурация по умолчанию**: если `-confdir` не указан, сначала проверяется, существует ли каталог, на который указывает `ACORE_LOCATION_CONFDIR`; если существует, конфигурация читается из него как из каталога конфигураций. Если файлов конфигурации всё ещё нет, Acore по очереди ищет в рабочем каталоге `config.json`, `config.jsonc`, `config.toml`, `config.yaml`, `config.yml`, затем `config.json` в `ACORE_LOCATION_CONFIG` (по умолчанию — каталог исполняемого файла); если ничего не найдено, конфигурация читается из стандартного ввода.

## Переменные среды

В файлах служб, контейнерах и скриптах запуска замените старый префикс `XRAY_` на `ACORE_`. Например, `acore.location.asset` и `ACORE_LOCATION_ASSET` равнозначны. Старый префикс игнорируется.

| Назначение | Переменная |
| --- | --- |
| Ресурсы | `ACORE_LOCATION_ASSET` |
| Расположение конфигурации | `ACORE_LOCATION_CONFIG` |
| Каталог конфигурации | `ACORE_LOCATION_CONFDIR` |
| Сертификаты | `ACORE_LOCATION_CERT` |
| Векторное чтение | `ACORE_BUF_READV` |
| Splice | `ACORE_BUF_SPLICE` |
| Заполнение VMess | `ACORE_VMESS_PADDING` |
| Сопоставление UDP | `ACORE_CONE_DISABLED` |
| Размер буфера | `ACORE_RAY_BUFFER_SIZE` |
| Браузер | `ACORE_BROWSER_DIALER` |
| Диагностика и ключ XUDP | `ACORE_XUDP_SHOW` / `ACORE_XUDP_BASEKEY` |

Полный список (включая новые переменные Acore для AXPath, ограничений на подключение к цели REALITY и др.) приведён на странице [Переменные среды](/ru/config/features/env.md).

## Совместимость конфигурации

Сначала устраните ошибки запуска, затем проверьте параметры, которые загрузчик может проигнорировать.

### Записи, вызывающие ошибку

| Запись | Что делать |
| --- | --- |
| `"network": "h2"` / `"h3"` / `"http"` | Перейдите на XHTTP (stream-one, H2/H3), см. [XHTTP](/ru/config/transports/xhttp.md) |
| `"network": "quic"` | Перейдите на XHTTP (stream-one, H3) |
| `"security": "xtls"` (старый XTLS) | Используйте `"flow": "xtls-rprx-vision"` поверх TLS или REALITY |
| Верхнеуровневый `transport` (глобальная настройка транспорта) | Перенесите настройки в `streamSettings` каждого входящего и исходящего подключения |
| `noise` у Freedom (одиночный объект) | Замените массивом `noises` |
| `flow` у Trojan | Удалите |
| `serverNameToVerify` в TLS | Замените на `verifyPeerCertInNames` |

Транспорты `grpc`, `ws` и `httpupgrade` по-прежнему работают, но при запуске выводится предупреждение об их устаревании.

### Маршрутизация и балансировщики

- Поля правил `outboundTag` / `balancerTag` по-прежнему работают и внутри сводятся к единому `destination`. Если в одном правиле эти два поля (или любое из них и `destination`) имеют разные значения, возникает ошибка.
- Исходящие подключения и балансировщики используют общее пространство тегов. Устраните совпадения до запуска.
- Балансировщики могут ссылаться друг на друга, но без циклов: цикл приводит к ошибке запуска.
- Правило без какой-либо цели обязано задавать `ruleTag`.

Подробнее: [Маршрутизация](/ru/config/routing.md).

### observatory

Для `leastPing` и `leastLoad` используется один [`observatory`](/ru/config/observatory.md). При чтении файлов отдельный `burstObservatory` игнорируется. Объедините настройки по таблице.

| Поле в `burstObservatory` | Куда перенести в `observatory` |
| --- | --- |
| `subjectSelector` | Объединить с `subjectSelector` |
| `pingConfig.destination` | `probeURL` (или `testUrl`) |
| `pingConfig.interval` | `probeInterval` (или `interval`) |

Значения `observatory` по умолчанию: адрес проверки `https://connectivitycheck.gstatic.com/generate_204`, интервал `10s`, интервал повторной проверки после сбоя (`failedInterval`) `2s`, `failed` равно `1`. Для проверки по TCP задайте `"tcping": true`.

### Параметры, которые могут игнорироваться

- Для параллельного набора задайте `tcpConcurrent` и `tcpConcurrentTimeout` в [исходящем подключении](/ru/config/outbound.md).
- Укажите обфускацию Hysteria и параметры QUIC в `hysteriaSettings`, а `header` и `seed` для mKCP в `kcpSettings`. Фрагментация TCP и шум UDP действуют только для соединений, которые передаёт сам [Freedom](/ru/config/outbounds/freedom.md).

Загрузчик молча игнорирует неизвестные поля, поэтому записи вроде `finalmask`, `happyEyeballs`, `burstObservatory` **не вызывают ошибку, но и не действуют**; `"network": "masque"` / `"xdrive"` же приводят к ошибке «неизвестный транспорт». Конфигурации, созданные v2rayN / v2rayNG, исправьте вручную по этому разделу: описанное ниже преобразование совместимости не действует при загрузке файлов через `acore run -c` / `-confdir`.

### API и protobuf

- Создайте клиент заново по файлам `.proto` из `go-main/`. Имена служб начинаются с `acore.`, например `acore.app.stats.command.StatsService`.
- Заново создайте файлы `.pb` из исходной конфигурации командой `acore convert pb`.

### `version.min` / `version.max`

Сравните вывод `acore version` с [`version.min` и `version.max`](/ru/config/version.md). С версии v2026.11.29 используется дата выпуска. Старое ограничение сверху, например `25.12.8`, может помешать запуску.

<span id="совместимость-с-конфигурациями-xray-26"></span>

## JSON из клиентских приложений {:#client-json}

Если задать переменную среды `ACORE_XRAY26_COMPAT=1` (или `true`), загрузчик JSON в Acore перед декодированием выполняет преобразование: то, что можно выразить, заменяется записью Acore; для отброшенных или объединённых элементов выводится предупреждение; то, что выразить нельзя, сразу приводит к ошибке. Преобразование затрагивает только `streamSettings` исходящих подключений в `outbounds`, а также верхнеуровневые `burstObservatory` / `observatory`; входящие подключения не преобразуются. Без этой переменной конфигурация загружается как есть. Конфигурации YAML / TOML / protobuf не преобразуются.

::: warning Не действует при загрузке файлов из командной строки
В текущем коде преобразование выполняется только на входах, где JSON передаётся в `core.LoadConfig("json", …)` потоком байтов: во встраивающих программах, вызывающих `core.StartInstance("json", …)` как библиотеку Go, в мобильной привязке `go-main/mobile` (начиная с v2026.11.21-mux.1) и на шаге сборки исходящих подключений после обновления подписок во время работы. `acore run -c <файл>`, `-c stdin:` и `-confdir` проходят через процесс слияния файлов `infra/conf/serial` и **не преобразуются**; то же относится к `-test`, `-dump` и перезагрузке, вызванной через Metrics. Возможно, это дефект кода; о нём сообщено отдельно. Полный список входов см. на странице [Переменные среды](/ru/config/features/env.md#client-json). При запуске таких конфигураций из командной строки исправьте их вручную по таблице ниже.
:::

| Исходная запись | Результат |
| --- | --- |
| `sockopt.happyEyeballs` | Удаляется, с предупреждением |
| `"network": "masque"` / `"xdrive"` | Ошибка |
| `finalmask.quicParams` (только для транспорта `hysteria`) | Записывается в `hysteriaSettings`: `congestion`, `brutalUp` → `up`, `brutalDown` → `down`, `udpHop.ports` / `udpHop.interval` → `udphop.port` / `udphop.interval`; окно приёма, тайм-аут простоя и другие одноимённые поля копируются как есть; прочие ключи игнорируются с предупреждением; при использовании с другими транспортами — ошибка |
| `salamander` в `finalmask.udp` (только `hysteria`) | `hysteriaSettings.obfs = "salamander"` и `obfsPassword` |
| `mkcp-legacy` в `finalmask.udp` (только `kcp`) | `kcpSettings.header` (`wechat` заменяется на `wechat-video`, `value` становится `domain`) или `kcpSettings.seed` |
| `noise` в `finalmask.udp` | `noises` у Freedom |
| `fragment` в `finalmask.tcp` | `fragment` у Freedom (`packets`, `length`, `maxSplit`, `delay` → `interval`) |
| Другие типы `finalmask` | Ошибка |
| `quicParams`, `salamander`, `mkcp-legacy`, когда транспорт записан псевдонимом (`hysteria2`, `hy2`, `mkcp`) | Ошибка: адаптер сравнивает исходный текст `network` и распознаёт только `hysteria` и `kcp` |
| `burstObservatory` | Объединяется с `observatory` (см. выше), с предупреждением |
| `observatory.enableConcurrency` | Удаляется |

В Acore `fragment` и `noise` относятся к исходящему подключению Freedom, поэтому адаптер добавляет исходящее подключение Freedom (тег `acore-fragment`, при различающихся настройках — по очереди `acore-fragment-2` и т. д.) и направляет на него `sockopt.dialerProxy` исходного исходящего подключения. Если у исходного подключения `dialerProxy` уже задан, этот шаг пропускается с предупреждением.

**В текущем коде после такого преобразования фрагментация и шум не действуют**: когда `dialerProxy` указывает на исходящее подключение Freedom, Acore берёт у него только `sockopt`, `sendThrough`, `targetStrategy`, `domainStrategy` и `redirect`, после чего подключается напрямую, не выполняя процесс пересылки Freedom, поэтому `fragment` / `noises` не применяются (`prepareFreedomDialerProxy` в `transport/internet/dialer.go`). Преобразованная конфигурация загружается и подключается как обычно, только без фрагментации и шума.

Реализация — в файлах репозитория `go-main/main/json/xray26.go` и `go-main/infra/conf/xray26/adapt.go`.
