# Adding a Vert sonification

1. Put the audio file in this folder (MP3 or OGG recommended, WAV also works; keep files under ~20 MB).
2. Add an entry to `tracks.json`, for example:

```json
{
  "tracks": [
    {
      "title": "Rome, 2006–2025",
      "artists": "Vert Project",
      "file": "rome-2006-2025.mp3",
      "city": "Rome",
      "data": "Temperature vs 1991–2020 normal, one bar per year",
      "description": "Short text on how the piece maps the data to sound.",
      "date": "2027-01-15",
      "cover": "rome.jpg"
    }
  ]
}
```

- `file`: a file in this folder, or a full https:// URL to an audio file.
- `city` (optional): must match a city name on the site; adds a "Show on globe" button.
- `cover` (optional): an image in this folder.
- Tracks appear in the order listed. Redeploy the site after editing.
