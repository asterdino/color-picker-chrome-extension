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
2. **Click any color.** Its HEX value (like `#1A2B3C`) is copied to your clipboard and saved to your recent colors. The color is read the moment you press the mouse button, so you can move away or keep scrolling right after.
3. **Press Ctrl+V** to paste it wherever you need it.

## Features

- **Live picking.** Animations, videos and hover effects keep running while you pick, so you can grab a button's hover color.
- **Freeze page.** Press `F` (or use the toggle) to pick from a still snapshot of that moment. This is useful for a frame of a video or animation, or for a button's normal color instead of its hover color. Press `F` again to unfreeze. It's off by default.
- **Pick from screen.** The **Pick from screen** button opens Chrome's own eyedropper, which can pick from anywhere on your screen, even outside Chrome. Press `Esc` to go back to the panel.
- **Pixel magnifier.** Shows an 11 × 11 zoomed grid with the HEX value under your cursor.
- **Recent colors.** Your last 8 picks, with duplicates removed. Click a swatch to copy it again.
- **HEX, RGB and HSL readouts.** Click any of them to copy that format.
- **Keyboard controls:**

  | Key | Action |
  | --- | --- |
  | `Esc` / right-click | Cancel |
  | `Arrow keys` | Move the cursor 1 px (hold `Shift` for 10 px) |
  | `Enter` | Pick the color under the cursor |
  | `F` | Freeze or unfreeze the page |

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

- Clicking the icon picks inside the current tab. To pick from other windows or the desktop, use **Pick from screen**.
- Chrome blocks extensions on `chrome://` pages and the Chrome Web Store. On those pages a red **!** badge appears on the icon.
- For local `file://` pages, turn on **Allow access to file URLs** on the extension's details page.
- Chrome allows 2 tab screenshots per second. In live mode the magnifier uses one of them and refreshes about once per second, and it dims while it catches up after a scroll. The other is kept free, so the color you click is always read from a screenshot taken the moment you press.
- When you press, any scrolling still in progress stops, so the page holds still for the screenshot.

## Project structure

```
├── manifest.json   # Manifest V3 config
├── background.js   # Handles the icon click, injects the picker, takes tab screenshots
├── picker.js       # Overlay UI: magnifier, recent colors, freeze, screen picker, clipboard
└── icons/          # 16, 48 and 128 px icons
```
