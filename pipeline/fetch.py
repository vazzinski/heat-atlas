"""Download the NASA POWER data behind the Heat Atlas.

For every city in data/cities.csv it saves, in data/raw/:
  NN_monthly.json  monthly and yearly values (T2M, T2M_MAX, T2M_MIN, PRECTOTCORR, RH2M, ALLSKY_SFC_SW_DWN, WS2M)
  NN_normals.json  1991-2020 climatology of the same parameters
  NN_daily.json    daily T2M_MAX and T2M_MIN (to count hot days and warm nights)

The window is the last 20 complete calendar years available from POWER:
END is the most recent year whose yearly value and 31 December daily value are both published.

Usage:
  python pipeline/fetch.py            # find the window, download what is missing or out of date
  python pipeline/fetch.py --end 2025 # force the last year
Only the Python standard library is needed.
"""
import argparse, csv, datetime, json, os, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
BASE = "https://power.larc.nasa.gov/api/temporal"
PARAMS = "T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN,WS2M"
YEARS = 20


def cities():
    with open(os.path.join(ROOT, "data", "cities.csv"), newline="", encoding="utf-8") as f:
        return [dict(r, lat=float(r["lat"]), lon=float(r["lon"])) for r in csv.DictReader(f)]


def get_json(url, tries=5):
    for t in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "heat-atlas (Vert Project) pipeline"})
            with urllib.request.urlopen(req, timeout=180) as r:
                data = json.load(r)
            if "properties" not in data:
                raise RuntimeError(str(data)[:300])
            return data["properties"]["parameter"]
        except Exception as e:  # network hiccups and POWER rate limits: wait and retry
            print(f"   retry {t + 1}: {e}", flush=True)
            time.sleep(10 * (t + 1))
    raise SystemExit("download failed: " + url)


def q(c):
    return f"latitude={c['lat']}&longitude={c['lon']}&community=RE&format=JSON"


def latest_complete_year(c):
    """Most recent year with both a yearly value (monthly API, key YYYY13) and a 31 December daily value."""
    y = datetime.date.today().year - 1
    for cand in (y, y - 1):
        m = get_json(f"{BASE}/monthly/point?parameters=T2M&start={cand}&end={cand}&{q(c)}")
        d = get_json(f"{BASE}/daily/point?parameters=T2M_MAX&start={cand}1231&end={cand}1231&{q(c)}")
        ok_m = m["T2M"].get(f"{cand}13", -999) > -990
        ok_d = d["T2M_MAX"].get(f"{cand}1231", -999) > -990
        if ok_m and ok_d:
            return cand
    raise SystemExit("could not find a complete recent year in NASA POWER")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--end", type=int, help="last year of the 20-year window (default: latest complete year)")
    ap.add_argument("--refresh", action="store_true", help="download everything again (POWER sometimes revises past values)")
    a = ap.parse_args()
    cs = cities()
    os.makedirs(RAW, exist_ok=True)
    end = a.end or latest_complete_year(cs[0])
    start = end - YEARS + 1
    win_path = os.path.join(RAW, "window.json")
    old = json.load(open(win_path)) if os.path.exists(win_path) else {}
    fresh = a.refresh or old.get("start") != start or old.get("end") != end
    print(f"window {start}-{end}" + (" (new window: downloading everything again)" if fresh else ""), flush=True)
    got = 0
    for i, c in enumerate(cs):
        s = f"{i:02d}"
        jobs = [
            (f"{BASE}/monthly/point?parameters={PARAMS}&start={start}&end={end}&{q(c)}", f"{s}_monthly.json", fresh),
            (f"{BASE}/climatology/point?parameters={PARAMS}&start=1991&end=2020&{q(c)}", f"{s}_normals.json", False),
            (f"{BASE}/daily/point?parameters=T2M_MAX,T2M_MIN&start={start}0101&end={end}1231&{q(c)}", f"{s}_daily.json", fresh),
        ]
        for url, name, redo in jobs:
            p = os.path.join(RAW, name)
            if redo or not os.path.exists(p):
                json.dump(get_json(url), open(p, "w")); got += 1
        print(f"{i + 1:2d}/{len(cs)} {c['city']}", flush=True)
    # keep the old retrieval date when nothing new was downloaded, so an unchanged month changes nothing
    retrieved = datetime.date.today().isoformat() if got or not old.get("retrieved") else old["retrieved"]
    json.dump({"start": start, "end": end, "retrieved": retrieved, "api": "NASA POWER v2.10"}, open(win_path, "w"))
    print(f"{got} files downloaded")


if __name__ == "__main__":
    main()
