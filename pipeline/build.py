"""Turn the raw NASA POWER files into the tables and the data.json used by the site.

Reads  data/raw/*  (from fetch.py), data/cities.csv, data/interventions.csv
Writes data/csv/{cities,annual,monthly,normals}.csv and public/data.json

Derived values
  t_max, t_min      mean of the daily maxima / minima of the year (°C)
  hot_days          days with a daily maximum >= 35 °C
  tropical_nights   days with a daily minimum >= 20 °C
  hottest_day       highest daily maximum of the year (°C)
  precip_mm         sum of the 12 monthly totals (mm/day x days in the month)
  trend             least-squares slope of the 20 yearly values, in °C per decade
Only the Python standard library is needed.
"""
import calendar, csv, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
FIELDS = ["t_mean", "t_max", "t_min", "hot_days", "tropical_nights", "hottest_day", "precip_mm", "humidity", "solar", "wind"]
FILL = -990  # POWER marks missing values with -999


def rd(name):
    return json.load(open(os.path.join(RAW, name)))


def slope_per_decade(ys):
    n = len(ys); xs = range(n); mx = (n - 1) / 2; my = sum(ys) / n
    return round(sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs) * 10, 2)


def check(v, what):
    if v is None or v < FILL:
        raise SystemExit(f"missing value in {what}")
    return v


def main():
    win = rd("window.json"); Y0, Y1 = win["start"], win["end"]; YEARS = list(range(Y0, Y1 + 1))
    cities = list(csv.DictReader(open(os.path.join(ROOT, "data", "cities.csv"), encoding="utf-8")))
    interv = {r["city"]: r for r in csv.DictReader(open(os.path.join(ROOT, "data", "interventions.csv"), encoding="utf-8"))}
    out_c, out_a, out_m, out_n, site = [], [], [], [], []
    for i, c in enumerate(cities):
        s = f"{i:02d}"; m = rd(f"{s}_monthly.json"); n = rd(f"{s}_normals.json"); d = rd(f"{s}_daily.json")
        name = c["city"]
        out_c.append(dict(city=name, country=c["country"], continent=c["continent"], lat=c["lat"], lon=c["lon"], intervention=1 if name in interv else 0))
        norm = dict(t_mean=n["T2M"]["ANN"], precip_mm=round(n["PRECTOTCORR"]["ANN"] * 365.25, 1), humidity=n["RH2M"]["ANN"],
                    solar=round(n["ALLSKY_SFC_SW_DWN"]["ANN"], 2), wind=n["WS2M"]["ANN"],
                    t_month=[n["T2M"][k] for k in MON],
                    p_month=[round(n["PRECTOTCORR"][k] * (28.25 if j == 1 else calendar.monthrange(2001, j + 1)[1]), 1) for j, k in enumerate(MON)])
        nr = dict(city=name, t_mean=norm["t_mean"], precip_mm=norm["precip_mm"], humidity=norm["humidity"], solar=norm["solar"], wind=norm["wind"])
        for k in range(12):
            nr[f"t_m{k + 1:02d}"] = norm["t_month"][k]; nr[f"p_m{k + 1:02d}"] = norm["p_month"][k]
        out_n.append(nr)
        S = {f: [] for f in FIELDS}; tm, pm = [], []
        for y in YEARS:
            days = sorted(k for k in d["T2M_MAX"] if k.startswith(str(y)))
            tx = [check(d["T2M_MAX"][k], f"{name} {k} tmax") for k in days]; tn = [check(d["T2M_MIN"][k], f"{name} {k} tmin") for k in days]
            if len(tx) != (366 if calendar.isleap(y) else 365):
                raise SystemExit(f"{name} {y}: {len(tx)} daily values")
            p = [check(m["PRECTOTCORR"][f"{y}{k:02d}"], f"{name} {y} rain") * calendar.monthrange(y, k)[1] for k in range(1, 13)]
            row = dict(city=name, year=y, t_mean=check(m["T2M"][f"{y}13"], f"{name} {y}"), t_max=round(sum(tx) / len(tx), 2), t_min=round(sum(tn) / len(tn), 2),
                       hot_days=sum(v >= 35 for v in tx), tropical_nights=sum(v >= 20 for v in tn), hottest_day=max(tx),
                       precip_mm=round(sum(p), 1), humidity=m["RH2M"][f"{y}13"], solar=round(m["ALLSKY_SFC_SW_DWN"][f"{y}13"], 2), wind=m["WS2M"][f"{y}13"])
            out_a.append(row)
            for f in FIELDS:
                S[f].append(row[f])
            for k in range(1, 13):
                t = check(m["T2M"][f"{y}{k:02d}"], f"{name} {y}-{k}")
                tm.append(t); pm.append(round(p[k - 1], 1))
                out_m.append(dict(city=name, year=y, month=k, t_mean=t, precip_mm=round(p[k - 1], 1)))
        rec = dict(name=name, country=c["country"], continent=c["continent"], lat=float(c["lat"]), lon=float(c["lon"]), normal=norm, s=S, tm=tm, pm=pm,
                   trend=dict(t_mean=slope_per_decade(S["t_mean"]), t_max=slope_per_decade(S["t_max"]), t_min=slope_per_decade(S["t_min"])))
        if name in interv:
            r = interv[name]
            rec["intervention"] = dict(intervention=r["intervention"], start_year=r["start_year"], detail=r["detail"], source=r["source"])
        site.append(rec)
    os.makedirs(os.path.join(ROOT, "data", "csv"), exist_ok=True)
    for nm, rows in [("cities", out_c), ("annual", out_a), ("monthly", out_m), ("normals", out_n)]:
        with open(os.path.join(ROOT, "data", "csv", nm + ".csv"), "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    os.makedirs(os.path.join(ROOT, "public"), exist_ok=True)
    json.dump(dict(years=YEARS, fields=FIELDS, cities=site, retrieved=win.get("retrieved")), open(os.path.join(ROOT, "public", "data.json"), "w"), ensure_ascii=False)
    print(f"built {len(site)} cities, {Y0}-{Y1}")


if __name__ == "__main__":
    main()
