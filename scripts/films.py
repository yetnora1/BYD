"""Films for the showroom (needs ffmpeg on PATH).

Real BYD footage only: each model's own clips from BYD's UK and EU model pages (plus the Seal's film
from BYD Kenya), kept unedited apart from compression for the web. BYD's source files carry no
watermark; nothing is removed or altered.

Run after scripts/fetch_byd.py:  python scripts/films.py
Writes public/films/<model>/... and src/films.json
"""
import html, json, re, subprocess, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT, SITE = ROOT / "public" / "films", "https://www.byd.com"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
ALIASES = {"seal-u-dm-i": ["sealu-dm-i", "seal-u-dm-i"], "dolphin-g-dm-i": ["dolphin-g"], "shark": ["shark", "shark-eu"], "seal": ["seal", "seal-rhd"]}  # BYD folder names
EU = {"dolphin-surf": "electric-cars/dolphin-surf", "dolphin-g-dm-i": "hybrid-cars/dolphin-g", "dolphin": "electric-cars/dolphin", "atto-2": "electric-cars/atto-2",
      "atto-2-dm-i": "hybrid-cars/atto-2-dm-i", "atto-3-evo": "electric-cars/atto-3-evo", "seal": "electric-cars/seal", "seal-6-dm-i": "hybrid-cars/seal-6-dm-i",
      "seal-6-dm-i-touring": "hybrid-cars/seal-6-dm-i-touring", "seal-u-dm-i": "hybrid-cars/seal-u-dm-i", "sealion-5-dm-i": "hybrid-cars/sealion-5-dm-i",
      "sealion-7": "electric-cars/sealion-7", "shark": "hybrid-cars/shark"}
EXTRA = {"seal": ["https://www.byd.com/ke/car/seal"]}  # right-hand-drive Seal film
CHAPTERS = [("herobanner", "Overview"), ("banner", "Overview"), ("model-page", "Overview"), ("exterior", "Exterior"),
            ("interior", "Interior"), ("performance", "Performance"), ("technology", "Technology"), ("itac", "Technology"), ("tech", "Technology"), ("charge", "Charging")]


def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def run(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def probe(f):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration",
                          "-of", "json", str(f)], capture_output=True, text=True).stdout
    d = json.loads(out)
    return d["streams"][0]["width"], d["streams"][0]["height"], round(float(d["format"]["duration"]), 1)


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def own_clips(model):
    """The model's own desktop videos (UK page, then EU page), with the section title BYD gave each one."""
    tokens = ALIASES.get(model["id"], [model["id"], re.sub(r"-(?=\d)", "", model["id"])])
    pages = [model["source"]] + ([f"{SITE}/eu/{EU[model['id']]}"] if model["id"] in EU else []) + EXTRA.get(model["id"], [])
    clips, seen = [], set()
    for url in pages:
        try:
            raw = fetch(url).decode("utf8", "replace")
        except Exception as e:
            print("  ! page failed", url, e)
            continue
        for path in dict.fromkeys(re.findall(r"/material/[^\"'\s)]+?\.mp4", html.unescape(raw))):
            key = path.split("/model/")[-1]  # the same file is published under several folders
            if key in seen or "/mob/" in path or "420x315" in path or not any(f"/{t}/" in path for t in tokens):
                continue
            seen.add(key)
            label = next((name for key_, name in CHAPTERS if f"/{key_}/" in path.lower() or f"/{key_}" in path.lower()), "Film")
            clips.append({"path": path, "label": label, "title": section_title(raw, path)})
    return clips


def section_title(raw, path):
    """Title of the page section whose own data holds this video (BYD keeps it as JSON in attributes)."""
    def find(o, parents):
        if isinstance(o, dict):
            if any(v == path for v in o.values()):
                for d in [o, *reversed(parents)]:
                    t = clean(d.get("title") or d.get("bigTitle") or d.get("label") or "")
                    if len(t) > 3:
                        return t
                return ""
            for v in o.values():
                r = find(v, parents + [o])
                if r is not None:
                    return r
        elif isinstance(o, list):
            for v in o:
                r = find(v, parents)
                if r is not None:
                    return r
        return None
    for v in re.findall(r'="(\{&quot;[^"]*)"', raw):
        try:
            r = find(json.loads(html.unescape(v)), [])
        except ValueError:
            continue
        if r is not None:
            return r
    return ""


def encode_clip(job):
    model_id, n, clip = job
    dest = OUT / model_id / f"byd-{n}-{clip['label'].lower()}.mp4"
    poster = dest.with_suffix(".webp")
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        raw = dest.with_suffix(".src.mp4")
        p = clip["path"]
        variants = [p, p.replace("/material/__EU/", "/material/") if "/__EU/" in p else p.replace("/material/", "/material/__EU/", 1)]
        for v in variants:  # BYD serves some files from either folder
            try:
                raw.write_bytes(fetch(SITE + urllib.parse.quote(v)))
                break
            except Exception as e:
                print("  ! not available:", v, e)
        else:
            return model_id, None
        run("-i", str(raw), "-vf", "scale='min(1600,iw)':-2", "-c:v", "libx264", "-preset", "medium", "-crf", "25",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "aac", "-b:a", "96k", str(dest))
        raw.unlink()
    if not poster.exists():
        run("-ss", "0.8", "-i", str(dest), "-frames:v", "1", "-vf", "scale=1280:-2", str(poster))
    w, h, dur = probe(dest)
    return model_id, {"src": f"/films/{model_id}/{dest.name}", "poster": f"/films/{model_id}/{poster.name}", "label": clip["label"],
                      "title": clip["title"], "width": w, "height": h, "duration": dur, "by": "byd"}


def main():
    catalog = json.loads((ROOT / "src" / "catalog.json").read_text(encoding="utf8"))
    films = {m["id"]: {"byd": []} for m in catalog["models"]}
    with ThreadPoolExecutor(6) as pool:
        found = dict(zip([m["id"] for m in catalog["models"]], pool.map(own_clips, catalog["models"])))
    jobs = [(mid, n, c) for mid, clips in found.items() for n, c in enumerate(clips, 1)]
    print(f"{len(jobs)} BYD clips")
    with ThreadPoolExecutor(3) as pool:
        for mid, clip in pool.map(encode_clip, jobs):
            if clip:
                films[mid]["byd"].append(clip)
    for old in OUT.glob("*/paint-*"):  # photo-made films from an earlier version: real footage only
        old.unlink()
    (ROOT / "src" / "films.json").write_text(json.dumps(films, indent=1, ensure_ascii=False), encoding="utf8")
    print("wrote src/films.json")


if __name__ == "__main__":
    main()
