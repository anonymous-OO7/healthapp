// src/services/coach/CoachAudio.js
//
// One shared audio engine for the whole workout:
//   • background music (loops / playlist, volume, prev / next)
//   • sound effects (whistle, countdown beep, finish chime)
//   • voice coach (text-to-speech)
//   • vibration
// The music is automatically lowered ("ducked") while the coach speaks.

import { Image, Platform, Vibration } from 'react-native';
import { useEffect, useState } from 'react';
import Sound from 'react-native-sound';
import Tts from 'react-native-tts';
import { MUSIC_TRACKS, getTrackById, getTrackIndex } from './musicTracks';
import {
  getWorkoutSettings,
  loadWorkoutSettings,
  subscribeWorkoutSettings,
  updateWorkoutSettings,
} from './workoutSettings';

// iOS: play even in silent mode, and mix with other apps' audio
Sound.setCategory('Playback', true);

// react-native-sound 0.13 only accepts a path string, not require().
// resolveAssetSource gives: Metro http URL (debug), raw resource name
// (Android release) or file:// path (iOS release) – all supported.
const toSoundPath = source =>
  typeof source === 'number' ? Image.resolveAssetSource(source).uri : source;

const SFX_SOURCES = {
  whistle: require('../../assets/sounds/whistle.mp3'),
  beep: require('../../assets/sounds/beep.mp3'),
  finish: require('../../assets/sounds/finish.mp3'),
};

const VIBRATION = {
  start: Platform.OS === 'android' ? [0, 350] : 350,
  end: Platform.OS === 'android' ? [0, 200, 120, 200] : 400,
  rest: Platform.OS === 'android' ? [0, 120] : 150,
  tick: Platform.OS === 'android' ? [0, 40] : 40,
  complete: Platform.OS === 'android' ? [0, 250, 150, 250, 150, 400] : 600,
};

const DUCK_LEVEL = 0.3; // music volume multiplier while the coach speaks

class CoachAudioService {
  initialized = false;
  sessionActive = false;
  sfx = {};
  music = null;
  musicTrackId = null;
  musicPlaying = false; // wants to play (true while loading too)
  playbackActive = false; // native player is actually running
  speaking = false;
  ttsReady = false;
  listeners = new Set();
  fadeTimer = null;

  // ── Setup ───────────────────────────────────────────────────────────────
  init() {
    if (this.initialized) return;
    this.initialized = true;

    Object.entries(SFX_SOURCES).forEach(([key, source]) => {
      this.sfx[key] = new Sound(toSoundPath(source), error => {
        if (error && __DEV__) console.log(`[Coach] sfx ${key} failed`, error);
      });
    });

    Tts.getInitStatus()
      .then(() => {
        this.ttsReady = true;
        Tts.setDefaultRate(0.5); // natural speed on both platforms
        Tts.setDefaultPitch(1.0);
        Tts.setDucking(true); // lowers Spotify etc. while speaking
        Tts.setDefaultLanguage('en-US').catch(() => {});
      })
      .catch(err => {
        if (err?.code === 'no_engine') Tts.requestInstallEngine();
      });

    Tts.addEventListener('tts-start', () => this._setSpeaking(true));
    Tts.addEventListener('tts-finish', () => this._setSpeaking(false));
    Tts.addEventListener('tts-cancel', () => this._setSpeaking(false));

    subscribeWorkoutSettings(settings => this._onSettingsChanged(settings));
    loadWorkoutSettings();
  }

  // ── Session (call at workout start / end) ───────────────────────────────
  startSession() {
    this.init();
    this.sessionActive = true;
    if (getWorkoutSettings().musicEnabled) this.playMusic();
  }

  endSession({ fade = true } = {}) {
    this.sessionActive = false;
    if (fade) this._fadeOutMusic();
    else this.stopMusic();
  }

  stopVoice() {
    Tts.stop();
  }

  // ── Voice coach ─────────────────────────────────────────────────────────
  say(text, { interrupt = false } = {}) {
    if (!text || !getWorkoutSettings().voiceEnabled) return;
    this.init();
    if (interrupt) Tts.stop();
    Tts.speak(text);
  }

  // ── Sound effects ───────────────────────────────────────────────────────
  _playSfx(key, volume = 1) {
    if (!getWorkoutSettings().effectsEnabled) return;
    this.init();
    const s = this.sfx[key];
    if (!s) return;
    s.setVolume(volume);
    s.stop(() => s.play());
  }

  whistle() {
    this._playSfx('whistle', 0.9);
  }

  beep() {
    this._playSfx('beep', 0.8);
  }

  finishChime() {
    this._playSfx('finish', 1);
  }

  vibrate(kind = 'tick') {
    if (!getWorkoutSettings().vibrationEnabled) return;
    try {
      Vibration.vibrate(VIBRATION[kind] ?? 100);
    } catch (e) {
      // Vibration unavailable – ignore
    }
  }

  // ── Music ───────────────────────────────────────────────────────────────
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getMusicState() {
    return {
      playing: this.musicPlaying,
      trackId: this.musicTrackId || getWorkoutSettings().trackId,
    };
  }

