# Rearbound on Steam

`npm install`, then `npm run build` in this folder makes the Windows game in `out/Rearbound-win32-x64`. It runs offline, and keeps its save in `%APPDATA%\Rearbound\saves\save.json`.

It is the same game as on the web, with these differences: it starts in full screen (F11, Alt+Enter or Settings change that), Quit closes it, and three bikes have names of their own (at the end of `js/config.js`).

## Uploading

Put the App ID and Depot ID in `app_build.vdf` and run `steamcmd +login NAME +run_app_build <full path>\app_build.vdf +quit`, from the Steamworks SDK. Launch option: `Rearbound.exe`, Windows, 64-bit. Auto-Cloud: root `WinAppDataRoaming`, folder `Rearbound/saves`, pattern `save.json`. The store page is in `store/`.

## Not done

- The Windows build was made on Linux, where its Linux twin was tested. The `.exe` itself has not been run on Windows.
- It isn't signed, so running it outside Steam may show a SmartScreen warning.
- No Steam achievements, and the Steam overlay may not show over the game.
