// src/components/workout/WorkoutSettingsSheet.js
//
// Bottom sheet: music player (repeat, prev, play/pause, next, playlist,
// volume), sound options, rest timer and prep timer.

import React, { useRef, useState, useCallback, memo } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  StyleSheet,
  PanResponder,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import Feather from 'react-native-vector-icons/Feather';

import CoachAudio, { useMusicState } from '../../services/coach/CoachAudio';
import { MUSIC_TRACKS, getTrackById } from '../../services/coach/musicTracks';
import {
  useWorkoutSettings,
  LIMITS,
} from '../../services/coach/workoutSettings';

const PRIMARY = '#0066FF';

// ── Volume slider (no extra dependency) ──────────────────────────────────────
const VolumeSlider = memo(({ value, onChange, disabled }) => {
  const widthRef = useRef(1);
  const [trackWidth, setTrackWidth] = useState(1);

  const setFromX = x => {
    const v = Math.max(0, Math.min(1, x / widthRef.current));
    onChange(Math.round(v * 100) / 100);
  };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: e => setFromX(e.nativeEvent.locationX),
      onPanResponderMove: e => setFromX(e.nativeEvent.locationX),
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  const fill = value * trackWidth;

  return (
    <View
      style={[styles.sliderHit, disabled && styles.disabled]}
      pointerEvents={disabled ? 'none' : 'auto'}
      onLayout={e => {
        widthRef.current = e.nativeEvent.layout.width;
        setTrackWidth(e.nativeEvent.layout.width);
      }}
      {...responder.panHandlers}
    >
      <View style={styles.sliderTrack} pointerEvents="none">
        <View style={[styles.sliderFill, { width: fill }]} />
      </View>
      <View
        pointerEvents="none"
        style={[styles.sliderThumb, { left: Math.max(0, fill - 10) }]}
      />
    </View>
  );
});

// ── Small building blocks ────────────────────────────────────────────────────
const Card = ({ children, style }) => (
  <View style={[styles.card, style]}>{children}</View>
);

const ToggleRow = ({ label, hint, value, onValueChange }) => (
  <View style={styles.toggleRow}>
    <View style={styles.flex}>
      <Text style={styles.rowLabel}>{label}</Text>
      {!!hint && <Text style={styles.rowHint}>{hint}</Text>}
    </View>
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: '#D9DCE3', true: '#9EC2FF' }}
      thumbColor={value ? PRIMARY : '#FFFFFF'}
    />
  </View>
);

const Stepper = ({ label, value, limits, onChange }) => (
  <Card style={styles.stepperCard}>
    <Text style={styles.rowLabel}>{label}</Text>
    <View style={styles.stepper}>
      <Pressable
        hitSlop={8}
        style={[styles.stepBtn, value <= limits.min && styles.disabled]}
        disabled={value <= limits.min}
        onPress={() => onChange(Math.max(limits.min, value - limits.step))}
      >
        <Feather name="minus" size={18} color="#1A1A1A" />
      </Pressable>
      <Text style={styles.stepValue}>{value} secs</Text>
      <Pressable
        hitSlop={8}
        style={[styles.stepBtn, value >= limits.max && styles.disabled]}
        disabled={value >= limits.max}
        onPress={() => onChange(Math.min(limits.max, value + limits.step))}
      >
        <Feather name="plus" size={18} color="#1A1A1A" />
      </Pressable>
    </View>
  </Card>
);

