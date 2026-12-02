#!/usr/bin/env python3
"""
Safety checks for the Bidak Group site. Run from the site folder:

    python3 _notes/check_site.py

It checks the things that must never silently break:
  1. Every local link and image points at a file that exists.
  2. The contact forms still post to the right place with the right fields.
  3. The six testimonials are still word for word (see testimonials-reference.txt).
  4. No em dashes, en dashes or "genuinely" in the visible words.
  5. The menu bar and footer are the same on every page.
  6. Every page has a title, a description and exactly one main heading.
  7. Text never depends on JavaScript to become visible.

Exit code 0 means everything passed.
"""
import glob
import html
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

PAGES = sorted(glob.glob("*.html"))
failures = []
notes = []


def fail(msg):
    failures.append(msg)


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def visible_text(src):
    """Words a visitor can read: tags, scripts and styles removed."""
    src = re.sub(r"<!--[\s\S]*?-->", " ", src)
    src = re.sub(r"<(script|style)[\s\S]*?</\1>", " ", src, flags=re.I)
    src = re.sub(r"<[^>]+>", " ", src)
    return normalize(html.unescape(src))


def normalize(text):
    """Collapse whitespace and treat the non-breaking hyphen as a plain hyphen."""
    text = text.replace("‑", "-").replace(" ", " ")
    return re.sub(r"\s+", " ", text).strip()


# 1. Local links and images ---------------------------------------------------
for page in PAGES:
    src = read(page)
    ids = set(re.findall(r'\bid="([^"]+)"', src))
    for attr, target in re.findall(r'\b(href|src)="([^"]*)"', src):
        if re.match(r"^(https?:|mailto:|tel:|data:)", target):
            continue
        if target.startswith("#"):
            if len(target) > 1 and target[1:] not in ids:
                fail(f"{page}: link to missing section {target}")
            continue
        path, _, anchor = target.partition("#")
        path = path.split("?")[0]
        if not os.path.exists(path):
            fail(f"{page}: {attr} points at missing file {target}")
        elif anchor and path.endswith(".html"):
            if anchor not in set(re.findall(r'\bid="([^"]+)"', read(path))):
                fail(f"{page}: link to missing section {target}")
    for target in re.findall(r"url\(['\"]?([^'\")]+)['\"]?\)", src):
        if not re.match(r"^(https?:|data:)", target) and not os.path.exists(target):
            fail(f"{page}: background image missing {target}")

css = read("styles.css") if os.path.exists("styles.css") else ""
for target in re.findall(r"url\(['\"]?([^'\")]+)['\"]?\)", css):
    if not re.match(r"^(https?:|data:)", target) and not os.path.exists(target):
        fail(f"styles.css: missing file {target}")

# 2. Forms --------------------------------------------------------------------
FORM_ACTION = "https://formsubmit.co/Michael@Bidakgroup.com"
HIDDEN = {
    "_subject": "New inquiry from michaelbidak.com",
    "_captcha": "false",
    "_template": "table",
    "_next": "https://michaelbidak.github.io/thanks.html",
}
FIELDS = ["First Name", "Last Name", "email", "phone", "message"]
forms_seen = 0
for page in PAGES:
    for form in re.findall(r"<form[\s\S]*?</form>", read(page)):
        forms_seen += 1
        tag = re.match(r"<form[^>]*>", form).group(0)
        if f'action="{FORM_ACTION}"' not in tag:
            fail(f"{page}: form action changed")
        if 'method="POST"' not in tag:
            fail(f"{page}: form method is not POST")
        for name, value in HIDDEN.items():
            if not re.search(
                rf'<input[^>]*name="{re.escape(name)}"[^>]*value="{re.escape(value)}"', form
            ):
                fail(f"{page}: hidden field {name} missing or changed")
        if 'name="_honey"' not in form:
            fail(f"{page}: spam trap field _honey missing")
        for name in FIELDS:
            if f'name="{name}"' not in form:
                fail(f"{page}: form field '{name}' missing")
