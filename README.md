# Crystal Dash

![Crystal Dash gameplay](media/gameplay.gif)

[Full clip (MP4)](media/gameplay.mp4). Real gameplay of this build, recorded in a headless browser. The inputs in the clip came from a small test bot, not a person.

A small 3-lane endless runner in the browser. Dodge crates, grab crystals, chain power-ups.

**Play:** https://crystal-dash-vi3w.netlify.app

Controls: arrow keys or A/D, tap the left/right half of the screen or swipe on mobile. M mutes, P pauses.

## Features
- Three power-ups: magnet, shield, slow-mo
- Synthesized sound effects (WebAudio) with a mute button
- Particles, speed streaks, screen shake, persistent best score
- Dynamic camera: it moves between four views every 300 m
- Zones with color changes, combo multiplier (up to x5), near-miss bonus
- Jump over red barriers and slide under blue bars (arrows, W/S, Space, or swipe up/down)
- Three saved missions with stars, and ship skins (Cyan, Magenta, Gold, Emerald) that unlock with stars
- Mobile layout and touch controls

## About how it was built
- Written with Three.js (loaded from a CDN) as plain HTML and JavaScript, with AI coding tools (pair programming).
- Hosted on Netlify's free plan.
- The ship, crate and crystal are simple stand-in shapes made in code. The game is built to load 3D models designed with [Vi3W](https://app.vi3w.in); it falls back to the stand-ins when the model files are missing. Vi3W's free plan could not export GLB files, so no Vi3W models are in this build.

## Run locally
Serve the folder with any static server, for example `python3 -m http.server`, and open it in a browser.

`window.__cd` in `game.js` is a small test hook used for automated browser tests.

## Music (added)
- The built-in track is an original loop synthesized live in the browser with WebAudio oscillators and noise (about 124 BPM). No samples, no recordings, no third-party audio files.
- "Load your song" plays an audio file from your own device. It is read locally through the browser, never uploaded, never stored on the site or in this repo.
- No copyrighted tracks (for example Alan Walker's) are included or hosted. Load them yourself from your own files if you own them.
- An AnalyserNode reads bass and overall energy. Beats pulse the camera FOV, lights and pillar glow, burst particles, and nudge speed up slightly. Every 8th beat drops a crystal line.
- Tested with a synthetic test tone and the built-in track, not with commercial songs. Beat detection on real songs will vary.

### Music per zone and playlists
- The original synthesized music has 4 variations (one per 300 m zone: different tempo, chords and lead sound). It dips and switches when you enter a new zone.
- "Load your songs" takes several audio files at once. They play as a playlist, and the track changes with each zone. Files stay on your device; nothing is uploaded or stored.
- NCS (NoCopyrightSounds) tracks are not bundled. NCS's usage policy (https://ncs.io/usage-policy) covers free use in creators' videos and streams only. For games it says to request a licence (https://ncs.io/help/can-i-use-ncs-music-in-my-game), so we did not include any.

### Performance
- On phones the render resolution is capped at 1.25x, antialiasing is off, and resolution drops automatically if frames run slow. Audio scheduling uses a longer lookahead and a shared noise buffer to avoid crackle and garbage-collection hiccups.
