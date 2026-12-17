"use strict";

// =========================================================
// MOTOR DE AUDIO ADAPTATIVO Y SFX (Web Audio API - Cero MP3)
// =========================================================
const SoundFX = (() => {
    let audioCtx = null;
    let masterGain = null;
    let bgmGain = null;
    let sfxGain = null;
    let bgmFilter = null;
    let noiseBuffer = null;

    let muted = false;
    let currentTrack = null;
    let stepIndex = 0;
    let nextNoteTime = 0;
    let schedulerId = null;
    let lastHitSoundMs = 0;

    function midiToFreq(m) {
        return 440 * Math.pow(2, (m - 69) / 12);
    }

    function init() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!audioCtx) {
            audioCtx = new AC();
            masterGain = audioCtx.createGain();
            masterGain.gain.value = muted ? 0 : 0.9;
            masterGain.connect(audioCtx.destination);

            bgmFilter = audioCtx.createBiquadFilter();
            bgmFilter.type = "lowpass";
            bgmFilter.frequency.value = 2600;
            bgmGain = audioCtx.createGain();
            bgmGain.gain.value = 0.23;
            bgmFilter.connect(bgmGain);
            bgmGain.connect(masterGain);

            sfxGain = audioCtx.createGain();
            sfxGain.gain.value = 0.78;
            sfxGain.connect(masterGain);
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function getNoiseBuffer(ctx) {
        if (noiseBuffer) return noiseBuffer;
        const len = ctx.sampleRate;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        noiseBuffer = buf;
        return buf;
    }

    function tone(type, fStart, fEnd, dur, vol = 0.14, delay = 0, bus = null) {
        if (muted) return;
        const ctx = init();
        if (!ctx) return;
        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, fStart), now);
        if (fEnd !== fStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), now + dur);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(bus || sfxGain);
        osc.start(now);
        osc.stop(now + dur + 0.03);
    }

    function noise(dur, filterType, fStart, fEnd, vol = 0.18, delay = 0, bus = null) {
        if (muted) return;
        const ctx = init();
        if (!ctx) return;
        const now = ctx.currentTime + delay;
        const src = ctx.createBufferSource();
        src.buffer = getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(fStart, now);
        if (fEnd !== fStart) {
            filter.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), now + dur);
        }
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(bus || sfxGain);
        src.start(now);
        src.stop(now + dur + 0.03);
    }

    // =========================================================
    // PISTAS DE MUSICA ADAPTATIVA POR MAPA Y CIRCUNSTANCIA
    // =========================================================
    const TRACKS = {
        menu: {
            bpm: 104,
            filter: 2200,
            leadWave: "triangle",
            bassWave: "sine",
            arpWave: "sine",
            lead: [62, 0, 65, 0, 69, 0, 67, 65, 64, 0, 67, 0, 65, 0, 62, 0],
            bass: [38, 0, 38, 0, 41, 0, 41, 0, 43, 0, 43, 0, 45, 0, 40, 0],
            arp:  [50, 57, 62, 57, 53, 60, 65, 60, 55, 62, 67, 62, 57, 64, 69, 64],
            drums: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0]
        },
        mapa1: {
            bpm: 96,
            filter: 2000,
            leadWave: "sine",
            bassWave: "triangle",
            arpWave: "triangle",
            lead: [69, 0, 0, 72, 71, 0, 69, 0, 64, 0, 0, 67, 69, 0, 0, 0],
            bass: [45, 0, 0, 45, 43, 0, 0, 43, 41, 0, 0, 41, 40, 0, 43, 0],
            arp:  [57, 60, 64, 60, 55, 59, 62, 59, 53, 57, 60, 57, 52, 55, 59, 64],
            drums: [1, 0, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 2, 0]
        },
        mapa1_restored: {
            bpm: 106,
            filter: 2600,
            leadWave: "triangle",
            bassWave: "sine",
            arpWave: "sine",
            lead: [72, 0, 76, 0, 79, 0, 76, 74, 72, 0, 74, 0, 76, 0, 79, 0],
            bass: [48, 0, 48, 0, 43, 0, 43, 0, 45, 0, 45, 0, 41, 0, 43, 0],
            arp:  [60, 64, 67, 72, 55, 59, 62, 67, 57, 60, 64, 69, 53, 57, 60, 67],
            drums: [1, 0, 2, 0, 0, 0, 2, 0, 1, 0, 2, 0, 3, 0, 2, 0]
        },
        mapa2: {
            bpm: 132,
            filter: 2500,
            leadWave: "square",
            bassWave: "sawtooth",
            arpWave: "square",
            lead: [64, 0, 67, 64, 70, 0, 67, 0, 64, 0, 62, 64, 67, 66, 64, 0],
            bass: [40, 40, 52, 40, 43, 43, 55, 43, 40, 40, 52, 40, 38, 38, 42, 43],
            arp:  [52, 55, 59, 55, 52, 58, 59, 55, 52, 55, 59, 55, 50, 54, 57, 59],
            drums: [1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 2, 1, 3, 2, 3]
        },
        weapon_drop: {
            bpm: 126,
            filter: 3400,
            leadWave: "triangle",
            bassWave: "sine",
            arpWave: "sine",
            lead: [67, 0, 71, 0, 74, 0, 79, 78, 76, 0, 79, 0, 83, 0, 79, 0],
            bass: [43, 0, 43, 0, 47, 0, 47, 0, 48, 0, 48, 0, 50, 0, 47, 0],
            arp:  [55, 59, 62, 67, 59, 62, 67, 71, 60, 64, 67, 72, 62, 66, 69, 74],
            drums: [1, 0, 2, 0, 3, 0, 2, 0, 1, 0, 2, 1, 3, 0, 2, 2]
        },
        boss_c0: {
            bpm: 150,
            filter: 3000,
            leadWave: "sawtooth",
            bassWave: "square",
            arpWave: "square",
            lead: [66, 66, 69, 73, 72, 69, 66, 0, 68, 68, 71, 74, 73, 71, 69, 68],
            bass: [42, 54, 42, 54, 45, 57, 44, 56, 42, 54, 42, 54, 40, 52, 41, 53],
            arp:  [54, 57, 61, 66, 54, 57, 61, 66, 56, 59, 62, 68, 57, 61, 64, 69],
            drums: [1, 2, 3, 2, 1, 1, 3, 2, 1, 2, 3, 2, 1, 3, 3, 2]
        },
        mapa3: {
            bpm: 112,
            filter: 2100,
            leadWave: "triangle",
            bassWave: "triangle",
            arpWave: "sine",
            lead: [64, 65, 68, 0, 69, 68, 65, 64, 62, 64, 65, 0, 68, 65, 64, 0],
            bass: [40, 0, 40, 41, 40, 0, 44, 0, 40, 0, 41, 0, 40, 0, 38, 40],
            arp:  [52, 56, 59, 64, 53, 56, 60, 65, 52, 56, 59, 64, 50, 53, 56, 59],
            drums: [1, 0, 2, 1, 0, 2, 3, 0, 1, 0, 2, 1, 0, 2, 3, 2]
        },
        boss_final: {
            bpm: 158,
            filter: 3200,
            leadWave: "sawtooth",
            bassWave: "sawtooth",
            arpWave: "square",
            lead: [72, 0, 75, 74, 72, 71, 72, 79, 77, 0, 75, 74, 75, 74, 72, 71],
            bass: [36, 48, 36, 48, 39, 51, 39, 51, 41, 53, 41, 53, 43, 55, 43, 47],
            arp:  [60, 63, 67, 72, 60, 63, 67, 72, 56, 60, 63, 68, 55, 59, 62, 67],
            drums: [1, 2, 3, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 3, 3, 3]
        },
        boss_final_fury: {
            bpm: 174,
            filter: 3600,
            leadWave: "sawtooth",
            bassWave: "sawtooth",
            arpWave: "square",
            lead: [72, 75, 79, 75, 74, 77, 80, 77, 75, 79, 84, 79, 77, 75, 74, 71],
            bass: [36, 48, 36, 48, 41, 53, 41, 53, 39, 51, 39, 51, 43, 55, 47, 55],
            arp:  [60, 67, 72, 67, 65, 68, 72, 68, 63, 67, 72, 67, 62, 67, 71, 74],
            drums: [1, 2, 3, 1, 1, 2, 3, 2, 1, 1, 3, 1, 3, 3, 1, 3]
        },
        victory: {
            bpm: 108,
            filter: 2800,
            leadWave: "triangle",
            bassWave: "sine",
            arpWave: "sine",
            lead: [72, 0, 74, 76, 79, 0, 76, 0, 81, 0, 79, 76, 74, 0, 72, 0],
            bass: [48, 0, 48, 0, 43, 0, 43, 0, 45, 0, 41, 0, 43, 0, 48, 0],
            arp:  [60, 64, 67, 72, 59, 62, 67, 71, 60, 64, 69, 72, 62, 65, 67, 74],
            drums: [1, 0, 0, 2, 3, 0, 2, 0, 1, 0, 0, 2, 3, 0, 2, 0]
        },
        gameover: {
            bpm: 76,
            filter: 1400,
            leadWave: "sine",
            bassWave: "triangle",
            arpWave: "sine",
            lead: [69, 0, 0, 0, 67, 0, 0, 0, 65, 0, 0, 0, 64, 0, 0, 0],
            bass: [45, 0, 0, 0, 43, 0, 0, 0, 41, 0, 0, 0, 40, 0, 0, 0],
            arp:  [57, 0, 60, 0, 55, 0, 59, 0, 53, 0, 57, 0, 52, 0, 56, 0],
            drums: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
        }
    };

    function scheduleBgmNote(ctx, time, wave, freq, dur, vol) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(vol, time + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
        osc.connect(gain);
        gain.connect(bgmFilter);
        osc.start(time);
        osc.stop(time + dur + 0.02);
    }

    function scheduleBgmDrum(ctx, time, kind) {
        if (kind === 1) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(125, time);
            osc.frequency.exponentialRampToValueAtTime(38, time + 0.11);
            g.gain.setValueAtTime(0.28, time);
            g.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
            osc.connect(g);
            g.connect(bgmGain);
            osc.start(time);
            osc.stop(time + 0.13);
        } else if (kind === 2) {
            const src = ctx.createBufferSource();
            src.buffer = getNoiseBuffer(ctx);
            const flt = ctx.createBiquadFilter();
            flt.type = "highpass";
            flt.frequency.setValueAtTime(5200, time);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.06, time);
            g.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
            src.connect(flt);
            flt.connect(g);
            g.connect(bgmGain);
            src.start(time);
            src.stop(time + 0.05);
        } else if (kind === 3) {
            const src = ctx.createBufferSource();
            src.buffer = getNoiseBuffer(ctx);
            const flt = ctx.createBiquadFilter();
            flt.type = "bandpass";
            flt.frequency.setValueAtTime(1800, time);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.14, time);
            g.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
            src.connect(flt);
            flt.connect(g);
            g.connect(bgmGain);
            src.start(time);
            src.stop(time + 0.10);
        }
    }

    function tickScheduler() {
        if (muted || !currentTrack || !audioCtx || audioCtx.state !== "running") return;
        const tr = TRACKS[currentTrack];
        if (!tr) return;

        const stepSec = 60 / tr.bpm / 2;
        if (nextNoteTime === 0 || nextNoteTime < audioCtx.currentTime - 0.15) {
            nextNoteTime = audioCtx.currentTime + 0.05;
        }

        while (nextNoteTime < audioCtx.currentTime + 0.16) {
            const i = stepIndex % 16;
            const t = nextNoteTime;
            if (tr.lead[i]) scheduleBgmNote(audioCtx, t, tr.leadWave, midiToFreq(tr.lead[i]), stepSec * 1.35, 0.18);
            if (tr.bass[i]) scheduleBgmNote(audioCtx, t, tr.bassWave, midiToFreq(tr.bass[i]), stepSec * 0.92, 0.24);
            if (tr.arp[i])  scheduleBgmNote(audioCtx, t, tr.arpWave,  midiToFreq(tr.arp[i]),  stepSec * 0.65, 0.09);
            if (tr.drums[i]) scheduleBgmDrum(audioCtx, t, tr.drums[i]);

            nextNoteTime += stepSec;
            stepIndex = (stepIndex + 1) % 16;
        }
    }

    function ensureScheduler() {
        if (!schedulerId) {
            schedulerId = setInterval(tickScheduler, 60);
        }
    }

    document.addEventListener("visibilitychange", () => {
        if (!audioCtx) return;
        if (document.hidden) audioCtx.suspend().catch(() => {});
        else if (!muted) {
            audioCtx.resume().catch(() => {});
            nextNoteTime = Math.max(nextNoteTime, audioCtx.currentTime + 0.06);
        }
    });

    return {
        unlock() {
            if (audioCtx && audioCtx.state === "running" && schedulerId) return;
            const ctx = init();
            if (ctx && currentTrack) {
                if (nextNoteTime < ctx.currentTime) {
                    nextNoteTime = ctx.currentTime + 0.05;
                }
                ensureScheduler();
            }
        },
        isMuted() { return muted; },
        toggleMute() {
            muted = !muted;
            if (masterGain && audioCtx) {
                masterGain.gain.setTargetAtTime(muted ? 0 : 0.9, audioCtx.currentTime, 0.03);
            }
            if (!muted && currentTrack) {
                const ctx = init();
                if (ctx && nextNoteTime < ctx.currentTime) {
                    nextNoteTime = ctx.currentTime + 0.05;
                }
                ensureScheduler();
            }
            return muted;
        },

        setMusic(trackName) {
            if (currentTrack === trackName) return;
            currentTrack = trackName;
            stepIndex = 0;
            if (audioCtx && TRACKS[trackName]) {
                bgmFilter.frequency.setTargetAtTime(TRACKS[trackName].filter, audioCtx.currentTime, 0.08);
                nextNoteTime = Math.max(nextNoteTime, audioCtx.currentTime + 0.06);
            }
            ensureScheduler();
        },

        // --- INTERFAZ Y DIALOGOS POR PERSONAJE ---
        uiClick() { tone("triangle", 760, 960, 0.045, 0.10); },
        dialogBlip() { tone("square", 520, 620, 0.035, 0.05); },

        sabioInteract() {
            [440, 554, 659, 880].forEach((f, i) => tone("sine", f, f * 1.01, 0.16, 0.11, i * 0.055));
        },
        sabioBlip() { tone("triangle", 370, 420, 0.05, 0.08); },

        erikaInteract() {
            [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f * 1.02, 0.14, 0.11, i * 0.05));
        },
        erikaBlip() { tone("sine", 690, 780, 0.045, 0.07); },
        erikaReward() {
            [523, 659, 784, 988, 1047, 1319].forEach((f, i) => tone("triangle", f, f, 0.16, 0.12, i * 0.06));
        },

        // --- BRAZOS BOT C-0 (CIELO Y COSTADOS) ---
        armC0Appear() {
            tone("sawtooth", 140, 260, 0.28, 0.11, 0);
            tone("square", 440, 330, 0.12, 0.06, 0.08);
            noise(0.24, "bandpass", 900, 1600, 0.09, 0);
        },
        armC0Lock() {
            tone("square", 880, 1180, 0.07, 0.09, 0);
            tone("square", 880, 1320, 0.09, 0.10, 0.11);
        },
        armC0Slam() {
            tone("sawtooth", 165, 32, 0.45, 0.24, 0);
            tone("sine", 110, 28, 0.52, 0.25, 0);
            noise(0.42, "lowpass", 1500, 110, 0.26, 0);
        },
        armC0SideSlam() {
            noise(0.32, "bandpass", 1600, 320, 0.22, 0);
            tone("sawtooth", 260, 48, 0.36, 0.22, 0);
            tone("square", 150, 40, 0.30, 0.14, 0.05);
        },
        armC0Retract() {
            tone("triangle", 220, 520, 0.28, 0.09, 0);
            noise(0.25, "bandpass", 650, 1800, 0.08, 0);
        },

        // --- ARMA DORADA DEL CIELO (DOBLE DISPARO ROJO) ---
        goldenWeaponFall() {
            tone("sine", 1320, 310, 1.45, 0.14, 0);
            tone("triangle", 880, 210, 1.35, 0.10, 0.08);
            [1047, 1319, 1568, 2093].forEach((f, i) => {
                tone("sine", f, f * 0.90, 0.44, 0.08, i * 0.22);
            });
            noise(1.15, "bandpass", 2800, 550, 0.09, 0.05);
        },
        goldenWeaponLand() {
            tone("sawtooth", 160, 34, 0.56, 0.22, 0);
            tone("sine", 112, 30, 0.68, 0.24, 0);
            noise(0.50, "lowpass", 1450, 110, 0.23, 0);
            [523, 659, 784, 1047, 1568].forEach((f, i) => {
                tone("triangle", f, f * 1.01, 0.36, 0.12, 0.04 + i * 0.055);
            });
        },
        goldenWeaponEquip() {
            [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => {
                tone("triangle", f, f * 1.015, 0.28, 0.14, i * 0.055);
                tone("sine", f * 0.5, f * 0.5, 0.26, 0.07, i * 0.055);
            });
            tone("sawtooth", 260, 880, 0.24, 0.10, 0.02);
            noise(0.32, "highpass", 2800, 5600, 0.08, 0.08);
        },
        shootGolden() {
            tone("sawtooth", 760, 180, 0.12, 0.13, 0);
            tone("square", 520, 140, 0.10, 0.09, 0.015);
            tone("triangle", 1180, 360, 0.09, 0.08, 0);
        },

        // --- COFRE / HUB DORADO ---
        hubGolden() {
            const notes = [523, 659, 784, 988, 1047, 1319, 1568, 2093];
            notes.forEach((f, i) => {
                tone("sine", f, f * 1.01, 0.28, 0.12, i * 0.065);
                tone("triangle", f * 0.5, f * 0.5, 0.24, 0.07, i * 0.065);
            });
            noise(0.5, "highpass", 3200, 6000, 0.07, 0.1);
        },
        hubInteract() {
            tone("sine", 880, 1320, 0.07, 0.11, 0);
            tone("square", 660, 990, 0.09, 0.07, 0.07);
            tone("sine", 1320, 1760, 0.14, 0.10, 0.14);
        },
        hubOpenShop() {
            tone("triangle", 420, 840, 0.10, 0.12, 0);
            tone("sine", 1047, 1568, 0.14, 0.11, 0.08);
        },
        buyWeapon() {
            [523, 659, 784, 1047, 1319].forEach((f, i) => tone("triangle", f, f, 0.13, 0.14, i * 0.065));
        },
        noMoney() {
            tone("sawtooth", 180, 140, 0.12, 0.12, 0);
            tone("sawtooth", 150, 110, 0.14, 0.12, 0.11);
        },

        // --- JUGADOR Y ENTORNO ---
        shoot(tipo = 0) {
            if (tipo === 1) {
                tone("sawtooth", 580, 120, 0.13, 0.14);
                tone("square", 250, 80, 0.10, 0.09);
            } else if (tipo === 2) {
                tone("triangle", 1100, 320, 0.10, 0.13);
            } else if (tipo === 3) {
                tone("sawtooth", 700, 210, 0.11, 0.11);
            } else {
                tone("square", 920, 260, 0.08, 0.09);
            }
        },
        coin() {
            tone("square", 988, 988, 0.055, 0.09, 0);
            tone("square", 1319, 1319, 0.13, 0.09, 0.055);
        },
        shieldPickup() {
            [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f * 1.03, 0.10, 0.12, i * 0.05));
        },
        shieldBlock() {
            tone("sine", 640, 1320, 0.08, 0.14, 0);
            tone("triangle", 980, 340, 0.14, 0.12, 0.05);
        },
        shieldShatter() {
            noise(0.45, "highpass", 2200, 600, 0.22, 0);
            [1480, 1120, 740, 320].forEach((f, i) => {
                tone("sawtooth", f, f * 0.55, 0.14, 0.13, i * 0.045);
            });
            tone("sine", 160, 42, 0.35, 0.20, 0.02);
        },
        hit() {
            tone("sawtooth", 200, 62, 0.18, 0.16);
            noise(0.14, "lowpass", 700, 180, 0.14);
        },
        pickupSprout() { tone("sine", 587, 940, 0.11, 0.12); },
        plantTree() {
            [440, 554, 659, 880].forEach((f, i) => tone("triangle", f, f, 0.09, 0.11, i * 0.05));
        },
        mineBoom() {
            tone("sawtooth", 150, 34, 0.44, 0.22);
            noise(0.46, "lowpass", 820, 90, 0.26);
        },
        mineSink() {
            tone("triangle", 240, 72, 0.42, 0.09, 0);
            noise(0.40, "bandpass", 950, 260, 0.09, 0.03);
        },
        mineEmerge() {
            noise(0.36, "bandpass", 320, 1250, 0.10, 0);
            tone("triangle", 110, 310, 0.28, 0.08, 0.05);
            tone("square", 520, 640, 0.06, 0.05, 0.30);
        },
        portal() {
            tone("sine", 240, 980, 0.28, 0.14, 0);
            tone("triangle", 380, 680, 0.30, 0.10, 0.04);
        },
        blasterUnlock() {
            [440, 554, 659, 880, 1108, 1319].forEach((f, i) => tone("square", f, f * 1.03, 0.11, 0.09, i * 0.06));
        },

        // --- DRONES Y COLOSO ROBOT-C0 ---
        droneSpawn() {
            tone("triangle", 340, 620, 0.09, 0.06, 0);
            tone("sine", 510, 390, 0.08, 0.05, 0.05);
        },
        droneShoot() { tone("square", 660, 290, 0.07, 0.06); },
        enemyDestroy() {
            tone("sawtooth", 280, 68, 0.14, 0.12);
            noise(0.16, "bandpass", 950, 220, 0.15);
        },
        robotC0Blip() {
            tone("sawtooth", 155, 130, 0.065, 0.10);
            tone("square", 230, 190, 0.05, 0.05);
        },
        robotC0Charge() { tone("sawtooth", 180, 520, 0.22, 0.10); },
        robotC0Dash() {
            noise(0.24, "bandpass", 650, 1900, 0.18);
            tone("sawtooth", 220, 80, 0.22, 0.13);
        },
        robotC0Melee() {
            tone("sawtooth", 240, 38, 0.40, 0.25, 0);
            tone("square", 520, 95, 0.24, 0.16, 0);
            noise(0.36, "lowpass", 1600, 130, 0.24, 0.01);
        },
        robotC0Shoot() { tone("sawtooth", 420, 140, 0.12, 0.12); },
        robotC0Ring() {
            tone("square", 520, 160, 0.22, 0.12);
            tone("sine", 780, 240, 0.24, 0.10, 0.03);
        },
        robotC0Hit() {
            const now = performance.now();
            if (now - lastHitSoundMs < 75) return;
            lastHitSoundMs = now;
            tone("square", 320, 180, 0.06, 0.09);
            noise(0.05, "highpass", 1800, 900, 0.08);
        },
        robotC0Fury() {
            tone("sawtooth", 220, 620, 0.30, 0.15, 0);
            tone("sawtooth", 620, 140, 0.38, 0.16, 0.28);
            noise(0.35, "bandpass", 1200, 300, 0.16, 0.15);
        },

        // --- JEFE FINAL: DIAGNOSTICO FRIO ---
        bossRift() {
            tone("sawtooth", 92, 42, 0.60, 0.18);
            noise(0.55, "bandpass", 420, 1800, 0.16);
        },
        bossMaterialize() {
            tone("sine", 140, 480, 0.70, 0.13);
            tone("triangle", 280, 720, 0.65, 0.08, 0.08);
        },
        bossWave() {
            tone("sawtooth", 190, 36, 0.65, 0.22);
            tone("square", 340, 105, 0.48, 0.12, 0.04);
            noise(0.48, "lowpass", 1300, 140, 0.20);
        },
        bossBarCharge() {
            [330, 440, 554, 659, 880].forEach((f, i) => tone("square", f, f * 1.05, 0.09, 0.07, i * 0.16));
        },
        bossFinalCharge() { tone("sine", 240, 760, 0.25, 0.11); },
        bossFinalLaser() { tone("sawtooth", 740, 180, 0.14, 0.12); },
        bossFinalMissile() {
            noise(0.22, "bandpass", 1400, 450, 0.15);
            tone("triangle", 320, 110, 0.18, 0.11);
        },
        bossFinalHit() {
            const now = performance.now();
            if (now - lastHitSoundMs < 75) return;
            lastHitSoundMs = now;
            tone("triangle", 460, 210, 0.06, 0.10);
            tone("sine", 820, 420, 0.05, 0.06);
        },
        bossFinalFury() {
            tone("sawtooth", 160, 520, 0.24, 0.16, 0);
            tone("sawtooth", 160, 660, 0.26, 0.16, 0.24);
            tone("sawtooth", 480, 70, 0.55, 0.20, 0.50);
            noise(0.50, "lowpass", 1500, 160, 0.18, 0.48);
        },
        lightningWarn() {
            tone("sine", 1380, 1860, 0.16, 0.07);
            noise(0.14, "highpass", 3400, 4800, 0.06);
        },
        lightning() {
            noise(0.30, "highpass", 1500, 450, 0.22);
            tone("sawtooth", 1180, 120, 0.24, 0.15);
            tone("sine", 130, 40, 0.30, 0.18);
        },
        bossExplosionStep() {
            tone("sawtooth", 195, 46, 0.20, 0.15);
            noise(0.22, "lowpass", 950, 160, 0.18);
        },
        bossExplosionFinal() {
            tone("sawtooth", 145, 26, 0.95, 0.25);
            noise(1.0, "lowpass", 1200, 75, 0.28);
            tone("sine", 540, 110, 0.70, 0.13, 0.12);
        },

        // --- FANFARRIAS ---
        victory() {
            const melody = [
                [523, 0.00, 0.12], [659, 0.13, 0.12], [784, 0.26, 0.12],
                [1047, 0.40, 0.26], [784, 0.68, 0.12], [1047, 0.82, 0.44]
            ];
            melody.forEach(([f, d, len]) => {
                tone("triangle", f, f, len, 0.14, d);
                tone("square", f * 0.5, f * 0.5, len, 0.06, d);
            });
        },
        gameOver() {
            [[392, 0.00, 0.18], [349, 0.20, 0.18], [330, 0.40, 0.20], [262, 0.64, 0.48]]
                .forEach(([f, d, len]) => tone("sawtooth", f, f * 0.92, len, 0.12, d));
        }
    };
})();