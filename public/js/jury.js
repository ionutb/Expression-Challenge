// How the judges look and talk. Their grades come from the server (server/services/jury.js).
// `standIn` is shown until a judge has a picture.
const JUDGES = Object.freeze({
  granny: {
    name: 'Bunica Zâmbilica',
    standIn: '👵',
    great: ['Vai, ce talent, puiule!', 'Te-aș pune în ramă!', 'Bravo, ai luat-o pe bunica!'],
    good: ['Frumos, puiule!', 'Tare bine, dragul bunicii!'],
    hint: text => `${text}, puiule!`
  },
  count: {
    name: 'Contele Strâmbă-Nas',
    standIn: '🧐',
    great: ['Recunosc: magnific!', 'Mi-a căzut monoclul!', 'În sfârșit, artă adevărată!'],
    good: ['Hm. Acceptabil.', 'Nu e rău. Nu e rău deloc.'],
    hint: text => `Hm! ${text}!`
  },
  jeanClaude: {
    name: 'Jean Claude',
    standIn: '😎',
    great: ['Oh là là! Magnifique!', 'Voilà! Grimasă de campion!', 'Formidable, mon ami!'],
    good: ['Très bien, mon ami!', 'Pas mal! Ai stil!'],
    hint: text => `Mon ami, ${text[0].toLocaleLowerCase('ro')}${text.slice(1)}!`
  },
  jimmy: {
    name: 'Jimmy',
    standIn: '🦗',
    great: ['Cri-cri! Sar în sus de bucurie!', 'Ascultă-ți greierul: ești grozav!', 'Cri-cri-bravo!'],
    good: ['Cri-cri! Frumos lucrat!', 'Greierul aprobă!'],
    hint: text => `Cri-cri! ${text}!`
  }
});

// Gemini's own score and comment. The server counts it as half of the total.
const PRESIDENT = Object.freeze({ id: 'president', name: 'Președintele juriului', standIn: '🎩' });

const HINTS = Object.freeze({
  more: {
    mouthOpen: 'Deschide gura mai mare',
    lipsPressed: 'Strânge buzele mai tare',
    teethShown: 'Arată mai mulți dinți',
    lipsPuckered: 'Țuguie buzele mai mult',
    lowerLipUp: 'Împinge buza de jos în sus',
    mouthCornersDown: 'Lasă colțurile gurii în jos',
    smile: 'Zâmbește mai mult',
    browsRaised: 'Ridică sprâncenele mai sus',
    innerBrowsRaised: 'Ridică sprâncenele la mijloc',
    browsLowered: 'Încruntă-te mai tare',
    eyesWide: 'Fă ochii mai mari',
    eyesTight: 'Strânge ochii mai tare'
  },
  less: {
    mouthOpen: 'Închide gura',
    lipsPressed: 'Nu strânge buzele',
    teethShown: 'Ascunde dinții',
    lipsPuckered: 'Nu țuguia buzele',
    lowerLipUp: 'Relaxează buza de jos',
    mouthCornersDown: 'Ridică colțurile gurii',
    smile: 'Fără zâmbet aici',
    browsRaised: 'Coboară sprâncenele',
    innerBrowsRaised: 'Relaxează sprâncenele',
    browsLowered: 'Nu te încrunta',
    eyesWide: 'Nu face ochii mari',
    eyesTight: 'Deschide ochii'
  }
});

const pick = lines => lines[Math.floor(Math.random() * lines.length)];

/** Adds the name, picture and line of each judge to the grades sent by the server. The president comes last. */
export function introduceJury({ jury = [], geminiScore, feedback }) {
  const judges = (jury || []).filter(({ id }) => JUDGES[id]).map(({ id, grade, hint }) => {
    const judge = JUDGES[id];
    const tip = HINTS[hint?.kind]?.[hint.move];
    const line = grade >= 9 ? pick(judge.great) : grade < 7 && tip ? judge.hint(tip) : pick(judge.good);
    return { id, name: judge.name, standIn: judge.standIn, grade, line };
  });
  if (!judges.length || !Number.isInteger(geminiScore)) return judges;
  return [...judges, { ...PRESIDENT, grade: Math.max(1, Math.round(geminiScore / 10)), line: feedback || 'Am văzut, am notat!' }];
}
