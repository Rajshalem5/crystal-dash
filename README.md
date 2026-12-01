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
The default music is the song "Eternal", hosted with the game (media/eternal.mp3, 128 kbps). The synthesized zone tracks in the code are kept as the engine's fallback.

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

## Third-party 3D assets (credit)
Four small free GLB models from [threejsassets.com](https://threejsassets.com) (Free Commercial License: free for commercial and personal use, no attribution required, no redistribution of the files as standalone downloads; licence: https://threejsassets.com/license). Credit given anyway:
- Hazard Jersey Barrier (14 KB) is the low red barrier you jump over (tiled across wide barriers).
- Storage Crate (5 KB) is the crate obstacle.
- Neon Lamppost (17 KB) and Site Traffic Cone (11 KB) are roadside decoration.
These files are Draco-compressed and are served by the live site only. They are NOT committed to this repo (`assets/*.glb` is in `.gitignore`), so a fresh clone falls back to the built-in stand-in meshes. The player ship, crystals, power-ups and everything else are still our own stand-in meshes.

### Mobile layout
On phones the start screen now starts below the pause/music/mute buttons so they no longer cover the title.

### Remembered song (this device only)
A song you load is saved in your own browser (IndexedDB) and becomes the default music on that device next time, until you tap "Reset to original" (which goes back to Eternal). It is never uploaded, never sent to the site, and never in this repo. Visitors who haven't loaded a song get the original synthesized zone tracks. Each device keeps its own copy; clearing site data also clears it.

### Song cues (cinematic moments)
`game.js` has an easy-to-edit `CUES` list: at a song timestamp (`t`, seconds) for `dur` seconds, an effect (`fx`) runs, driven by the audio's play position. Effects: `driftSwoop` (camera swoops sideways and low, ship rolls into a drift, light flash) and `slowOrbit` (slow motion, camera orbits the ship). Current cues: 0:57 for 6 s and 2:16 for 6 s (real time). Cues only run for a loaded song whose name matches `CUE_SONG_MATCH`, so other songs don't get them at random moments. For fairness, no new obstacles spawn for 6.5 s before a cue and collisions are ignored while a cue is active.

### Practice and song timer
The HUD shows the song time during a run. Start-screen buttons "Song 0:50" and "Song 2:09" start a practice run at that point in the song (practice runs do not change the best score). Cues also run for a saved copy of the same song under any file name (matched by its 199 s length).
