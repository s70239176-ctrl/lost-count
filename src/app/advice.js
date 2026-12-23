// SmartSpectra's own messages, said plainly. Each one says what to do.
export const ADVICE = {
  kChestNotVisible: 'Show more of your chest. Sit back or tilt the screen down until the picture reaches your lower ribs.',
  kNoFaceFound: 'Face the camera, with light in front of you.',
  kMultipleFacesFound: 'It sees more than one face. Move anything with a face out of view: a poster, a photo, a mirror.',
  kFaceNotCentered: 'Move to the middle of the picture.',
  kFaceNotForward: 'Look straight ahead.',
  kFaceTooClose: 'Sit further back.',
  kFaceTooFar: 'Sit a little closer.',
  kFaceTooHigh: 'Your head is too high in the picture. Tilt the screen up a little.',
  kFaceTooLow: 'Your head is too low in the picture. Tilt the screen down a little.',
  kFaceSizeOutOfRange: 'Sit a little closer or further back.',
  kTooDark: 'It\'s too dark. Put a lamp in front of you.',
  kTooBright: 'It\'s too bright. Turn away from the light.',
  kCameraTuning: 'Hold still while the camera adjusts.',
  kExcessiveMotion: 'Keep still.',
  kFrameRateTooLow: 'The camera is too slow. Add light, or close other programs.',
};

export const TROUBLE = {
  noKey: ['There\'s no Presage key yet.', 'Put your key in the .env file, then start the app again.'],
  kAuthenticationFailed: ['Presage didn\'t accept the key.', 'Check the key in the .env file, then start the app again.'],
  kCreditExhausted: ['The Presage account is out of credit.', 'Add credit on Presage\'s site, then try again.'],
  kSustainedLowFrameRate: ['The camera is too slow.', 'Put more light in front of you, close other programs, then try again.'],
  kNetworkError: ['It can\'t reach Presage.', 'Check the internet, then try again.'],
  camera: ['The camera didn\'t open.', 'Close any other program that\'s using it, then try again.'],
  blocked: ['The camera is blocked.', 'Allow it from the camera icon in the address bar, or in your browser\'s settings, then try again.'],
  lost: ['The camera stopped.', 'Check that it\'s connected, then try again.'],
  browser: ['This needs Edge or Chrome.', 'Other browsers can\'t hand over camera frames fast enough.'],
  closed: ['The app stopped.', 'The black window behind this one was closed. Start the app again.'],
  other: ['SmartSpectra stopped.', 'Try again. If it keeps happening, restart the app.'],
};
