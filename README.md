# The Clockmaker's Study — The Hour That Never Was

An original browser escape-room game. One room, one frozen hour, one way out.

Elias Vane, master clockmaker, vanished the night his great clock stopped at
4:20 — and time in his study stopped with it. Every clock reads the hour it
died. Wake the master clock — fit the gear, wind the key, strike the chime —
and the room itself wakes up: cold blue moonlight warms to gold, frost melts
from the door, every clock starts ticking. Find the pocket watch first and
the win becomes a secret ending, "The True Hour".

## Play it

No install, no account, no server. Open `game/index.html` in any modern
browser (Chrome, Edge, Firefox, Safari) and click **Begin**. That is the whole
setup — the game is static HTML/CSS/JS, all art and sound are local, and it
makes zero network requests.

- **One playthrough:** about 5 minutes
- **Six steps, five puzzle types:** a hidden clue under the rug, the painting
  that remembers the hour, a 3-digit keypad, a season-order bookshelf, a safe
  dial (12 left, 7 right, 3 left), and the master clock itself (gear +
  winding key + chime: low, high, middle)
- **Two endings:** the normal escape, and the secret "True Hour" ending for
  players who find the pocket watch
- **Hints:** an 8-stage hint system; a wrong input resets only that puzzle,
  never the game
- **Sound:** all sound is synthesized live with WebAudio — chimes, ticks,
  drone, win arpeggio. No audio files.
- **Narration (new for the Starfield Labs edition):** the 🎙️ button in the
  top bar reads the story aloud at the four story beats, using the browser's
  built-in speech synthesis. Free, local, no key, no audio files. Browsers
  without speech synthesis hide the button and the game plays exactly as
  before.

## How it was made (AI use)

| Layer | What AI did | What the human decided |
|-------|-------------|------------------------|
| Code | An AI coding agent wrote the game from a design brief, module by module | Every puzzle rule, the chain order, and what "done" means |
| Art | An image model painted 8 oil-painting scenes in one consistent style | The look: wood, brass, cold moonlight; what each image must show |
| Sound | All sound is synthesized live with WebAudio | Which moments get sound, and what each one should feel like |
| Story | Drafted with AI assistance, then edited by hand | The mystery, the 4:20 hook, the secret ending |
| Voice | Browser speech synthesis reads the story aloud (new for this edition) | When the narrator speaks — story beats only, never noise |

The code was written by an AI agent (Muse) working from a human design brief;
the human designed every puzzle, chose the art direction, and play-tested
every build. The game was verified with an automated play-test (36/36 checks,
0 console errors, 0 external requests).

## Repo layout

```
game/            the playable game — open game/index.html
  index.html     room, overlays, intro and win screens
  style.css      layout, top bar, overlays
  room.css       the room scene, cold/warm states, frost
  src/           main.js, puzzles.js, render.js, state.js,
                 hints.js, sound.js, narrate.js, shots.js
  art/           8 AI-painted oil-painting scenes (local JPGs)
screenshots/     4 play-test screenshots
main.ts          make.fun hand-in program (Node 22, stdlib only):
                 copies game/ + screenshots/ to the output dir and
                 writes dossier.json. Not needed to play the game.
vendor/          vendored make.fun library used by main.ts
```

## Provenance

Built December 2026 for the make.fun "Best Escape Room Game" bounty
(submitted there first). This repo's HEAD adds the spoken-narration edition
prepared for the Starfield Labs Ultimate AI Game Hackathon. The game itself
was built inside that hackathon's build window and has never been publicly
released.

## License

MIT — see `LICENSE`.
