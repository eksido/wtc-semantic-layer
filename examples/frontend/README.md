# Frontend Example

This is a static browser console for the WTC Semantic Layer API. It does not include business datasets. Upload or paste your own glossary, metrics, and asset JSON.

Start it from the repository root:

```bash
python3 -m http.server 8090 --directory examples/frontend
```

Open:

```text
http://localhost:8090
```

The API must be running separately:

```bash
node ./bin/wtc-semantic-layer.js serve --host 127.0.0.1 --port 8088 --state-dir /tmp/wtc-semantic-layer-state
```
