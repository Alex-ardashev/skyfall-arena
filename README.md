# Skyfall Arena

[Play Skyfall Arena](https://skyfall-arena.pages.dev/)

Skyfall Arena is an anime-style 3D fighting game built with Three.js. Choose a fighter, survive five waves and defeat five bosses. The game supports keyboard, mouse and touch controls. It requires WebGL 2.

Select **Kaede** (1) or **Lyra** (2). Move or attack to start. Press H for controls. Press Esc to pause. Select **Restart & choose** to change your fighter and start again.

## Campaign

Survive each wave until the timer ends. The remaining enemies and their projectiles disappear. Defeat the boss to complete the level.

| Level | Arena | Wave | Boss | HP | Damage per attack |
| --- | --- | --- | --- | ---: | ---: |
| 1 | Sky Citadel | 25 s | Veyr, Lord of Ash | 1,950 | 135–209 |
| 2 | Frostfall | 30 s | Iria, Frost Oracle | 3,100 | 175–254 |
| 3 | Moonveil | 35 s | Neris, Soul Binder | 4,100 | 205–297 |
| 4 | Sunspire | 40 s | Torun, Sun Titan | 5,200 | 240–372 |
| 5 | Underworld | 45 s | Azra, Eclipse Sovereign | 6,600 | 275–426 |

Each wave and boss fight starts with full health and a full ultimate charge. Kaede has 1,000 HP. Lyra has 650 HP. Defeat enemies to increase your power. Choose a talent after each of the first four levels. You keep your power and talents between fights.

The bar beside your portrait shows your current and maximum HP. The top bar shows the remaining wave time or the health of the boss. The thin gold bar shows the guard.

Press Q at full charge. Kaede uses Solar Trinity for eight hits. The last hit also damages nearby enemies. Lyra casts Tempest against all active enemies. The timer continues during the attack.

If you lose, select **Retry wave** or **Retry boss** to return to the start of that fight. Defeat Azra in level 5 to win the campaign.

## Wave enemies

Only Kaede can reflect attacks. Lyra must evade them.

- **Brawlers** move close to you. They alternate between quick jabs and slower hooks. Move out of the red circle or reflect the punch.
- **Blue mages** keep their distance. When the blue line becomes bright, their aim is fixed. Move off the line, jump over the bolt, or reflect it. From level 2, mages alternate between bolts and lightning strikes.
- **Red brutes** join the fight in level 3. Jump over their shockwaves or reflect them. Lift a brute to break its guard.

## Boss fights

Each boss attacks faster below half health. Bosses 2 through 5 restore their guard at that point. The camera follows both fighters. Drag to turn it. Press F to center the view.

- **Veyr** jumps before Ashfall. Jump over the shockwave or reflect it with R.
- **Iria** fires five bolts, then teleports. Move inside the blue ring for Whiteout. Move outside the red circle for Rupture. You cannot parry either attack. Below half health, her fan has seven bolts.
- **Neris** calls two mages at 75% HP and two more at 40%. Use your ultimate to hit the group. Watch for Whiteout below half health.
- **Torun** delays his hook after two quick punches. Jump over both rings of Twin Quake or reflect the first ring to stop the second. Below half health, move away after Twin Quake to avoid Rupture.
- **Azra** combines melee attacks, lightning and five bolts. Below half health, expect Whiteout, Twin Quake, seven bolts and Rupture.

- With Kaede, press E to close the gap. Hold J for three cuts. Use Shift to dodge.
- With Lyra, hold J as you move. Use Blizzard while the boss recovers.
- Use special attacks, parries or sword cuts during recovery to reduce the gold guard bar. Basic cuts against a raised guard and normal Fire Ray hits do little damage and cannot break the guard. A perfect parry breaks the guard immediately.
- When the bar is empty, attacks do more damage for up to 2.35 seconds. Kaede can lift the boss. Lyra can freeze the boss.

## Kaede

Start near an enemy. Try **J → E → J → J → J → E**. In a duel, wait for **Lift** before you press E. You can hold J for the three air hits. Press the last E before you land.

| Input | Result |
| --- | --- |
| J or left mouse button | Hold for three cuts. The third cut, Reaper, hits nearby enemies and interrupts punches. |
| E → J | Lunge at one enemy. Press J on contact to start the ground combo. |
| J → E or J → Space | When the E button shows Lift, use Rising Cut. In a duel, hit the boss during recovery or after a guard break. |
| J → J → J in the air | The first two hits keep the enemy in the air. The third, Skyfall, sends the enemy down. |
| E in the air | Plunge to the ground. After an air hit, E activates Meteor. Each air hit increases its damage and range. |
| Shift → J → E | Dash, use Rush to hit nearby enemies, then lift them. |
| R or K → J | Parry, then use Riposte. A perfect parry makes Riposte stronger. |

## Lyra

Lyra has 650 HP and cannot parry. Hold J while you move. Only Blizzard requires you to stand still.

| Input | Spell | Effect |
| --- | --- | --- |
| J or left mouse button | Fire Ray | Fire immediately. Hold to fire every 0.38 seconds up to 28 meters away. The ray pierces enemies and deals double damage to frozen targets. |
| E | Frost Nova | Destroy bolts within 6 meters. Push nearby enemies away and freeze them for 1.65 seconds. |
| R or K | Blizzard | Stand still for 0.8 seconds. You take full damage. Five pulses of ice then strike the marked area. |
| Shift | Blink | Move up to 7 meters. Hold a direction to aim. Without a direction, Lyra looks for open space away from attacks. |
| Q | Tempest | At full charge, strike all active enemies immediately. Base damage against bosses is fixed at 420 before critical hits. |

**E → R → J** breaks a full guard. Frost Nova chills targets for two seconds, even if a guard prevents freezing. Land the first Blizzard pulse on a chilled target for double damage. This unlocks Shatter for 2.5 seconds. Your next Fire Ray is twice as wide and deals five times its normal base damage.

Blizzard targets a chilled enemy first, then an enemy mage. Hold a direction to aim. You cannot use another spell during the cast. A hit, jump or Blink interrupts it. Wait 1.2 seconds to try again after an interruption. A successful cast has a five-second cooldown from the start of the cast.

**Blink** has one charge. Wait 1.8 seconds between uses. Blink when the button flashes to avoid damage for 0.32 seconds. For two seconds after Blink, Fire Ray targets enemy mages first.

## Combos

Your rank depends on the variety of your last six successful moves. The three ground cuts count as one attack type. The first hit and repeated attacks give 4% ultimate charge. Change the attack type to gain 10%. A parry gives 15%. A perfect parry gives 25%. The ultimate cannot charge itself.

Each move adds charge only once, even if it hits several enemies. If an enemy hits you, the combo ends. It also ends after 2.7 seconds without a hit.

## Controls

- Use WASD to move. Drag with the right mouse button to look around. Press F to face the nearest enemy.
- With Kaede, tap R or K for a 0.28-second guard. Hold for up to 0.8 seconds. The gold ring shrinks as the guard expires.
- A guard returns the first hit. A bolt flies back to its caster. Other attacks cause damage and stun the attacker immediately. Press during the white flash in the last 0.12 seconds for 60% more return damage.
- After a successful guard, release the button and press again to guard immediately. After a miss, wait 0.45 seconds.
- Press Space to jump. Press Space again to jump higher. Use Shift to dash or blink. Without a direction, Kaede dashes to the side.
- Press Q at full charge to use your ultimate. Hit enemies to restore the charge.
- Press N to switch music on or off. Press M to mute all sound. Press Esc to adjust the music volume or switch off blood effects.

On a touch screen, use the stick and action buttons. Drag the view to turn.

## Development

Use Node.js 22.12 or later and npm.

```sh
git clone https://github.com/Alex-ardashev/skyfall-arena.git
cd skyfall-arena
npm ci
npm run dev
```

Open the local address that Vite prints. To build the offline version, run `npm run build`. Open `dist/index.html` in a browser. This file includes the game and its assets.

The game uses Three.js, Cinzel, and Nunito Sans. It generates the fighters, garden, and sound effects at run time. See the [landscape and marble textures and their prompts](./textures/README.md).

The renderer uses moving shadows, real-time reflections, and HDR lighting on supported devices. If the frame rate stays below 44 FPS for two seconds, the game reduces the 3D resolution. The controls and text stay at full resolution.

The original track “Redline” runs at 160 BPM. Drums, bass, distorted guitars, and synthesizers play in sync. Reach rank S, make a perfect parry, or use your ultimate to hear the full mix. The music continues while you choose a talent.

## Portraits

The built-in imagegen tool created [Kaede’s portrait](./kaede.jpg). The game uses a 256-pixel copy.

> Square full bleed anime RPG portrait. Close-up of an original adult anime swordswoman, centered face turned slightly to the right, bright turquoise eyes, confident gaze, midnight indigo bangs, long high ponytail with a crimson bow, gold star hairpin, ivory and indigo collar. Crisp cel shading, blue highlights, pale turquoise sky. Fill the frame with her face. No text or border.

The built-in imagegen tool created [Lyra’s portrait](./lyra.jpg) with this prompt.

> Square full bleed anime RPG portrait. Close-up of an original adult woman mage, Lyra. Center her face, turned slightly to the left. Luminous violet eyes, confident gaze, long silver hair with cool lilac shadows and windswept bangs. A delicate gold crescent hairpin. A high dark violet collar with gold trim. Crisp cel shading and fine dark linework. Pale lavender sky with a few sparks. Fill the frame with her face. No text or border.

## License and assets

The [MIT license](LICENSE) covers the game source code. The character portraits, textures and music are separate assets. You can use them to build and play this game locally. The code license does not grant permission to redistribute these assets.

Three.js uses the MIT license. Cinzel and Nunito Sans use the SIL Open Font License 1.1. The npm packages include their respective notices.
