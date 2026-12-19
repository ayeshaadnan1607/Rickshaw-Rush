# Rickshaw Rush

A 2D top-down driving game, built with plain HTML, CSS and JavaScript. No build
step and no libraries are needed to play it in a browser.

## What is in the game

- A main menu with Play, Shop, Achievements, How to Play and Quit, the saved
  best score and the total money from all rounds.
- 3 maps: Bazaar (narrow road, many footpath pedestrians), Highway (wide road,
  fast traffic) and Old Town (twisty road with potholes). Map Select opens
  after Play; Highway and Old Town unlock with total money.
- A long straight street with lane markings that scrolls with the camera.
- A drivable rickshaw with smooth acceleration, braking, reverse and car-like
  steering. It drifts a little when you turn hard at speed.
- A camera that follows the rickshaw smoothly.
- Invisible walls at the edges of the map.
- Passengers: a glowing pickup marker, boarding when you slow down, a drop-off
  marker, and money for each trip. Each passenger has a type: Normal, Hurry,
  Fragile or Tourist.
- A combo multiplier: each delivery without a crash raises it from x1 up to
  x3. A crash resets it to x1.
- Weather and time of day: each round is Clear, Rain or Night. Rain and Night
  pay a 1.25x fare bonus.
- A Shop with 4 upgrades (Engine, Brakes, Body, Time Bonus, 5 levels each),
  4 rickshaw skins (Classic, Truck Art, Royal, Mint) and a Reset progress
  button. Money, upgrades, skins and progress are saved in `localStorage`.
- 3 missions per round, bonus money for each finished mission, and an
  Achievements screen with 16 achievements. Progress is saved and unlocks
  show a pop-up.
- A 90 second round. Each delivery adds 5 bonus seconds. Under 10 seconds the
  timer turns red, pulses and ticks.
- A 3-2-1 "Get ready!" countdown before the clock starts.
- AI traffic: cars, buses and bikes in four lanes. A little more of them, and
  faster, as the round goes on.
- No pedestrians cross the road and there are no potholes.
- Crashes cost money and 3 seconds. Five crashes end the round.
- A Driver View (`V`): a turned, close camera with a cabin overlay, and the
  normal top-down view.
- Engine, horn, crash, pickup, cash and timer sounds, plus quiet
  background music. Volume sliders and a mute button on the pause screen.
- Pause with Esc, a game-over screen with your score, Restart and Main Menu.
- A resizable window, F11 fullscreen, an app icon and the game name in the
  window title.

## Main menu

- `Play` starts a new round with the 3-2-1 countdown.
- `Shop` opens the upgrade and skin shop.
- `Achievements` opens the achievements list.
- `How to Play` shows the controls, with a `Back` button.
- `Quit` shows a short "Thanks for playing" screen with `Play again` and
  `Main Menu`. A web page cannot close its own tab, so this screen replaces a
  hard exit.
- The best score from earlier rounds and the total money from all rounds are
  shown under the title. They are kept in `localStorage`
  (`rickshawRush.bestScore` and `rickshawRush.progress`).
- After a round the results screen has three buttons: `Restart`, `Shop` and
  `Main Menu`.
- The controls appear for a few seconds at the start of the first round only.

## Maps

All map values are in `MAPS_CONFIG` at the top of `js/mapsConfig.js`: unlock
money, road width, road curve, colours, traffic and difficulty, potholes and
pedestrian count. Nothing else holds map numbers.

| Map | Unlock | Road | Traffic | Other |
| --- | --- | --- | --- | --- |
| Bazaar | Free | Narrow, straight | Slow, 4 cars | 18 footpath pedestrians, market stalls |
| Highway | Rs. 2,000 total money | Wide, straight | Fast, 6 cars | Guardrail posts, no pedestrians |
| Old Town | Rs. 5,000 total money | Twisty | Medium, 4 cars | 9 potholes, 3 footpath pedestrians, houses |

- `Play` on the main menu opens the Map Select screen. Pick an unlocked map to
  start a round on it. `Back` returns to the menu.
- A locked map shows `Locked` and its price. Selecting it shows a `Map locked`
  banner with the total money needed.
- Reaching the total money unlocks the map for good: the unlocked list is saved
  in `localStorage` (`rickshawRush.progress`), so it stays unlocked even if
  the money is spent in the Shop later.
- `Restart` on the results screen starts a new round on the same map. The
  chosen map is saved as the active map.
