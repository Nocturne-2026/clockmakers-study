// narrate.js — optional spoken narration for The Clockmaker's Study.
// Starfield edition (Dec 2026): the game now reads its own story aloud.
// Uses the browser's built-in speech synthesis: free, local, no network, no key,
// no audio files. If the browser has no speechSynthesis (e.g. headless), the
// feature disables itself and the game plays exactly as before.

/** Build the narrator. `isEnabled` reads the game's narration flag. */
export function makeNarrator(isEnabled) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  function pickVoice() {
    try {
      const voices = window.speechSynthesis.getVoices();
      return (
        voices.find((v) => /^en[-_]GB/i.test(v.lang)) ||
        voices.find((v) => /^en[-_]US/i.test(v.lang)) ||
        voices.find((v) => /^en/i.test(v.lang)) ||
        null
      );
    } catch {
      return null;
    }
  }

  return {
    supported,
    /** Read `text` aloud, replacing anything currently being read. Silent no-op when off or unsupported. */
    speak(text) {
      if (!supported || !isEnabled() || !text) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const voice = pickVoice();
        if (voice) u.voice = voice;
        u.rate = 0.95; // a touch slower than chat: a storyteller's pace
        u.pitch = 0.9;
        window.speechSynthesis.speak(u);
      } catch {
        // Narration is best-effort: a voice that fails never breaks the game.
      }
    },
    /** Stop any speech in progress. */
    stop() {
      if (!supported) return;
      try {
        window.speechSynthesis.cancel();
      } catch {}
    },
  };
}
