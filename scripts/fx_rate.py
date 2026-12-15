"""Save today's GBP -> USD reference rate (European Central Bank, via frankfurter.app) to src/fx.json.

BYD does not sell cars in the US, so the showroom converts BYD UK's prices. Refresh with:
  python scripts/fx_rate.py
"""
import json, urllib.request
from pathlib import Path

URL = "https://api.frankfurter.app/latest?from=GBP&to=USD"
req = urllib.request.Request(URL, headers={"User-Agent": "byd-showroom-fx/1.0"})
data = json.loads(urllib.request.urlopen(req, timeout=30).read())
fx = {"from": "GBP", "to": "USD", "rate": data["rates"]["USD"], "date": data["date"], "source": "European Central Bank reference rate"}
out = Path(__file__).resolve().parent.parent / "src" / "fx.json"
out.write_text(json.dumps(fx, indent=1), encoding="utf8")
print(fx)