// ── Sheet ────────────────────────────────────────────────────────────────────
const WorkoutSettingsSheet = ({ visible, onClose }) => {
  const insets = useSafeAreaInsets();
  const [settings, update] = useWorkoutSettings();
  const music = useMusicState();
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [showSoundOptions, setShowSoundOptions] = useState(false);

  const track = getTrackById(music.trackId);
  const musicOn = settings.musicEnabled;

  const toggleMusicEnabled = useCallback(
    enabled => {
      update({ musicEnabled: enabled });
      if (enabled) CoachAudio.playMusic();
      else CoachAudio.pauseMusic();
    },
    [update],
  );

  const onVolume = useCallback(v => update({ volume: v }), [update]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.flex} onPress={onClose} />

        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Workout Settings</Text>
            <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scroll}
          >
            {/* ── Music ── */}
            <Card>
              <ToggleRow
                label="Music"
                value={musicOn}
                onValueChange={toggleMusicEnabled}
              />

              <View style={[styles.player, !musicOn && styles.disabled]}>
                <View style={styles.nowPlaying}>
                  <View
                    style={[styles.art, { backgroundColor: track.colors[0] }]}
                  >
                    <View
                      style={[
                        styles.artGlow,
                        { backgroundColor: track.colors[1] },
                      ]}
                    />
                    <Ionicons name={track.icon} size={30} color="#FFFFFF" />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.trackTitle} numberOfLines={1}>
                      {track.title}
                    </Text>
                    <Text style={styles.trackSub} numberOfLines={1}>
                      {track.subtitle}
                    </Text>
                  </View>
                </View>

                <View style={styles.controls}>
                  <Pressable
                    hitSlop={10}
                    disabled={!musicOn}
                    onPress={() =>
                      update({
                        repeatMode:
                          settings.repeatMode === 'one' ? 'all' : 'one',
                      })
                    }
                  >
                    <MaterialCommunityIcons
                      name={
                        settings.repeatMode === 'one' ? 'repeat-once' : 'repeat'
                      }
                      size={26}
                      color={
                        settings.repeatMode === 'one' ? PRIMARY : '#1A1A1A'
                      }
                    />
                  </Pressable>
                  <Pressable
                    hitSlop={10}
                    disabled={!musicOn}
                    onPress={() => CoachAudio.prevTrack()}
                  >
                    <Ionicons name="play-back" size={30} color="#1A1A1A" />
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.playBtn,
                      pressed && styles.pressed,
                    ]}
                    disabled={!musicOn}
                    onPress={() => CoachAudio.toggleMusic()}
                  >
                    <Ionicons
                      name={music.playing ? 'pause' : 'play'}
                      size={34}
                      color="#FFFFFF"
                      style={!music.playing && styles.playIconNudge}
                    />
                  </Pressable>
                  <Pressable
                    hitSlop={10}
                    disabled={!musicOn}
                    onPress={() => CoachAudio.nextTrack()}
                  >
                    <Ionicons name="play-forward" size={30} color="#1A1A1A" />
                  </Pressable>
                  <Pressable
                    hitSlop={10}
                    disabled={!musicOn}
                    onPress={() => setShowPlaylist(s => !s)}
                  >
                    <Feather
                      name="list"
                      size={26}
                      color={showPlaylist ? PRIMARY : '#1A1A1A'}
                    />
                  </Pressable>
                </View>

                <View style={styles.volumeRow}>
                  <Ionicons name="volume-low" size={22} color="#B0B3BA" />
                  <VolumeSlider
                    value={settings.volume}
                    onChange={onVolume}
                    disabled={!musicOn}
                  />
                  <Ionicons name="volume-high" size={22} color="#B0B3BA" />
                </View>

                {showPlaylist && (
                  <View style={styles.playlist}>
                    {MUSIC_TRACKS.map(t => {
                      const active = t.id === track.id;
                      return (
                        <Pressable
                          key={t.id}
                          style={styles.playlistRow}
                          onPress={() => CoachAudio.selectTrack(t.id)}
                        >
                          <View
                            style={[
                              styles.miniArt,
                              { backgroundColor: t.colors[0] },
                            ]}
                          >
                            <Ionicons name={t.icon} size={16} color="#FFFFFF" />
                          </View>
                          <View style={styles.flex}>
                            <Text
                              style={[
                                styles.playlistTitle,
                                active && { color: PRIMARY },
                              ]}
                            >
                              {t.title}
                            </Text>
                            <Text style={styles.rowHint}>{t.subtitle}</Text>
                          </View>
                          {active && (
                            <Ionicons
                              name={
                                music.playing ? 'volume-medium' : 'checkmark'
                              }
                              size={20}
                              color={PRIMARY}
                            />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>

              <Text style={styles.footnote}>
                Turn music off to keep listening to Spotify or another app – the
                coach still talks over it.
              </Text>
            </Card>

            {/* ── Sound options ── */}
            <Card>
              <Pressable
                style={styles.linkRow}
                onPress={() => setShowSoundOptions(s => !s)}
              >
                <Text style={styles.rowLabel}>Sound options</Text>
                <Feather
                  name={showSoundOptions ? 'chevron-up' : 'chevron-right'}
                  size={22}
                  color="#B0B3BA"
                />
              </Pressable>
              {showSoundOptions && (
                <View style={styles.soundOptions}>
                  <ToggleRow
                    label="Voice coach"
                    hint="Tells you what to do and what's next"
                    value={settings.voiceEnabled}
                    onValueChange={v => {
                      update({ voiceEnabled: v });
                      if (!v) CoachAudio.stopVoice();
                    }}
                  />
                  <ToggleRow
                    label="Whistle & beeps"
                    hint="Start, end and countdown sounds"
                    value={settings.effectsEnabled}
                    onValueChange={v => update({ effectsEnabled: v })}
                  />
                  <ToggleRow
                    label="Vibration"
                    hint="Buzz on every workout event"
                    value={settings.vibrationEnabled}
                    onValueChange={v => update({ vibrationEnabled: v })}
                  />
                </View>
              )}
            </Card>

            {/* ── Timers ── */}
            <Stepper
              label="Rest timer"
              value={settings.restSeconds}
              limits={LIMITS.restSeconds}
              onChange={v => update({ restSeconds: v })}
            />
            <Stepper
              label="Prep timer"
              value={settings.prepSeconds}
              limits={LIMITS.prepSeconds}
              onChange={v => update({ prepSeconds: v })}
            />
          </ScrollView>

          <Pressable
            style={({ pressed }) => [styles.doneBtn, pressed && styles.pressed]}
            onPress={onClose}
          >
            <Text style={styles.doneText}>DONE</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.85 },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: '#F4F5F8',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#C9CCD3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginBottom: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  rowLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  rowHint: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },

  // Player
  player: { marginTop: 10 },
  nowPlaying: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  art: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginRight: 14,
  },
  artGlow: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    top: 26,
    left: 22,
    opacity: 0.8,
  },
  trackTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  trackSub: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingHorizontal: 2,
  },
  playBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: PRIMARY,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  playIconNudge: { marginLeft: 4 },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
  },
  sliderHit: {
    flex: 1,
    height: 32,
    justifyContent: 'center',
    marginHorizontal: 10,
  },
  sliderTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E3E5EA',
    overflow: 'hidden',
  },
  sliderFill: {
    height: 4,
    backgroundColor: PRIMARY,
  },
  sliderThumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  playlist: {
    marginTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E6E6E6',
    paddingTop: 6,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  miniArt: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  playlistTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  footnote: {
    fontSize: 12,
    lineHeight: 17,
    color: '#8E8E93',
    textAlign: 'center',
    marginTop: 14,
  },

  // Sound options
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  soundOptions: {
    marginTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E6E6E6',
    paddingTop: 6,
  },

  // Steppers
  stepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F2F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepValue: {
    minWidth: 76,
    textAlign: 'center',
    fontSize: 16,
    color: '#6B6B70',
  },

  doneBtn: {
    marginHorizontal: 16,
    marginTop: 8,
    height: 56,
    borderRadius: 28,
    backgroundColor: PRIMARY,
    justifyContent: 'center',
    alignItems: 'center',
  },
  doneText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});

export default WorkoutSettingsSheet;
