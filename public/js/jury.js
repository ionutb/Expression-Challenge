// How the judges look and talk. Their grades come from the server (server/services/jury.js).
// Names and pictures are provisional: change them here. `standIn` is shown until a judge has a picture.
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
  robot: {
    name: 'Robotul Bip',
    standIn: '🤖',
    great: ['Bip-bip! Grimasă maximă!', 'Alertă! Prea tare!', 'Circuitele mele aplaudă!'],
    good: ['Bip! Grimasă detectată!', 'Calcul făcut: îmi place!'],
    hint: text => `Bip! ${text}!`
  }
});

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

/** Adds the name, picture and line of each judge to the grades sent by the server. */
export function introduceJury(grades = []) {
  return grades.filter(({ id }) => JUDGES[id]).map(({ id, grade, hint }) => {
    const judge = JUDGES[id];
    const tip = HINTS[hint?.kind]?.[hint.move];
    const line = grade >= 9 ? pick(judge.great) : grade < 7 && tip ? judge.hint(tip) : pick(judge.good);
    return { id, name: judge.name, standIn: judge.standIn, grade, line };
  });
}
