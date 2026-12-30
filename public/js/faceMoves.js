// Face movements that both Gemini and MediaPipe can judge. Used by the server, to ask Gemini
// about them, and by the browser, to show the answers.
export const FACE_MOVES = Object.freeze({
  mouthOpen: 'gura deschisă',
  lipsPressed: 'buze strânse sau mușcate',
  teethShown: 'dinți dezveliți, gură strâmbată',
  lipsPuckered: 'buze țuguiate',
  lowerLipUp: 'buza de jos împinsă în sus',
  mouthCornersDown: 'colțurile gurii în jos',
  smile: 'zâmbet',
  browsRaised: 'sprâncene ridicate',
  innerBrowsRaised: 'sprâncene ridicate doar la mijloc',
  browsLowered: 'sprâncene încruntate',
  eyesWide: 'ochi larg deschiși',
  eyesTight: 'ochi strânși sau închiși'
});
