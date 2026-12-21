# Fishing Game | Product requirements

**Product scope · 21 December 2026**

A player opens the game on a phone, casts into a quiet lake and watches the bobber. A splash might lead to an ordinary catch, a new personal best or a fight with a fish they have never seen before. The long-term goal is to catch exceptionally large and rare fish.

This specification describes the full game. Section 8 defines the first playable build. Each milestone requires its own approved plan.

## Current scope

Milestone 0 covers the browser toolchain, a minimal scene, reproducible fixtures, review, quality checks and an independent audit. Gameplay and publication need separate approval. A working test scene establishes no claims about gameplay or phone performance.

## 1. Game direction

- Build a free, single-player game that runs entirely in the browser. No account, login, advertisements or microtransactions.
- Prioritise phones. Support short visits and open-ended sessions with automatic saving.
- Use a first-person view, stylised 3D environments, soft lighting and a visible fishing rod. Prioritise mobile performance over photorealism.
- Build anticipation through the wait for a bobber to dip. Use original environments, assets, characters and interface design.
- Use strict TypeScript, npm, Vite, Three.js with WebGL 2, Web Audio and IndexedDB. Keep the simulation deterministic and independent of browser services. Use a public GitHub repository and GitHub Pages for authorised static builds.

## 2. From cast to catch

1. Explore a location, choose a spot and enter fishing mode. Hide movement controls. In immersive mode, show only essential controls when needed.
2. Aim, hold to set casting distance and release. Temporary schools marked by ripples and jumping fish improve the chances of particular catches.
3. Wait 5–20 seconds for a bite. Signal the strike through bobber movement, a splash and optional vibration where supported.
4. Tap the bobber within an adjustable reaction window. Land ordinary small fish immediately. Larger or rarer fish trigger a fight.
5. Hold to reel, release to reduce tension and steer the rod against the fish’s movement. Fish run, change direction and tire. Too much tension snaps the line and too much slack lets the fish escape.
6. Show the catch, update the journal and personal records, award experience, automatically sell the catch and save progress. Show a rotating 3D model, species, rarity, weight, length and rewards. Celebrate records and exceptional catches with sound and visual effects. Keep ordinary results brief and allow a tap to dismiss.
7. Cast again manually or enable automatic recasting. The player always reacts to bites and fights fish.

### Fight duration targets

| Catch | Typical duration |
|---|---|
| Ordinary small fish | Immediate |
| Large common | 5–15 seconds |
| Rare | 15–30 seconds |
| Epic | 30–60 seconds |
| Legendary | 1–2 minutes |
| Mythic | 2–4 minutes |

Skill, equipment, species and individual size influence difficulty and duration. Uncommon fish and unusually large specimens still need tuning rules.

## 3. Skill, rewards and records

Fishing skill improves through practice up to a fixed cap. Higher skill helps players land difficult catches. Trophy hunting and personal records continue indefinitely. Spend earnings on rods, reels, lines, hooks and bait with distinct mechanical benefits. Equipment never wears out or permanently breaks. Achievements reward cosmetics.

The journal tracks discovered species, silhouettes of undiscovered species, catch counts, length and weight records, estimated rarity, and the location and conditions of each record. Track variants independently. Teach players about each species through repeated catches.

| Catches of a species | Knowledge unlocked |
|---|---|
| 1 | Name, appearance and description |
| 3 | Preferred bait |
| 5 | Preferred depth |
| 10 | Preferred time and weather |
| 25 | Advanced behaviour |
| 50 | Mastery and a cosmetic reward |

## 4. World and atmosphere

Select destinations on a world map and freely explore each one. Begin with Greenwood Lake. Unlock boats later for deeper water and exclusive species.

| Planned destination | Defining features |
|---|---|
| Greenwood Lake | Forests and wooden docks |
| Silvermist River | Flowing water, waterfalls and mossy rocks |
| Coral Bay | Tropical beaches and turquoise water |
| Frostpeak Lake | Snow-covered mountains and floating ice |
| Murkwater Swamp | Fog, ancient trees and mysterious wildlife |
| Emberfall Isles | Volcanic islands and glowing lava |
| Moonveil Grove | Bioluminescent plants and magical water |
| The Abyss | Deep ocean and mythical creatures |

A complete day lasts 60 real-world minutes. Dawn, dusk and night affect availability. Dynamic weather includes sunshine, overcast skies, light and heavy rain, thunderstorms, fog and snow where appropriate. Occasionally show fish through underwater silhouettes, motion and shadows.

