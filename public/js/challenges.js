export const EXPRESSIONS = Object.freeze([
  'Un pirat tocmai a călcat pe o piesă LEGO.',
  'Un astronaut și-a dat seama că a uitat ușa navei deschisă.',
  'Un vampir a mușcat dintr-o lămâie crezând că e un măr.',
  'Un vrăjitor și-a transformat barba în roz aprins.',
  'Un ninja a strănutat chiar în mijlocul misiunii secrete.',
  'Un dragon a strănutat și și-a pârlit sprâncenele.',
  'Un detectiv a descoperit că suspectul era propria lui reflexie.',
  'Un bucătar a pus zahăr în supă în loc de sare.',
  'Un rege a observat că poartă coroana cu spatele în față.',
  'O fantomă s-a speriat când s-a văzut în oglindă.',
  'Un robot a trimis din greșeală un emoji cu inimioare șefului.',
  'O sirenă a găsit nisip în coadă după o zi la plajă.',
  'Un supererou și-a prins mantia în ușa liftului.',
  'Un om al cavernelor tocmai a văzut un cuptor cu microunde.',
  'Un explorator și-a dat seama că ține harta invers.',
  'Un om de zăpadă a auzit că vine primăvara mâine.',
  'Un extraterestru a gustat pentru prima oară o murătură.',
  'Un clovn a aflat că și-a uitat nasul roșu acasă.',
  'Un pirat a deschis cufărul și a găsit doar șosete desperecheate.',
  'Un magician a scos din pălărie propriul sandviș mușcat.',
  'Un dinozaur a încercat să facă yoga și a auzit un pocnet.',
  'Un căpitan de submarin a văzut un pește care îl privește urât.',
  'Un spiriduș a gustat prăjitura și a descoperit că era pentru câine.',
  'Un turist a făcut cu mâna unei statui crezând că e ghidul.'
]);

const challengeArtwork = [
  { character: '☠️', object: '🧱', face: '😬', characterColor: 'purple', faceColor: 'coral' },
  { character: '🧑‍🚀', object: '🚪', face: '😳', characterColor: 'blue', faceColor: 'teal' },
  { character: '🧛', object: '🍋', face: '😖', characterColor: 'purple', faceColor: 'green' },
  { character: '🧙', object: '🪄', face: '😮', characterColor: 'purple', faceColor: 'pink' },
  { character: '🥷', object: '💨', face: '😵', characterColor: 'blue', faceColor: 'teal' },
  { character: '🐉', object: '🔥', face: '😮', characterColor: 'green', faceColor: 'yellow' },
  { character: '🕵️', object: '🔎', face: '😐', characterColor: 'purple', faceColor: 'blue' },
  { character: '🍴', object: '🍰', face: '😬', characterColor: 'coral', faceColor: 'teal' },
  { character: '👑', object: '🔄', face: '😳', characterColor: 'yellow', faceColor: 'coral' },
  { character: '👻', object: '🪞', face: '😱', characterColor: 'blue', faceColor: 'purple' },
  { character: '🤖', object: '💛', face: '😐', characterColor: 'purple', faceColor: 'teal' },
  { character: '🧜', object: '🏖️', face: '😬', characterColor: 'teal', faceColor: 'coral' },
  { character: '🦸', object: '🚪', face: '😮', characterColor: 'coral', faceColor: 'blue' },
  { character: '🦴', object: '📺', face: '😮', characterColor: 'coral', faceColor: 'yellow' },
  { character: '🧭', object: '🗺️', face: '😕', characterColor: 'green', faceColor: 'purple' },
  { character: '☃️', object: '☀️', face: '😨', characterColor: 'blue', faceColor: 'teal' },
  { character: '👽', object: '🥒', face: '😖', characterColor: 'green', faceColor: 'green' },
  { character: '🤡', object: '🔴', face: '😟', characterColor: 'pink', faceColor: 'blue' },
  { character: '☠️', object: '🧦', face: '😕', characterColor: 'purple', faceColor: 'coral' },
  { character: '🎩', object: '🥪', face: '😮', characterColor: 'pink', faceColor: 'teal' },
  { character: '🦖', object: '🧘', face: '😵', characterColor: 'teal', faceColor: 'coral' },
  { character: '🚢', object: '🐟', face: '😠', characterColor: 'blue', faceColor: 'purple' },
  { character: '🧝', object: '🍪', face: '😬', characterColor: 'green', faceColor: 'pink' },
  { character: '📸', object: '🗿', face: '😐', characterColor: 'coral', faceColor: 'teal' }
].map(item => Object.freeze(item));

export const CHALLENGE_ARTWORK = Object.freeze(Object.fromEntries(
  EXPRESSIONS.map((challenge, index) => [challenge, challengeArtwork[index]])
));
