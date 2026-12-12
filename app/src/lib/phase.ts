// What the conversation is doing right now. Pure, tested with Node.

export type Phase = 'idle' | 'thinking' | 'speaking' | 'listening';

export type PhaseEvent =
  | 'request' // a photo is being sent to the AI
  | 'speak'
  | 'spoken'
  | 'listen'
  | 'heard' // listening ended, with or without words
  | 'interrupt' // the user cuts in: speaking and listening stop, a request keeps going
  | 'reset'; // the screen is left

export function nextPhase(phase: Phase, event: PhaseEvent): Phase {
  switch (event) {
    case 'request':
      return 'thinking';
    case 'speak':
      return 'speaking';
    case 'spoken':
      return phase === 'speaking' ? 'idle' : phase;
    case 'listen':
      // Never listen while speaking or thinking: the microphone would hear the app itself.
      return phase === 'idle' ? 'listening' : phase;
    case 'heard':
      return phase === 'listening' ? 'idle' : phase;
    case 'interrupt':
      return phase === 'thinking' ? phase : 'idle';
    case 'reset':
      return 'idle';
  }
}
