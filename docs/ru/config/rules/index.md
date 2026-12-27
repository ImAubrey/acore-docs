# Структура и порядок правил

`routing.rules` — упорядоченный массив. Каждое правило проверяет условия, а затем выбирает цель или присваивает метку.

## Простой пример

Правило направляет соединения TCP на порт 443 домена `example.com` и его поддоменов через `direct`. Подставьте тег существующего выхода. Должны выполняться все три условия.

```json
{
  "domain": ["domain:example.com"],
  "network": "tcp",
  "port": 443,
  "destination": "direct"
}
```

## Справочник правил {:#fields}

| Тема | Поля и примеры |
| --- | --- |
| [Домены и IP-адреса](./address.md) | [`domain`](./address.md#domain) · [`ip`](./address.md#ip) |
| [Порты и сети](./network.md) | [`port`](./network.md#port) · [`sourcePort`](./network.md#sourceport) · [`localPort`](./network.md#localport) · [`network`](./network.md#network) · [`tcp-first-length`](./network.md#tcp-first-length) · [`ttl`](./network.md#ttl) |
| [Источники, пользователи и процессы](./source.md) | [`sourceIP`](./source.md#sourceip) · [`localIP`](./source.md#localip) · [`user`](./source.md#user) · [`vlessRoute`](./source.md#vlessroute) · [`inboundTag`](./source.md#inboundtag) · [`process`](./source.md#process) |
| [Протоколы и признаки трафика](./protocol.md) | [`protocol`](./protocol.md#protocol) · [`alpn`](./protocol.md#alpn) · [`attrs`](./protocol.md#attrs) |
| [Цель и исходный IP](./destination.md) | [`destination`](./destination.md#destination) · [`reLookup`](./destination.md#relookup) · [`tcpConcurrent`](./destination.md#tcpconcurrent) |
| [Цепочки правил и метки](./chain.md) | [`ruleTag`](./chain.md#ruletag) · [`requireRuleTag`](./chain.md#requireruletag) |

## Порядок проверки {:#order}

Массив, каждый элемент которого является правилом.

Для каждого соединения маршрутизация проверяет правила сверху вниз. Как только встречается первое сработавшее правило **с целью**, соединение передаётся указанному в нём `destination` (это может быть исходящее подключение или балансировщик нагрузки).

Правило может быть и **без цели**: тогда оно только записывает `ruleTag` (метку правила) для последующих правил с `requireRuleTag`, образуя цепочку.

Порядок проверки:

1. Сначала проверяются динамические правила маршрутизации, активированные триггерами firewall ([`dynamicRule` триггера `firewall`](/ru/config/firewall.md#connectiontrigger)), в порядке активации;
2. Затем статические правила в порядке конфигурации. Семейства [динамических правил (dynamicRules)](/ru/config/dynamicrules.md) с `target: "routing"` вставляются между статическими правилами на место своей `position` (по умолчанию перед всеми статическими правилами); когда проверка доходит до семейства, оно выполняется, если у текущего соединения есть подходящий экземпляр, и пропускается в противном случае. Фактический порядок показывает `ruleOrder` в `GET /rules` Metrics.

Ядро строит индекс кандидатов по `inboundTag` и `network`, чтобы снизить затраты на большие наборы правил; индекс не меняет указанный порядок и не кэширует результат выбора маршрута.

::: tip
Если ни одно правило не сработало, трафик отправляется через исходящее подключение по умолчанию (первое в `outbounds`).

Если указанный правилом тег исходящего подключения не существует, соединение сразу закрывается и не переходит на исходящее подключение по умолчанию (например, пока portal обратного прокси ещё не готов).
:::

## RuleObject

Ниже перечислены доступные поля. Для рабочего правила выберите только нужные условия.

```json
{
  "domain": ["baidu.com", "qq.com", "geosite:cn"],
  "ip": ["0.0.0.0/8", "10.0.0.0/8", "fc00::/7", "fe80::/10", "geoip:cn"],
  "port": "53,443,1000-2000",
  "sourcePort": "53,443,1000-2000",
  "localPort": "53,443,1000-2000",
  "network": "tcp",
  "ttl": "1-64",
  "sourceIP": ["10.0.0.1"],
  "localIP": ["192.168.0.25"],
  "user": ["customer:alice"],
  "vlessRoute": "53,443,1000-2000",
  "inboundTag": ["tag-vmess"],
  "protocol": ["http", "tls", "quic", "bittorrent"],
  "alpn": ["h2"],
  "attrs": { ":method": "GET" },
  "process": ["curl"],
  "destination": "direct",
  "ruleTag": "+rule name",
  "requireRuleTag": ["mark-a", "!blocked"],
  "reLookup": false,
  "tcpConcurrent": false
}
```

::: danger
Если указано несколько атрибутов, они должны выполняться **одновременно**, чтобы текущее правило сработало.
:::

Правило должно содержать хотя бы одно условие сопоставления (`requireRuleTag` тоже считается; исключение — правила с массивом быстрых целей `vlessRoute`). Правило, в котором есть только `destination` / `ruleTag` / `reLookup` без условий, приводит к ошибке загрузки конфигурации. Для правила «на всё остальное» используйте условие, заведомо подходящее для любого трафика, например `"network": "tcp,udp"`.

Поле `"type": "field"` в старых конфигурациях игнорируется. Его можно опустить.
