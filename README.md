# SOVRN

A free music player for Windows and Linux. No ads, no subscriptions, no tracking.
Your device, your choice.

SOVRN searches YouTube Music, YouTube, SoundCloud, Deezer, Apple Music and Audius at once and plays everything in one place. Synced lyrics, an equalizer, speed and pitch, playlists, liked songs, visualizers. Everything you do stays on your own computer.

## What you need

- Node.js 18 or newer (comes with npm)
- yt-dlp
- ffmpeg
- git (or just download the ZIP)

## Install on Windows

1. Open PowerShell and install the tools:
   ```
   winget install OpenJS.NodeJS.LTS
   winget install yt-dlp.yt-dlp
   winget install Gyan.FFmpeg
   winget install Git.Git
   ```
2. Close PowerShell and open it again so the new tools are found.
3. Download SOVRN:
   ```
   git clone https://github.com/Sirovael/SOVRN.git
   cd SOVRN
   npm install
   ```
   No git? Click the green Code button on this page, choose Download ZIP, unzip it, and open PowerShell inside the folder.
4. Start it:
   ```
   npm start
   ```

## Install on Linux

1. Install the tools.
   - Arch / EndeavourOS / Manjaro: `sudo pacman -S nodejs npm yt-dlp ffmpeg git`
   - Debian / Ubuntu / Mint: `sudo apt install nodejs npm ffmpeg git` then `pip install -U yt-dlp` (the apt version of yt-dlp is often too old)
   - Fedora: `sudo dnf install nodejs npm yt-dlp ffmpeg git`
2. Download SOVRN:
   ```
   git clone https://github.com/Sirovael/SOVRN.git
   cd SOVRN
   npm install
   ```
3. Start it:
   ```
   npm start
   ```

## Updating

Inside the SOVRN folder:
```
git pull
npm install
```
Keep yt-dlp up to date too, because YouTube changes often and old versions stop working:
- Windows: `winget upgrade yt-dlp.yt-dlp`
- Linux: update it with your package manager, or `pip install -U yt-dlp`

## Good to know

- Closing the window hides SOVRN to the system tray. Use Quit in the tray menu to close it completely.
- Space plays and pauses, Ctrl + arrows skip songs, L opens lyrics.
- Your liked songs, playlists and history are stored on your computer only.
- Private listening (in Settings) keeps your songs out of Most listened and Listening right now.

## Problems

- Songs won't play: update yt-dlp, then restart SOVRN.
- "yt-dlp" or "ffmpeg" not found: install them as shown above, then open a new terminal.
- npm install fails: check that `node -v` shows 18 or higher.
