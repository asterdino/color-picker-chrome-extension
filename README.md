<p align="center">
  <img src="icons/icon128.png" width="96" alt="Quick Color Picker icon">
</p>

<h1 align="center">Quick Color Picker - Chrome Extension</h1>

<p align="center">
  A Chrome extension for picking colors fast: <b>click the icon, click a color, press Ctrl+V.</b><br>
  Plain HTML, CSS and JavaScript. No build step, no dependencies.
</p>

---

## How it works

1. **Click the extension icon.** A magnifier appears on the page right away. You don't need a second click.
2. **Click any color.** Its HEX value (like `#1A2B3C`) is copied to your clipboard and saved to your recent colors.
3. **Press Ctrl+V** to paste it wherever you need it.

## Features

- **Live picking.** Animations, videos and hover effects keep running while you pick, so you can grab a button's hover color.
- **Freeze page toggle.** Switch it on to pick from a still snapshot. This is useful for a button's normal color (instead of its hover color) or for a frame of an animation. It's off by default.
- **Pixel magnifier.** Shows an 11 × 11 zoomed grid with the HEX value under your cursor.
- **Recent colors.** Your last 8 picks, with duplicates removed. Click a swatch to copy it again.
- **HEX, RGB and HSL readouts.** Click any of them to copy that format.
- **Keyboard controls:**

  | Key | Action |
  | --- | --- |
  | `Esc` / right-click | Cancel |
  | `Arrow keys` | Move the cursor 1 px (hold `Shift` for 10 px) |
  | `Enter` | Pick the color under the cursor |

- **Movable panel.** Click ⇄ to move the panel to the other side of the screen when it covers what you want.

## Install (unpacked)

1. Download or clone this repository:
   ```bash
   git clone https://github.com/asterdino/color-picker.git
   ```
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `color-picker` folder.
5. Pin the extension from the puzzle-piece menu so the icon is always one click away.

After editing any file, click the reload icon on the extension's card.

## Permissions

| Permission | Why |
| --- | --- |
| `activeTab` | Screenshot the current tab, and only after you click the icon |
| `scripting` | Show the magnifier overlay on that tab |
| `storage` | Remember your recent colors |

The extension has no access to sites you don't click it on. It never sends data anywhere. Colors stay in Chrome's local storage.

## Limitations

- It picks colors inside the current tab only, not from other windows or the desktop.
- Chrome blocks extensions on `chrome://` pages and the Chrome Web Store. On those pages a red **!** badge appears on the icon.
- For local `file://` pages, turn on **Allow access to file URLs** on the extension's details page.
- In live mode the magnifier image refreshes about twice per second (Chrome's screenshot limit). The color you click is always read from a fresh screenshot.

## Project structure

```
├── manifest.json   # Manifest V3 config
├── background.js   # Handles the icon click, injects the picker, takes tab screenshots
├── picker.js       # Overlay UI: magnifier, recent colors, freeze toggle, clipboard
└── icons/          # 16, 48 and 128 px icons
```
