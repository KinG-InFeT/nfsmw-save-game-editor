# NFS MW Save Game Editor

Chrome extension (Manifest V3, Vue 3) that edits the Need for Speed: Most Wanted (2005) career save of the browser version at https://web.nfsmwo.com, played without an account. The UI is in Italian or English, picked from the browser language through `chrome.i18n` (English is the default).

It can change cash and bounty, jump to any Blacklist rank (the ranks above count as beaten), meet the current rank's requirements so only the rival is left, unlock every shop part and Quick Race, copy a profile under a new name, and back up or restore a profile.

Fan project, not affiliated with or endorsed by Electronic Arts. Need for Speed is a trademark of Electronic Arts. It's meant for single-player careers: don't use it on a career you play online.

## Build and install

```bash
npm install
npm run build
```

Then open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select the `dist` folder. Don't select `public`: it holds a manifest too, so Chrome accepts it, but the editor page isn't there and the icon opens a "file not found" page. After each rebuild, press the reload button on the extension card.

Clicking the toolbar icon opens the editor in a new tab. The game must be open in another tab, on its start screen.

## How it works

- The site runs the PC game and keeps its files in the site's Origin Private File System. Career saves are at `mw/dosdevices/c:/users/player/Documents/NFS Most Wanted/<profile>/<profile>`; the web version names profiles `!M_<name>`.
- The editor page runs small functions inside the game tab (`chrome.scripting.executeScript`) to read, write and copy those files (`src/save/page.js`). Chrome serializes them, so they must stay self-contained.
- After writing, the editor reloads the game tab so the game reads the new files. A running game keeps the career in memory and would save over the change.

### Save format (PC, 63,596 bytes)

- Header: `20CM` magic, file size (u32 at `0x04`), profile size `0xF848` (u32 at `0x0C`), three block signatures at `0x10`, `0x14`, `0x18` (MSB-first CRC32, polynomial `0x04C11DB7`, seeded with the block's first four bytes).
- Integrity: MD5 of `[0x44, 0x4034)` at `0x34` (gameplay block), MD5 of `[0x34, size - 16)` in the last 16 bytes. The game checks the two MD5s; the editor recomputes everything (`seal` in `src/save/format.js`).
- Career: current car handle `0x4034`, Blacklist rank byte `0x4038` (16 = prologue), cash u32 `0x4039` (max 999,999,999), career flags u32 `0x403F`, race records at `0x42B1` (count at `0x42AD`; attrib hash of the race ID + flags), shop unlock levels at `0x5571`, alias at `0x5A31` (32 bytes).
- Bounty: per career car in the career table, plus the sold cars' history; car slots start at `0x5BC5`.
- Milestones, speed traps and per-rank stats (challenges done, race wins) live in the gameplay block and are located by walking its header counts (`readProgress` in `src/save/SaveGame.js`).

The editor never marks the final race against Razor (`1.2.3`) or the final pursuit (`1.8.1`) as done: doing so can leave a save stuck on the loading screen.

## Files

- `public/manifest.json`, `public/background.js`: extension manifest and the toolbar click handler.
- `public/_locales/{en,it}/messages.json`: all UI text.
- `public/THIRD_PARTY_NOTICES.txt`: license of the ported save-format code.
- `src/save/format.js`: container layout, MD5, signatures, validity checks and sealing.
- `src/save/SaveGame.js`: career fields, bounty, Blacklist rank changes, unlocks.
- `src/save/races.js`: race IDs, their hashes and the races that count as wins on each rank.
- `src/save/page.js`: the functions that run in the game tab.
- `src/App.vue`: the editor page.

## Credits

Save layout, checksums and career rules are ported from [MW-Save-Editor](https://github.com/eatincrispies/MW-Save-Editor) by eatincrispies, under the MIT License (see `public/THIRD_PARTY_NOTICES.txt`).

## License

MIT License, see `LICENSE`. The ported save-format code keeps its own MIT notice in `public/THIRD_PARTY_NOTICES.txt`.
