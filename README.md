# COUNTDOWN

## Folder structure
- `sketches`: Your sketches go here. It also contains some samples to get started.
- `packages/countdown-engine`: The engine every sketch uses (canvas, input, audio, update loop, math).
- `packages/countdown-utils`: Optional helpers: springs, verlet physics, dragging.
- `internal`: The sequence player (the main page).

## Setup
Install [Node.js](https://nodejs.org), then run once in this folder:

```
npm install
```

## Development
```
npm run dev
```
and open the url shown (e.g. http://localhost:5173). This plays the sequence.

### Run a single sketch
Open the sketch folder in the browser, e.g. http://localhost:5173/sketches/sample-springs/

### Create a new sketch
Duplicate an existing sketch folder in [sketches](sketches), e.g. `sample-sequence-3`, and rename it (e.g. `firstname_3`).

Edit the `sequence` block in its `package.json`:

```json
{
  "private": true,
  "sequence": {
    "content": "3",
    "author": "Your Name"
  },
  "scripts": {
    "dev": "npm --prefix ../.. run dev"
  },
  "dependencies": {
    "countdown-engine": "*",
    "countdown-utils": "*"
  }
}
```

Your `sketch.js` imports the engine and helpers by package name:

```js
import { createEngine } from "countdown-engine"
import { Spring, VerletPhysics, DragManager } from "countdown-utils"
```

- `content`: the number your sketch shows. After it finishes, a sketch with the next lower number follows (3 → 2 → 1 → 0 → 3 …).
- `author`: shown in the menu and while your sketch plays.
- `"disabled": true`: leaves the sketch out of the sequence (the samples use this).

Every sketch whose `package.json` has a `sequence` block is automatically part of the sequence. Sketches without one (like `sample-springs`) are standalone. If there are no enabled sketches, the samples are played instead.

Don't add a `name` to your `package.json`. npm uses the folder name instead, so copied sketches never clash.

Put files your sketch loads (sounds, images, …) in an `assets` folder inside your sketch folder, and load them with a relative path, e.g. `audio.load("assets/loop.mp3")`.

Call `finish()` when your sketch is done, to continue with the next one. Press `n` to skip a sketch.

### Use npm packages in your sketch
Install packages from inside your sketch folder:

```
cd sketches/firstname_3
npm install three
```

and import them in your `sketch.js`:

```js
import * as THREE from "three"
```

The package is added to your sketch's `package.json`. `npm install` and `npm run dev` work both from the root folder and from inside a sketch folder.

When all sketches are put together, a single `npm install` in the root folder installs the packages for every sketch.

## Build
```
npm run build
```
creates a static website in `dist`, which can be uploaded to any web server. Use `npm run preview` to test it locally.

`npm run typecheck` checks the TypeScript code in `internal` and `packages`.
