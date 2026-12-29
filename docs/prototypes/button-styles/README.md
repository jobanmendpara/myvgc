# Button style prototypes

Throwaway mock-ups for restyling the UI away from the shadcn defaults. No app code uses them.

**Chosen: E, "Turbo"** (`Turbo.dc.html`), locked in on 2026-12-28. It has A's pressable keys with
C's slant and italic condensed capitals (Barlow Condensed, weight 700).

| File               | Style                                                        |
| ------------------ | ------------------------------------------------------------ |
| `Turbo.dc.html`    | E. Turbo (chosen)                                            |
| `Main.dc.html`     | A. Arcade                                                    |
| `HUD.dc.html`      | C. Battle HUD, without the shine sweep                       |
| `Takeover.dc.html` | F2. Face-off, with the second color taking over on hover     |
| `Today.dc.html`    | The shadcn default, for comparison                           |

Open a file in a browser to see it and try hover and press. It needs a connection for the Google
Fonts. The `support.js` it refers to belongs to the design canvas (`canvas.json` is its layout) and
isn't needed to view the file.

The fonts load from Google Fonts here only. The app works offline, so it has to ship its own copy.
