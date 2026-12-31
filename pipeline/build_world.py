"""Turn data/world_t2m_2p5.json into the compact file the site's world map reads: public/world_grid.json.

For each 2.5° cell: the 1991-2020 normal of yearly mean temperature, the anomaly of each of the last
30 years against it, and the least-squares trend over those 30 years. Global and latitude-band means are
area-weighted (cosine of latitude). Grids are packed as base64 integer arrays so the file stays small:
  anom  int8,  0.1 °C steps, years x 72 x 144, row by row from the north-west (clipped to ±12.7 °C)
  trend int16, 0.01 °C per decade
  normal int16, 0.1 °C
It also writes data/csv/world_global_mean.csv (year, global and band anomalies).
Only the Python standard library is needed.
"""
import base64, csv, json, math, os, struct

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "world_t2m_2p5.json")
OUT = os.path.join(ROOT, "public", "world_grid.json")
CSV = os.path.join(ROOT, "data", "csv", "world_global_mean.csv")
SPAN = 30
BANDS = [(90, 60, "90–60°N"), (60, 30, "60–30°N"), (30, 0, "30–0°N"), (0, -30, "0–30°S"), (-30, -60, "30–60°S"), (-60, -90, "60–90°S")]


def b64(fmt, vals):
    return base64.b64encode(struct.pack("<" + fmt * len(vals), *vals)).decode()


def main():
    g = json.load(open(SRC))
    lat, lon, years = g["lat"], g["lon"], g["years"]
    n = len(lat) * len(lon)
    T = {y: [v / 100 for v in g["t"][str(y)]] for y in years}
    base = [y for y in range(1991, 2021)]
    assert all(y in T for y in base), "the 1991-2020 normal needs every year from 1991 to 2020"
    Y1 = years[-1]; Y0 = Y1 - SPAN + 1
    shown = list(range(Y0, Y1 + 1))
    assert all(y in T for y in shown), f"missing years in {Y0}-{Y1}"
    normal = [sum(T[y][k] for y in base) / len(base) for k in range(n)]
    anom = {y: [T[y][k] - normal[k] for k in range(n)] for y in years}
    w = [math.cos(math.radians(la)) for la in lat for _ in lon]
    W = sum(w)
    gmean = {y: sum(a * ww for a, ww in zip(anom[y], w)) / W for y in years}
    band = {}
    for hi, lo, name in BANDS:
        idx = [k for k in range(n) if lo < lat[k // len(lon)] < hi]  # cell centres never sit on a band edge
        ws = sum(w[k] for k in idx)
        band[name] = {y: sum(anom[y][k] * w[k] for k in idx) / ws for y in years}
    # 30-year least-squares trend per cell, °C per decade
    xm = sum(shown) / SPAN; sxx = sum((y - xm) ** 2 for y in shown)
    trend = [10 * sum((y - xm) * T[y][k] for y in shown) / sxx for k in range(n)]
    gtr = 10 * sum((y - xm) * gmean[y] for y in shown) / sxx
    clip = lambda v, m: max(-m, min(m, v))
    out = {
        "res": g["res"], "nlat": len(lat), "nlon": len(lon), "lat0": lat[0], "lon0": lon[0],
        "years": shown, "baseline": "1991-2020", "retrieved": g.get("retrieved"),
        "anom": b64("b", [round(clip(anom[y][k] * 10, 127)) for y in shown for k in range(n)]),
        "trend": b64("h", [round(clip(t * 100, 32767)) for t in trend]),
        "normal": b64("h", [round(v * 10) for v in normal]),
        "global": [round(gmean[y], 3) for y in shown],
        "global_trend": round(gtr, 3),
        "history": {"years": years, "global": [round(gmean[y], 3) for y in years]},
        "bands": [{"name": name, "anom": [round(band[name][y], 3) for y in shown]} for _, _, name in BANDS],
    }
    last = anom[Y1]
    out["share_warmer_last"] = round(sum(ww for a, ww in zip(last, w) if a > 0) / W, 3)
    out["share_warming"] = round(sum(ww for t, ww in zip(trend, w) if t > 0) / W, 3)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    os.makedirs(os.path.dirname(CSV), exist_ok=True)
    with open(CSV, "w", newline="") as f:
        wr = csv.writer(f)
        wr.writerow(["year", "global_anomaly_c"] + [b[2] for b in BANDS])
        for y in years:
            wr.writerow([y, round(gmean[y], 3)] + [round(band[b[2]][y], 3) for b in BANDS])
    print(f"world grid {Y0}-{Y1}: global {gmean[Y0]:+.2f} -> {gmean[Y1]:+.2f} °C vs 1991-2020, "
          f"trend {gtr:+.2f} °C/decade, {out['share_warming']:.0%} of the surface warming, {os.path.getsize(OUT) // 1024} KB")


if __name__ == "__main__":
    main()
