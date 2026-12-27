# Rule chains and tags

## `ruleTag` {:#ruletag}

**Type** string

Optional. Names this rule, and can be depended on by `requireRuleTag` in a rule chain.

If set, hitting a rule with a destination logs `Hit route rule: [ruleTag] ...` at the Info level, which helps debug exactly which rule routing hit; connection management also shows the matched `ruleTag`.

Rule-tag syntax:

- A `ruleTag` starting with `+` **marks** the routing chain after it matches, after which only rules containing `requireRuleTag` are processed; the name without `+` is used when recording and referencing it;
- A `ruleTag` must not start with `!` (`!` is used for the exclusion semantics of `requireRuleTag`); otherwise the configuration fails to load.
- In the startup configuration, several rules may share the same `ruleTag` (they share one mark). However, when adding or replacing rules through the API (`acore api adrules`), or hot-reloading routing through `/core/hotreload` of [metrics](/en/config/metrics.md), a `ruleTag` must not duplicate an existing rule or another rule in the same batch; duplicates are rejected. Keep `ruleTag`s unique in configurations that will be hot-reloaded. `acore api rmrules <ruleTag>` removes rules by `ruleTag`.

## `requireRuleTag` {:#requireruletag}

**Type** \[string\]

Depends on `ruleTag`s hit by earlier rules, with exclusion semantics:

- `["tagA"]`: tagA must have been hit
- `["tagA", "tagB"]`: either one being hit is enough
- `["!tagB"]`: tagB must not have been hit
- Mixed: `["tagA", "!tagB"]`

## Rule chain example {:#example}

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

Notes:

- Rules without `destination` only mark a `ruleTag`;
- After a `+ruleTag` rule matches, only rules with `requireRuleTag` continue to be evaluated;
- `requireRuleTag` supports negated `!tag` conditions.

---

[Rule field index](./#fields)
