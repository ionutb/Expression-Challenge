# Redesign a children's party game as a cartoon TV game show

You are the art director and illustrator for a web game. I attached screenshots of every current screen. Redesign the look, then create the image assets and save them to my Google Drive in a folder named `ExpressionChallenge`.

Use the screenshots to understand content and flow. Don't copy their style: the current look is white cards, lilac gradients and emoji, and I want to replace it.

Notes on the screenshots:
- There are 10 images, numbered `01` to `10`, one per screen. Each shows the desktop version on the left and the phone version on the right, on a grey backing that is not part of the design.
- The flat cartoon faces are placeholders for the live webcam and real photos of players. They are not game art.
- Main problems to fix: the camera is a small box halfway down a long page, the photo button is below it, and the countdown darkens and covers the player's face.

## The game

1 to 4 players, children with family, share one screen. On each turn the game reads out a silly situation ("A vampire bit into a lemon thinking it was an apple"). The player pulls the matching face at the webcam, by raising an open palm (3-second countdown) or pressing a button. The game scores the face from 0 to 100, the crowd cheers, and the next player goes. At the end there is a leaderboard and a gallery of everyone's photos.

- Interface language: Romanian, including ă, â, î, ș, ț
- Devices: laptop or TV in landscape, and phone in portrait
- Working title: Expression Challenge. The name may change.

## The concept

The player is the star of a cartoon TV game show, and the whole screen is the studio.

- **One host.** An original cartoon character who leads every screen: warm, theatrical, a bit clumsy, never mocking. The voice in the game is a booming, energetic show presenter. Design the host with a very flexible face, because funny faces are the point of the game. Keep the same proportions, colours and outfit in every image.
- **The camera is the studio's big screen.** The live webcam picture is the largest thing on the round screen and is built into the set, with the stage, lights and host arranged around it. It must not look like a video box placed on a card. The captured photo then stays in that same screen while the game scores it.
- **One continuous set.** Every screen is a different moment or camera angle in the same studio.

## Style

- Colourful and joyful, with taste: a limited palette used consistently, one clear focus per screen, and calm areas behind text.
- Aim for the finish of a well-made picture book or animated series: rounded shapes, confident silhouettes, soft lighting, a little texture.
- Suitable for ages 5 to 12, and still fun for the parents.
- Propose the palette yourself, with hex codes. Dark text on light areas, or the reverse, must have a contrast of at least 4.5:1.
- Avoid: emoji, purple gradients as the default background, glossy 3D stock looks, casino or gambling imagery, clutter, flashing effects, and anything scary.
- Don't imitate an existing show, character, brand or artist.

## Screens to design

| Screen | Screenshot | What must be there |
|---|---|---|
| Setup | `01`, `02` | Title area, player count (1–4), a nickname and avatar for each player, number of rounds, a big start button. Idea: the players are tonight's contestants. |
| Round, live camera | `03` | Active player, round progress, all scores, the situation text (up to about 70 characters), listen-again button, live camera, take-photo button, on/off switch for the raised-palm option |
| Countdown | `04` | 3-2-1 over the live camera. The player's face must stay visible. |
| Photo ready | `05` | The captured photo in the big screen, a score button, a retake button |
| Scoring | `06` | A short wait with suspense, such as a drum roll. The photo stays visible. |
| Result | `07`, `08` | Photo, score out of 100, 5 stars, a line of feedback, a next button. It needs a perfect-score version and a kind, funny low-score version. |
| Error | `09` | A friendly "technical difficulties" moment and a try-again button |
| Final | `10` | Ranking for up to 4 players, where everyone feels rewarded, a photo gallery grouped by player, a play-again button |

### Rules for the camera area

- Landscape layout: a 16:9 opening that takes at least half the screen width.
- Phone layout: a 3:4 portrait opening across nearly the full width, with the photo button reachable without scrolling.
- Decoration may only overlap the outer 6% of the opening. The centre holds the player's face, and the top must stay clear because the game looks for a raised hand there.
- The opening is a plain rectangle with rounded corners, so live video can sit behind the frame.

## Work in two phases

### Phase 1: direction, then stop

