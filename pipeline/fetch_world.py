"""Download yearly mean 2 m temperature for the whole globe from NASA POWER and keep it on a 2.5° grid.

NASA POWER's regional endpoint returns the MERRA-2 grid (0.5° lat x 0.625° lon) for boxes of at most
10° x 10°. We request the 648 boxes that tile the globe, average the yearly T2M values of the native cells
whose centres fall in each 2.5° x 2.5° cell (cosine-of-latitude weights), and store the result in
data/world_t2m_2p5.json:

  {"res": 2.5, "lat": [...72 cell centres, north to south], "lon": [...144 centres, west to east],
   "years": [1991, ...], "t": {"1991": [10368 values in 0.01 °C, row by row from the north-west], ...},
   "retrieved": "YYYY-MM-DD"}

Only years that are missing are downloaded, so a normal monthly run makes no requests at all and the
first run of a new year adds that year. The 1991-2020 normal needs 1991-2020; the map shows the last 30 years.

Usage:
  python pipeline/fetch_world.py              # add any complete year that is missing
  python pipeline/fetch_world.py --start 1991 --end 2025
Only the Python standard library is needed.
"""
import argparse, datetime, json, math, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "world_t2m_2p5.json")
BASE = "https://power.larc.nasa.gov/api/temporal/monthly/regional"
RES = 2.5
NLAT, NLON = int(180 / RES), int(360 / RES)
FIRST = 1991


def get(url, tries=6):
    for t in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "heat-atlas (Vert Project) world pipeline"})
            with urllib.request.urlopen(req, timeout=240) as r:
                d = json.load(r)
            if "features" not in d:
                raise RuntimeError(str(d)[:300])
            return d
        except Exception as e:  # rate limits and hiccups: wait and retry
            print(f"   retry {t + 1} {url[-90:]}: {e}", flush=True)
            time.sleep(8 * (t + 1))
    raise SystemExit("download failed: " + url)


def boxes():
    for la in range(-90, 90, 10):
        for lo in range(-180, 180, 10):
            yield la, lo


def fetch_years(y0, y1, workers=6):
    """Return {year: (sum array, weight array)} on the 2.5° grid for years y0..y1."""
    acc = {y: ([0.0] * (NLAT * NLON), [0.0] * (NLAT * NLON)) for y in range(y0, y1 + 1)}
    seen = set()

    def one(b):
        la, lo = b
        url = (f"{BASE}?parameters=T2M&community=AG&latitude-min={la}&latitude-max={la + 10}"
               f"&longitude-min={lo}&longitude-max={lo + 10}&start={y0}&end={y1}&format=json")
        return get(url)

    done = 0
    with ThreadPoolExecutor(workers) as ex:
        for d in ex.map(one, list(boxes())):
            fill = d.get("header", {}).get("fill_value", -999)
            for f in d["features"]:
                lon, lat = f["geometry"]["coordinates"][:2]
                if lon >= 180:
                    lon -= 360
                key = (round(lat, 3), round(lon, 3))
                if key in seen or lat < -90 or lat > 90:
                    continue  # box edges overlap: count each native cell once
                seen.add(key)
                i = min(NLAT - 1, int((90 - lat) // RES))
                j = int(((lon + 180) % 360) // RES)
                w = math.cos(math.radians(lat)) or 1e-6
                vals = f["properties"]["parameter"]["T2M"]
                for y in acc:
                    v = vals.get(f"{y}13", fill)
                    if v is None or v <= -990:
                        continue
                    acc[y][0][i * NLON + j] += v * w
                    acc[y][1][i * NLON + j] += w
            done += 1
            if done % 36 == 0:
                print(f"   {done}/648 boxes", flush=True)
    return acc


def latest_complete_year():
    """Most recent year whose yearly value POWER has published (checked on one box)."""
    y = datetime.date.today().year - 1
    for cand in (y, y - 1):
        d = get(f"{BASE}?parameters=T2M&community=AG&latitude-min=40&latitude-max=50&longitude-min=0&longitude-max=10"
                f"&start={cand}&end={cand}&format=json")
        v = d["features"][0]["properties"]["parameter"]["T2M"].get(f"{cand}13", -999)
        if v is not None and v > -990:
            return cand
    raise SystemExit("could not find a complete recent year in NASA POWER")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--start", type=int)
    ap.add_argument("--end", type=int)
    a = ap.parse_args()
    cur = json.load(open(OUT)) if os.path.exists(OUT) else {"res": RES, "years": [], "t": {}}
    end = a.end or latest_complete_year()
    want = list(range(a.start or FIRST, end + 1))
    missing = [y for y in want if str(y) not in cur["t"]]
    if not missing:
        print(f"world grid up to date ({cur['years'][0]}-{cur['years'][-1]})")
        return
    # download contiguous runs of missing years in one pass each (POWER accepts a year range per request)
    runs, s = [], missing[0]
    for p, n in zip(missing, missing[1:] + [None]):
        if n != p + 1:
            runs.append((s, p)); s = n
    for y0, y1 in runs:
        print(f"downloading {y0}-{y1} for 648 boxes", flush=True)
        acc = fetch_years(y0, y1)
        for y, (sm, w) in acc.items():
            cells = [round(100 * sm[k] / w[k]) if w[k] > 0 else None for k in range(NLAT * NLON)]
            empty = sum(c is None for c in cells)
            if empty:
                raise SystemExit(f"{y}: {empty} empty cells, not saved")
            cur["t"][str(y)] = cells
    cur["years"] = sorted(int(y) for y in cur["t"])
    cur["lat"] = [90 - RES / 2 - i * RES for i in range(NLAT)]
    cur["lon"] = [-180 + RES / 2 + j * RES for j in range(NLON)]
    cur["res"] = RES
    cur["retrieved"] = datetime.date.today().isoformat()
    tmp = OUT + ".tmp"
    with open(tmp, "w") as f:
        json.dump(cur, f, separators=(",", ":"))
    os.replace(tmp, OUT)
    print(f"saved {OUT}: {cur['years'][0]}-{cur['years'][-1]}, {NLAT}x{NLON} cells")


if __name__ == "__main__":
    sys.exit(main())
