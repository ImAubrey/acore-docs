---
layout: home

hero:
  name: Acore
  text: Сетевое прокси-ядро
  tagline: Направляйте трафик по приложениям и доменам, задавайте лимиты и проверяйте, куда уходит каждое соединение.
  image:
    src: /logo.svg
    alt: Acore
  actions:
    - theme: brand
      text: Первые шаги
      link: /ru/document/
    - theme: alt
      text: Руководство по конфигурации
      link: /ru/config/
    - theme: alt
      text: Перенос конфигурации
      link: /ru/about/migrate.md

features:
  - title: Подключение клиентов
    details: Принимайте трафик через SOCKS, HTTP или TUN. Для соединения с сервером доступны VLESS, VMess, Trojan и Shadowsocks.
    link: /ru/config/inbounds/
    linkText: Входящие подключения
  - title: Несколько сетевых путей
    details: AXPath распределяет данные одного соединения между параллельными потоками TCP. Включите AXPath на обеих сторонах.
    link: /ru/config/transports/axpath.md
    linkText: Настройка AXPath
  - title: Выбор маршрута
    details: Задайте правила по домену, IP источника или процессу. Укажите исходящее подключение или доверьте выбор балансировщику.
    link: /ru/config/routing.md
    linkText: Правила маршрутизации
  - title: Лимиты подключений и скорости
    details: Задайте ограничения для адресов и пользователей. Проверьте, какой трафик вызвал срабатывание правила.
    link: /ru/config/firewall.md
    linkText: Межсетевой экран
  - title: Диагностика соединений
    details: В Metrics видно, какое правило сработало и какой маршрут выбран. Журнал и история доступа помогут найти причину сбоя.
    link: /ru/config/metrics.md
    linkText: Работа с Metrics
  - title: Настройка Acore
    details: Используйте JSON, JSONC, YAML или TOML. Разнесите настройки по файлам и проверьте их вместе перед запуском.
    link: /ru/config/
    linkText: Файлы конфигурации
---

## Что такое Acore

Acore передаёт трафик между клиентами и сервисами. Входящий обработчик принимает соединение, маршрутизатор выбирает выход, а межсетевой экран проверяет доступ. Начните с раздела [Настройка и запуск](/ru/document/config.md), затем добавьте правила и ограничения.

## С чего начать

- Установка: [Загрузка и установка](/ru/document/install.md) из архива поставщика `Acore-<платформа>.zip`
- Конфигурация: [Конфигурационный файл](/ru/config/), [Переменные среды](/ru/config/features/env.md)
- [Перенос конфигурации](/ru/about/migrate.md)
- Руководство для новичков: [Простые разговоры о сложном](/ru/document/level-0/)
- Разработка и сборка: [Руководство по разработке](/ru/development/)
- Релизы: [Выпуски](/ru/about/news.md)
- Отзывы о документации: [GitHub Issues](https://github.com/ImAubrey/acore-docs/issues)

[Лицензии и благодарности](/ru/about/acore.md#credits)
