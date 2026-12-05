# One-off check (do not commit): every Market text key must exist in BOTH language files.
import glob, json, re

en = json.load(open("public/lang/en.json", encoding="utf-8"))
bn = json.load(open("public/lang/bn.json", encoding="utf-8"))

# 1) keys written directly in the code, like t('mw.cap.title') or data-i18n="nav.market"
used = set()
for path in glob.glob("public/market/*.html") + ["public/js/market.js"]:
    text = open(path, encoding="utf-8").read()
    used |= set(re.findall(r"""\bt\(\s*['"]([\w.]+)['"](?!\s*\+)""", text))
    used |= set(re.findall(r"""data-i18n(?:-ph)?=["']([\w.]+)""", text))
used = {k for k in used if k.startswith(("mw.", "nav.", "auth.", "sync.")) and not k.endswith(".")}

# 2) keys the code builds from pieces, like t('mw.goal.' + g)
used |= {"mw.goal." + g for g in ["new", "offer", "eid", "boishakh", "general"]}
for kind in ["product", "review", "behind", "offer", "rest"]:
    used |= {"mw.type." + kind, "mw.tip." + kind}
for step in ["guide", "captions", "listing", "planner"]:
    used.add("mw.step." + step)
options = {"budget": ["free", "low", "medium"], "buyers": ["families", "youth", "workers", "neighbours"],
           "product": ["food", "clothing", "craft", "other"], "channel": ["facebook", "bazaar", "both"]}
for q, values in options.items():
    used.add("mw.g.q." + q)
    used |= {f"mw.g.o.{q}.{v}" for v in values}
used |= {f"mw.g.h{i}" for i in range(1, 6)}
used |= {"mw.g.s1." + c for c in options["channel"]} | {"mw.g.s3." + c for c in options["channel"]}
used |= {"mw.g.s2." + b for b in options["budget"]} | {"mw.g.s4." + b for b in options["buyers"]}
used |= {"mw.g.s5." + p for p in options["product"]}

bad = False
for name, words in (("en.json", en), ("bn.json", bn)):
    missing = sorted(k for k in used if k not in words)
    empty = sorted(k for k in used if k in words and not str(words[k]).strip())
    if missing or empty:
        bad = True
        print(name, "MISSING:", missing, "EMPTY:", empty)
print("keys in en but not bn:", sorted(set(en) - set(bn)))
print("keys in bn but not en:", sorted(set(bn) - set(en)))
print("checked", len(used), "keys.", "PROBLEMS FOUND" if bad else "ALL OK")