if forms_seen < 2:
    fail(f"expected 2 forms (getstarted, process), found {forms_seen}")

# 3. Testimonials word for word ------------------------------------------------
ref_path = os.path.join("_notes", "testimonials-reference.txt")
if os.path.exists(ref_path) and os.path.exists("testimonials.html"):
    page_text = visible_text(read("testimonials.html"))
    blocks = [b for b in read(ref_path).split("\n=====\n") if b.strip()]
    for block in blocks:
        for para in [p for p in block.split("\n") if p.strip()]:
            if normalize(para) not in page_text:
                fail(f"testimonials.html: wording changed near '{normalize(para)[:60]}...'")
    notes.append(f"{len(blocks)} testimonials checked word for word")
else:
    fail("testimonials reference or page missing")

# 4. Copy lint ----------------------------------------------------------------
ref_text = normalize(read(ref_path)) if os.path.exists(ref_path) else ""
for page in PAGES:
    src = read(page)
    text = visible_text(src)
    head = " ".join(re.findall(r'<title>([^<]*)</title>|content="([^"]*)"', src)[0:0])
    for mark, name in (("—", "em dash"), ("–", "en dash")):
        for m in re.finditer(mark, text):
            around = text[max(0, m.start() - 40): m.end() + 40]
            if normalize(around) in ref_text:
                continue  # inside a verbatim testimonial
            fail(f"{page}: {name} in visible text: '...{around}...'")
    if re.search(r"\bgenuinely\b", text, flags=re.I):
        fail(f"{page}: the word 'genuinely' appears")
    for meta in re.findall(r'<meta[^>]*content="([^"]*)"', src) + re.findall(r"<title>([^<]*)</title>", src):
        if "—" in html.unescape(meta) or "–" in html.unescape(meta):
            fail(f"{page}: dash in title or description")

# 5. Same menu bar and footer everywhere -----------------------------------------
def chrome(src, tag, cls):
    m = re.search(rf'<{tag} class="{cls}"[\s\S]*?</{tag}>', src)
    if not m:
        return None
    block = re.sub(r'\s+aria-current="page"', "", m.group(0))
    return re.sub(r"\s+", " ", block)

if "index.html" in PAGES:
    base = read("index.html")
    base_header = chrome(base, "header", "site-header")
    base_footer = chrome(base, "footer", "site-footer")
    for page in PAGES:
        src = read(page)
        if chrome(src, "header", "site-header") != base_header:
            fail(f"{page}: menu bar differs from the home page")
        if chrome(src, "footer", "site-footer") != base_footer:
            fail(f"{page}: footer differs from the home page")

# 6. Page basics --------------------------------------------------------------
for page in PAGES:
    src = read(page)
    if len(re.findall(r"<title>[^<]+</title>", src)) != 1:
        fail(f"{page}: needs exactly one title")
    if not re.search(r'<meta name="description" content="[^"]{40,}"', src):
        fail(f"{page}: needs a description of at least 40 characters")
    h1s = len(re.findall(r"<h1[\s>]", src))
    if h1s != 1:
        fail(f"{page}: has {h1s} main headings, needs exactly 1")
    for img in re.findall(r"<img[^>]*>", src):
        if "alt=" not in img:
            fail(f"{page}: image without a text description: {img[:70]}")

# 7. Nothing hidden without JavaScript -------------------------------------------
for m in re.finditer(r"([^{}]+)\{[^}]*opacity:\s*0[;\s}]", css):
    selector = m.group(1).strip().split("\n")[-1]
    if ".reveal" in selector and ".js" not in selector:
        fail(f"styles.css: '{selector}' hides content even when JavaScript is off")

# Report ----------------------------------------------------------------------
print(f"Checked {len(PAGES)} pages, {forms_seen} forms.")
for n in notes:
    print("  " + n)
if failures:
    print(f"\n{len(failures)} problem(s):")
    for f in failures:
        print("  - " + f)
    sys.exit(1)
print("All checks passed.")
