"""Sanity checks on the built data (run after build.py). Exit code 1 if anything is off."""
import csv, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(ROOT, "public", "data.json")))
errors = []
Y = d["years"]
if len(Y) != 20 or Y != list(range(Y[0], Y[0] + 20)): errors.append("years are not 20 consecutive years")
if len(d["cities"]) != 71: errors.append(f"{len(d['cities'])} cities instead of 71")
RANGE = {"t_mean": (-30, 40), "t_max": (-25, 50), "t_min": (-40, 35), "hot_days": (0, 366), "tropical_nights": (0, 366),
         "hottest_day": (-10, 60), "precip_mm": (0, 12000), "humidity": (0, 100), "solar": (0, 12), "wind": (0, 25)}
for c in d["cities"]:
    for f, (lo, hi) in RANGE.items():
        v = c["s"][f]
        if len(v) != 20: errors.append(f"{c['name']} {f}: {len(v)} values")
        bad = [x for x in v if x is None or not lo <= x <= hi]
        if bad: errors.append(f"{c['name']} {f}: out of range {bad[:3]}")
    if len(c["tm"]) != 240 or len(c["pm"]) != 240: errors.append(f"{c['name']}: monthly series incomplete")
    # the yearly mean must agree with the mean of its 12 months (POWER computes both)
    for i in range(20):
        mm = sum(c["tm"][i * 12:(i + 1) * 12]) / 12
        if abs(mm - c["s"]["t_mean"][i]) > 0.25: errors.append(f"{c['name']} {Y[i]}: yearly {c['s']['t_mean'][i]} vs monthly mean {mm:.2f}")
    if not -3 < c["trend"]["t_mean"] < 3: errors.append(f"{c['name']}: implausible trend {c['trend']['t_mean']}")
# the whole-planet grid (fetch_world.py + build_world.py)
import base64, math
src = json.load(open(os.path.join(ROOT, "data", "world_t2m_2p5.json")))
wg = json.load(open(os.path.join(ROOT, "public", "world_grid.json")))
n = wg["nlat"] * wg["nlon"]
sy = src["years"]
if sy != list(range(1991, sy[-1] + 1)): errors.append("world source years are not consecutive from 1991")
for y in sy:
    v = src["t"][str(y)]
    if len(v) != n or any(x is None or not -6000 <= x <= 4500 for x in v): errors.append(f"world {y}: missing or out-of-range cells")
wy = wg["years"]
if wy != list(range(sy[-1] - 29, sy[-1] + 1)): errors.append("world map does not show the last 30 years")
if wy[-1] < Y[-1]: errors.append(f"world grid ends in {wy[-1]}, city data in {Y[-1]}")
if len(base64.b64decode(wg["anom"])) != 30 * n or len(base64.b64decode(wg["trend"])) != 2 * n: errors.append("world grid arrays have the wrong size")
if len(wg["global"]) != 30 or any(abs(v) > 2 for v in wg["global"]): errors.append("implausible global anomalies")
if not -0.5 < wg["global_trend"] < 1: errors.append(f"implausible global trend {wg['global_trend']}")
lat = [wg["lat0"] - i * wg["res"] for i in range(wg["nlat"])]
w = [math.cos(math.radians(la)) for la in lat for _ in range(wg["nlon"])]
norm = [x / 10 for x in __import__("struct").unpack("<" + "h" * n, base64.b64decode(wg["normal"]))]
gn = sum(a * b for a, b in zip(norm, w)) / sum(w)
if not 13 < gn < 16: errors.append(f"global 1991-2020 mean temperature {gn:.2f} °C is implausible")
if errors:
    print("\n".join(errors)); sys.exit(1)
print(f"checks passed: 71 cities, {Y[0]}-{Y[-1]}; world grid {wy[0]}-{wy[-1]}, global normal {gn:.1f} °C, trend {wg['global_trend']:+.2f} °C/decade")
