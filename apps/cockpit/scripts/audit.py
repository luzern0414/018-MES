"""
页面审计：对每个路由截图，并按成品硬性规定检查真实渲染出来的页面。
  py -X utf8 scripts/audit.py --port 5201 --routes production/tasks,production/reports --out <截图目录> [--size 1440x900] [--also 1200x800,760x900]
路由不写开头的斜杠（Git Bash 会把开头的斜杠改写成路径）。要先有开发服务器：npx vite --port 5201。
检查项：可见英文（整机编号、虚拟工号这类“字母加数字”的代码除外）、小于 12 像素的文字、标题标点与换行、无名称的控件、
页面横向溢出、控制台错误与告警。退出码 0 表示全部干净。
"""
import argparse
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

JS = r"""
() => {
  const out = { latin: [], small: [], titles: [], noName: [], overflow: false, fonts: {} };
  const code = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*$/;
  const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('.sr-only'); };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode; const t = n.textContent.trim(); if (!t) continue;
    const el = n.parentElement; if (!el || !visible(el) || el.closest('script,style')) continue;
    const cs = getComputedStyle(el); const fs = parseFloat(cs.fontSize);
    for (const tok of t.match(/[A-Za-z][A-Za-z0-9\-]*/g) || []) { if (!(code.test(tok) && /\d/.test(tok))) out.latin.push(tok + ' ← ' + t.slice(0, 24)); }
    if (fs < 12) out.small.push(fs + 'px ' + t.slice(0, 20));
    const f = cs.fontFamily.split(',')[0]; out.fonts[f] = (out.fonts[f] || 0) + 1;
  }
  document.querySelectorAll('svg text').forEach((el) => { const t = el.textContent.trim(); if (!t) return; const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 12) out.small.push('svg ' + fs + 'px ' + t.slice(0, 20)); for (const tok of t.match(/[A-Za-z][A-Za-z0-9\-]*/g) || []) { if (!(code.test(tok) && /\d/.test(tok))) out.latin.push('svg:' + tok); } });
  document.querySelectorAll('[aria-label],[title],[placeholder]').forEach((el) => { for (const a of ['aria-label', 'title', 'placeholder']) { const v = el.getAttribute(a); if (v) for (const tok of v.match(/[A-Za-z][A-Za-z0-9\-]*/g) || []) { if (!(code.test(tok) && /\d/.test(tok))) out.latin.push(a + ':' + tok); } } });
  document.querySelectorAll('h1,h2,h3,.module__title').forEach((el) => {
    if (!visible(el)) return;
    const r = el.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
    out.titles.push({ t: el.textContent.trim().slice(0, 30), punct: /[，,、？?：:；;。.！!\/｜|]/.test(el.textContent), lines: Math.round(r.height / lh) });
  });
  document.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=tab]').forEach((el) => {
    if (!visible(el)) return;
    const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.getAttribute('placeholder') || '').trim();
    if (!name && !(el.closest('label') && el.closest('label').textContent.trim())) out.noName.push(el.outerHTML.slice(0, 90));
  });
  out.overflow = document.documentElement.scrollWidth > innerWidth + 1;
  return out;
}
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, required=True)
    ap.add_argument("--routes", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--also", default="")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    sizes = [a.size] + [s for s in a.also.split(",") if s]
    bad = 0
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        for size in sizes:
            w, h = (int(x) for x in size.split("x"))
            for route in [r for r in a.routes.split(",") if r]:
                pg = b.new_page(viewport={"width": w, "height": h})
                logs = []
                pg.on("console", lambda m: logs.append(f"[{m.type}] {m.text[:160]}") if m.type in ("error", "warning") and "vite" not in m.text.lower() else None)
                pg.on("pageerror", lambda e: logs.append(f"[pageerror] {str(e)[:160]}"))
                pg.goto(f"http://127.0.0.1:{a.port}/#/{route}", wait_until="load", timeout=90000)
                pg.wait_for_timeout(2500)
                name = re.sub(r"[^\w\-]+", "_", route) + f"-{size}.png"
                pg.screenshot(path=str(out / name))
                r = pg.evaluate(JS)
                r["console"] = logs[:5]
                issues = {k: v for k, v in r.items() if k in ("latin", "small", "noName", "console") and v}
                issues.update({"title_problems": [t for t in r["titles"] if t["punct"] or t["lines"] > 1]})
                if r["overflow"]:
                    issues["overflow"] = True
                issues = {k: v for k, v in issues.items() if v}
                print(("OK   " if not issues else "FIX  ") + f"{size} {route}  fonts={list(r['fonts'])[:2]}")
                if issues:
                    bad += 1
                    print("     " + json.dumps(issues, ensure_ascii=False)[:900])
                pg.close()
        b.close()
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
