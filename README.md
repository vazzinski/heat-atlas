# Heat Atlas — Climate change, city by city

An open, reproducible web atlas of 20 years of climate in 71 large cities, built from NASA POWER data:
an interactive globe, a five-chapter data story, navigable heatmaps, CSV downloads and a sonification lab
(Web Audio and Web MIDI). Made by [Vert Project](https://vert-heat-atlas.netlify.app) to make public climate data
easier to explore, hear and reuse.

**Live site:** https://vert-heat-atlas.netlify.app

## What it shows

For every city and every year of the window (currently the last 20 complete years):

| Field | Meaning |
|---|---|
| `t_mean` | yearly mean air temperature at 2 m (°C) |
| `t_max`, `t_min` | mean of the daily maxima / minima (°C) |
| `hot_days` | days with a maximum ≥ 35 °C |
| `tropical_nights` | days with a minimum ≥ 20 °C |
| `hottest_day` | highest daily maximum (°C) |
| `precip_mm` | yearly rainfall (mm) |
| `humidity`, `solar`, `wind` | relative humidity (%), all-sky solar radiation (kWh/m²/day), wind at 2 m (m/s) |

Each value is compared with the city's own 1991–2020 normal (anomaly), and the trend is the least-squares
slope of the 20 yearly values, in °C per decade. Twelve cities with documented heat-adaptation programmes are flagged
(`data/interventions.csv`, each row with its source).

## Data sources

- **NASA POWER** (Prediction Of Worldwide Energy Resources), NASA Langley Research Center, API v2.10:
  monthly/annual, daily and climatology endpoints, community `RE`. https://power.larc.nasa.gov/
- POWER meteorology derives from **MERRA-2** (Gelaro et al., 2017, *J. Climate* 30:5419–5454, doi:10.1175/JCLI-D-16-0758.1).
- Country outlines: **Natural Earth** (public domain) via world-atlas.

Acknowledgement required by NASA POWER: *"The data were obtained from the National Aeronautics and Space Administration
(NASA) Langley Research Center (LaRC) Prediction of Worldwide Energy Resource (POWER) Project funded through the NASA Earth
Science/Applied Science Program."*

Every value is the average of a ~50 km grid cell around the city centre (reanalysis), not a single weather station.

## Reproduce everything

Python 3.9+ and nothing else (standard library only).

```bash
python pipeline/fetch.py     # download NASA POWER files into data/raw/ (about 210 requests)
python pipeline/fetch_world.py  # whole-planet yearly temperature on a 2.5° grid, data/world_t2m_2p5.json (only missing years)
python pipeline/build.py     # data/csv/*.csv and public/data.json
python pipeline/build_world.py  # public/world_grid.json (anomalies vs 1991-2020, 30-year trends) and data/csv/world_global_mean.csv
python pipeline/check.py     # sanity checks (completeness, ranges, monthly vs yearly consistency, world grid)
python pipeline/render.py    # fill the year placeholders in src/ and write the site to public/
```

Then open `public/index.html` through any static server, e.g. `python -m http.server -d public`.

`fetch.py` picks the last complete year automatically (`--end YEAR` to force one, `--refresh` to download again).
The site sources in `src/` use placeholders such as `{{Y0}}` and `{{Y1}}`, so text, axes and file names follow the window.

## Automatic updates

`.github/workflows/update.yml` runs on the 3rd of every month (and on demand from the *Actions* tab). It downloads what is
new, rebuilds, runs the checks, commits the updated tables and site, and deploys to Netlify. When a new calendar year is
complete in NASA POWER, the window moves forward by one year by itself.

To enable the deploy step, add two repository secrets (*Settings → Secrets and variables → Actions*):
`NETLIFY_AUTH_TOKEN` (a Netlify personal access token) and `NETLIFY_SITE_ID`.
Without them the workflow still updates the repository.

## Repository layout

```
pipeline/   fetch.py, fetch_world.py, build.py, build_world.py, check.py, render.py
data/       cities.csv, interventions.csv, world.json, csv/ (built tables)
src/        site sources (HTML, CSS, JS) with year placeholders
public/     the built site, as deployed
```

## Sonifications

`public/sonifications/tracks.json` lists the team's own sonification tracks (see the README in that folder).
The generative sketch in the *Listen* section maps the chosen factor to pitch on a musical scale and can send MIDI.

## How this was made

The code was written with the assistance of an AI model (Anthropic's Claude) and reviewed, tested and is maintained by the
authors. All numbers come from the pipeline above and can be regenerated from the public sources.

## Cite

See `CITATION.cff`. Please also cite NASA POWER and MERRA-2 as above.

## License

Code: MIT (see `LICENSE`). Data remain under the terms of their providers (NASA POWER data are freely available;
see https://power.larc.nasa.gov/docs/referencing/).
