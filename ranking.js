"use strict";

// =========================================================
// RANKING GLOBAL EN TIEMPO REAL (Google Firebase Firestore)
// =========================================================
const RankingDB = (() => {
    const firebaseConfig = {
        apiKey: "AIzaSyAWu94t1p8eJdER5IwyQV1SDjkWIRTujsk",
        authDomain: "eco-genesis-ranking.firebaseapp.com",
        projectId: "eco-genesis-ranking",
        storageBucket: "eco-genesis-ranking.firebasestorage.app",
        messagingSenderId: "996772737176",
        appId: "1:996772737176:web:62a48173fe47b635e7e0ed"
    };

    const COLECCION = "puntajes";
    let db = null;
    let conectado = false;

    function normalizarId(nombre) {
        return nombre.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
    }

    function inicializar() {
        if (db) return true;
        if (typeof firebase === "undefined") return false;
        try {
            if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
            db = firebase.firestore();
            conectado = true;
            return true;
        } catch (err) {
            console.error("Error iniciando Firebase:", err);
            return false;
        }
    }

    return {
        estaConectado() {
            return conectado;
        },

        // Escucha cambios en tiempo real desde PC y celulares
        escucharEnTiempoReal(onUpdate) {
            if (!inicializar()) return;
            db.collection(COLECCION).onSnapshot(
                (snapshot) => {
                    const lista = [];
                    snapshot.forEach((doc) => {
                        const d = doc.data();
                        if (d && typeof d.nombre === "string") {
                            lista.push({
                                nombre: d.nombre,
                                mejorPuntaje: Number(d.mejorPuntaje) || 0,
                                mejorTiempoSeg: Number(d.mejorTiempoSeg) || 0,
                                victoria: Boolean(d.victoria)
                            });
                        }
                    });
                    onUpdate(lista);
                },
                (err) => {
                    console.warn("No se pudo sincronizar Firestore:", err);
                }
            );
        },

        // Guarda o actualiza el record del jugador conservando siempre su mejor marca
        async guardarRegistro(reg) {
            if (!reg || !reg.nombre || !inicializar()) return;
            const id = normalizarId(reg.nombre);
            if (id.length < 2) return;

            const ref = db.collection(COLECCION).doc(id);
            try {
                const snap = await ref.get();
                let dataFinal = {
                    nombre: reg.nombre.trim().slice(0, 14),
                    mejorPuntaje: Math.max(0, Math.floor(reg.mejorPuntaje || 0)),
                    mejorTiempoSeg: Math.max(0, Math.floor(reg.mejorTiempoSeg || 0)),
                    victoria: Boolean(reg.victoria)
                };

                if (snap.exists) {
                    const prev = snap.data();
                    const prevPts = Number(prev.mejorPuntaje) || 0;
                    const prevTmp = Number(prev.mejorTiempoSeg) || 0;
                    const prevVic = Boolean(prev.victoria);

                    dataFinal.nombre = prev.nombre || dataFinal.nombre;
                    dataFinal.mejorPuntaje = Math.max(prevPts, dataFinal.mejorPuntaje);
                    dataFinal.victoria = prevVic || dataFinal.victoria;

                    if (prevVic && reg.victoria) {
                        if (prevTmp > 0 && dataFinal.mejorTiempoSeg > 0) {
                            dataFinal.mejorTiempoSeg = Math.min(prevTmp, dataFinal.mejorTiempoSeg);
                        } else {
                            dataFinal.mejorTiempoSeg = prevTmp || dataFinal.mejorTiempoSeg;
                        }
                    } else if (prevVic) {
                        dataFinal.mejorTiempoSeg = prevTmp;
                    } else if (!reg.victoria && prevPts > reg.mejorPuntaje) {
                        dataFinal.mejorTiempoSeg = prevTmp;
                    }
                }

                await ref.set(dataFinal, { merge: true });
            } catch (err) {
                console.warn("Error guardando puntaje en Firebase:", err);
            }
        }
    };
})();