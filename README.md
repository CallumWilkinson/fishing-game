# Fishing Game

An original, mobile-first, single-player 3D fishing game set at Greenwood Lake.
Cast into a quiet lake, watch for a bite, land fish and build a collection.
Play in your browser with no game account, advertising or real-money
purchases. The game is designed to keep player progress locally on your device.

**[GitHub Pages development playtest](https://callumwilkinson.github.io/fishing-game/)**
(available after the first successful deployment). This playtest serves the
latest successfully verified and deployed main build. It may lag behind main
if verification or deployment fails. Open Settings to see the build revision.
The first Pages build previews the completed Milestone 2 lake environment;
playable controls, player saves and offline installation follow later.

**[Play the provisional manual demo](https://greenwood-lake-fishing-demo.promisingflounder2048.chatgpt.site)**

This is a work-in-progress playtest of the first playable build and early
Milestone 4 features, not a formal production release. The demo is ahead of the
code merged into this repository's main branch. Physical phone performance
and final milestone acceptance are still outstanding.

## What you can play in the provisional manual demo

- Cast, wait for a bite, strike and actively fight larger fish.
- Discover 20 fish species and record catches in a fishing journal.
- Earn experience and coins, upgrade equipment and unlock cosmetic rewards.
- Adjust graphics, ambience, reduced motion, interface size and left-handed
  controls.
- Return to local saved progress in the same browser.

### How to play

1. Adjust **Aim**, then hold **Hold to cast** and release to cast your line.
2. Wait for a bite, then tap the bobber or **Strike**.
3. When a larger fish fights, use **Hold to reel** and the steer buttons to
   bring it in while managing line tension, distance and stamina.
4. Open **Journal** to see your catches, discoveries, equipment and achievements.
5. Open **Settings** to customise graphics, ambience and accessibility. Sound
   starts only after you enable it.

Use a modern browser with WebGL 2 support. Saves are browser-local: clearing
site data can remove progress, and a different browser or hosting address has
its own save.

## How it was built

This project is an experiment in autonomous AI-assisted software engineering
and a practical exploration of how much code quality can be enforced
automatically. I define and approve the game requirements, architecture, acceptance criteria
and development workflow. AI agents implement and independently review
approved changes; I retain product decisions, protected-change approvals and
device playtesting.

The workflow is deliberately structured around small, approved
sub-milestones and pull requests:

- Clear requirements and acceptance criteria before implementation.
- Behaviour-driven tests, deterministic replay and one assertion per scenario.
- Independent code review and automated checks before eligible squash merges.
- Protected main branch, separate human and AI accounts, and owner approval
  for changes to security, quality controls and other protected files.
- A handover at each sub-milestone, with development paused for genuine owner
  approvals.

The checks include strict TypeScript, linting, formatting, dependency
boundaries, unit and browser tests, accessibility, visual regression,
coverage, mutation testing, download/rendering budgets, secret scanning,
dependency security and CodeQL. The aim is maintainable, reliable software,
not simply generating the most code.

## Technology and architecture

| Area        | Technology                                 |
| ----------- | ------------------------------------------ |
| Application | TypeScript and Vite                        |
| Rendering   | Three.js and WebGL 2                       |
| Audio       | Web Audio                                  |
| Local saves | IndexedDB and versioned Zod validation     |
| Testing     | Vitest, Playwright, fast-check and Stryker |
| Automation  | GitHub Actions and protected pull requests |

The seeded, fixed-step fishing simulation is separated from rendering, input,
audio, storage and wall-clock time. This makes gameplay replayable and permits
testing interruptions without relying on a browser frame rate. Original
procedural scenes and audio keep the footprint small.

See [the game specification](docs/spec.md), [architecture decisions](docs/adr/)
and [repository instructions](AGENTS.md).

## Development roadmap

Status as of 2 January 2027. A local implementation or a public playtest is
not the same as a merged, formally verified milestone.

| Milestone                           | Status                                                     | Remaining                                                                                                                                                    |
| ----------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0: Foundations and quality gates    | Complete                                                   | Maintain controls                                                                                                                                            |
| 1: Deterministic fishing simulation | Complete                                                   | Maintain regression coverage                                                                                                                                 |
| 2: Greenwood Lake environment       | Complete and verified                                      | Physical phone playtest in Milestone 3                                                                                                                       |
| 3: First playable build             | Gameplay and saves implemented in local candidate and demo | Merge 3.1–3.3 in order, balance, device playtest and 3.4 acceptance                                                                                          |
| 4: Progression and polish           | Early features in demo; development reached 4.3 locally    | Deliver discovery and progression; finish weather/accessibility, multiple saves/import/export/offline play, catch polish/trophy sharing and final acceptance |

Follow [pull requests](https://github.com/CallumWilkinson/fishing-game/pulls) and [repository progress](docs/progress.md)
for verified delivery. The preview link above will remain clearly labelled
until production release acceptance is complete.

## Run locally

Prerequisites: Node.js 24.x and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite (normally
`http://localhost:5173/fishing-game/`). To try the current checkout from a
phone on your local network, run `npm run dev -- --host 0.0.0.0` and use the
network address including `/fishing-game/`. The main branch may contain an
earlier environment preview rather than all playable demo features.

## Build and test

```sh
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

The production build is written to `dist/`. Browser tests cover portrait,
landscape and desktop layouts. Run the repository's full quality checks using
the instructions in [AGENTS.md](AGENTS.md).