- Each map has its own colours, road side decorations (procedural, no image
  files) and traffic settings. Difficulty follows the traffic ramp of the map:
  spawn rate and speed rise over the round.
- On Old Town the road curves. The lanes, traffic, footpaths, pickup zones,
  drop-off zones and passengers all follow the curve. Potholes slow the
  rickshaw for a moment and shake the camera.
- Pedestrians on the Bazaar and Old Town footpaths walk along the footpath and
  never cross the road. Passengers and drop-offs always stand on a footpath on
  every map.
- Changing a map builds the new map from scratch and calls `dispose()` on the
  old traffic manager first: all vehicles, walkers, potholes, pools and the
  old layout and camera are dropped. A new round also starts clean.

## Shop, upgrades and skins

All prices and effects are in `PROGRESS_CONFIG` at the top of
`js/progressConfig.js`.

- Every fare and every mission bonus adds to the saved total money. The round
  money and the best score stay separate.
- `Engine`: 5 levels, +5% top speed per level.
- `Brakes`: 5 levels, stronger brakes and a shorter stopping distance.
- `Body`: 5 levels, a crash costs 10% less money and time per level.
- `Time Bonus`: 5 levels, +1 second per delivery per level.
- Each upgrade has 5 levels with an increasing price. The shop shows the
  current level, the current and next effect, and the price. `MAX` means the
  top level.
- Buying deducts the total money and the upgrade applies in the next round.
- Skins: Classic (free), Truck Art (painted rickshaw in red, teal and yellow),
  Royal and Mint. A skin is unlocked with money. Owned skins can be selected
  and the active skin is used in the next round.
- `Reset progress` asks for confirmation, then deletes the money, upgrades,
  skins, achievements and stats.

## Missions and achievements

All missions, rewards and achievements are in `PROGRESS_CONFIG` in
`js/progressConfig.js`.

- Each round picks 3 missions at random from the mission list, for example
  `Deliver 5 passengers`, `Complete a round without a crash`, `Reach a x3
  combo` or `Earn Rs. 1,000 in one round`.
- The 3 missions show on the `Get ready!` start screen and on the pause
  screen.
- A finished mission pays its bonus at once (to the round money and the saved
  total money) and shows a `Mission complete!` banner.
- The Achievements screen has 16 achievements, such as First Fare, Regular
  Driver (10 deliveries), Rickshaw Veteran (50 deliveries), Combo Master, Big
  Earner, Careful Driver, All Weathers (a crash-free round in Clear, Rain and
  Night), Night Owl, Rain Rider, Tuned Up, Full Throttle, Style Icon, Mission
  Runner, Mission Pro, Tourist Guide and Seasoned Driver.
- Locked achievements show `?` in place of the name and rule. Unlocked ones
  show the name and rule.
- An unlocked achievement shows an `Achievement unlocked!` pop-up banner.
- All progress survives a page refresh and stays in `localStorage`
  (`rickshawRush.progress`).

## Sound

All sounds are CC0 (public domain) files, so they are free to use and to share.
The files are in `assets/audio/`.

| File | Used for | Source |
| --- | --- | --- |
| `engine.ogg` | Looping engine; the pitch rises with speed | "Car Sound Effects Pack (Low Quality)" by GGBotNet, <https://opengameart.org/content/car-sound-effects-pack-low-quality> |
| `horn.ogg` | Horn (`Space`) | Same pack by GGBotNet, <https://opengameart.org/content/car-sound-effects-pack-low-quality> |
| `pothole.ogg` | Bump sound, not used at the moment | Same pack by GGBotNet (the hood-close sound), <https://opengameart.org/content/car-sound-effects-pack-low-quality> |
| `crash.ogg` | Crash | "Crash Collision" by qubodup, <https://opengameart.org/content/crash-collision> |
| `pickup.ogg` | Passenger gets in | "Interface Sounds" by Kenney (confirmation 001), <https://opengameart.org/content/interface-sounds> |
| `cash.wav` | Drop-off payment | "Plingy Coin" by Fupi, <https://opengameart.org/content/plingy-coin> |
| `tick.ogg` | One tick per second under 10 seconds | "Interface Sounds" by Kenney (select 001), <https://opengameart.org/content/interface-sounds> |
| `music.mp3` | Looping background music at low volume | "Happy Loop" by wipics, <https://opengameart.org/content/happy-loop> |

Every source above is licensed CC0. Kenney asks for credit, but does not
require it.

