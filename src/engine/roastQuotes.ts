export const WIN_ROAST_QUOTES: readonly string[] = [
  'Congratulations on surviving an algorithmic coin-flip. Even a broken clock gets the NRR right twice a tournament.',
  'You won, mostly because the AI bot had a stroke picking its death bowler. Don\'t frame this scorecard.',
  'Winning a simulated T20 doesn\'t pay your rent. Go touch some real turf before your thumbs cramp up.',
  'Imagine flexing a virtual trophy while your actual batting average in gully cricket is still a single-digit tragedy.',
  'Two points on a digital table and zero applause in the real world. Your franchise owner just asked who forgot to turn off easy mode.',
  'You barely scrambled over the line against lines of code that don\'t even know what a yorker feels like. Keep that parade on hold.',
  'Congrats, your virtual XI clutched a win—shame that tactical genius never shows up when you\'re picking fantasy captains for real.',
  'A win is a win, even when the opposing bot practically bowled underarm half-volleys in the 19th over out of pity.',
  'Enjoy the dopamine hit while it lasts; nobody outside this screen knows or cares that your top order finally cleared the inner ring.',
  'That victory had all the grace of an inside edge past leg stump for four. Take the two points and hide the wagon wheel.',
  'Your simulated dugout is celebrating like they won the IPL final, ignoring that half your runs came from algorithmic wides.',
  'Wait till the Fair Play algorithm audits how many times you prayed for a misfield in that chase. Ugly wins still count, unfortunately.',
  'Nice two points. Too bad you can\'t convert Net Run Rate into actual career skills.',
  'Even a blindfolded tailender swings into a lucky six once a season—looks like your virtual roster just used up all its luck for the month.',
  'The bots threw that match harder than a Sunday league fielder with buttered gloves, and you still managed to make it look stressful.',
  'You outsmarted a deterministic RNG script. Truly, the greatest tactical mind since someone decided to bowl spin in the powerplay.',
  'Print that scorecard out and stick it on the fridge—because that\'s the closest your squad is getting to genuine silverware today.',
  'Congratulations on proving you can hoard expensive auction stars and still squeak past a bot running on reserve players.',
  'You beat the simulation, yet somehow your middle order still looks allergic to rotating strike against a part-timer.',
  'Go ahead and celebrate this simulated thriller; the post-match presentation only lasts until you remember there\'s zero prize money.',
];

export const LOSS_ROAST_QUOTES: readonly string[] = [
  'You just lost a text simulation to a bot that doesn\'t even have eyes. Maybe stick to Ludo.',
  'All that fake auction money spent just to get humbled in 12 overs. Your imaginary franchise owner wants his purse back.',
  'With batting collapses like that, even the Unsold Recall rejects are glad you skipped them.',
  'A tactical masterclass in losing from a winning position. At this rate, even the wooden spoon feels overqualified for your cabinet.',
  'Your bowling attack treated the opposition batters like VIP guests—free boundary buffets every single over.',
  'You hand-picked every single player in that XI and somehow still assembled a lineup allergic to chasing.',
  'Not even an Impact Sub could rescue that disasterclass; you needed an entirely different sport.',
  'That Net Run Rate didn\'t just dip—it dug a tunnel straight through the stadium pitch and vanished.',
  'The AI didn\'t even break a sweat beating you; it basically clicked random buttons and watched your middle order self-destruct.',
  'Three hours of auction spreadsheets for a scorecard that looks like an international phone number. Brutal.',
  'Your captaincy tactics had all the urgency of a Rain-Delay replay. Next time, try scoring runs instead of hoarding dot balls.',
  'Even the stadium DJ started packing up halfway through the chase because everyone saw that collapse coming.',
  'Congratulations on turning a marquee purse into an elite collection of walking wickets.',
  'Your death bowling plan appeared to be "throw it in the slot and hope the batter pulls a hamstring." Bold, ineffective strategy.',
  'If losing were an IPL Orange Cap stat, your top order would already have the trophy engraved by Match 2.',
  'That defeat was so one-sided the post-match interviewer ran out of polite cliches before the final over even finished.',
  'Every time the required run rate climbed past eight, your batters started playing defensive blocks like it was Day 5 of a Test match.',
  'Your auction strategy bought big names and tiny spines—zero clutch gene detected anywhere on that scorecard.',
  'At least nobody can accuse you of stat-padding, because your entire lineup politely declined to score any.',
  'Close the laptop, step away from the dugout, and apologize to the fictional fans who paid virtual tickets to watch that.',
];

export function pickRandomRoastQuote(
  outcome: 'WIN' | 'LOSS',
  rng: () => number = Math.random,
): string {
  const pool = outcome === 'WIN' ? WIN_ROAST_QUOTES : LOSS_ROAST_QUOTES;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx];
}
