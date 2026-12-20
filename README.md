# Fold

[Open Bhupendra Yadav’s profile](https://bhupendra-yadav.netlify.app/)

A responsive profile card with a Three.js trefoil. Drag the knot to turn it, use the arrow keys for precise angles or press Home to reset it. The scene respects reduced motion and pauses while the page is hidden.

## Show me the code

[Trace an image save in Pixora](https://bhupendra-yadav.netlify.app/#pixora/react). Each skill on the card opens the part of a real project where I used it.

1. [React](https://bhupendra-yadav.netlify.app/#pixora/react) tracks which bookmark should show a spinner.
2. [Node.js](https://bhupendra-yadav.netlify.app/#pixora/node) handles the image upload to Cloudinary through an Express route.
3. [MongoDB](https://bhupendra-yadav.netlify.app/#pixora/mongodb) adds image metadata to the user's collection.

Choose a skill, tap a loop on the trefoil or select **Simulate save** to play all three steps. Playback is a local illustration. It never uploads an image or writes to a database. **View on GitHub** opens the highlighted lines at a fixed Pixora commit. **Share step** creates a link and QR code that open the selected step directly.

## Run locally

Use Node.js 20 or later.

```sh
npm ci
npm run build
```

Open `dist/index.html` directly in a browser. The build embeds all CSS, scripts, fonts, and the fallback image. No server or runtime API keys are needed.

## How it works

- `src/index.html` holds the profile and project links. Native dialogs keep focus inside the open panel and support Escape.
- `src/app.js` saves the theme locally, formats Mumbai time, and generates a QR code on demand. Downloaded copies share the public URL. When copying is blocked the link is selected for manual copying.
- `src/pixora.js` contains the three excerpts and the source revision. `src/walkthrough.js` handles navigation, playback and shareable URLs. Use the left and right arrow keys on the skill buttons to change steps and Escape to return to the profile.
- `src/trefoil.js` samples a closed curve by arc length and sweeps a ribbed profile around it. The shader simulates studio lights and warm floor reflections. Near-surface shading is computed once when the geometry is created.
- `src/studio.js` uses raycasting to map a tap to a third of the curve. A still render replaces the interactive canvas if WebGL 2 is unavailable. The skill buttons and playback still work.
- `netlify.toml` builds and publishes only `dist`. To fork the page, also update the offline share URL in `src/app.js` and the URL assertion in the browser tests.

## Test

```sh
npx playwright install chromium
npm test
```

Set `CHANNEL=chrome` to use an installed copy of Chrome. Set `PROFILE_URL` to run the same tests against the hosted page. The suite checks twelve viewport widths, theme persistence, project links, focus, QR decoding, clipboard behavior, scene controls, loop selection, deep links, playback and the WebGL fallback.

## Credits

DM Sans and IBM Plex Mono are distributed under the SIL Open Font License. Three.js and node-qrcode use the MIT license. License texts are included in the generated HTML.