### Use your own music

The game always plays `assets/audio/music.mp3`. To use another song, replace
that file with your own MP3 and keep the name `music.mp3`. No code change is
needed.

- Use a song that you own or that is licensed for this use. Do not download a
  commercial song from the internet.
- The music starts at a low level, because it is background sound. To make it
  louder, pause the game and move the `Music` slider to the right.
- The song loops from the start when it ends.

- Music and the engine loop use audio elements. The short effects use a small
  pool of voices, so overlapping sounds do not cut each other off.
- Browsers block sound until the first click or key press. The game starts the
  sound on the first input.
- `Esc` pauses the round and opens the sound controls:
  - `Music` slider: background music volume.
  - `Effects` slider: horn, crash, pickup, cash and tick volume. The
    engine follows this slider too.
  - `Mute sound` turns everything off and on. The slider positions are kept.
- The settings are saved in `localStorage` (`rickshawRush.audio`).
- The levels are at the top of `js/audio.js`.

## Window, icon and fullscreen

- The game fills the browser window and redraws at the new size when the window
  changes, so it is always resizable. The desktop build opens at 1280x720 and
  can shrink to 800x600.
- `F11` switches fullscreen on and off (in a browser, and in the desktop build).
- The window title is `Rickshaw Rush`.
- The app icon is `assets/icons/icon.svg`, with `assets/icons/icon.png` for the
  desktop build. `node tools/make-icon.mjs assets/icons/icon.png` rebuilds the
  PNG.

## Passenger trips

1. A passenger waits on a footpath beside the road, inside a glowing green
   ring. Passengers never stand on the road.
2. A glowing zone marks the road edge next to the passenger. Drive into that
   zone and slow below about 110 px/s to let them in. You stay on the road.
3. A blue drop-off marker appears far away, also on a footpath. Follow the
   arrow if it is off screen.
4. Stop in the blue zone at the curb to get paid. The fare grows with the trip
   distance, and a tip is added if you are quick. The money floats up as
   `+Rs. 250`.
5. A new passenger appears at once.

The footpath is the tan paving strip beside each curb, so it is easy to tell
apart from the grey sidewalk and the dark road. The footpath areas and the
pickup zones are defined in `FOOTPATHS` in `js/scenes/mainScene.js`.

The money and the objective show in the top corners of the screen, and the
round timer sits at the top centre.

## Passenger types and combo

All values are in `PASSENGER_CONFIG` at the top of `js/passengerConfig.js`.

| Type | Colour and badge | Rule |
| --- | --- | --- |
| Normal | Pink, `N` | Standard fare and time. |
| Hurry | Orange, `H` | Pays 1.5x the fare. The trip has a tighter time limit, shown by a small countdown above the rickshaw and in the HUD. If the countdown reaches 0, the passenger leaves with no fare. |
| Fragile | Violet, `F` | A crash during the trip costs double money. |
| Tourist | Teal, `T` | A longer route (at least 1.6x the normal distance) with 2x the fare. |

- The waiting passenger's type is picked at random when the passenger
  spawns. The type shows as a coloured body, a badge letter and a name tag.
- While a passenger is on board, the HUD shows the type and its rule on the
  left side. A Hurry passenger also shows the seconds left.
- Combo: each finished delivery raises the multiplier by one step:
  x1, x1.5, x2, x2.5, x3. Any crash resets it to x1. The combo multiplies
  the fare and the tip. It shows under the crash counter, and it pops with a
  short glow when it rises.

## Weather and time of day

- Each new round picks Clear, Rain or Night at random (about one third each).
  The weather shows as a small icon and name in the HUD, on the left side.
- Rain: blue streaks fall across the screen, the screen darkens a little, and
  the road is slippery. The rickshaw slides more and brakes more slowly. Rain
  pays a 1.25x bonus on the fare and tip.
- Night: the scene is dark, with a lit circle around the rickshaw and a
  headlight cone in front of it. Traffic shows yellow headlights and red tail
  lights. Night pays a 1.25x bonus on the fare and tip.
- Clear: normal grip, normal light and no bonus.
- The rain has a capped number of streaks (`maxDrops` = 160), so the frame
  rate stays smooth.

All values are in `WEATHER_CONFIG` at the top of `js/weatherConfig.js`: the
chance of each condition, the fare bonus, the darkness, the headlight cone,
and the road feel (`slide` above 1 = more sliding, `brake` below 1 = longer
braking distance).

