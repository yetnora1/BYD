"""Save today's exchange rates for converting BYD UK prices to src/fx.json.

BYD does not sell cars in the US or publish Ethiopian prices, so the showroom converts BYD UK's prices:
  GBP -> USD: European Central Bank reference rate (via frankfurter.app)
  GBP -> ETB: ExchangeRate-API open feed (the ECB does not publish ETB)
Refresh with:  python scripts/fx_rate.py
"""
import json, urllib.request
from pathlib import Path


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "byd-showroom-fx/1.0"})
    return json.loads(urllib.request.urlopen(req, timeout=30).read())


usd = get("https://api.frankfurter.app/latest?from=GBP&to=USD")
etb = get("https://open.er-api.com/v6/latest/GBP")
fx = {"from": "GBP", "to": "USD", "rate": usd["rates"]["USD"], "date": usd["date"], "source": "European Central Bank reference rate",
      "etb": round(etb["rates"]["ETB"], 2), "etbDate": etb["time_last_update_utc"][5:16], "etbSource": "ExchangeRate-API"}
out = Path(__file__).resolve().parent.parent / "src" / "fx.json"
out.write_text(json.dumps(fx, indent=1), encoding="utf8")
print(fx)