  _emit() {
    const state = this.getMusicState();
    this.listeners.forEach(fn => fn(state));
  }

  _targetVolume() {
    const { volume } = getWorkoutSettings();
    return volume * (this.speaking ? DUCK_LEVEL : 1);
  }

  _setSpeaking(speaking) {
    this.speaking = speaking;
    if (this.music && this.musicPlaying) {
      this.music.setVolume(this._targetVolume());
    }
  }

  _loadTrack(trackId, autoPlay) {
    clearInterval(this.fadeTimer);
    if (this.music) {
      this.music.stop();
      this.music.release();
      this.music = null;
    }
    this.playbackActive = false;
    const track = getTrackById(trackId);
    this.musicTrackId = track.id;
    const sound = new Sound(toSoundPath(track.source), error => {
      if (error) {
        if (__DEV__) console.log('[Coach] music failed to load', error);
        this.musicPlaying = false;
        this._emit();
        return;
      }
      if (this.music !== sound) return; // a newer track replaced this one
      const { repeatMode } = getWorkoutSettings();
      sound.setNumberOfLoops(repeatMode === 'one' ? -1 : 0);
      sound.setVolume(this._targetVolume());
      // Only start if nobody paused while the file was loading
      if (autoPlay && this.musicPlaying) this._startPlayback();
    });
    this.music = sound;
    this._emit();
  }

  _startPlayback() {
    if (!this.music) return;
    this.musicPlaying = true;
    if (this.playbackActive) {
      // Already playing – just make sure the volume is right
      this.music.setVolume(this._targetVolume());
      this._emit();
      return;
    }
    this.playbackActive = true;
    this.music.setVolume(this._targetVolume());
    const current = this.music;
    current.play(success => {
      // Called when the track ends (not when paused)
      if (this.music !== current) return;
      this.playbackActive = false;
      if (!this.musicPlaying) return;
      if (success && getWorkoutSettings().repeatMode === 'all') {
        this.nextTrack();
      } else if (success) {
        current.setCurrentTime(0);
        this._startPlayback();
      }
    });
    this._emit();
  }

  playMusic() {
    this.init();
    const { trackId } = getWorkoutSettings();
    if (!this.music || this.musicTrackId !== trackId) {
      this.musicPlaying = true;
      this._loadTrack(trackId, true);
      return;
    }
    if (this.music.isLoaded()) this._startPlayback();
  }

  pauseMusic() {
    clearInterval(this.fadeTimer);
    this.musicPlaying = false;
    this.playbackActive = false;
    this.music?.pause();
    this._emit();
  }

  stopMusic() {
    clearInterval(this.fadeTimer);
    this.musicPlaying = false;
    this.playbackActive = false;
    this.music?.stop();
    this._emit();
  }

  toggleMusic() {
    if (this.musicPlaying) this.pauseMusic();
    else {
      if (!getWorkoutSettings().musicEnabled) {
        updateWorkoutSettings({ musicEnabled: true });
      }
      this.playMusic();
    }
  }

  selectTrack(trackId) {
    updateWorkoutSettings({ trackId });
    const shouldPlay = this.musicPlaying || this.sessionActive;
    if (getWorkoutSettings().musicEnabled && shouldPlay) {
      this.musicPlaying = true;
      this._loadTrack(trackId, true);
    } else {
      this._loadTrack(trackId, false);
    }
  }

  nextTrack() {
    const i = getTrackIndex(this.musicTrackId || getWorkoutSettings().trackId);
    this.selectTrack(MUSIC_TRACKS[(i + 1) % MUSIC_TRACKS.length].id);
  }

  prevTrack() {
    const i = getTrackIndex(this.musicTrackId || getWorkoutSettings().trackId);
    this.selectTrack(
      MUSIC_TRACKS[(i - 1 + MUSIC_TRACKS.length) % MUSIC_TRACKS.length].id,
    );
  }

  _fadeOutMusic() {
    if (!this.music || !this.musicPlaying) {
      this.stopMusic();
      return;
    }
    clearInterval(this.fadeTimer);
    let vol = this._targetVolume();
    const step = vol / 8;
    this.fadeTimer = setInterval(() => {
      vol -= step;
      if (vol <= 0.01) {
        this.stopMusic();
        return;
      }
      this.music?.setVolume(vol);
    }, 80);
  }

  _onSettingsChanged(settings) {
    if (!this.music) return;
    if (this.musicPlaying) this.music.setVolume(this._targetVolume());
    this.music.setNumberOfLoops(settings.repeatMode === 'one' ? -1 : 0);

    if (!settings.musicEnabled && this.musicPlaying) this.pauseMusic();
    if (settings.musicEnabled && !this.musicPlaying && this.sessionActive) {
      this.playMusic();
    }
  }
}

const CoachAudio = new CoachAudioService();
export default CoachAudio;

/** React hook: live music state { playing, trackId } */
export const useMusicState = () => {
  const [state, setState] = useState(CoachAudio.getMusicState());
  useEffect(() => CoachAudio.subscribe(setState), []);
  return state;
};