## Camera and zoom

- The camera follows the rickshaw and looks a little ahead of it, in the
  direction of travel, so oncoming traffic comes into view sooner.
- There are three zoom levels: `Close`, `Normal` and `Wide`. `Normal` is wider
  than the old fixed view, and it is the default.
- Press `C` to go to the next level, or use the mouse wheel: one notch moves
  one level. The zoom eases to the new level with a short tween.
- The zoom levels, the zoom smoothing and the look-ahead distance are in
  `CAMERA` in `js/camera.js`. The HUD shows the current level and the controls.

## Driver View

- Press `V` to switch between the normal top-down view and Driver View. The HUD
  shows the view name and the key. In Driver View the zoom keys do not change
  the view; press `V` again for the normal view and its Close, Normal and Wide
  levels.
- In Driver View the camera turns with the rickshaw, so the rickshaw always
  faces up the screen. The camera sits ahead of the rickshaw, so the rickshaw is
  in the lower third and more road shows in front than behind.
- The view eases across in a short tween, and the zoom is closer than `Close`.
  It uses a fixed Driver View zoom of 1.4, so it is not one of the three levels.
- A cabin overlay draws the dashboard, the handlebar and the windshield frame
  on top of the road. The road ahead stays clear.
- The HUD, the timer, the money, the crash counter and the objective arrow stay
  upright and do not turn with the camera. The arrow still points at the pickup
  or drop-off marker.
- The road shakes a little at high speed, and a crash shakes the view more
  than in the normal view.
- The camera offset, the rotation smoothing, the shake strength and the cabin
  opacity are in `DRIVER` in `js/camera.js`. Steering is the same in both views.

## Traffic

- Vehicles drive in the four lanes, two lanes each way. At most 5 are on the
  screen at once. A vehicle that drives out of view goes back into a pool and is
  reused, so nothing piles up.
- Vehicles spawn about every 1.5 seconds at the start, then a little faster. The
  traffic gets faster over the round and levels off at the values in `TRAFFIC`
  in `js/trafficManager.js`.
- Pedestrians are turned off (`maxPedestrians: 0`), so nobody walks onto the
  road. The horn still sounds when you press `Space`.
- Potholes are turned off (`potholes: 0`), so the road is clear.
- A crash costs Rs. 100 and 3 seconds, and shows a red `-Rs. 100`. The rickshaw
  bounces back and blinks for 1.5 seconds, so one crash counts once. Five crashes
  end the round with `Too many crashes!`.
- The crash counter sits under the money. All traffic values (spawn rate, speed,
  counts, crash cost) are at the top of `js/trafficManager.js`.

## Round, pause and game over

- A round lasts 90 seconds. Each drop-off adds 5 seconds (plus the Time Bonus
  upgrade).
- When the time is under 10 seconds the timer turns red, pulses and ticks.
- At 0 the rickshaw stops and the game-over screen shows the money you earned,
  the number of deliveries and the best score. The best score is kept in
  `localStorage` (`rickshawRush.bestScore`), so it survives a reload.
- `Restart` starts a new round with the money, the clock, the deliveries and the
  rickshaw back at the start. `Main Menu` goes back to the start screen.
- `Esc` pauses the round. The clock and the rickshaw stop. The pause screen
  shows the 3 active missions, the sound controls, `Resume` and `Quit`. Press
  `Esc` again or click `Resume` to continue. `Quit` leaves the round.

## Controls

| Key | Action |
| --- | --- |
| `W` or `Up` | Accelerate |
| `S` or `Down` | Brake, then reverse |
| `A` / `D` or `Left` / `Right` | Steer (only while moving) |
| `C` | Next zoom level (Close, Normal, Wide) |
| `V` | Driver View on or off |
| Mouse wheel | Zoom in or out, one level per notch |
| `Space` | Sound the horn |
| `Esc` | Pause or resume the round |
| `F11` | Fullscreen on or off |

## Run the project in a browser

The game uses ES modules, so open it through a local web server. Opening
`index.html` directly from the file system will not work in most browsers.

### Option 1: Python (already on most systems)

Run this in the project folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

### Option 2: Node.js

Run this in the project folder:

```bash
npx serve .
```

Then open the address that it prints.

## Windows desktop build (.exe)

This is an HTML game, so it has no export templates like a game engine does.
The desktop build uses Electron: a small program that opens the same game in a
window. `electron-builder` packs that program and the game into a Windows
`.exe`. The first build downloads the Electron runtime for Windows. That runtime
is the "export template" here.

