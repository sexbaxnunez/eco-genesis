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
    let estadoTexto = "Conectando a nube...";
    let unsubscribe = null;

    function normalizarId(nombre) {
        return nombre.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
    }

    function inicializar() {
        if (db) return true;
        if (typeof firebase === "undefined") {
            estadoTexto = "Sin SDK Firebase (Modo local)";
            conectado = false;
            return false;
        }
        try {
            if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
            db = firebase.firestore();
            return true;
        } catch (err) {
            console.error("Error iniciando Firebase:", err);
            estadoTexto = "Error de inicio Firebase";
            conectado = false;
            return false;
        }
    }

    return {
        estaConectado() {
            return conectado;
        },

        getEstado() {
            return estadoTexto;
        },

        // Escucha cambios en tiempo real desde PC y celulares
        escucharEnTiempoReal(onUpdate) {
            if (!inicializar()) return;
            if (unsubscribe) {
                try { unsubscribe(); } catch (_e) {}
            }
            unsubscribe = db.collection(COLECCION).onSnapshot(
                (snapshot) => {
                    conectado = true;
                    estadoTexto = "EN LINEA (Tiempo real)";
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
                    conectado = false;
                    if (err && err.code === "permission-denied") {
                        estadoTexto = "PERMISOS BLOQUEADOS EN FIREBASE";
                    } else {
                        estadoTexto = "Sin conexion (Modo local)";
                    }
                    console.warn("No se pudo sincronizar Firestore:", err);
                }
            );
        },

        // Guarda o actualiza el record del jugador conservando siempre su mejor marca
        async guardarRegistro(reg) {
            if (!reg || !reg.nombre || !inicializar()) return false;
            const id = normalizarId(reg.nombre);
            if (id.length < 2) return false;

            const ref = db.collection(COLECCION).doc(id);
            try {
                const snap = await ref.get();
                let dataFinal = {
                    nombre: reg.nombre.trim().slice(0, 14),
                    mejorPuntaje: Math.max(0, Math.floor(reg.mejorPuntaje || 0)),
                    mejorTiempoSeg: Math.max(0, Math.floor(reg.mejorTiempoSeg || 0)),
                    victoria: Boolean(reg.victoria),
                    actualizadoEn: firebase.firestore.FieldValue.serverTimestamp()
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
                conectado = true;
                estadoTexto = "EN LINEA (Tiempo real)";
                return true;
            } catch (err) {
                if (err && err.code === "permission-denied") {
                    conectado = false;
                    estadoTexto = "PERMISOS BLOQUEADOS EN FIREBASE";
                }
                console.warn("Error guardando puntaje en Firebase:", err);
                return false;
            }
        }
    };
})();