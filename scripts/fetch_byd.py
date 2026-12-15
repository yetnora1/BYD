"""Pull the current BYD UK lineup (prices, trims, paint colours, real photos)
from BYD's public website into public/cars and src/catalog.json.

Run again any time to refresh prices:  python scripts/fetch_byd.py
"""
import html, io, json, re, sys, datetime, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_IMG, OUT_JSON = ROOT / "public" / "cars", ROOT / "src" / "catalog.json"
SITE = "https://www.byd.com"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}


def fetch(url, binary=False):
    req = urllib.request.Request(url if url.startswith("http") else SITE + url, headers=UA)
    with urllib.request.urlopen(req, timeout=40) as r:
        data = r.read()
    return data if binary else data.decode("utf8", "replace")


def json_blocks(page):
    """BYD pages keep component data as JSON in html attributes."""
    for v in re.findall(r'="(\{&quot;[^"]*)"', page):
        try:
            yield json.loads(html.unescape(v))
        except ValueError:
            pass


def walk(o):
    if isinstance(o, dict):
        yield o
        for v in o.values():
            yield from walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from walk(v)


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def clean(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


jobs = {}  # remote path -> local path (relative to public/)


def local(model_id, remote, kind):
    tail = remote.rstrip("/").split("/")
    name = "-".join(tail[-2:]) if len(tail) > 1 else tail[-1]
    rel = f"cars/{model_id}/{kind}-{slug(name.rsplit('.', 1)[0])}.webp"
    jobs[remote] = rel
    return "/" + rel


def save(item):
    remote, rel = item
    dest = ROOT / "public" / rel
    if dest.exists():
        return
    try:
        im = Image.open(io.BytesIO(fetch(remote, True)))
        w = {"ext": 1600, "int": 1400}.get(dest.name[:3], 220)
        im.thumbnail((w, w))
        dest.parent.mkdir(parents=True, exist_ok=True)
        im.save(dest, "WEBP", quality=80 if w > 220 else 88, method=5)
    except Exception as e:  # keep going; the UI skips missing frames
        print("  ! image failed", remote, e, file=sys.stderr)


def paint_hex(c):
    """Median colour of the paint chip (or a door panel of the side photo)."""
    try:
        if c["swatch"]:
            im = Image.open(ROOT / "public" / c["swatch"].lstrip("/")).convert("RGB")
            box = (im.width * .3, im.height * .3, im.width * .7, im.height * .7)
        else:
            im = Image.open(ROOT / "public" / c["views"][-1].lstrip("/")).convert("RGB")
            box = (im.width * .42, im.height * .5, im.width * .52, im.height * .56)
        px = sorted(im.crop(tuple(map(int, box))).getdata(), key=sum)
        r, g, b = px[len(px) // 2]
        return f"#{r:02x}{g:02x}{b:02x}"
    except Exception:
        return "#8a9196"


def main():
    home = fetch("/uk")
    nav = next(b for b in json_blocks(home) if "model" in b and "firstNav" in b)["model"]
    cards = [c for c in walk(nav.get("modelList", nav)) if c.get("cardLink") and c.get("title")]
    seen, models = set(), []
    for c in cards:
        if c["cardLink"] in seen:
            continue
        seen.add(c["cardLink"])
        mid = c["cardLink"].rstrip("/").split("/")[-1]
        price = re.sub(r"[^\d]", "", (c.get("price") or {}).get("text", "")) or None
        cfg_link = next((b["link"] for b in c.get("btnList", []) if "configurator" in b.get("link", "")), None)
        print("•", c["title"], price, cfg_link)
        m = {
            "id": mid, "name": c["title"].replace("BYD ", "", 1), "tagline": clean(c.get("desc")),
            "powertrain": "hybrid" if "/hybrid-cars/" in c["cardLink"] else "electric",
            "priceFrom": int(price) if price else None, "source": SITE + c["cardLink"],
            "configurator": SITE + cfg_link if cfg_link else None,
            "trims": [], "stats": [], "story": {},
        }
        page = fetch(c["cardLink"])
        blocks = list(json_blocks(page))
        for b in blocks:  # headline figures, e.g. 91.3 kWh battery capacity
            for d in walk(b):
                if {"val", "bottom"} <= d.keys() and d.get("val") not in (None, "") and len(m["stats"]) < 4:
                    m["stats"].append({"value": str(d["val"]), "unit": d.get("suffix") or "", "label": clean(d.get("bottom")), "prefix": clean(d.get("top"))})
            tip = clean(b.get("tip")).lower()
            if tip in ("exterior", "interior", "performance") and tip not in m["story"]:
                m["story"][tip] = {"title": clean(b.get("title")), "text": clean(b.get("describe") or b.get("desc"))[:420]}
        gallery = next((b["gallery"] for b in blocks if "gallery" in b), None)
        # interior feature cards: real photo + BYD's own title and description
        m["details"] = []
        for b in blocks:
            for d in walk(b):
                img = d.get("pcImage") or d.get("imgPc")
                if img and "interior" in img and d.get("title") and img not in [x["remote"] for x in m["details"]] and len(m["details"]) < 6:
                    m["details"].append({"remote": img, "title": clean(d["title"]), "text": clean(d.get("descText") or d.get("desc") or d.get("describe"))[:300]})
        for x in m["details"]:
            x["image"] = local(mid, x.pop("remote"), "int-detail")

        cfg = None
        if cfg_link:
            api = re.search(r"/car/byd/uk/(CX\d+)\.json", html.unescape(fetch(cfg_link)))
            if api:
                try:
                    cfg = json.loads(fetch(f"https://cms-api.byd.com/car/byd/uk/{api.group(1)}.json"))
                except Exception as e:
                    print("  ! configurator data failed", e)
        if cfg:
            for t in sorted(cfg, key=lambda t: float(t.get("productPrice") or 0)):
                trim = {"name": clean((t.get("productNameAlias") or {}).get("val")) or "Standard",
                        "price": round(float(t["productPrice"])) if t.get("productPrice") else None,
                        "highlights": [clean(s).lstrip("●• ").strip() for s in t.get("salesTopic") or [] if clean(s)],
                        "colors": [], "interiors": []}
                for sku in (t.get("skuList") or {}).values():
                    col, inte = sku.get("colors") or {}, sku.get("interior") or {}
                    cname = re.sub(r"\s*\([^)]*\)\s*$", "", col.get("name") or "")  # "Polar White (SHARK)"
                    if cname and cname not in [x["name"] for x in trim["colors"]]:
                        views = [local(mid, i["imagePc"], "ext") for i in col.get("imageList", []) if i.get("imagePc")]
                        trim["colors"].append({"name": cname, "premium": round(float(col.get("price") or 0)),
                                               "swatch": local(mid, col["icon"], "sw") if col.get("icon") else None, "views": views})
                    if inte.get("name") and inte["name"] not in [x["name"] for x in trim["interiors"]]:
                        shots = [local(mid, i["imagePc"], "int") for i in inte.get("imageList", []) if i.get("imagePc")]
                        trim["interiors"].append({"name": inte["name"], "swatch": local(mid, inte["icon"], "sw") if inte.get("icon") else None, "shots": shots})
                if trim["colors"]:
                    m["trims"].append(trim)
        if not m["trims"] and gallery:  # no configurator: use the model page's colour gallery
            trim = {"name": "Standard", "price": m["priceFrom"], "highlights": [], "colors": [], "interiors": []}
            ops = gallery.get("operator", [])
            for i, col in enumerate(gallery.get("colorsData", [])):
                have = [op for op in ops if i < len(op.get("list", []))]
                views = [local(mid, op["list"][i]["imgPc"], "ext") for op in have]
                labels = [{"Front View": "Front ¾", "Side View": "Side"}.get(clean(op.get("label")), clean(op.get("label")) or "View") for op in have]
                trim["colors"].append({"name": col["label"], "premium": 0, "swatch": local(mid, col["imgPc"], "sw"), "views": views, "labels": labels})
            m["trims"].append(trim)
        if not m["priceFrom"] and m["trims"]:
            m["priceFrom"] = m["trims"][0]["price"]
        if m["trims"]:
            models.append(m)

    print(f"downloading {len(jobs)} images…")
    with ThreadPoolExecutor(12) as pool:
        list(pool.map(save, jobs.items()))
    ok = lambda p: p and (ROOT / "public" / p.lstrip("/")).exists()
    for m in models:  # drop anything BYD's server failed to deliver
        m["details"] = [d for d in m["details"] if ok(d["image"])]
        for t in m["trims"]:
            for c in t["colors"]:
                labels = c.get("labels") or ["Front ¾", "Front", "Rear", "Side"]  # configurator shot order
                pairs = [(v, l) for v, l in zip(c["views"], labels) if ok(v)]
                c["views"], c["labels"] = [p[0] for p in pairs], [p[1] for p in pairs]
                c["swatch"] = c["swatch"] if ok(c["swatch"]) else None
                c["hex"] = paint_hex(c)
            t["colors"] = [c for c in t["colors"] if c["views"]]
            for i in t["interiors"]:
                i["shots"] = [s for s in i["shots"] if ok(s)]
                i["swatch"] = i["swatch"] if ok(i["swatch"]) else None
            t["interiors"] = [i for i in t["interiors"] if i["shots"]]
    OUT_JSON.write_text(json.dumps({"market": "United Kingdom", "currency": "GBP", "priceNote": "Manufacturer on-the-road (OTR) prices from BYD UK, incl. VAT",
                                    "checked": datetime.date.today().isoformat(), "models": models}, indent=1, ensure_ascii=False), encoding="utf8")
    print(f"wrote {len(models)} models -> {OUT_JSON}")


if __name__ == "__main__":
    main()