The project is already set up:

- `package.json` holds the build settings, the window targets and the file list.
- `electron/main.cjs` opens the window at 1280x720, keeps the window resizable
  and serves the game over `app://`.
- `assets/icons/icon.png` is the app icon (512x512).

### Exact steps

1. Install Node.js 20 or newer from <https://nodejs.org> on the Windows PC.
2. Open a terminal in the project folder (the folder with `package.json`).
3. Install the tools. This downloads Electron and the packer, about 200 MB:

   ```bash
   npm install
   ```

4. Start the desktop build to check it:

   ```bash
   npm start
   ```

   A 1280x720 window opens with the game. `F11` makes it fullscreen. Close the
   window to stop it.

5. Build the `.exe`. This downloads the Windows Electron runtime on the first
   run:

   ```bash
   npm run dist:win
   ```

6. The build lands in `dist\`:
   - `dist\Rickshaw Rush 1.0.0.exe` is the portable single file. Copy it
     anywhere and double-click it to play.
   - `dist\Rickshaw Rush Setup 1.0.0.exe` is the installer. It adds a Start menu
     entry and a desktop shortcut.

Notes:

- Build on Windows. A build on Linux or macOS needs Wine, which the steps above
  do not use.
- The first build needs internet access. Later builds reuse the cached runtime.
- `dist/` and `node_modules/` are build output and are not part of the game
  source.
- To change the version, edit `version` in `package.json`. The file names in
  `dist\` follow it.
- To change the icon, replace `assets/icons/icon.png` with another 512x512 PNG
  and build again.

## Project layout

```
index.html                 page shell, title, icon and canvas
css/style.css              page and canvas styles
js/main.js                 game loop, setup, screens, input and draw order
js/input.js                keyboard input
js/audio.js                sound, music, volume settings and mute
js/camera.js               smooth follow camera, look-ahead, zoom and Driver View
js/gameManager.js          money, round clock, crashes, combo, game state and best score
js/passengerConfig.js      passenger types, fares, time limits and combo steps
js/weatherConfig.js        weather types, fare bonus, darkness, rain and road feel
js/weatherScene.js         weather pick, rain streaks, night shade and headlight cone
js/mapsConfig.js           the 3 maps: unlock money, road shape, colours, traffic, potholes, people
js/progressConfig.js       shop prices and effects, skins, missions and achievements
js/progress.js             saved total money, upgrades, skins, maps, achievements and stats
js/missions.js             the 3 missions of a round and their rewards
js/trafficManager.js       traffic, crashes and difficulty
js/hud.js                  money, timer, crashes, combo, passenger, weather, notice, banner, hint and arrow
js/ui.js                   small drawing helpers for the full-screen screens
js/debugOverlay.js         optional frame and object counters (?debug=1)
js/scenes/menuScene.js     main menu and the How to Play card
js/scenes/cabinScene.js    the Driver View cabin overlay (dashboard, handlebar)
js/scenes/mainScene.js     one map layout from MAPS_CONFIG: curved road edges, footpaths, drawing and decor
js/scenes/playerScene.js   the rickshaw: state, physics and drawing
js/scenes/passengerScene.js  pickup and drop-off markers, fare and effects
js/scenes/vehicleScene.js  one AI vehicle: sizes, speed, drawing and night lamps
js/scenes/pedestrianScene.js  one pedestrian, not used at the moment
js/scenes/potholeScene.js  one pothole, not used at the moment
js/scenes/startScene.js    the 3-2-1 "Get ready!" countdown
js/scenes/pauseScene.js    the pause overlay, sound controls and buttons
js/scenes/resultsScene.js  the game-over and quit screens with the score
js/scenes/shopScene.js     shop screen: upgrades, skins and Reset progress
js/scenes/achievementsScene.js  achievements screen with locked and unlocked rows
js/scenes/mapScene.js      Map Select screen after Play: 3 maps, previews and locked states
assets/audio/              CC0 sound and music files
assets/icons/              app icon (SVG and PNG)
electron/main.cjs          desktop window for the Windows build
tools/make-icon.mjs        rebuilds the PNG icon
package.json               desktop build setup (Electron and electron-builder)
```

## Debug counters

Add `?debug=1` to the address to show the frame rate, the draw time and the
live object counts in the corner. Without it the game draws no counters.
