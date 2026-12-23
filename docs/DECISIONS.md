# Decisions

- **D1. No account, no server.** Solo concept game. Saves stay in the browser; Settings can copy and paste a save.
- **D2. Desktop first.** Laid out for 1366x768 and 1024x640. A narrow window still works but is not the target.
- **D3. Ports.** Dev 5200, preview 4200, browser tests 5201.
- **D4. What is borrowed in spirit.** Pokemon Showdown: the bare battle screen with a running log, instant team building
  and everything unlocked. Two Worlds II: spells assembled from stackable cards with a carrier, an effect and modifiers.
  No names, art, text or numbers come from either.
- **D5. Real time became rounds.** One minute of a lasting effect is 3 rounds. Damage over time does 50% a round for 3
  rounds: more in total, but slower and it ignores armor.
- **D6. Elements cost a flat 4, 7 or 10.** Free elements made plain spells pointless and three-way mixes automatic.
- **D7. One Spray shot does 60%, not half.** At half power three shots cost double and did 1.5 times the damage before
  armor, so Spray lost to stacking Damage nearly everywhere.
- **D8. Turrets, walls and traps are turned into turns.** A turret fires twice a round, a wall soaks melee for 2 rounds, a
  trap springs on the next foe that acts.
- **D9. Near and far.** There is no map. A foe is either in reach or not, which is what gives Touch, Missile and Area
  different jobs. Touch is cheap because it leaves you exposed for the round.
- **D10. Control fills a meter that grows.** Losing a turn is strong in a one-boss fight, so each repeat needs more.
- **D11. Fights end.** Enrage from round 12, and repeated healing in one turn fades to 80% each time.
- **D12. Four things on the field at most.** Otherwise a turret farm is always the best plan.
- **D13. A mixed element uses the average of its bases against resistance**, so mixing is not a way around a weakness.
- **D14. Boss moves are hidden** unless Read, or Senses with Protection, shows them. That gives those cards a job.
- **D15. Boss 5 needs a plan.** Its scales learn your last element, so one good spell repeated is not enough.
- **D16. Not in FlashGames for now.** The owner chose to leave it out.
- **D17. Town contests are open sums.** Every bonus is listed line by line, because the point is to test the numbers.
- **D18. Flat shapes, no outlines.** The owner picked this look from three samples. Everything is drawn in code.
- **D19. The design notes are private.** `Base Info/` is git-ignored and never published.
- **D20. While foes act, pressing anything skips ahead.** A cast during the foes' turn would land on a picture that is
  about to change.
- **D21. Pointing at a spell plays it out on copies of the fight** (`src/core/trial.ts`) and shows the average, so a tester can
  see what a card changes without doing sums. The workshop does the same against a chosen boss.
