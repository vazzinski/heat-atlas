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
if errors:
    print("\n".join(errors)); sys.exit(1)
print(f"checks passed: 71 cities, {Y[0]}-{Y[-1]}")
