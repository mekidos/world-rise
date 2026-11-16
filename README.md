# World Rise

A chat-controlled globe game for TikTok LIVE. Viewers type a country name (or its three-letter code or flag emoji) in the chat; the country rises on a 3D globe, the camera flies there and the viewer's picture appears. At the end of a round the winning country is shown on a result screen.

Built with Electron and Three.js. Two windows: "World Rise Game" (9:16, captured by TikTok LIVE Studio) and "World Rise Settings".

## Run and build

```
npm install
npm start          # bundle src/ and start the program
npm run pack       # build dist/WorldRise-win32-x64/WorldRise.exe
```

## Not in this repository

- `node_modules/`, `dist/`, `game.bundle.js`: made again by the commands above.
- `data-src/`: raw Natural Earth downloads used by `tools/build_data.py` to make the files in `assets/`. The finished files in `assets/` are included, so the raw data is only needed to rebuild the map.
- `stats/`: statistics of the streams.