Give each destination a distinct soundscape. Include water, wildlife, wind, rain, thunder, casting, splashing and reeling sounds, plus optional ambient music.

## 5. Fish and discovery

Start with five species in the first playable build, expand Greenwood Lake to approximately 20 and eventually exceed 200 across the world. Most fish are real species. Introduce fantasy creatures at higher rarities. Give species recognisable fighting behaviour, such as sustained resistance from carp and sudden runs and jumps from trout.

- **Catch conditions.** Account for location, depth, distance from shore, time of day, weather, bait or lure, skill, equipment, vegetation and underwater structures, temporary hotspots and chance.
- **Species rarity.** Use Common (white), Uncommon (green), Rare (blue), Epic (purple), Legendary (orange) and Mythic (red). Pair colours with labels or symbols.
- **Individual size.** Cluster sizes around each species’ typical range. Exceptionally large specimens become progressively rarer. A trophy specimen of a common species can be rarer than a legendary species.
- **Variants.** Include albino, melanistic, golden, iridescent, unusual markings and magical forms with distinct collection entries and probabilities.
- **Exceptional catches.** Allow extremely rare encounters, potentially one in 10,000 under eligible conditions. Exact odds and how to communicate them remain open.
- **Secret fish.** Let players discover clues to specific combinations of locations, times, weather and bait.
- **Named legends.** Give individual creatures distinctive appearances, lore and behaviour. Old Mossback, the Silver Ghost, the Drowned King and the Leviathan are working examples.

## 6. Controls and accessibility

Support portrait and landscape play, a virtual joystick and swipe-to-look. Aim for one-handed casual fishing in portrait. Provide desktop parity with mouse and keyboard, resizable windows, fullscreen and higher quality settings on capable hardware.

Offer colour-independent rarity indicators, adjustable interface and text sizes, reduced motion, adjustable bite windows, visual alternatives to audio cues, left-handed controls, independent volume controls, optional vibration and simplified fighting controls.

## 7. Saves, offline play and sharing

- Use IndexedDB for local saves. Support multiple slots, automatic backups and saving after every catch and significant action.
- Allow players to export and import save files for recovery and transfer between devices. Explain that clearing local browser data can remove local saves and backups. Keep exports independent of browser storage.
- Support installation as a progressive web app and offline play after the required files have downloaded. Players can also play directly in the browser.
- Generate downloadable trophy images with the fish, species, rarity, weight, length, location, date, estimated rarity and game branding. Offer the device’s native share menu where available.

## 8. First playable build and mobile performance

### First playable build

Build one polished section of Greenwood Lake. A player should be able to open the game on a phone, catch a fish, see it recorded and return later to the same journal. The first playable build comes after the separately approved foundations milestone.

| Area | What to demonstrate |
|---|---|
| Fishing | Five catchable species, hold-and-release casting, bite cues, ordinary catches and interactive fights with larger fish |
| Environment | Dynamic water and vegetation, a day and night cycle and environmental audio |
| Controls | Touch controls for casting, striking and fighting in portrait and landscape |
| Progress | A basic fishing journal, automatic saves and records that survive reopening the game |

Playtest the feel of casting, the clarity of bite cues and the balance between reeling and releasing. Expand Greenwood Lake after reviewing this experience. The wider world and remaining systems belong to later builds.

### Performance and downloads

- Target mid-range phones released within the last five years. Aim for 60 frames per second during play, with 30 as the minimum target on less powerful supported phones. Report measured results on physical devices separately from browser simulations.
- Offer Low, Medium, High and Ultra presets. Select an initial quality level automatically, support dynamic resolution scaling and allow manual overrides. Let players adjust shadows, reflections, vegetation and water detail, and enable battery-saving mode.
- Download only the files needed to begin playing. Fetch additional locations on demand. Offer a full download for players who want every location available offline.

### Interruptions and recovery

When a call or app switch interrupts the game, pause play, freeze the remaining bite window, preserve any active fight and save the session. Resume from that state when the player returns.

| Situation to test | Expected result |
|---|---|
| Switch apps during a bite and return after the normal reaction window | The player still has the time remaining when play paused. |
| Interrupt a fight and return | The same fish is still hooked. Tension and stamina have not advanced during the interruption. |
| Leave immediately after a catch and reopen | The catch and its rewards appear exactly once. |

### How to resolve trade-offs

In order of priority, favour gameplay enjoyment, smooth mobile performance, reliability and save integrity, visual quality and atmosphere, battery efficiency, download size and additional content. All mandatory quality checks remain in force.