1. Host character sheet: front view plus 4 expressions
2. Palette with hex codes, and Google Fonts that support Romanian (one for headings, one for text)
3. Mockups at 1920×1080: setup, round with live camera, perfect result, final
4. Mockup at 1080×1920: round with live camera

Save these in `ExpressionChallenge/01-direction`, then **stop and ask me for approval**.

### Phase 2: production assets, after I approve

Match the approved direction exactly. Use these folders and file names.

**`02-backgrounds`** (each as `-desktop` 1920×1080 and `-mobile` 1080×1920; no characters, no text, calm in the middle)
- `bg-setup`, `bg-round`, `bg-result`, `bg-final`

**`03-stage`** (isolated)
- `camera-frame-desktop` with a 16:9 opening, and `camera-frame-mobile` with a 3:4 opening
- `curtain-left`, `curtain-right`, `spotlight`, `podium`, `scoreboard-panel` (blank)

**`04-host`** (isolated, full body, at least 1200 px tall, same scale)
- `host-welcome`, `host-presenting` (gesturing towards the big screen), `host-listening`, `host-countdown`, `host-drumroll`, `host-cheering`, `host-amazed` (perfect score), `host-encouraging` (low score), `host-oops` (error), `host-trophy`

**`05-players`** (isolated, 512×512)
- `player-1` to `player-4`: four playful contestant avatars that differ in shape as well as colour. Avoid tying them to a gender.

**`06-challenges`** (24 illustrations, 1200×900, one per situation below, named `challenge-01` to `challenge-24`)
- Show the character and the funny situation, but **keep the character's facial expression hidden or neutral** (from behind, covered, or cropped). The player has to invent the face, so the picture must not give the answer.

**`07-icons`** (isolated, 256×256, one consistent set)
- `icon-listen`, `icon-music-on`, `icon-music-off`, `icon-camera`, `icon-retake`, `icon-palm`, `icon-next`, `icon-replay`, `icon-star-full`, `icon-star-empty`, `icon-trophy`, `icon-medal-1`, `icon-medal-2`, `icon-medal-3`, `icon-medal-4`

**`08-logo`** (isolated)
- `logo-symbol`: a symbol with no lettering, readable at 48 px

### Rules for every asset

- **No text, letters or numbers inside production images.** The game adds all text in code. Placeholder text in the Phase 1 mockups is fine.
- "Isolated" means a PNG with a truly transparent background. If you can't produce real transparency, use a flat, solid `#00FF00` background with no shadow or glow on it, and don't use that green in the artwork. Never draw a fake checkerboard. For the camera frames, treat the opening the same way.
- Leave a small margin so nothing is cut off at the edges.

## The 24 situations

1. A pirate has just stepped on a toy building brick (generic, unbranded).
2. An astronaut realises they left the spaceship door open.
3. A vampire bit into a lemon, thinking it was an apple.
4. A wizard turned their own beard bright pink.
5. A ninja sneezed in the middle of a secret mission.
6. A dragon sneezed and singed its own eyebrows.
7. A detective discovers the suspect was their own reflection.
8. A cook put sugar in the soup instead of salt.
9. A king notices the crown is on back to front.
10. A ghost got scared by seeing itself in the mirror.
11. A robot accidentally sent its boss a heart emoji.
12. A mermaid found sand in her tail after a day at the beach.
13. A superhero got their cape caught in the lift door.
14. A cave dweller has just seen a microwave oven.
15. An explorer realises they are holding the map upside down.
16. A snowman heard that spring arrives tomorrow.
17. An alien tasted a pickle for the first time.
18. A clown finds out they left their red nose at home.
19. A pirate opened the treasure chest and found only odd socks.
20. A magician pulled their own half-eaten sandwich out of the hat.
21. A dinosaur tried yoga and heard a crack.
22. A submarine captain sees a fish giving them a dirty look.
23. An elf tasted the cookie and discovered it was for the dog.
24. A tourist waved at a statue, thinking it was the guide.

## Saving to Drive

Create `ExpressionChallenge` in my Google Drive with the subfolders above. When each phase is finished, list the files you actually saved. If you can't save something, or can only save it in a different format or size, tell me which files are affected.

Start with Phase 1 now.
