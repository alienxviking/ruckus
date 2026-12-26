// Words Anagram Rush never accepts or shows: slurs, sexual and scatological words. The
// generator (words.ts is built from ENABLE) drops them, and the tests check none slipped in.
// EXACT match whole words only. ROOTS match the word plus plain endings (-s, -es, -ed, -ing,
// -er, -y ...).
// PARTS match anywhere inside a word (only ones with no innocent uses).

export const EXACT =
  "butt butts spic spics cock cocks dick dicks jap japs tit tits nip nips poo poos pee pees peed bum bums cum cums fag fags gyp gyps wog wogs wop wops yid yids goy goys goyim gip gips nipple nipples erotica hooters raping lingam lingams penial";

export const ROOTS =
  "ass arse anal anus boob booby coon crap damn dong dago dyke faggot fagot fart gook hebe homo hump jew jism kike nazi negro nude paki pimp piss poop prick pube pubic pussy queer rape rapist retard sex semen sperm spaz titty teat tranny turd bonk boner erotic hooker horny incest lesbo nookie orgy phallus pecker scrotum testes testis weiner wiener crotch condom chink chinky kraut polack injun squaw redskin wetback coolie darkie darky honkie honky gringo harlot hussy skank bugger buggery bimbo trollop strumpet kinky smut lewd nudist nudism douche coital coitus";

export const PARTS = "fuck shit cunt nigg whore dildo wank jizz twat slut porn bitch bastard penis vagin orgasm masturb hymen clitor ejacul fellat erect nympho pervert sodom booty";

const ENDINGS = ["", "s", "es", "ed", "d", "ing", "er", "ers", "y", "ies", "ier", "iest", "ish"];

let roots: Set<string> | null = null;

/** True for a word Anagram Rush must never accept or show. */
export function isBlocked(w: string): boolean {
  if (!roots) {
    roots = new Set(EXACT.split(" ").filter(Boolean));
    for (const r of ROOTS.split(" ").filter(Boolean)) for (const e of ENDINGS) roots.add(r + e);
  }
  if (roots.has(w)) return true;
  return PARTS.split(" ").some((p) => w.includes(p));
}
