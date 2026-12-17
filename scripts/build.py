#!/usr/bin/env python3
"""Sync skills into the OpenCode plugins and build the download zips.

  python3 scripts/build.py            # sync + build dist/
  python3 scripts/build.py --check    # fail if plugin skill copies are out of date
  python3 scripts/build.py --site DIR # also assemble the GitHub Pages site into DIR
"""
import filecmp, shutil, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLUGIN_SKILLS = {  # plugin -> skills it bundles
    "security-review": ["secure-by-design-review"],
    "safety-nudge": ["memory-safety-nudge"],
}

def same(a: Path, b: Path) -> bool:
    cmp = filecmp.dircmp(a, b)
    if cmp.left_only or cmp.right_only or cmp.diff_files:
        return False
    return all(same(a / d, b / d) for d in cmp.common_dirs)

def sync(check: bool) -> bool:
    ok = True
    for plugin, skills in PLUGIN_SKILLS.items():
        for skill in skills:
            src = ROOT / "skills" / skill
            dst = ROOT / "plugins/opencode" / plugin / "skills" / skill
            if dst.exists() and same(src, dst):
                continue
            ok = False
            if not check:
                shutil.rmtree(dst, ignore_errors=True)
                shutil.copytree(src, dst)
    return ok

def add(z: zipfile.ZipFile, base: Path, prefix: str):
    for f in sorted(base.rglob("*")):
        if f.is_file() and "node_modules" not in f.parts and ".git" not in f.parts:
            z.write(f, f"{prefix}/{f.relative_to(base)}")

def build():
    dist = ROOT / "dist"
    shutil.rmtree(dist, ignore_errors=True)
    dist.mkdir()
    with zipfile.ZipFile(dist / "cisa-sbd-skills.zip", "w", zipfile.ZIP_DEFLATED) as z:
        add(z, ROOT / "skills", "cisa-sbd-skills")
        z.write(ROOT / "docs/INSTALL-SKILLS.txt", "cisa-sbd-skills/INSTALL.txt")
    with zipfile.ZipFile(dist / "cisa-sbd-opencode-plugins.zip", "w", zipfile.ZIP_DEFLATED) as z:
        add(z, ROOT / "plugins/opencode", "cisa-sbd-opencode-plugins")
    with zipfile.ZipFile(dist / "cisa-sbd-kit-full.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for d in ("skills", "plugins", "prompt-library", "docs"):
            add(z, ROOT / d, f"cisa-sbd-kit/{d}")
        z.write(ROOT / "README.md", "cisa-sbd-kit/README.md")
    return dist

if __name__ == "__main__":
    args = sys.argv[1:]
    if "--check" in args:
        if not sync(check=True):
            sys.exit("plugin skill copies are out of date; run: python3 scripts/build.py")
        print("ok")
        sys.exit(0)
    sync(check=False)
    dist = build()
    if "--site" in args:
        site = Path(args[args.index("--site") + 1])
        shutil.rmtree(site, ignore_errors=True)
        shutil.copytree(ROOT / "docs", site, ignore=shutil.ignore_patterns("INSTALL-SKILLS.txt"))
        for z in dist.glob("*.zip"):
            shutil.copy(z, site / z.name)
        (site / ".nojekyll").touch()
    print("built", *[p.name for p in dist.glob("*.zip")])
