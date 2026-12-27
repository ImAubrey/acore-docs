# 规则链与标记

## `ruleTag` {:#ruletag}

**类型** string

可选，用于标识这条规则的名字，并可在规则链中被 `requireRuleTag` 依赖。

如果设置，则命中带目标的规则时会在 Info 等级输出 `Hit route rule: [ruleTag] ...`，用于调试路由具体命中了哪条规则；连接管理中也会显示命中的 `ruleTag`。

规则标记语法：

- `ruleTag` 以 `+` 开头时，会在匹配后**标记**路由链，后续仅处理包含 `requireRuleTag` 的规则；记录和引用时使用去掉 `+` 的名字；
- `ruleTag` 不允许以 `!` 开头（`!` 用于 `requireRuleTag` 的排除语义），否则配置加载失败。
- 启动配置中多条规则可以使用同一个 `ruleTag`（它们共享同一个标记）；但通过 API（`acore api adrules`）添加或替换规则，以及经 [metrics](/config/metrics.md) 的 `/core/hotreload` 热重载路由时，`ruleTag` 不能与已有或同批规则重复，重复会被拒绝。需要热重载的配置请保持 `ruleTag` 唯一。`acore api rmrules <ruleTag>` 按 `ruleTag` 删除规则。

## `requireRuleTag` {:#requireruletag}

**类型** \[string\]

依赖先前规则命中的 `ruleTag`，支持排除语义：

- `["tagA"]`：需要命中过 tagA
- `["tagA", "tagB"]`：任意一个命中即可
- `["!tagB"]`：要求未命中过 tagB
- 混合使用：`["tagA", "!tagB"]`

## 规则链示例 {:#example}

```json
{
  "routing": {
    "rules": [
      {
        "domain": ["geosite:google"],
        "ruleTag": "mark-google"
      },
      {
        "domain": ["geosite:openai"],
        "ruleTag": "+mark-openai"
      },
      {
        "requireRuleTag": ["mark-openai", "!blocked"],
        "destination": "direct",
        "ruleTag": "final"
      },
      {
        "requireRuleTag": ["!final"],
        "destination": "proxy"
      }
    ]
  }
}
```

说明：

- 无 `destination` 的规则仅用于标记 `ruleTag`；
- `+ruleTag` 命中后仅继续评估带 `requireRuleTag` 的规则；
- `requireRuleTag` 支持 `!tag` 反向条件。

---

[规则字段速查](./#fields)
