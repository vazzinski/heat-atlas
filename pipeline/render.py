"""Fill the year placeholders of the site sources (src/) from public/data.json and write the site to public/.

Placeholders: {{Y0}} first year, {{Y1}} last year, {{Y0P9}} / {{Y0P10}} end of the first decade / start of the second,
{{Y0P9S}} / {{Y1S}} two-digit forms, {{TICKS3}} / {{TICKS5}} axis ticks, {{RETRIEVED_*}} and {{BUILD_YEAR}} dates.
"""
import datetime, json, os, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, PUB = os.path.join(ROOT, "src"), os.path.join(ROOT, "public")


def main():
    data = json.load(open(os.path.join(PUB, "data.json")))
    y = data["years"]; Y0, Y1 = y[0], y[-1]
    assert len(y) == 20 and y == list(range(Y0, Y1 + 1)), "expected 20 consecutive years"
    r = datetime.date.fromisoformat(data.get("retrieved") or datetime.date.today().isoformat())
    mid = [v for v in range(Y0 + 2, Y1 - 1) if v % 5 == 0]
    tok = {"Y0": Y0, "Y1": Y1, "Y0P9": Y0 + 9, "Y0P10": Y0 + 10, "Y0P9S": str(Y0 + 9)[2:], "Y1S": str(Y1)[2:],
           "TICKS3": json.dumps([Y0, Y0 + 9, Y1]).replace(" ", ""), "TICKS5": json.dumps([Y0] + mid + [Y1]).replace(" ", ""),
           "RETRIEVED_LONG": f"{r.day} {r:%B %Y}", "RETRIEVED_SHORT": f"{r.day} {r:%b %Y}", "RETRIEVED_MONTH": f"{r:%B %Y}", "BUILD_YEAR": r.year}
    wg = os.path.join(PUB, "world_grid.json")
    if os.path.exists(wg):
        wy = json.load(open(wg))["years"]
        tok.update({"WY0": wy[0], "WY1": wy[-1]})
    for dirpath, _, files in os.walk(SRC):
        for fn in files:
            s_path = os.path.join(dirpath, fn); d_path = os.path.join(PUB, os.path.relpath(s_path, SRC))
            os.makedirs(os.path.dirname(d_path), exist_ok=True)
            if fn.endswith((".html", ".js", ".css")):
                t = open(s_path, encoding="utf-8").read()
                for k, v in tok.items():
                    t = t.replace("{{" + k + "}}", str(v))
                assert "{{" not in t or fn.endswith(".css"), f"unfilled placeholder in {fn}"
                open(d_path, "w", encoding="utf-8").write(t)
            else:
                shutil.copyfile(s_path, d_path)
    shutil.copyfile(os.path.join(ROOT, "data", "world.json"), os.path.join(PUB, "world.json"))
    print(f"rendered site for {Y0}-{Y1}")


if __name__ == "__main__":
    main()
