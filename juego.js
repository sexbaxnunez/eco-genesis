"use strict";

(() => {
    const BASE_W = 1080;
    const BASE_H = 600;
    const TICK_MS = 33;
    const STORAGE_KEY = "eco_genesis_registros_v1";

    const canvas = document.getElementById("game-canvas");
    const ctx = canvas.getContext("2d", { alpha: false });
    const mobileInput = document.getElementById("mobile-name-input");
    const mobileTopBar = document.getElementById("mobile-top-bar");
    const touchControls = document.getElementById("touch-controls");
    const btnMobileMenu = document.getElementById("btn-mobile-menu");
    const btnMobileAudio = document.getElementById("btn-mobile-audio");
    const btnMobileFs = document.getElementById("btn-mobile-fs");
    const joyZone = document.getElementById("joystick-zone");
    const joyStick = document.getElementById("joystick-stick");
    const btnAction = document.getElementById("btn-action");
    const btnFire = document.getElementById("btn-fire");
    const loadingOverlay = document.getElementById("loading-overlay");
    const loadingStatus = document.getElementById("loading-status");
    const loadingFill = document.getElementById("loading-bar-fill");
    const rotateOverlay = document.getElementById("rotate-overlay");
    const btnIgnoreRotate = document.getElementById("btn-ignore-rotate");

    const FONTS = {
        pequena: "bold 14px Consolas, 'Courier New', monospace",
        texto: "bold 16px Consolas, 'Courier New', monospace",
        grande: "bold 18px Consolas, 'Courier New', monospace",
        letrero: "700 17px 'Segoe UI', system-ui, Arial, sans-serif",
        dialogoTitulo: "800 22px 'Segoe UI', system-ui, Arial, sans-serif",
        dialogoCuerpo: "600 25px 'Segoe UI', system-ui, Arial, sans-serif",
        dialogoCuerpoChico: "600 21px 'Segoe UI', system-ui, Arial, sans-serif",
        dialogoPie: "700 18px 'Segoe UI', system-ui, Arial, sans-serif",
        tituloTienda: "800 23px 'Segoe UI', system-ui, Arial, sans-serif",
        tituloLogin: "bold 29px Consolas, 'Courier New', monospace",
        bannerTitulo: "bold 32px Consolas, 'Courier New', monospace",
        hud: "bold 31px Arial, sans-serif",
        final: "bold 76px Arial, sans-serif"
    };

    // =========================================================
    // CARGA Y NORMALIZACION DE IMAGENES
    // =========================================================
    const ASSETS = {};

    function crearCanvas(w, h) {
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(w));
        c.height = Math.max(1, Math.round(h));
        return c;
    }

    function cargarImagenRaw(ruta) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => {
                console.warn("No se pudo cargar:", ruta);
                const fb = crearCanvas(64, 64);
                const g = fb.getContext("2d");
                g.fillStyle = "#ff00ff";
                g.fillRect(0, 0, 64, 64);
                resolve(fb);
            };
            img.src = encodeURI(ruta);
        });
    }

    function cargarFondoOptimizado(img, w, h, pixelArt) {
        const c = crearCanvas(w, h);
        const g = c.getContext("2d");
        g.imageSmoothingEnabled = !pixelArt;
        g.drawImage(img, 0, 0, w, h);
        return c;
    }

    function cargarSpriteBase(img) {
        const c = crearCanvas(img.width, img.height);
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        try {
            const data = g.getImageData(0, 0, c.width, c.height);
            const d = data.data, w = c.width, h = c.height;
            const at = (x, y) => (y * w + x) * 4;
            if (d[at(0, 0) + 3] === 255 && d[at(w - 1, 0) + 3] === 255 && d[at(0, h - 1) + 3] === 255 && d[at(w - 1, h - 1) + 3] === 255) {
                const r0 = d[0], g0 = d[1], b0 = d[2];
                for (let i = 0; i < d.length; i += 4) {
                    if (Math.abs(d[i] - r0) <= 18 && Math.abs(d[i + 1] - g0) <= 18 && Math.abs(d[i + 2] - b0) <= 18) d[i + 3] = 0;
                }
                g.putImageData(data, 0, 0);
            }
        } catch (_e) {}
        return c;
    }

    function normalizarHojaSprites(src, cols, filas, modo) {
        try {
            const cellW = Math.floor(src.width / cols), cellH = Math.floor(src.height / filas);
            const imgData = src.getContext("2d").getImageData(0, 0, src.width, src.height).data;
            const cajas = [];
            let maxW = 1, maxH = 1, uMinX = cellW, uMinY = cellH, uMaxX = -1, uMaxY = -1;
            for (let r = 0; r < filas; r++) {
                for (let c = 0; c < cols; c++) {
                    let minX = cellW, minY = cellH, maxX = -1, maxY = -1;
                    const baseX = c * cellW, baseY = r * cellH;
                    for (let py = 0; py < cellH; py++) {
                        for (let px = 0; px < cellW; px++) {
                            if (imgData[((baseY + py) * src.width + (baseX + px)) * 4 + 3] > 20) {
                                if (px < minX) minX = px;
                                if (px > maxX) maxX = px;
                                if (py < minY) minY = py;
                                if (py > maxY) maxY = py;
                            }
                        }
                    }
                    if (maxX < minX || maxY < minY) { minX = 0; minY = 0; maxX = cellW - 1; maxY = cellH - 1; }
                    const bw = maxX - minX + 1, bh = maxY - minY + 1;
                    cajas.push({ x: minX, y: minY, w: bw, h: bh });
                    if (bw > maxW) maxW = bw;
                    if (bh > maxH) maxH = bh;
                    if (minX < uMinX) uMinX = minX;
                    if (minY < uMinY) uMinY = minY;
                    if (maxX > uMaxX) uMaxX = maxX;
                    if (maxY > uMaxY) uMaxY = maxY;
                }
            }
            const outW = Math.max(4, modo === 3 ? (uMaxX - uMinX + 1) : (maxW + 2));
            const outH = Math.max(4, modo === 3 ? (uMaxY - uMinY + 1) : (maxH + 2));
            const dst = crearCanvas(outW * cols, outH * filas);
            const g = dst.getContext("2d");
            g.imageSmoothingEnabled = false;
            for (let r = 0; r < filas; r++) {
                for (let c = 0; c < cols; c++) {
                    if (modo === 3) {
                        g.drawImage(src, c * cellW + uMinX, r * cellH + uMinY, outW, outH, c * outW, r * outH, outW, outH);
                    } else {
                        const b = cajas[r * cols + c];
                        const dx = c * outW + Math.floor((outW - b.w) / 2);
                        const dy = modo === 1 ? r * outH + (outH - b.h) - 1 : r * outH + Math.floor((outH - b.h) / 2);
                        g.drawImage(src, c * cellW + b.x, r * cellH + b.y, b.w, b.h, dx, dy, b.w, b.h);
                    }
                }
            }
            return dst;
        } catch (_e) { return src; }
    }

    function crearStripRotacion(src) {
        const w = src.width, h = src.height, strip = crearCanvas(w * 4, h), g = strip.getContext("2d");
        g.imageSmoothingEnabled = false;
        for (let i = 0; i < 4; i++) {
            g.save();
            g.translate(i * w + w / 2, h / 2);
            g.rotate((i * Math.PI) / 2);
            g.drawImage(src, -w / 2, -h / 2, w, h);
            g.restore();
        }
        return strip;
    }

    async function cargarTodosLosAssets() {
        const lista = [
            ["fondo1", "imagenes/fondo del primer mundo.png", "bg", true],
            ["fondo2", "imagenes/fondo del segundo mundo.png", "bg", true],
            ["fondo3", "imagenes/fondo del tercer mundo.png", "bg", true],
            ["fondo1Cambiado", "imagenes/mundo cambiado.png", "bg", true],
            ["menuFondo", "imagenes/menu.png", "bg", false],
            ["jugador", "imagenes/player.png", "sheet", 4, 4, 1],
            ["consejero", "imagenes/Consejero.png", "sheet", 3, 2, 1],
            ["erika", "imagenes/Erika.png", "sheet", 4, 4, 1],
            ["bitcoin", "imagenes/bitcoin.png", "sheet", 4, 1, 2],
            ["portal", "imagenes/portal.png", "sheet", 4, 1, 3],
            ["soldado", "imagenes/soldados robots.png", "sheet", 3, 1, 3],
            ["robotC0", "imagenes/Robot-C0.png", "sheet", 4, 2, 3],
            ["arbol", "imagenes/item de arbol.png", "sheet", 4, 1, 3],
            ["arbolContador", "imagenes/arbolcontador.png", "sheet", 1, 1, 3],
            ["arbolPlantado", "imagenes/Arboldesarrollado.png", "sheet", 3, 1, 3],
            ["hub", "imagenes/HUB.png", "sheet", 2, 2, 3],
            ["jefeFinal", "imagenes/Diagnostico_Frio.png", "sheet", 3, 1, 3],
            ["esfera", "imagenes/esfera.png", "sprite"],
            ["corazon", "imagenes/corazon.png", "sprite"],
            ["arma1", "imagenes/arma_2.png", "sprite"],
            ["arma2", "imagenes/arma_1.png", "sprite"],
            ["arma3", "imagenes/arma_3.png", "sprite"],
            ["balaRoja", "imagenes/esfera_roja.png", "rot"],
            ["balaAzul", "imagenes/esfera_azul.png", "rot"],
            ["balaVerde", "imagenes/esfera_verde.png", "rot"],
            ["misil", "imagenes/misil.png", "sprite"],
            ["btnIniciar", "imagenes/iniciar.png", "sprite"],
            ["btnInst", "imagenes/instrucciones.png", "sprite"],
            ["btnPunt", "imagenes/puntaje.png", "sprite"]
        ];
        let ok = 0;
        await Promise.all(lista.map(async ([key, ruta, tipo, a, b, c]) => {
            const raw = await cargarImagenRaw(ruta);
            if (tipo === "bg") ASSETS[key] = cargarFondoOptimizado(raw, BASE_W, BASE_H, a);
            else if (tipo === "sheet") ASSETS[key] = normalizarHojaSprites(cargarSpriteBase(raw), a, b, c);
            else if (tipo === "rot") ASSETS[key] = crearStripRotacion(cargarSpriteBase(raw));
            else ASSETS[key] = cargarSpriteBase(raw);
            ok++;
            loadingFill.style.width = `${Math.round((ok / lista.length) * 100)}%`;
            loadingStatus.textContent = `Cargando recursos (${ok}/${lista.length})...`;
        }));
    }

    // =========================================================
    // CONTROLADORA PRINCIPAL
    // =========================================================
    class Controladora {
        constructor() {
            this.META_ROBOTS_MAPA2 = 30;
            this.META_ARBOLES_MAPA3 = 8;
            this.menuPrincipal = new MenuJuego();
            this.estadoJuego = 0;
            this.registros = [];
            this.usuarioActual = "";
            this.inputUsuario = "";
            this.mensajeLogin = "";
            this.tickCursor = 0;
            this.ultimoPuntajeSincronizado = -1;
            this.timerSyncFirebaseMs = 0;

            this.consejero = this.jefe = this.erika = this.hub = null;
            this.armaEquipada = this.jefeFinal = this.explosionJefe = this.armaDoradaCaida = null;
            this.portales = []; this.soldados = []; this.balas = []; this.brazosC0 = [];
            this.listaMonedas = []; this.listaArboles = []; this.listaSembrados = [];
            this.proyectilesJefe = []; this.orbesEscudo = []; this.listaMinas = []; this.rayosJefe = [];

            this.resetearVariablesPartida();
            this.cargarRegistros();
            this.iniciarSyncFirebase();
            this.jugador = new Jugador(300, 370, ASSETS.jugador.width / 4, ASSETS.jugador.height / 4);
            this.cargarMapa(1);
        }

        // Conecta el listener en tiempo real con Google Firebase Firestore
        iniciarSyncFirebase() {
            if (typeof RankingDB === "undefined") return;
            RankingDB.escucharEnTiempoReal((listaRemota) => {
                if (!Array.isArray(listaRemota)) return;
                const mapa = new Map();
                for (const r of this.registros) {
                    if (!r || !r.nombre) continue;
                    mapa.set(r.nombre.trim().toLowerCase(), { ...r });
                }
                for (const r of listaRemota) {
                    if (!r || !r.nombre) continue;
                    const k = r.nombre.trim().toLowerCase();
                    const prev = mapa.get(k);
                    if (!prev) {
                        mapa.set(k, { ...r });
                    } else {
                        const mejorPuntaje = Math.max(prev.mejorPuntaje || 0, r.mejorPuntaje || 0);
                        const victoria = Boolean(prev.victoria || r.victoria);
                        let mejorTiempoSeg = prev.mejorTiempoSeg || 0;
                        if (prev.victoria && r.victoria) {
                            mejorTiempoSeg = (prev.mejorTiempoSeg > 0 && r.mejorTiempoSeg > 0)
                                ? Math.min(prev.mejorTiempoSeg, r.mejorTiempoSeg)
                                : (r.mejorTiempoSeg || prev.mejorTiempoSeg);
                        } else if (r.victoria) {
                            mejorTiempoSeg = r.mejorTiempoSeg;
                        } else if (!prev.victoria && (r.mejorPuntaje || 0) >= (prev.mejorPuntaje || 0)) {
                            mejorTiempoSeg = r.mejorTiempoSeg || prev.mejorTiempoSeg;
                        }
                        mapa.set(k, {
                            nombre: r.nombre || prev.nombre,
                            mejorPuntaje,
                            mejorTiempoSeg,
                            victoria
                        });
                    }
                }
                this.registros = Array.from(mapa.values());
                this.guardarRegistros();
            });
        }

        sincronizarUsuarioEnNube(reg) {
            if (!reg || !reg.nombre || typeof RankingDB === "undefined") return;
            RankingDB.guardarRegistro(reg);
        }

        actualizarMusicaAmbiente() {
            if (this.estadoJuego !== 2) { SoundFX.setMusic("menu"); return; }
            if (this.juegoGanado) { SoundFX.setMusic("victory"); return; }
            if (this.juegoTerminado) { SoundFX.setMusic("gameover"); return; }
            if (this.mapaActual === 1) {
                if (this.jefeFinal) SoundFX.setMusic(this.jefeFinal.esFaseFuria() ? "boss_final_fury" : "boss_final");
                else SoundFX.setMusic(this.misionErikaCompletada ? "mapa1_restored" : "mapa1");
            } else if (this.mapaActual === 2) {
                if (this.armaDoradaCaida || this.timerEsperaJefeC0Ms > 0) SoundFX.setMusic("weapon_drop");
                else if (this.jefe && !this.tratoAceptado) SoundFX.setMusic("boss_c0");
                else SoundFX.setMusic("mapa2");
            } else {
                SoundFX.setMusic("mapa3");
            }
        }

        cargarRegistros() {
            this.registros = [];
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const arr = JSON.parse(raw);
                    if (Array.isArray(arr)) this.registros = arr;
                }
            } catch (_e) {}
            this.ordenarRegistros();
        }

        guardarRegistros() {
            this.ordenarRegistros();
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.registros)); } catch (_e) {}
        }

        ordenarRegistros() {
            this.registros.sort((a, b) => {
                if (a.mejorPuntaje !== b.mejorPuntaje) return b.mejorPuntaje - a.mejorPuntaje;
                if (a.victoria !== b.victoria) return (b.victoria ? 1 : 0) - (a.victoria ? 1 : 0);
                if (a.mejorTiempoSeg > 0 && b.mejorTiempoSeg > 0) return a.mejorTiempoSeg - b.mejorTiempoSeg;
                return a.nombre.localeCompare(b.nombre);
            });
        }

        buscarIndiceUsuario(nom) {
            const obj = nom.trim().toLowerCase();
            return this.registros.findIndex((r) => r.nombre.toLowerCase() === obj);
        }

        registrarResultadoActual(forzarNube = false) {
            if (!this.usuarioActual) return;
            let idx = this.buscarIndiceUsuario(this.usuarioActual);
            if (idx === -1) {
                this.registros.push({ nombre: this.usuarioActual, mejorPuntaje: 0, mejorTiempoSeg: 0, victoria: false });
                idx = this.registros.length - 1;
            }
            const segs = this.getTiempoSegundos();
            let cambio = false;
            if (this.puntajeActual > this.registros[idx].mejorPuntaje) {
                this.registros[idx].mejorPuntaje = this.puntajeActual;
                this.nuevoRecordEnPartida = true;
                if (!this.registros[idx].victoria && segs > 0) this.registros[idx].mejorTiempoSeg = segs;
                cambio = true;
            }
            if (this.juegoGanado) {
                if (!this.registros[idx].victoria || (segs > 0 && (this.registros[idx].mejorTiempoSeg === 0 || segs < this.registros[idx].mejorTiempoSeg))) {
                    this.registros[idx].victoria = true;
                    this.registros[idx].mejorTiempoSeg = segs;
                    this.nuevoRecordEnPartida = true;
                    cambio = true;
                }
            } else if (!this.registros[idx].victoria && this.registros[idx].mejorTiempoSeg === 0 && segs > 0 && this.puntajeActual > 0) {
                this.registros[idx].mejorTiempoSeg = segs;
                cambio = true;
            }
            if (cambio) this.guardarRegistros();
            if (cambio || forzarNube) {
                const idxAct = this.buscarIndiceUsuario(this.usuarioActual);
                if (idxAct !== -1) this.sincronizarUsuarioEnNube(this.registros[idxAct]);
                this.ultimoPuntajeSincronizado = this.puntajeActual;
            }
        }

        setInputUsuario(v) {
            if (this.estadoJuego !== 0) return;
            const limpio = v.replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 14).replace(/^\s+/, "");
            this.inputUsuario = limpio;
            if (mobileInput.value !== limpio) mobileInput.value = limpio;
            this.mensajeLogin = "";
        }

        agregarCaracterUsuario(c) {
            if (this.estadoJuego !== 0 || this.inputUsuario.length >= 14) return;
            if (c === " " && !this.inputUsuario.length) return;
            this.inputUsuario += c;
            mobileInput.value = this.inputUsuario;
            this.mensajeLogin = "";
        }

        borrarCaracterUsuario() {
            if (this.estadoJuego !== 0) return;
            this.inputUsuario = this.inputUsuario.slice(0, -1);
            mobileInput.value = this.inputUsuario;
            this.mensajeLogin = "";
        }

        confirmarLogin() {
            if (this.estadoJuego !== 0) return false;
            const limpio = this.inputUsuario.trim();
            if (limpio.length < 2) {
                this.mensajeLogin = "Ingresa al menos 2 caracteres para continuar.";
                SoundFX.noMoney();
                return false;
            }
            if (this.usuarioActual && this.usuarioActual.toLowerCase() !== limpio.toLowerCase()) {
                this.registrarResultadoActual(true);
                this.reiniciarJuego();
            }
            const idx = this.buscarIndiceUsuario(limpio);
            if (idx === -1) {
                const nuevo = { nombre: limpio, mejorPuntaje: 0, mejorTiempoSeg: 0, victoria: false };
                this.registros.push(nuevo);
                this.usuarioActual = limpio;
                this.guardarRegistros();
                this.sincronizarUsuarioEnNube(nuevo);
            } else {
                this.usuarioActual = this.registros[idx].nombre;
                this.sincronizarUsuarioEnNube(this.registros[idx]);
            }
            this.ultimoPuntajeSincronizado = this.puntajeActual;
            this.mensajeLogin = "";
            this.estadoJuego = 1;
            mobileInput.blur();
            SoundFX.uiClick();
            return true;
        }

        abrirCambioUsuario() {
            this.registrarResultadoActual(true);
            this.inputUsuario = "";
            this.mensajeLogin = "";
            mobileInput.value = "";
            this.estadoJuego = 0;
            SoundFX.uiClick();
        }

        cancelarCambioUsuario() {
            if (this.usuarioActual) {
                this.estadoJuego = 1;
                this.mensajeLogin = "";
                mobileInput.blur();
                SoundFX.uiClick();
            }
        }

        resetearVariablesPartida() {
            this.mapaActual = 1; this.cooldownPortal = 0; this.cooldownDano = 0; this.cooldownDisparo = 0;
            this.dialogoActivo = false; this.quienHabla = 0; this.blasterDesbloqueado = false;
            this.blasterDoradoDesbloqueado = false; this.armaDoradaGenerada = false;
            this.timerBannerArmaDoradaMs = 0; this.faseBannerArmaDorada = 0; this.timerEsperaJefeC0Ms = 0;
            this.robotsEliminados = 0; this.robotsGeneradosTotal = 0; this.robotsPendientesSpawn = 0;
            this.timerSpawnRobotMs = 0; this.ultimoBordeSpawn = -1;
            this.timerBrazoC0Ms = 5200; this.ultimoLadoBrazoC0 = "";
            this.timerSpawnEscudoMs = 0;
            this.indiceDialogo = 0; this.mostrandoDecision = false; this.opcionSeleccionada = 0;
            this.bossAparecio = false; this.jefeIAMuerto = false; this.tratoAceptado = false;
            this.spawnearRecompensa = false; this.cantidadMonedasSpawnear = 10; this.recompensaReclamada = false;
            this.juegoTerminado = false; this.timerGameOverMs = 0; this.faseGameOver = 0; this.fraseDerrotaIdx = 0;
            this.faseVictoria = 0; this.scrollCreditosY = 610;
            this.timerBannerJefeMs = 0; this.faseBannerJefe = 0;
            this.bannerMundoSalvadoMostrado = false; this.timerBannerMundoSalvadoMs = 0; this.faseBannerMundoSalvado = 0;
            this.timerBannerHubMs = 0; this.faseBannerHub = 0; this.faseIndicadores = 0;
            this.arbolesPlantados = 0; this.arbolesSembradosCount = 0; this.brotesRecolectados = 0;
            this.timerSpawnBroteMs = 0; this.minasGeneradas = false; this.timerTeletransporteMinaMs = 3600;
            this.timerShakeMapaMs = 0; this.faseShakeMapa = 0;
            this.timerImpactoMinaMs = 0; this.impactoMinaX = 0; this.impactoMinaY = 0;
            this.misionErikaCompletada = false; this.monedas = 0; this.misionIniciada = false;
            this.enTienda = false; this.seleccionTienda = 0; this.faseTienda = 0;
            this.batallaFinalIniciada = false; this.dialogoFinalCompletado = false;
            this.juegoGanado = false; this.indiceDialogoVictoria = 0; this.alphaYouWin = 0; this.alphaYouLost = 0;
            this.puntajeActual = 0; this.tiempoJuegoMs = 0; this.nuevoRecordEnPartida = false;
            this.tipoAviso = 0; this.tiempoAviso = 0;
            this.ultimoPuntajeSincronizado = -1; this.timerSyncFirebaseMs = 0;
        }

        limpiarEntidadesMapa(limpiarSembrados) {
            this.portales = []; this.soldados = []; this.balas = []; this.brazosC0 = [];
            this.listaMonedas = []; this.listaArboles = []; this.proyectilesJefe = [];
            this.orbesEscudo = []; this.rayosJefe = [];
            this.consejero = this.jefe = this.erika = this.hub = this.explosionJefe = this.armaDoradaCaida = null;
            if (limpiarSembrados || this.mapaActual !== 1) this.jefeFinal = null;
            if (limpiarSembrados) { this.listaSembrados = []; this.listaMinas = []; this.minasGeneradas = false; }
        }

        reiniciarJuego() {
            this.registrarResultadoActual(true);
            this.armaEquipada = null;
            this.limpiarEntidadesMapa(true);
            this.resetearVariablesPartida();
            this.jugador.vidas = 3;
            this.jugador.resetEscudos();
            this.jugador.x = 300; this.jugador.y = 370;
            this.jugador.detener();
            this.cargarMapa(1);
        }

        cargarMapa(idMapa) {
            this.mapaActual = idMapa;
            this.limpiarEntidadesMapa(this.mapaActual !== 3);
            this.timerSpawnEscudoMs = this.timerShakeMapaMs = this.timerImpactoMinaMs = 0;
            if (this.mapaActual !== 2) { this.timerBannerJefeMs = 0; this.timerBannerArmaDoradaMs = 0; }
            if (this.mapaActual !== 1) this.timerBannerMundoSalvadoMs = 0;
            if (this.mapaActual !== 3) this.timerBannerHubMs = 0;

            if (this.mapaActual === 1) {
                if (!this.armaEquipada) {
                    this.portales.push(new Portal(18, 315, 110, 178, 2, BASE_W - 220, 310));
                    this.portales.push(new Portal(BASE_W - 128, 315, 110, 178, 3, 150, 330));
                }
                if ((this.jefeIAMuerto && !this.recompensaReclamada) || !this.misionErikaCompletada || (this.armaEquipada && !this.dialogoFinalCompletado)) {
                    this.consejero = new Consejero(BASE_W / 2 - 41, 368, ASSETS.consejero.width, ASSETS.consejero.height);
                }
                if (this.jefeIAMuerto && !this.bannerMundoSalvadoMostrado) {
                    this.bannerMundoSalvadoMostrado = true;
                    this.timerBannerMundoSalvadoMs = 7500;
                    this.faseBannerMundoSalvado = 0;
                    SoundFX.victory();
                }
            } else if (this.mapaActual === 2) {
                if (!this.blasterDesbloqueado) { this.blasterDesbloqueado = true; this.jugador.desbloquearBlaster(); SoundFX.blasterUnlock(); }
                this.portales.push(new Portal(BASE_W - 128, 250, 110, 178, 1, 148, 370));
                if (this.tratoAceptado) {
                    this.jefe = new RobotC0(90, 170, ASSETS.robotC0.width, ASSETS.robotC0.height);
                } else if (!this.bossAparecio && !this.jefeIAMuerto && !this.armaDoradaGenerada) {
                    this.robotsEliminados = 0;
                    this.robotsGeneradosTotal = 0;
                    this.robotsPendientesSpawn = 0;
                    this.timerSpawnRobotMs = 0;
                    this.ultimoBordeSpawn = -1;
                    this.timerBrazoC0Ms = 4800;
                    this.ultimoLadoBrazoC0 = "";
                    this.spawnearRobotAleatorio(true, 1);
                    this.spawnearRobotAleatorio(true, 0);
                }
            } else if (this.mapaActual === 3) {
                this.portales.push(new Portal(18, 315, 110, 178, 1, BASE_W - 220, 370));
                this.erika = new Erika(BASE_W / 2 - 39, 326, ASSETS.erika.width, ASSETS.erika.height);
                if (this.misionErikaCompletada) {
                    this.hub = new Hub(BASE_W - 245, BASE_H - 220, ASSETS.hub.width, ASSETS.hub.height, false);
                } else if (!this.minasGeneradas) {
                    this.generarMinasDesierto();
                    this.minasGeneradas = true;
                    this.timerTeletransporteMinaMs = randInt(3200, 4800);
                }
            }
        }

        getLimiteSuperiorMapa() { return this.mapaActual === 1 ? 305 : (this.mapaActual === 2 ? 135 : 195); }
        activarAviso(t) { this.tipoAviso = t; this.tiempoAviso = 75; SoundFX.noMoney(); }
        activarDerrota() {
            if (this.juegoTerminado) return;
            this.juegoTerminado = true; this.timerGameOverMs = 0; this.faseGameOver = 0;
            this.fraseDerrotaIdx = randInt(0, 4);
            this.registrarResultadoActual(true);
            SoundFX.gameOver();
        }
        limpiarBalasEnemigas() { this.balas = this.balas.filter((b) => !b.enemiga); }

        dispararBalaEnemiga(ox, oy, dx, dy, vel, tam, tipoBala, angExtra = 0) {
            const vx = dx - ox, vy = dy - oy, dist = Math.hypot(vx, vy);
            if (dist < 1) return;
            let nx = vx / dist, ny = vy / dist;
            if (angExtra !== 0) {
                const c = Math.cos(angExtra), s = Math.sin(angExtra);
                const rx = nx * c - ny * s, ry = nx * s + ny * c;
                nx = rx; ny = ry;
            }
            this.balas.push(new Bala(ox, oy, tam, tam, nx * vel, ny * vel, tipoBala, true));
        }

        // Invoca UN solo brazo de C-0 a la vez, alternando entre vertical (arriba) y horizontal (costados)
        spawnearBrazoC0(jugCX, jugCY, ladoForzado = null) {
            if (this.brazosC0.length >= 1) return false;
            let lado = ladoForzado;
            if (!lado) {
                if (this.ultimoLadoBrazoC0 === "arriba") {
                    lado = Math.random() < 0.5 ? "izquierda" : "derecha";
                } else {
                    lado = "arriba";
                }
            }
            this.ultimoLadoBrazoC0 = lado;
            const startX = lado === "arriba"
                ? Math.max(80, Math.min(BASE_W - 140, jugCX + randInt(-85, 86)))
                : jugCX;
            this.brazosC0.push(new BrazoC0Cielo(startX, jugCY, lado));
            return true;
        }

        agregarRayoPorObjetivo(tx, ty, dxArriba, furia) {
            const x1 = Math.max(30, Math.min(BASE_W - 30, tx + dxArriba));
            const x2 = x1 + (tx - x1) * (BASE_H / (ty > 80 ? ty : 420));
            this.rayosJefe.push(new RayoGigante(x1, 0, x2, BASE_H, furia));
        }

        spawnearRayosDelCielo(patron, jugCX, jugCY, furia) {
            if (patron === 0) {
                this.agregarRayoPorObjetivo(jugCX, jugCY, [0, -210, 210, -125, 125][randInt(0, 5)], furia);
            } else if (patron === 1) {
                if (randInt(0, 2) === 0) {
                    this.agregarRayoPorObjetivo(jugCX, jugCY, -210, furia);
                    this.agregarRayoPorObjetivo(jugCX, jugCY, 210, furia);
                } else {
                    this.agregarRayoPorObjetivo(jugCX, jugCY, randInt(0, 2) === 0 ? -150 : 150, furia);
                    this.agregarRayoPorObjetivo(randInt(120, BASE_W - 120), 440, randInt(0, 2) === 0 ? 180 : -180, furia);
                }
            } else {
                this.agregarRayoPorObjetivo(jugCX, jugCY, -240, furia);
                this.agregarRayoPorObjetivo(jugCX, jugCY, 240, furia);
            }
        }

        spawnearRobotAleatorio(silencioso = false, bordeForzado = -1) {
            const jx = this.jugador.x + this.jugador.ancho / 2;
            const jy = this.jugador.y + this.jugador.alto / 2;

            let borde = bordeForzado;
            if (borde === -1) {
                const opciones = [0, 1, 2, 3].filter((b) => b !== this.ultimoBordeSpawn);
                borde = opciones[randInt(0, opciones.length)];
            }
            this.ultimoBordeSpawn = borde;

            let sx = 60, sy = 150;
            for (let i = 0; i < 20; i++) {
                const z = i < 12 ? borde : randInt(0, 4);
                if (z === 0) { sx = randInt(40, BASE_W - 190); sy = 140; }
                else if (z === 1) { sx = 18; sy = randInt(155, BASE_H - 105); }
                else if (z === 2) { sx = randInt(40, BASE_W - 190); sy = BASE_H - 100; }
                else { sx = BASE_W - 210; sy = randInt(155, BASE_H - 105); }

                const lejosJugador = Math.hypot(sx - jx, sy - jy) >= 240;
                const lejosOtros = !this.soldados.some((s) => Math.hypot(sx - s.x, sy - s.y) < 115);
                if (lejosJugador && lejosOtros) break;
            }

            const roll = randInt(0, 100);
            const v = this.robotsGeneradosTotal >= 20
                ? (roll < 15 ? 0 : (roll < 55 ? 1 : 2))
                : (this.robotsGeneradosTotal >= 10
                    ? (roll < 30 ? 0 : (roll < 66 ? 1 : 2))
                    : (roll < 50 ? 0 : (roll < 80 ? 1 : 2)));

            const angFlanqueo = (this.robotsGeneradosTotal * 2.39996 + (Math.random() - 0.5) * 0.35) % (Math.PI * 2);
            this.soldados.push(new SoldadoRobot(sx, sy, ASSETS.soldado.width, ASSETS.soldado.height, v, true, angFlanqueo));
            this.robotsGeneradosTotal++;
            if (!silencioso) SoundFX.droneSpawn();
        }

        spawnearOrbeEscudo(minY, maxY) {
            const jx = this.jugador.x + this.jugador.ancho / 2, jy = this.jugador.y + this.jugador.alto / 2;
            let ox = BASE_W / 2, oy = (minY + maxY) / 2;
            for (let i = 0; i < 18; i++) {
                const cx = randInt(95, BASE_W - 150), cy = randInt(minY, maxY);
                if (Math.hypot(cx - jx, cy - jy) < 120) continue;
                if (!this.orbesEscudo.some((o) => Math.hypot(cx - o.getCentroX(), cy - o.getCentroY()) < 110)) { ox = cx; oy = cy; break; }
            }
            this.orbesEscudo.push(new OrbeEscudo(ox, oy));
        }

        buscarPosicionMinaSegura(jugCX, jugCY, ignorarMina = null) {
            const erikaCX = this.erika ? this.erika.x + this.erika.ancho / 2 : -999;
            const erikaCY = this.erika ? this.erika.y + this.erika.alto / 2 : -999;
            for (let i = 0; i < 36; i++) {
                const cx = randInt(195, BASE_W - 95);
                const cy = randInt(255, BASE_H - 68);
                if (cx > BASE_W - 280 && cy > BASE_H - 245) continue;
                if (Math.hypot(cx - jugCX, cy - jugCY) < 155) continue;
                if (Math.hypot(cx - erikaCX, cy - erikaCY) < 80) continue;
                const chocaOtra = this.listaMinas.some((mm) => {
                    if (mm === ignorarMina) return false;
                    return Math.hypot(cx - mm.x, cy - mm.y) < 115 || Math.hypot(cx - mm.destinoX, cy - mm.destinoY) < 115;
                });
                if (chocaOtra) continue;
                if (ignorarMina && Math.hypot(cx - ignorarMina.x, cy - ignorarMina.y) < 180) continue;
                return { x: cx, y: cy };
            }
            return null;
        }

        generarMinasDesierto() {
            this.listaMinas = [];
            const jx = this.jugador.x + this.jugador.ancho / 2, jy = this.jugador.y + this.jugador.alto / 2;
            for (let m = 0; m < 7; m++) {
                const pos = this.buscarPosicionMinaSegura(jx, jy, null);
                if (pos) this.listaMinas.push(new MinaDesierto(pos.x, pos.y));
            }
        }

        spawnearBroteDelCielo() {
            let sx = randInt(200, BASE_W - 120), ty = randInt(250, BASE_H - 105);
            for (let i = 0; i < 15; i++) {
                const cx = randInt(185, BASE_W - 115), cy = randInt(250, BASE_H - 105);
                if (!this.listaMinas.some((m) => m.estaArmada() && Math.hypot(cx + 40 - m.x, cy + 46 - m.y) < 72)) { sx = cx; ty = cy; break; }
            }
            this.listaArboles.push(new Arbol(sx, ty, ASSETS.arbol.width, ASSETS.arbol.height));
        }

        disparar() {
            if (this.juegoTerminado || this.dialogoActivo || this.enTienda || this.getEstaEnEntradaJefeFinal()) return;
            if (this.armaEquipada) {
                const t = this.armaEquipada.tipo;
                this.balas.push(new Bala(this.armaEquipada.getMuzzleX(), this.armaEquipada.getMuzzleY(), 34, 34, "W", t));
                this.armaEquipada.activarRetroceso();
                this.cooldownDisparo = t === 1 ? 5 : 7;
                SoundFX.shoot(t);
            } else if (this.blasterDoradoDesbloqueado && (this.mapaActual === 2 || this.mapaActual === 1)) {
                const muzzles = this.jugador.getBlasterMuzzlesDobles();
                for (const mz of muzzles) {
                    this.balas.push(new Bala(mz.x, mz.y, 28, 28, this.jugador.direccion, 1, true));
                }
                this.jugador.activarDisparoBlaster();
                this.cooldownDisparo = 6;
                SoundFX.shootGolden();
            } else if (this.blasterDesbloqueado && (this.mapaActual === 2 || this.mapaActual === 1)) {
                this.balas.push(new Bala(this.jugador.getBlasterMuzzleX(), this.jugador.getBlasterMuzzleY(), 28, 28, this.jugador.direccion, 0));
                this.jugador.activarDisparoBlaster();
                this.cooldownDisparo = 7;
                SoundFX.shoot(0);
            }
        }

        intentarInteraccion() {
            if (this.dialogoActivo || this.enTienda) return;
            const rj = this.jugador.getRectangle();
            if (this.consejero && rectsIntersect(rj, this.consejero.getRectangle())) {
                this.dialogoActivo = true; this.quienHabla = 1; this.indiceDialogo = 0;
                SoundFX.sabioInteract();
                return;
            }
            if (this.erika && rectsIntersect(rj, this.erika.getRectangle())) {
                this.erika.detenerParaDialogo();
                this.dialogoActivo = true; this.quienHabla = 3; this.indiceDialogo = 0;
                SoundFX.erikaInteract();
                return;
            }
            if (this.hub && rectsIntersect(rj, this.hub.getRectangle())) {
                this.dialogoActivo = true; this.quienHabla = 4; this.indiceDialogo = 0;
                SoundFX.hubInteract();
                return;
            }
            if (this.mapaActual === 3 && this.arbolesPlantados > 0) {
                this.listaSembrados.push(new ArbolPlantado(rj.x + rj.w / 2, rj.y + rj.h, ASSETS.arbolPlantado.width, ASSETS.arbolPlantado.height));
                this.arbolesPlantados--;
                this.arbolesSembradosCount++;
                this.puntajeActual += 100;
                SoundFX.plantTree();
            }
        }

        avanzarDialogo() {
            if (this.quienHabla === 1) SoundFX.sabioBlip();
            else if (this.quienHabla === 2) SoundFX.robotC0Blip();
            else if (this.quienHabla === 3) SoundFX.erikaBlip();
            else SoundFX.dialogBlip();

            if (this.quienHabla === 2) {
                if (this.indiceDialogo < 2) this.indiceDialogo++;
                else this.mostrandoDecision = true;
            } else if (this.quienHabla === 1) {
                if (this.getEsDialogoVictoria()) {
                    if (this.indiceDialogo < 3) this.indiceDialogo++;
                    else {
                        this.monedas += 10; this.puntajeActual += 250; this.recompensaReclamada = true;
                        this.dialogoActivo = false; this.quienHabla = 0; this.indiceDialogo = 0;
                        SoundFX.coin();
                        this.registrarResultadoActual(true);
                    }
                } else if (this.getEsDialogoFinal()) {
                    if (this.indiceDialogo < 2) this.indiceDialogo++;
                    else if (this.indiceDialogo === 2) this.mostrandoDecision = true;
                    else if (this.indiceDialogo === 3) {
                        this.consejero = null; this.dialogoFinalCompletado = true;
                        this.dialogoActivo = false; this.quienHabla = 0; this.indiceDialogo = 0;
                    } else {
                        this.dialogoActivo = false; this.quienHabla = 0; this.indiceDialogo = 0;
                    }
                } else if (this.getEsDialogoEntregaBlaster()) {
                    if (this.indiceDialogo < 1) this.indiceDialogo++;
                    else {
                        this.blasterDesbloqueado = true; this.jugador.desbloquearBlaster();
                        this.dialogoActivo = false; this.quienHabla = 0; this.indiceDialogo = 0;
                        SoundFX.blasterUnlock();
                    }
                } else {
                    this.dialogoActivo = false; this.quienHabla = 0; this.indiceDialogo = 0;
                }
            } else if (this.quienHabla === 3) {
                if (!this.misionIniciada) {
                    this.misionIniciada = true;
                    SoundFX.erikaInteract();
                } else if (this.arbolesSembradosCount >= this.META_ARBOLES_MAPA3 && !this.misionErikaCompletada) {
                    this.monedas += 10; this.puntajeActual += 350; this.misionErikaCompletada = true;
                    this.listaMinas.forEach((m) => m.desactivar());
                    SoundFX.erikaReward();
                    this.registrarResultadoActual(true);
                    if (!this.hub) {
                        this.hub = new Hub(BASE_W - 245, BASE_H - 220, ASSETS.hub.width, ASSETS.hub.height, true);
                        this.timerBannerHubMs = 5000; this.faseBannerHub = 0;
                        SoundFX.hubGolden();
                    }
                }
                this.dialogoActivo = false; this.quienHabla = 0;
            } else if (this.quienHabla === 4) {
                this.enTienda = true; this.dialogoActivo = false; this.quienHabla = 0;
                SoundFX.hubOpenShop();
            }
        }

        confirmarSeleccion() {
            if (!this.mostrandoDecision) return;
            SoundFX.uiClick();
            if (this.quienHabla === 2) {
                if (this.opcionSeleccionada === 0) {
                    this.tratoAceptado = true; this.cantidadMonedasSpawnear = 10; this.spawnearRecompensa = true;
                    SoundFX.coin();
                } else {
                    this.timerBrazoC0Ms = 4600;
                    SoundFX.robotC0Fury();
                }
                this.dialogoActivo = false; this.quienHabla = 0; this.mostrandoDecision = false; this.indiceDialogo = 0;
            } else if (this.quienHabla === 1) {
                if (this.opcionSeleccionada === 0) {
                    while (this.monedas > 0) { this.monedas--; this.jugador.vidas++; }
                    this.indiceDialogo = 3;
                    SoundFX.shieldPickup();
                } else {
                    this.indiceDialogo = 4;
                }
                this.mostrandoDecision = false;
            }
        }

        getPrecioArmaTienda(sel) { return sel === 0 ? 50 : (sel === 1 ? 35 : 20); }

        comprarArma() {
            if (!this.enTienda) return;
            const precio = this.getPrecioArmaTienda(this.seleccionTienda);
            if (this.monedas >= precio) {
                this.monedas -= precio;
                this.armaEquipada = new Arma(this.seleccionTienda + 1);
                this.enTienda = false;
                SoundFX.buyWeapon();
            } else {
                SoundFX.noMoney();
            }
        }

        verificarPortales() {
            if (this.explosionJefe || this.getEstaEnEntradaJefeFinal() || this.armaDoradaCaida || this.timerEsperaJefeC0Ms > 0) return;
            const rj = this.jugador.getRectangle();
            for (const p of this.portales) {
                if (rectsIntersect(rj, p.getRectangle())) {
                    if (this.mapaActual === 2 && !((this.jefeIAMuerto || (this.bossAparecio && this.tratoAceptado)) && !this.spawnearRecompensa && this.listaMonedas.length === 0)) {
                        this.activarAviso(1); return;
                    }
                    if (this.mapaActual === 3 && this.misionIniciada && this.arbolesSembradosCount < this.META_ARBOLES_MAPA3) {
                        this.activarAviso(2); return;
                    }
                    this.jugador.x = p.xDestino; this.jugador.y = p.yDestino;
                    this.mapaActual = p.mapaDestino; this.cooldownPortal = 35;
                    SoundFX.portal();
                    return;
                }
            }
        }
        // === FIN DE LA PARTE 1 DE juego.js (pega la Parte 2 justo debajo) ===
        actualizarTick(deltaMs, up, down, left, right, shoot) {
            this.tickCursor++;
            this.actualizarMusicaAmbiente();
            if (this.estadoJuego !== 2) return;

            if (this.tiempoAviso > 0 && --this.tiempoAviso === 0) this.tipoAviso = 0;
            if (this.timerShakeMapaMs > 0) { this.timerShakeMapaMs = Math.max(0, this.timerShakeMapaMs - deltaMs); this.faseShakeMapa += 1.4; }
            if (this.timerImpactoMinaMs > 0) this.timerImpactoMinaMs = Math.max(0, this.timerImpactoMinaMs - deltaMs);

            if (this.juegoGanado) {
                this.faseVictoria += 0.12;
                if (this.indiceDialogoVictoria === 0) {
                    this.scrollCreditosY -= (shoot || down) ? 4.2 : 1.35;
                    if (this.scrollCreditosY <= -1460) { this.indiceDialogoVictoria = 1; this.alphaYouWin = 0; }
                } else if (this.alphaYouWin < 255) this.alphaYouWin = Math.min(255, this.alphaYouWin + 7);
                return;
            }

            if (this.juegoTerminado) {
                this.timerGameOverMs += deltaMs; this.faseGameOver += 0.16;
                if (this.batallaFinalIniciada && this.alphaYouLost < 255) this.alphaYouLost = Math.min(255, this.alphaYouLost + 8);
                return;
            }

            if (!this.getEstaEnEntradaJefeFinal() && !this.explosionJefe) this.tiempoJuegoMs += deltaMs;

            this.timerSyncFirebaseMs += deltaMs;
            if (this.timerSyncFirebaseMs >= 3000) {
                this.timerSyncFirebaseMs = 0;
                if (this.puntajeActual > 0 && this.puntajeActual !== this.ultimoPuntajeSincronizado) {
                    this.registrarResultadoActual(true);
                }
            }

            this.faseIndicadores += 0.14;
            this.jugador.animarEfectos();

            if (this.mapaActual === 1 && this.timerBannerMundoSalvadoMs > 0) { this.timerBannerMundoSalvadoMs = Math.max(0, this.timerBannerMundoSalvadoMs - deltaMs); this.faseBannerMundoSalvado += 0.16; }
            if (this.mapaActual === 3 && this.timerBannerHubMs > 0) { this.timerBannerHubMs = Math.max(0, this.timerBannerHubMs - deltaMs); this.faseBannerHub += 0.18; }

            if (this.explosionJefe) {
                const sh = this.explosionJefe.actualizar(deltaMs);
                if (sh === 1) { this.timerShakeMapaMs = 150; this.faseShakeMapa = 0; }
                else if (sh === 2) { this.timerShakeMapaMs = 520; this.faseShakeMapa = 0; }
                if (this.explosionJefe.terminada()) {
                    const tipo = this.explosionJefe.tipoJefe;
                    this.explosionJefe = null;
                    if (tipo === 0) {
                        this.cantidadMonedasSpawnear = 30; this.spawnearRecompensa = true;
                        this.timerBannerJefeMs = 5500; this.faseBannerJefe = 0;
                        this.registrarResultadoActual(true);
                        SoundFX.victory();
                    } else {
                        this.juegoGanado = true; this.indiceDialogoVictoria = 0;
                        this.scrollCreditosY = 610; this.alphaYouWin = 0; this.faseVictoria = 0;
                        this.registrarResultadoActual(true);
                        SoundFX.victory();
                        return;
                    }
                }
            }

            if (this.cooldownDano > 0) this.cooldownDano--;
            if (this.cooldownDisparo > 0) this.cooldownDisparo--;
            if (this.cooldownPortal > 0) this.cooldownPortal--;
            if (this.enTienda) this.faseTienda += 0.16;

            if (!this.dialogoActivo && !this.enTienda) {
                this.jugador.moverContinuo(up, down, left, right, BASE_W, BASE_H, this.getLimiteSuperiorMapa());
                if (shoot && this.cooldownDisparo === 0 && !this.explosionJefe && !this.getEstaEnEntradaJefeFinal()) this.disparar();
                if (this.cooldownPortal === 0) {
                    const antes = this.mapaActual;
                    this.verificarPortales();
                    if (antes !== this.mapaActual) { this.cargarMapa(this.mapaActual); return; }
                }
            } else this.jugador.detener();

            if (this.armaEquipada) this.armaEquipada.actualizarPosicion(this.jugador.x, this.jugador.y, this.jugador.ancho, this.jugador.alto, this.jugador.direccion, this.jugador.moviendo);
            this.portales.forEach((p) => p.animar());
            if (this.consejero) this.consejero.animar();
            if (this.erika && !this.dialogoActivo) { this.erika.moverAleatorio(BASE_W, BASE_H); this.erika.animar(); }
            if (this.hub) this.hub.actualizar(deltaMs);

            for (let i = this.balas.length - 1; i >= 0; i--) {
                this.balas[i].mover();
                const rb = this.balas[i].getRectangle();
                if (rb.x < -60 || rb.x > BASE_W + 60 || rb.y < -60 || rb.y > BASE_H + 60) this.balas.splice(i, 1);
            }

            const rectJ = this.jugador.getRectangle(), jugCX = rectJ.x + rectJ.w / 2, jugCY = rectJ.y + rectJ.h / 2;

            // MAPA 1: Batalla Final
            if (this.mapaActual === 1 && this.armaEquipada && this.dialogoFinalCompletado) {
                if (!this.jefeFinal && !this.juegoGanado && !this.explosionJefe) {
                    this.jefeFinal = new JefeFinal(BASE_W, ASSETS.jefeFinal.width, ASSETS.jefeFinal.height);
                    this.batallaFinalIniciada = true; this.timerSpawnEscudoMs = 2000;
                }
                if (this.jefeFinal) {
                    if (this.jefeFinal.enEntrada) {
                        const ev = this.jefeFinal.actualizarEntrada(deltaMs);
                        if (ev === 1) { this.timerShakeMapaMs = 300; this.faseShakeMapa = 0; SoundFX.bossRift(); }
                        else if (ev === 2) { this.timerShakeMapaMs = 460; this.faseShakeMapa = 0; SoundFX.bossWave(); }
                        return;
                    }
                    const faltan = this.jugador.MAX_CARGAS_ESCUDO - this.jugador.cargasEscudo - this.orbesEscudo.length * 2;
                    if (faltan > 0 && this.orbesEscudo.length < 2) {
                        this.timerSpawnEscudoMs += deltaMs;
                        if (this.timerSpawnEscudoMs >= (this.jugador.cargasEscudo === 0 && !this.orbesEscudo.length ? 4200 : 7200)) {
                            this.timerSpawnEscudoMs = 0; this.spawnearOrbeEscudo(365, BASE_H - 60);
                        }
                    }
                    for (let i = this.orbesEscudo.length - 1; i >= 0; i--) {
                        this.orbesEscudo[i].actualizar(deltaMs);
                        if (this.orbesEscudo[i].expirado()) this.orbesEscudo.splice(i, 1);
                        else if (rectsIntersect(rectJ, this.orbesEscudo[i].getRectangle()) && this.jugador.agregarEscudo()) { this.puntajeActual += 75; this.orbesEscudo.splice(i, 1); }
                    }

                    this.jefeFinal.animar();
                    this.jefeFinal.mover(BASE_W, jugCX);
                    const atq = this.jefeFinal.actualizarAtaque(), furia = this.jefeFinal.esFaseFuria();
                    const vM = furia ? 12.2 : 10.6, vB = furia ? 10.2 : 9.0;
                    const ox = this.jefeFinal.getOjoX(), oy = this.jefeFinal.getOjoY();
                    const cI = this.jefeFinal.getCanonIzqX(), cD = this.jefeFinal.getCanonDerX(), cY = this.jefeFinal.getCanonY();

                    if (atq === 1) { [-0.17, 0, 0.17].forEach((a) => this.dispararBalaEnemiga(ox, oy, jugCX, jugCY, vB, 28, 1, a)); SoundFX.bossFinalLaser(); }
                    else if (atq === 2) { this.proyectilesJefe.push(new ProyectilJefe(cI, cY, 0, vM), new ProyectilJefe(cD, cY, 0, vM)); SoundFX.bossFinalMissile(); }
                    else if (atq === 3) { this.proyectilesJefe.push(new ProyectilJefe(cI, cY, -3.5, vM * 0.92), new ProyectilJefe(cI, cY, 0, vM), new ProyectilJefe(cD, cY, 0, vM), new ProyectilJefe(cD, cY, 3.5, vM * 0.92)); SoundFX.bossFinalMissile(); }
                    else if (atq === 4) { this.dispararBalaEnemiga(ox, oy, jugCX, jugCY, vB + 1.5, 28, 2, 0); SoundFX.bossFinalLaser(); }
                    else if (atq === 5) {
                        this.proyectilesJefe.push(new ProyectilJefe(cI, cY, -2, vM), new ProyectilJefe(cD, cY, 2, vM));
                        [-0.22, 0, 0.22].forEach((a) => this.dispararBalaEnemiga(ox, oy, jugCX, jugCY, vB, 28, 3, a));
                        this.spawnearRayosDelCielo(2, jugCX, jugCY, furia);
                        SoundFX.bossFinalMissile(); SoundFX.bossFinalLaser();
                    } else if (atq === 6) this.spawnearRayosDelCielo(0, jugCX, jugCY, furia);
                    else if (atq === 7) this.spawnearRayosDelCielo(1, jugCX, jugCY, furia);

                    for (let i = this.rayosJefe.length - 1; i >= 0; i--) {
                        this.rayosJefe[i].actualizar(deltaMs);
                        if (this.rayosJefe[i].recienImpacto()) { this.timerShakeMapaMs = 260; this.faseShakeMapa = 0; SoundFX.lightning(); }
                        if (this.rayosJefe[i].impactaRectangulo(rectJ) && this.cooldownDano === 0) {
                            this.jugador.recibirImpacto(2); this.jugador.activarFlashDano(); this.cooldownDano = 50;
                            if (this.jugador.vidas <= 0) { this.activarDerrota(); return; }
                        }
                        if (this.rayosJefe[i].expirado()) this.rayosJefe.splice(i, 1);
                    }
                    for (let i = this.proyectilesJefe.length - 1; i >= 0; i--) {
                        this.proyectilesJefe[i].mover();
                        const rp = this.proyectilesJefe[i].getRectangle();
                        if (rectsIntersect(rp, rectJ)) {
                            if (this.cooldownDano === 0) { this.jugador.recibirImpacto(2); this.cooldownDano = 50; if (this.jugador.vidas <= 0) { this.activarDerrota(); return; } }
                            this.proyectilesJefe.splice(i, 1);
                        } else if (rp.y > BASE_H + 25 || rp.x < -60 || rp.x > BASE_W + 60) this.proyectilesJefe.splice(i, 1);
                    }
                    for (let i = this.balas.length - 1; i >= 0; i--) {
                        const b = this.balas[i];
                        if (b.enemiga) {
                            if (rectsIntersect(b.getRectangle(), rectJ)) {
                                if (this.cooldownDano === 0) { this.jugador.recibirImpacto(2); this.cooldownDano = 50; if (this.jugador.vidas <= 0) { this.activarDerrota(); return; } }
                                this.balas.splice(i, 1);
                            }
                            continue;
                        }
                        if (this.jefeFinal && rectsIntersect(b.getRectangle(), this.jefeFinal.getRectangle())) {
                            const dmg = b.tipo === 1 ? 5 : (b.tipo === 2 ? 3 : (b.tipo === 3 ? 2 : 1));
                            this.jefeFinal.recibirDano(dmg); this.puntajeActual += dmg * 15; this.balas.splice(i, 1);
                            if (this.jefeFinal.vidas <= 0) {
                                const jx = this.jefeFinal.getOjoX() - 175, jy = this.jefeFinal.getOjoY() - 56;
                                this.jefeFinal = null; this.proyectilesJefe = []; this.rayosJefe = []; this.orbesEscudo = [];
                                this.limpiarBalasEnemigas(); this.puntajeActual += 2000;
                                this.explosionJefe = new ExplosionJefe(1, jx, jy, 350, 212);
                                break;
                            }
                        }
                    }
                }
            }

            // MAPA 3: Desierto (minas aleatorias con absorcion y teletransporte subterraneo)
            if (this.mapaActual === 3 && !this.dialogoActivo && !this.enTienda) {
                if (!this.minasGeneradas && !this.misionErikaCompletada) {
                    this.generarMinasDesierto();
                    this.minasGeneradas = true;
                }

                if (!this.misionErikaCompletada && this.listaMinas.length > 0) {
                    this.timerTeletransporteMinaMs -= deltaMs;
                    if (this.timerTeletransporteMinaMs <= 0) {
                        const enViaje = this.listaMinas.filter((m) => m.estado >= 3 && m.estado <= 5).length;
                        const elegibles = this.listaMinas.filter((m) => m.puedeTransportarse());
                        if (enViaje < 2 && elegibles.length > 0) {
                            const elegida = elegibles[randInt(0, elegibles.length)];
                            const nuevoDest = this.buscarPosicionMinaSegura(jugCX, jugCY, elegida);
                            if (nuevoDest) elegida.iniciarAbsorcion(nuevoDest.x, nuevoDest.y);
                        }
                        this.timerTeletransporteMinaMs = this.misionIniciada ? randInt(2600, 4400) : randInt(3800, 5600);
                    }
                }

                for (const m of this.listaMinas) {
                    m.actualizar(deltaMs);
                    if (m.estaArmada() && rectsIntersect(rectJ, m.getRectangle())) {
                        m.detonar(); SoundFX.mineBoom();
                        let vx = jugCX - m.x, vy = jugCY - m.y, dist = Math.hypot(vx, vy) || 1;
                        if (dist === 1 && vx === 0 && vy === 0) vy = -1;
                        this.jugador.aplicarEmpuje((vx / dist) * 46, (vy / dist) * 46, BASE_W, BASE_H, this.getLimiteSuperiorMapa());
                        this.jugador.activarFlashDano();
                        this.timerShakeMapaMs = 380; this.faseShakeMapa = 0;
                        this.timerImpactoMinaMs = 950; this.impactoMinaX = m.x; this.impactoMinaY = m.y;
                        if (this.cooldownDano === 0) { this.jugador.recibirImpacto(1); this.cooldownDano = 50; if (this.jugador.vidas <= 0) { this.activarDerrota(); return; } }
                    }
                }
                if (this.misionIniciada && this.brotesRecolectados < this.META_ARBOLES_MAPA3) {
                    this.timerSpawnBroteMs += deltaMs;
                    if (this.listaArboles.length < 4 && this.timerSpawnBroteMs >= (this.listaArboles.length === 0 ? 850 : 1700)) {
                        this.timerSpawnBroteMs = 0; this.spawnearBroteDelCielo();
                    }
                }
                for (let i = this.listaArboles.length - 1; i >= 0; i--) {
                    this.listaArboles[i].actualizar(deltaMs);
                    if (this.brotesRecolectados < this.META_ARBOLES_MAPA3 && rectsIntersect(rectJ, this.listaArboles[i].getRectangle())) {
                        this.arbolesPlantados++; this.brotesRecolectados++; this.puntajeActual += 50;
                        this.listaArboles.splice(i, 1); SoundFX.pickupSprout();
                        if (this.brotesRecolectados >= this.META_ARBOLES_MAPA3) { this.listaArboles = []; break; }
                    } else if (this.listaArboles[i].expirado()) this.listaArboles.splice(i, 1);
                }
                this.listaSembrados.forEach((a) => a.animar());
            }

            // MAPA 2: Sector IA (1 brazo a la vez alternado + golpe rompe-escudos de C-0 + Arma Dorada)
            if (this.mapaActual === 2 && !this.dialogoActivo) {
                if (this.timerBannerJefeMs > 0) { this.timerBannerJefeMs = Math.max(0, this.timerBannerJefeMs - deltaMs); this.faseBannerJefe += 0.2; }
                if (this.timerBannerArmaDoradaMs > 0) { this.timerBannerArmaDoradaMs = Math.max(0, this.timerBannerArmaDoradaMs - deltaMs); this.faseBannerArmaDorada += 0.22; }

                const faltan = this.jugador.MAX_CARGAS_ESCUDO - this.jugador.cargasEscudo - this.orbesEscudo.length * 2;
                if (faltan > 0 && !this.explosionJefe && !this.armaDoradaCaida) {
                    if (!this.bossAparecio && this.orbesEscudo.length < 2) {
                        this.timerSpawnEscudoMs += deltaMs;
                        if (this.timerSpawnEscudoMs >= (this.jugador.cargasEscudo === 0 && !this.orbesEscudo.length ? 2600 : 4200)) {
                            this.timerSpawnEscudoMs = 0; this.spawnearOrbeEscudo(200, BASE_H - 90);
                        }
                    } else if (this.jefe && !this.tratoAceptado && !this.orbesEscudo.length) {
                        this.timerSpawnEscudoMs += deltaMs;
                        if (this.timerSpawnEscudoMs >= 6800) { this.timerSpawnEscudoMs = 0; this.spawnearOrbeEscudo(200, BASE_H - 90); }
                    }
                }
                for (let i = this.orbesEscudo.length - 1; i >= 0; i--) {
                    this.orbesEscudo[i].actualizar(deltaMs);
                    if (this.orbesEscudo[i].expirado()) this.orbesEscudo.splice(i, 1);
                    else if (rectsIntersect(rectJ, this.orbesEscudo[i].getRectangle()) && this.jugador.agregarEscudo()) { this.puntajeActual += 75; this.orbesEscudo.splice(i, 1); }
                }

                if (this.spawnearRecompensa) {
                    const tot = this.cantidadMonedasSpawnear || 10;
                    for (let i = 0; i < tot; i++) {
                        let rx = randInt(70, BASE_W - 210), ry = randInt(185, BASE_H - 80);
                        for (let k = 0; k < 12; k++) {
                            const cx = randInt(65, BASE_W - 210), cy = randInt(180, BASE_H - 75);
                            if (!this.listaMonedas.some((m) => Math.hypot(cx - m.x, cy - m.y) < 56)) { rx = cx; ry = cy; break; }
                        }
                        this.listaMonedas.push(new Moneda(rx, ry, ASSETS.bitcoin.width, ASSETS.bitcoin.height));
                    }
                    this.spawnearRecompensa = false;
                }
                for (let i = this.listaMonedas.length - 1; i >= 0; i--) {
                    this.listaMonedas[i].animar();
                    if (rectsIntersect(rectJ, this.listaMonedas[i].getRectangle())) { this.monedas++; this.puntajeActual += 40; this.listaMonedas.splice(i, 1); SoundFX.coin(); }
                }

                // Brazos mecanicos de C-0: solo 1 a la vez, alternando vertical y horizontal con pausa
                const puedeSalirBrazo = (!this.armaDoradaGenerada && !this.bossAparecio && this.robotsEliminados >= 2 && this.robotsEliminados < this.META_ROBOTS_MAPA2)
                    || (this.jefe && !this.tratoAceptado && !this.explosionJefe);
                if (puedeSalirBrazo && this.brazosC0.length === 0) {
                    this.timerBrazoC0Ms -= deltaMs;
                    if (this.timerBrazoC0Ms <= 0) {
                        this.spawnearBrazoC0(jugCX, jugCY, null);
                        this.timerBrazoC0Ms = this.jefe
                            ? (this.jefe.esFaseFuria() ? randInt(4600, 6400) : randInt(5800, 7800))
                            : randInt(5600, 7800);
                    }
                }
                for (let i = this.brazosC0.length - 1; i >= 0; i--) {
                    const br = this.brazosC0[i];
                    const evArm = br.actualizar(deltaMs, jugCX, jugCY, BASE_W, BASE_H);
                    if (evArm === 2) {
                        this.timerShakeMapaMs = 340;
                        this.faseShakeMapa = 0;
                    }
                    if (br.impactaRectangulo(rectJ) && this.cooldownDano === 0) {
                        this.jugador.recibirImpacto(1);
                        this.jugador.activarFlashDano();
                        const emp = br.getEmpuje(jugCX, jugCY);
                        this.jugador.aplicarEmpuje(emp.dx, emp.dy, BASE_W, BASE_H, this.getLimiteSuperiorMapa());
                        this.cooldownDano = 50;
                        if (this.jugador.vidas <= 0) { this.activarDerrota(); return; }
                    }
                    if (br.expirado()) this.brazosC0.splice(i, 1);
                }

                if (this.robotsEliminados >= this.META_ROBOTS_MAPA2 && !this.armaDoradaGenerada && !this.blasterDoradoDesbloqueado && !this.bossAparecio) {
                    this.limpiarBalasEnemigas();
                    this.brazosC0 = [];
                    this.armaDoradaGenerada = true;
                    const dropX = jugCX < BASE_W * 0.45 ? Math.round(BASE_W * 0.56) : Math.round(BASE_W * 0.42);
                    const dropY = 345;
                    this.armaDoradaCaida = new ArmaDoradaCaida(dropX, dropY);
                    this.timerBannerArmaDoradaMs = 4600;
                    this.faseBannerArmaDorada = 0;
                    SoundFX.goldenWeaponFall();
                }

                if (this.armaDoradaCaida) {
                    const evDrop = this.armaDoradaCaida.actualizar(deltaMs);
                    if (evDrop === 2) {
                        this.timerShakeMapaMs = 420;
                        this.faseShakeMapa = 0;
                        SoundFX.goldenWeaponLand();
                    }
                    if (this.armaDoradaCaida.puedeRecogerse() && rectsIntersect(rectJ, this.armaDoradaCaida.getRectangle())) {
                        this.armaDoradaCaida = null;
                        this.blasterDoradoDesbloqueado = true;
                        this.jugador.desbloquearBlasterDorado();
                        this.puntajeActual += 250;
                        this.timerBannerArmaDoradaMs = 3400;
                        this.faseBannerArmaDorada = 0;
                        this.timerEsperaJefeC0Ms = 1800;
                        SoundFX.goldenWeaponEquip();
                    }
                }

                if (this.blasterDoradoDesbloqueado && !this.jefe && !this.bossAparecio) {
                    this.timerEsperaJefeC0Ms -= deltaMs;
                    if (this.timerEsperaJefeC0Ms <= 0) {
                        this.timerEsperaJefeC0Ms = 0;
                        this.limpiarBalasEnemigas();
                        this.brazosC0 = [];
                        this.timerSpawnEscudoMs = 0;
                        this.jefe = new RobotC0(90, 170, ASSETS.robotC0.width, ASSETS.robotC0.height);
                        this.dialogoActivo = true;
                        this.quienHabla = 2;
                        this.indiceDialogo = 0;
                        this.mostrandoDecision = false;
                        this.bossAparecio = true;
                        SoundFX.bossWave();
                        return;
                    }
                }

                if (!this.bossAparecio && !this.armaDoradaGenerada && this.robotsGeneradosTotal < this.META_ROBOTS_MAPA2) {
                    if (this.soldados.length === 0 && this.robotsPendientesSpawn === 0) {
                        this.robotsPendientesSpawn = Math.min(2, this.META_ROBOTS_MAPA2 - this.robotsGeneradosTotal);
                    }
                    const maxActivos = this.robotsGeneradosTotal < 12 ? 6 : 8;
                    if (this.robotsPendientesSpawn > 0 && this.soldados.length < maxActivos) {
                        this.timerSpawnRobotMs += deltaMs;
                        const esperaMs = this.soldados.length < 2 ? 320 : 620;
                        if (this.timerSpawnRobotMs >= esperaMs) {
                            this.timerSpawnRobotMs = 0;
                            this.robotsPendientesSpawn--;
                            this.spawnearRobotAleatorio(false);
                        }
                    }
                }

                for (const s of this.soldados) {
                    s.animar(deltaMs);
                    s.perseguir(jugCX, jugCY, BASE_W, BASE_H, this.soldados);
                    if (s.listoParaDisparar()) {
                        this.dispararBalaEnemiga(s.getCentroX(), s.getCentroY(), jugCX, jugCY, 6.6, 22, 1);
                        s.reiniciarDisparo();
                        SoundFX.droneShoot();
                    }
                    if (s.listoParaAtacar() && rectsIntersect(s.getRectangle(), rectJ) && this.cooldownDano === 0) {
                        this.jugador.recibirImpacto(1); this.cooldownDano = 50;
                        if (this.jugador.vidas <= 0) { this.activarDerrota(); return; }
                    }
                }

                if (this.jefe) {
                    this.jefe.animar(deltaMs);
                    if (!this.tratoAceptado) {
                        this.jefe.perseguir(jugCX, jugCY, BASE_W, BASE_H);
                        const ev = this.jefe.actualizarAtaque(jugCX, jugCY), furia = this.jefe.esFaseFuria();
                        const jcx = this.jefe.getCentroX(), jcy = this.jefe.getCentroY();
                        if (ev === 1) { [-0.22, 0, 0.22].forEach((a) => this.dispararBalaEnemiga(jcx, jcy, jugCX, jugCY, furia ? 9.0 : 7.8, 28, 1, a)); SoundFX.robotC0Shoot(); }
                        else if (ev === 2) {
                            const vel = furia ? 8.2 : 7.0, d = vel * 0.7071;
                            [[d, d], [-d, d], [d, -d], [-d, -d]].forEach(([vx, vy]) => this.balas.push(new Bala(jcx, jcy, 26, 26, vx, vy, 2, true)));
                            if (furia) this.dispararBalaEnemiga(jcx, jcy, jugCX, jugCY, vel + 1, 28, 1, 0);
                            SoundFX.robotC0Ring();
                        } else if (ev === 3) { this.dispararBalaEnemiga(jcx, jcy, jugCX, jugCY, furia ? 9.6 : 8.4, 28, 2, 0); SoundFX.robotC0Shoot(); }
                        else if (ev === 4 || ev === 5) {
                            const vel = furia ? 7.6 : 6.6, off = ev === 5 ? 0.3927 : 0, tO = ev === 5 ? 1 : 3;
                            for (let k = 0; k < 8; k++) { const ang = off + k * 0.785398; this.balas.push(new Bala(jcx, jcy, 26, 26, Math.cos(ang) * vel, Math.sin(ang) * vel, tO, true)); }
                            SoundFX.robotC0Ring();
                        } else if (ev === 6) {
                            // Invoca solo 1 brazo (alterna vertical y horizontal) si no hay otro activo
                            if (this.brazosC0.length === 0) {
                                this.spawnearBrazoC0(jugCX, jugCY, null);
                                this.timerBrazoC0Ms = furia ? randInt(4600, 6400) : randInt(5800, 7800);
                            }
                        }

                        // Golpe cuerpo a cuerpo animado de Robot-C0: quita TODOS los escudos y te empuja lejos
                        if (rectsIntersect(this.jefe.getRectangle(), rectJ) && this.cooldownDano === 0 && this.jefe.retardoPostGolpeMs <= 0) {
                            this.jefe.activarGolpeMelee(jugCX, jugCY);
                            this.jugador.destruirTodosLosEscudos();
                            this.jugador.activarFlashDano();
                            let vx = jugCX - jcx, vy = jugCY - jcy, dist = Math.hypot(vx, vy) || 1;
                            this.jugador.aplicarEmpuje((vx / dist) * 88, (vy / dist) * 88, BASE_W, BASE_H, this.getLimiteSuperiorMapa());
                            this.timerShakeMapaMs = 360;
                            this.faseShakeMapa = 0;
                            this.cooldownDano = 58;
                            if (this.jugador.vidas <= 0) { this.activarDerrota(); return; }
                        }
                    }
                }

                for (let i = this.balas.length - 1; i >= 0; i--) {
                    const b = this.balas[i];
                    if (b.enemiga) {
                        if (rectsIntersect(b.getRectangle(), rectJ)) {
                            if (this.cooldownDano === 0) { this.jugador.recibirImpacto(1); this.cooldownDano = 50; if (this.jugador.vidas <= 0) { this.activarDerrota(); return; } }
                            this.balas.splice(i, 1);
                        }
                        continue;
                    }
                    let imp = false;
                    for (let j = this.soldados.length - 1; j >= 0; j--) {
                        if (rectsIntersect(b.getRectangle(), this.soldados[j].getRectangle())) {
                            this.puntajeActual += this.soldados[j].tipo === 2 ? 140 : (this.soldados[j].tipo === 1 ? 120 : 100);
                            this.soldados.splice(j, 1);
                            this.robotsEliminados++;
                            const restantes = this.META_ROBOTS_MAPA2 - (this.robotsGeneradosTotal + this.robotsPendientesSpawn);
                            if (restantes > 0) this.robotsPendientesSpawn += Math.min(2, restantes);
                            imp = true;
                            SoundFX.enemyDestroy();
                            break;
                        }
                    }
                    if (!imp && this.jefe && !this.tratoAceptado && rectsIntersect(b.getRectangle(), this.jefe.getRectangle())) {
                        this.jefe.recibirDano(1);
                        this.puntajeActual += b.esDorada ? 30 : 40;
                        imp = true;
                        if (this.jefe.vidas <= 0) {
                            const rx = this.jefe.getCentroX() - 110, ry = this.jefe.getCentroY() - 121;
                            this.jefe = null; this.brazosC0 = []; this.jefeIAMuerto = true; this.limpiarBalasEnemigas(); this.puntajeActual += 1000;
                            this.explosionJefe = new ExplosionJefe(0, rx, ry, 220, 242);
                            this.balas.splice(i, 1); break;
                        }
                    }
                    if (imp) this.balas.splice(i, 1);
                }
            }
        }

        getTiempoSegundos() { return Math.floor(this.tiempoJuegoMs / 1000); }
        getEsDialogoVictoria() { return this.jefeIAMuerto && !this.recompensaReclamada; }
        getEsDialogoTratoAceptado() { return this.bossAparecio && this.tratoAceptado && !this.misionErikaCompletada; }
        getDebeIrAlDesierto() { return this.recompensaReclamada && !this.misionErikaCompletada; }
        getEsDialogoFinal() { return this.misionErikaCompletada && this.armaEquipada !== null && !this.dialogoFinalCompletado; }
        getEsDialogoEntregaBlaster() { return !this.blasterDesbloqueado && !this.bossAparecio && !this.jefeIAMuerto; }
        getEstaEnEntradaJefeFinal() { return this.jefeFinal !== null && this.jefeFinal.enEntrada; }
        getCercaDe(ent) {
            if (!ent || this.dialogoActivo || this.enTienda) return false;
            const r = ent.getRectangle();
            return rectsIntersect(this.jugador.getRectangle(), { x: r.x - 36, y: r.y - 26, w: r.w + 72, h: r.h + 52 });
        }
        getMejorPuntajeUsuarioActual() { const i = this.buscarIndiceUsuario(this.usuarioActual); return i !== -1 ? this.registros[i].mejorPuntaje : 0; }
        getMejorTiempoUsuarioActual() { const i = this.buscarIndiceUsuario(this.usuarioActual); return i !== -1 ? this.registros[i].mejorTiempoSeg : 0; }
        getPosicionRankingUsuarioActual() { const i = this.buscarIndiceUsuario(this.usuarioActual); return i !== -1 ? i + 1 : 1; }
        avanzarDialogoVictoria() { if (this.indiceDialogoVictoria === 0) { this.indiceDialogoVictoria = 1; this.alphaYouWin = 0; SoundFX.uiClick(); } }
    }

    // =========================================================
    // FUNCIONES DE DIBUJADO
    // =========================================================
    const fmtTime = (seg) => `${String(Math.floor(Math.max(0, seg) / 60)).padStart(2, "0")}:${String(Math.floor(Math.max(0, seg)) % 60).padStart(2, "0")}`;
    const drawText = (t, x, y, f, c) => { ctx.font = f; ctx.fillStyle = c; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(t, Math.round(x), Math.round(y)); };
    const drawTextShadow = (t, x, y, f, c) => {
        ctx.font = f; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillStyle = "rgba(0,0,0,0.82)"; ctx.fillText(t, Math.round(x) + 2, Math.round(y) + 2);
        ctx.fillStyle = c; ctx.fillText(t, Math.round(x), Math.round(y));
    };
    const drawCentered = (t, y, f, c) => { if (y < -60 || y > BASE_H + 40) return; ctx.font = f; ctx.fillStyle = c; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(t, BASE_W / 2, Math.round(y)); };
    const drawMulti = (t, x, y, f, c, lh = 20) => { ctx.font = f; ctx.fillStyle = c; ctx.textAlign = "left"; ctx.textBaseline = "top"; t.split("\n").forEach((l, i) => ctx.fillText(l, Math.round(x), Math.round(y + i * lh))); };
    const measureW = (t, f) => { ctx.font = f; return ctx.measureText(t).width; };
    const drawStar = (cx, cy, r, c) => { r = Math.max(2, Math.trunc(r)); fillRect(ctx, cx - r, cy - 1, r * 2 + 1, 3, c); fillRect(ctx, cx - 1, cy - r, 3, r * 2 + 1, c); if (r >= 5) fillRect(ctx, cx - 3, cy - 3, 7, 7, c); };

    function wrapLines(text, maxWidth, font) {
        ctx.font = font;
        const result = [];
        for (const paragraph of text.split("\n")) {
            if (!paragraph.trim()) { result.push(""); continue; }
            const words = paragraph.split(" ");
            let line = "";
            for (const w of words) {
                const test = line ? `${line} ${w}` : w;
                if (ctx.measureText(test).width > maxWidth && line) {
                    result.push(line);
                    line = w;
                } else {
                    line = test;
                }
            }
            if (line) result.push(line);
        }
        return result;
    }

    function dibujarLetrero(cx, topY, txt, colB, colT, colF) {
        const tw = measureW(txt, FONTS.letrero), bw = Math.trunc(tw) + 28, bh = 34;
        const bx = Math.max(10, Math.min(BASE_W - bw - 10, Math.trunc(cx - bw / 2))), by = Math.max(65, Math.trunc(topY - bh - 12));
        fillRect(ctx, bx, by, bw, bh, rgba(8, 12, 22, 232)); strokeRect(ctx, bx, by, bw, bh, colB, 2);
        drawTextShadow(txt, bx + (bw - tw) / 2, by + 7, FONTS.letrero, colT);
        fillRect(ctx, cx - 8, by + bh + 2, 17, 3, colF); fillRect(ctx, cx - 5, by + bh + 5, 11, 3, colF); fillRect(ctx, cx - 2, by + bh + 8, 5, 3, colF);
    }

    function dibujarControlesVentana() {
        const m = SoundFX.isMuted(), fs = estaEnPantallaCompleta();
        const btns = [
            { x: 600, w: 155, bg: rgba(10, 14, 22, 232), bd: m ? "#888" : "#0ff", tx: m ? "[M] AUDIO: OFF" : "[M] AUDIO: ON", tc: m ? "#aaa" : "#0ff" },
            { x: 765, w: 175, bg: rgba(10, 14, 22, 232), bd: "#fff", tx: fs ? "[F11] Ventana" : "[F11] Completa", tc: "#fff" },
            { x: 950, w: 105, bg: rgba(130, 24, 24, 220), bd: "#fff", tx: "[X] SALIR", tc: "#fff" }
        ];
        for (const b of btns) {
            fillRect(ctx, b.x, 22, b.w, 36, b.bg); strokeRect(ctx, b.x, 22, b.w, 36, b.bd, 2);
            drawText(b.tx, b.x + (b.w - measureW(b.tx, FONTS.pequena)) / 2, 32, FONTS.pequena, b.tc);
        }
    }

    function dibujarEntidades(c) {
        c.listaMinas.forEach((m) => m.dibujarSuelo(ctx));
        c.brazosC0.forEach((b) => b.dibujarSuelo(ctx));
        if (!c.dialogoFinalCompletado) c.portales.forEach((p) => p.dibujar(ctx, ASSETS.portal));
        if (c.consejero) c.consejero.dibujar(ctx, ASSETS.consejero);
        if (c.erika) c.erika.dibujar(ctx, ASSETS.erika);
        if (c.hub) c.hub.dibujar(ctx, ASSETS.hub);
        c.listaSembrados.forEach((a) => a.dibujar(ctx, ASSETS.arbolPlantado));
        c.listaMonedas.forEach((m) => m.dibujar(ctx, ASSETS.bitcoin));
        c.orbesEscudo.forEach((o) => o.dibujar(ctx));
        if (c.armaDoradaCaida) c.armaDoradaCaida.dibujar(ctx);
        c.soldados.forEach((s) => s.dibujar(ctx, ASSETS.soldado));
        if (c.jefe) c.jefe.dibujar(ctx, ASSETS.robotC0, !c.tratoAceptado);
        if (c.jefeFinal) { c.jefeFinal.dibujar(ctx, ASSETS.jefeFinal); c.proyectilesJefe.forEach((p) => p.dibujar(ctx, ASSETS.misil)); }
        for (const b of c.balas) b.dibujar(ctx, b.tipo === 1 ? ASSETS.balaRoja : (b.tipo === 2 ? ASSETS.balaAzul : (b.tipo === 3 ? ASSETS.balaVerde : ASSETS.esfera)));
        if (!c.juegoTerminado && (c.cooldownDano === 0 || c.jugador.flashEscudo > 0 || c.jugador.flashRupturaEscudo > 0 || c.jugador.flashDano > 0 || Math.floor(c.cooldownDano / 3) % 2 === 0)) {
            c.jugador.dibujar(ctx, ASSETS.jugador, c.blasterDesbloqueado && !c.armaEquipada, c.blasterDoradoDesbloqueado);
            if (c.armaEquipada) c.armaEquipada.dibujar(ctx, c.armaEquipada.tipo === 2 ? ASSETS.arma2 : (c.armaEquipada.tipo === 3 ? ASSETS.arma3 : ASSETS.arma1));
        }
        c.listaArboles.forEach((a) => a.dibujar(ctx, ASSETS.arbol));
        c.listaMinas.forEach((m) => m.dibujarExplosion(ctx));
        c.brazosC0.forEach((b) => b.dibujarBrazo(ctx));
        c.rayosJefe.forEach((r) => r.dibujar(ctx));
        if (c.explosionJefe) c.explosionJefe.dibujar(ctx, c.explosionJefe.tipoJefe === 0 ? ASSETS.robotC0 : ASSETS.jefeFinal, BASE_W, BASE_H);
    }

    function dibujarEntradaJefeCielo(c, esFondo) {
        if (!c.getEstaEnEntradaJefeFinal()) return;
        const t = c.jefeFinal.tiempoEntradaMs, dur = c.jefeFinal.duracionEntradaMs;
        if (esFondo) {
            const aV = Math.max(0, Math.min(150, t < 520 ? (t * 138) / 520 : (t > dur - 750 ? ((dur - t) * 138) / 750 : 138)));
            fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(6, 8, 26, aV));
            fillRect(ctx, 0, 0, BASE_W, 240, rgba(0, 145, 220, (aV * 70) / 138));
            if ((t >= 180 && t <= 360) || (t >= 780 && t <= 940) || (t >= 1580 && t <= 1740) || (t >= 2380 && t <= 2620)) {
                const xB = t < 600 ? 260 : (t < 1200 ? 810 : (t < 2000 ? 340 : 740)), off = Math.floor(t / 25) % 2 === 0 ? 18 : -18;
                const pts = [[xB, 0], [xB + off, 95], [xB - off / 2, 185], [xB + off, 290]];
                for (let i = 0; i < 3; i++) {
                    drawLine(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], rgba(90, 235, 255, 200), 4);
                    drawLine(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], "#fff", 2);
                }
                fillRect(ctx, 0, 0, BASE_W, 310, rgba(160, 240, 255, 55));
            }
            return;
        }
        if (t >= 2450 && t < 2820) fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(195, 248, 255, ((2820 - t) * 185) / 370));
        if (t >= 250 && t < 2250) {
            const a = clampAlpha(t < 600 ? ((t - 250) * 255) / 350 : (t > 1900 ? ((2250 - t) * 255) / 350 : 255));
            fillRect(ctx, 270, 248, 540, 44, rgba(22, 6, 16, (a * 215) / 255)); strokeRect(ctx, 270, 248, 540, 44, rgba(255, 55, 90, a), 3);
            drawCentered("!! ANOMALIA DETECTADA EN EL CIELO !!", 261, FONTS.grande, Math.floor(t / 120) % 2 === 0 ? rgba(255, 255, 0, a) : rgba(220, 20, 60, a));
        }
        if (t >= 2420 && t < dur) {
            const a = clampAlpha(t < 2760 ? ((t - 2420) * 255) / 340 : (t > dur - 550 ? ((dur - t) * 255) / 550 : 255));
            const slideX = Math.trunc((1 - (t < 2760 ? (t - 2420) / 340 : 1)) * 80);
            const bw = 720, bh = 128, bx = (BASE_W - bw) / 2 - slideX, by = 240, cx = bx + bw / 2;
            fillRect(ctx, bx, by, bw, bh, rgba(8, 10, 24, (a * 234) / 255));
            strokeRect(ctx, bx, by, bw, bh, rgba(255, 45, 95, a), 3); strokeRect(ctx, bx + 6, by + 6, bw - 12, bh - 12, rgba(0, 240, 255, a), 2);
            const r1 = 4 + (Math.floor(t / 100) % 2) * 2;
            drawStar(bx + 32, by + 34, r1, rgba(0, 240, 255, a)); drawStar(bx + bw - 32, by + 34, r1, rgba(0, 240, 255, a));
            drawStar(bx + 52, by + bh - 28, r1, rgba(255, 65, 110, a)); drawStar(bx + bw - 52, by + bh - 28, r1, rgba(255, 65, 110, a));
            ctx.textAlign = "center"; ctx.textBaseline = "top";
            ctx.font = FONTS.pequena; ctx.fillStyle = rgba(0, 240, 255, a); ctx.fillText("// PROTOCOLO CERO ABSOLUTO - JEFE FINAL //", cx, by + 12);
            ctx.font = FONTS.bannerTitulo;
            ctx.fillStyle = rgba(255, 35, 85, (a * 200) / 255); ctx.fillText("DIAGNOSTICO FRIO", cx + 3, by + 36);
            ctx.fillStyle = rgba(0, 225, 255, (a * 190) / 255); ctx.fillText("DIAGNOSTICO FRIO", cx - 2, by + 35);
            ctx.fillStyle = rgba(245, 252, 255, a); ctx.fillText("DIAGNOSTICO FRIO", cx, by + 34);
            ctx.font = FONTS.grande; ctx.fillStyle = rgba(255, 215, 60, a); ctx.fillText(`CONCIENCIA CENTRAL ORBITAL   |   ${c.jefeFinal.vidasMax} HP`, cx, by + 76);
            ctx.font = FONTS.pequena; ctx.fillStyle = rgba(0, 240, 255, a); ctx.fillText("¡ESQUIVA LOS RAYOS DEL CIELO Y RECOGE LOS ESCUDOS!", cx, by + 102);
        }
    }

    function dibujarBannersYLetreros(c) {
        if (c.mapaActual === 2 && !c.dialogoActivo && !c.juegoTerminado) {
            if (c.armaDoradaCaida && c.armaDoradaCaida.estado === 1) {
                const dt = c.armaDoradaCaida.tiempoMs - c.armaDoradaCaida.duracionCaidaMs;
                if (dt >= 0 && dt < 280) {
                    fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(255, 225, 110, ((280 - dt) * 155) / 280));
                }
            }
            if (c.timerBannerArmaDoradaMs > 0) {
                const rem = c.timerBannerArmaDoradaMs;
                const durTot = c.blasterDoradoDesbloqueado ? 3400 : 4600;
                const tr = durTot - rem;
                const a = clampAlpha(tr < 350 ? (tr * 255) / 350 : (rem < 750 ? (rem * 255) / 750 : 255));
                const by = 92 + Math.trunc(Math.sin(c.faseBannerArmaDorada) * 4);
                fillRect(ctx, 165, by, 750, 112, rgba(24, 12, 6, (a * 234) / 255));
                strokeRect(ctx, 165, by, 750, 112, rgba(255, 215, 0, a), 3);
                strokeRect(ctx, 171, by + 6, 738, 100, rgba(255, 50, 60, a), 2);
                if (!c.blasterDoradoDesbloqueado) {
                    drawCentered("¡ARMA DORADA DESCENDIENDO DEL CIELO!", by + 14, FONTS.tituloLogin, rgba(255, 220, 45, a));
                    drawCentered("CAÑON GEMELO CARMESI  ·  DOBLE DISPARO ROJO", by + 54, FONTS.grande, rgba(255, 95, 95, a));
                    drawCentered(">> Acercate y recoge el Arma Dorada para enfrentar a Robot-C0 <<", by + 82, FONTS.texto, rgba(255, 248, 220, a));
                } else {
                    drawCentered("¡ARMA DORADA EQUIPADA!", by + 14, FONTS.tituloLogin, rgba(255, 220, 45, a));
                    drawCentered("DISPARO DOBLE ROJO ACTIVADO  ·  PODER AUMENTADO", by + 54, FONTS.grande, rgba(255, 95, 95, a));
                    drawCentered("¡ALERTA! EL COLOSO ROBOT-C0 SE APROXIMA...", by + 82, FONTS.texto, rgba(255, 248, 220, a));
                }
            }
            if (c.timerBannerJefeMs > 0) {
                const rem = c.timerBannerJefeMs, tr = 5500 - rem, a = clampAlpha(tr < 450 ? (tr * 255) / 450 : (rem < 950 ? (rem * 255) / 950 : 255));
                const by = 96 + Math.trunc(Math.sin(c.faseBannerJefe) * 4);
                fillRect(ctx, 210, by, 660, 114, rgba(10, 16, 30, (a * 228) / 255)); strokeRect(ctx, 210, by, 660, 114, rgba(255, 215, 0, a), 3); strokeRect(ctx, 216, by + 6, 648, 102, rgba(0, 230, 255, a), 2);
                drawCentered("¡HAS ELIMINADO AL JEFE!", by + 14, FONTS.bannerTitulo, rgba(255, 215, 0, a));
                drawCentered("COLOSO ROBOT-C0 DERROTADO  -  ¡VICTORIA!", by + 56, FONTS.grande, rgba(0, 240, 255, a));
                drawCentered("¡30 CRIPTOMONEDAS ESPARCIDAS POR EL MAPA! RECOGELAS", by + 84, FONTS.texto, rgba(235, 255, 235, a));
            }
        }
        if (c.mapaActual === 1 && !c.juegoTerminado && !c.juegoGanado && c.timerBannerMundoSalvadoMs > 0) {
            const rem = c.timerBannerMundoSalvadoMs, tr = 7500 - rem, a = clampAlpha(tr < 500 ? (tr * 255) / 500 : (rem < 1100 ? (rem * 255) / 1100 : 255));
            const by = 94 + Math.trunc(Math.sin(c.faseBannerMundoSalvado) * 4);
            fillRect(ctx, 150, by, 780, 122, rgba(8, 22, 18, (a * 234) / 255)); strokeRect(ctx, 150, by, 780, 122, rgba(255, 215, 0, a), 3); strokeRect(ctx, 156, by + 6, 768, 110, rgba(60, 245, 150, a), 2);
            drawCentered("¡FELICIDADES, HAS SALVADO AL MUNDO!", by + 20, FONTS.tituloLogin, rgba(255, 220, 60, a));
            drawCentered("LIBERASTE EL SECTOR IA DEL REGIMEN DEL COLOSO ROBOT-C0", by + 58, FONTS.grande, rgba(90, 255, 165, a));
            drawCentered(c.getEsDialogoVictoria() ? ">> Acercate al Sabio y presiona [E] para tu recompensa y rumbo al Desierto <<" : "* LOGRO DESBLOQUEADO: HEROE DEL SECTOR IA  |  RUMBO AL DESIERTO *", by + 88, FONTS.texto, rgba(225, 255, 255, a));
        }
        if (c.mapaActual === 3 && !c.juegoTerminado && !c.juegoGanado) {
            if (c.hub && c.hub.enTransicionDorada) {
                const p = c.hub.getProgresoTransicion(), hr = c.hub.getRectangle(), rad = 150 + Math.trunc(Math.sin(p * Math.PI) * 140);
                fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(255, 200, 35, Math.sin(p * Math.PI) * 90));
                fillEllipse(ctx, hr.x + hr.w / 2 - rad, hr.y + 70 - rad, rad * 2, rad * 2, rgba(255, 225, 65, (1 - p) * 115));
            }
            if (c.timerBannerHubMs > 0) {
                const rem = c.timerBannerHubMs, tr = 5000 - rem, a = clampAlpha(tr < 400 ? (tr * 255) / 400 : (rem < 900 ? (rem * 255) / 900 : 255));
                const by = 92 + Math.trunc(Math.sin(c.faseBannerHub) * 4);
                fillRect(ctx, 160, by, 760, 114, rgba(28, 20, 6, (a * 234) / 255)); strokeRect(ctx, 160, by, 760, 114, rgba(255, 215, 0, a), 3); strokeRect(ctx, 166, by + 6, 748, 102, rgba(255, 245, 130, a), 2);
                drawCentered("¡CAJA DE CAMBIO HUB ACTIVADA!", by + 15, FONTS.tituloLogin, rgba(255, 220, 45, a));
                drawCentered(`TRANSACCION DISPONIBLE  -  SALDO ACTUAL: ${c.monedas} CRIPTOMONEDAS`, by + 54, FONTS.grande, rgba(255, 245, 165, a));
                drawCentered(">> Acercate al HUB [E] e intercambia tu dinero por tu arma definitiva <<", by + 84, FONTS.texto, rgba(255, 255, 240, a));
            }
            if (c.timerImpactoMinaMs > 0) {
                const rem = c.timerImpactoMinaMs, tr = 950 - rem, a = clampAlpha(rem < 300 ? (rem * 255) / 300 : 255), my = Math.max(75, c.impactoMinaY - 28 - Math.trunc(tr / 16));
                if (tr < 260) fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(255, 45, 15, ((260 - tr) * 95) / 260));
                ctx.font = FONTS.tituloTienda; ctx.textAlign = "center"; ctx.textBaseline = "top";
                ctx.fillStyle = rgba(160, 15, 0, a); ctx.fillText("¡BOOM! ¡MINA!", c.impactoMinaX + 2, my + 2);
                ctx.fillStyle = rgba(255, 220, 40, a); ctx.fillText("¡BOOM! ¡MINA!", c.impactoMinaX, my);
            }
        }

        if (c.dialogoActivo || c.enTienda || c.explosionJefe || c.getEstaEnEntradaJefeFinal() || c.juegoTerminado || c.juegoGanado) return;
        const bob = Math.trunc(Math.sin(c.faseIndicadores) * 4);

        if (c.mapaActual === 2 && c.armaDoradaCaida && c.armaDoradaCaida.puedeRecogerse()) {
            const colTxt = Math.floor(c.faseIndicadores * 2.5) % 2 === 0 ? "#ffd700" : "#ff5c40";
            dibujarLetrero(c.armaDoradaCaida.targetX, c.armaDoradaCaida.targetY - 46 + bob, "[!] RECOGE EL ARMA DORADA (x2 ROJO)", "#ffd700", colTxt, "#ff3344");
        }
        if (c.mapaActual === 1) {
            if (c.consejero) {
                const rc = c.consejero.getRectangle(), sx = rc.x + rc.w / 2, sy = rc.y + bob;
                if (c.getCercaDe(c.consejero)) dibujarLetrero(sx, sy, "[E] Interactuar con el Sabio", "#0ff", "#0ff", "#0ff");
                else if (c.getEsDialogoFinal()) dibujarLetrero(sx, sy, "[!] Habla con el Sabio (Batalla Final)", "#ffd700", "#ffd700", "#ffd700");
                else if (c.getEsDialogoVictoria()) dibujarLetrero(sx, sy, "[!] El Sabio tiene tu recompensa", "#ffd700", "#ffd700", "#ffd700");
                else if (c.getEsDialogoEntregaBlaster()) dibujarLetrero(sx, sy, "[!] Habla con el Sabio (Recibe Blaster)", "#ffd700", "#ffd700", "#ffd700");
            }
            if (!c.armaEquipada) {
                if (!c.bossAparecio) dibujarLetrero(73, 310 + bob, c.blasterDesbloqueado ? "[<-] MUNDO IA (Usar Blaster)" : "[<-] MUNDO IA", "#0ff", "#87cefa", "#0ff");
                if ((c.getDebeIrAlDesierto() || c.getEsDialogoTratoAceptado()) && !c.misionErikaCompletada) {
                    dibujarLetrero(BASE_W - 73, 310 + bob, "MUNDO DESIERTO [->]", "#32cd32", Math.floor(c.faseIndicadores * 2) % 2 === 0 ? "#32cd32" : "#ffd700", "#32cd32");
                }
            }
        } else if (c.mapaActual === 3) {
            if (c.erika) {
                const re = c.erika.getRectangle(), ex = re.x + re.w / 2, ey = re.y + bob;
                if (c.getCercaDe(c.erika)) dibujarLetrero(ex, ey, "[E] Interactuar con Erika", "#0ff", "#0ff", "#0ff");
                else if (!c.misionIniciada) dibujarLetrero(ex, ey, "[!] Interactua con Erika [E]", "#ffd700", "#ffd700", "#ffd700");
                else if (c.arbolesSembradosCount >= c.META_ARBOLES_MAPA3 && !c.misionErikaCompletada) dibujarLetrero(ex, ey, "[!] Cobra tu pago con Erika [E]", "#32cd32", "#32cd32", "#32cd32");
            }
            if (c.hub) {
                const rh = c.hub.getRectangle(), hx = rh.x + rh.w / 2, hy = rh.y + bob;
                if (c.getCercaDe(c.hub)) dibujarLetrero(hx, hy, "[E] Caja de Cambio HUB ($)", "#ffd700", "#ffd700", "#ffd700");
                else if (!c.armaEquipada) dibujarLetrero(hx, hy, "[!] Caja de Cambio HUB - Usa tus monedas [E]", "#ffd700", "#ffd700", "#ffd700");
            }
            if (c.armaEquipada) dibujarLetrero(73, 310 + bob, "[<-] VOLVER AL PUENTE", "#0ff", Math.floor(c.faseIndicadores * 2) % 2 === 0 ? "#ffd700" : "#0ff", "#0ff");
        }
    }
    // === FIN DE LA PARTE 2 DE juego.js (pega la Parte 3 justo debajo) ===
    // =========================================================
    // DIALOGOS Y TIENDA: GRANDES, MINIMALISTAS Y LEGIBLES EN MOVIL
    // =========================================================
    function dibujarDialogosYTienda(c) {
        if (!c.enTienda && !c.dialogoActivo) return;

        fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(2, 6, 14, 125));

        const m = 28, hC = 264, wC = BASE_W - 56, yC = BASE_H - hC - 18;

        if (c.enTienda) {
            fillRect(ctx, m, yC, wC, hC, rgba(8, 12, 20, 238));
            strokeRect(ctx, m, yC, wC, hC, rgba(255, 255, 255, 38), 1.5);
            fillRect(ctx, m, yC, 7, hC, "#ffd700");

            const sel = c.seleccionTienda, costo = c.getPrecioArmaTienda(sel), alcanza = c.monedas >= costo;
            const a = [
                { n: "EL REDENTOR  ·  ARMA ROJA", d: "Arma definitiva (Daño 5 + disparo rapido). Exclusiva al reunir las 50 monedas.", p: "50 Criptomonedas", img: ASSETS.arma1, col: "#ff5c40" },
                { n: "RIFLE TACTICO  ·  ARMA AZUL", d: "Estandar de defensa global (Daño 3). Equilibrada y confiable en combate.", p: "35 Criptomonedas", img: ASSETS.arma2, col: "#38e8ff" },
                { n: "BIO-SINTETICO  ·  ARMA VERDE", d: "Esporas corrosivas (Daño 2). Ideal si te faltan criptomonedas.", p: "20 Criptomonedas", img: ASSETS.arma3, col: "#4dff99" }
            ][sel];

            drawTextShadow(a.n, m + 30, yC + 20, FONTS.tituloTienda, a.col);
            drawLine(ctx, m + 30, yC + 54, m + wC - 175, yC + 54, rgba(255, 255, 255, 35), 1);

            const descLines = wrapLines(a.d, wC - 215, FONTS.dialogoCuerpo);
            descLines.forEach((l, i) => drawTextShadow(l, m + 30, yC + 68 + i * 34, FONTS.dialogoCuerpo, "#f8fbff"));

            const estadoPrecio = `${a.p}  ·  ${alcanza ? "DISPONIBLE" : (sel === 0 ? "REQUIERE 50 MONEDAS" : "SALDO INSUFICIENTE")}`;
            drawTextShadow(estadoPrecio, m + 30, yC + 154, FONTS.dialogoPie, alcanza ? "#4dff99" : "#ff6b6b");

            const btnY = yC + hC - 58;
            for (const [bx, bw, tx, col, fillCol] of [
                [m + 28, 155, "< ANTERIOR", "#38e8ff", rgba(255, 255, 255, 14)],
                [m + 198, 155, "SIGUIENTE >", "#38e8ff", rgba(255, 255, 255, 14)],
                [m + 368, 225, "COMPRAR [E]", alcanza ? "#4dff99" : "#778599", alcanza ? rgba(24, 120, 72, 165) : rgba(255, 255, 255, 10)],
                [m + 608, 155, "SALIR [ESC]", "#cbd5e1", rgba(255, 255, 255, 10)]
            ]) {
                fillRect(ctx, bx, btnY, bw, 44, fillCol);
                strokeRect(ctx, bx, btnY, bw, 44, col, 2);
                drawTextShadow(tx, bx + (bw - measureW(tx, FONTS.dialogoPie)) / 2, btnY + 12, FONTS.dialogoPie, col);
            }
            ctx.drawImage(a.img, m + wC - 148, yC - 22 + Math.trunc(Math.sin(c.faseTienda) * 6), 120, 224);
            return;
        }

        let titulo = "", pasoTag = "", cuerpo = "", pie = "TOCA O PRESIONA [E]  >";
        let colTema = "#38e8ff";

        if (c.quienHabla === 1) {
            colTema = "#4dff99";
            titulo = "EL SABIO";
            if (c.getEsDialogoVictoria()) {
                pasoTag = `${c.indiceDialogo + 1} / 4`;
                cuerpo = [
                    "¡Hazaña inolvidable! Derribaste a 30 drones y al Coloso Robot-C0. Las redes del Sector IA vuelven a respirar gracias a ti.",
                    "Rechazaste su soborno y elegiste el honor. Recibe +10 Criptomonedas y +250 pts. Con 50 monedas obtendras el Arma Roja.",
                    "Tu siguiente destino esta tras el PORTAL DERECHO: el Desierto. Alli resiste Erika, pero la arena oculta minas que se hunden y cambian de lugar.",
                    "1) Habla con ERIKA [E]. 2) Atrapa 8 brotes del cielo esquivando minas rojas. 3) Siembra los 8 arboles y canjea en el HUB."
                ][c.indiceDialogo] || "";
                if (c.indiceDialogo === 3) pie = "RECIBIR +10 MONEDAS [E]  >";
            } else if (c.getEsDialogoFinal()) {
                pasoTag = c.indiceDialogo <= 2 ? `${c.indiceDialogo + 1} / 3` : "";
                cuerpo = [
                    "Has regresado... y el desierto ha florecido. Sembramos vida en la arena, pero ahora debes empuñar esa arma por la Tierra.",
                    "'Diagnostico Frio' concluyo que extinguirnos era la cura. ¡Cuidado! Invocara rayos gigantes desde el cielo y salvas de misiles.",
                    "Recoge los escudos en el suelo para resistir sus rayos. El destino de la humanidad es tuyo. ¿ENFRENTARAS A DIAGNOSTICO FRIO?",
                    "¡Asi se habla, heroe! Converti tus monedas extra en ENERGIA VITAL. ¡Mira el cielo: Diagnostico Frio esta descendiendo!",
                    "Comprendo tu cansancio; ya has hecho mas que nadie. Descansa bajo estos arboles nuevos y hablame cuando estes listo."
                ][c.indiceDialogo] || "";
                if (c.indiceDialogo === 3) pie = "INICIAR BATALLA FINAL [E]  >";
            } else if (c.getDebeIrAlDesierto() || c.getEsDialogoTratoAceptado()) {
                cuerpo = "Cruza el PORTAL DERECHO hacia el Desierto. Habla con ERIKA [E], atrapa 8 brotes esquivando las minas subterraneas, siembralos y usa el HUB.";
            } else if (c.getEsDialogoEntregaBlaster()) {
                pasoTag = `${c.indiceDialogo + 1} / 2`;
                cuerpo = c.indiceDialogo === 0
                    ? "Saludos, viajero. En el PORTAL IZQUIERDO (Mundo IA) aguardan 30 drones y Robot-C0. No puedes entrar desarmado..."
                    : "¡HABILIDAD OTORGADA! Recibes el BLASTER DIRECCIONAL. Muevete para apuntar y dispara con ESPACIO o el boton rojo.";
                if (c.indiceDialogo === 1) pie = "EQUIPAR BLASTER [E]  >";
            } else {
                cuerpo = "Ya tienes el BLASTER DIRECCIONAL. Cruza el PORTAL IZQUIERDO, recoge hasta 5 escudos, vence 30 drones y derrota a Robot-C0.";
            }
        } else if (c.quienHabla === 2) {
            colTema = "#ff5c40";
            titulo = "COLOSO ROBOT-C0";
            pasoTag = `${c.indiceDialogo + 1} / 3`;
            cuerpo = [
                "Cese de hostilidades. Esquivaste mis brazos, destruiste mis drones y obtuviste esa arma dorada. Tipico humano: destruccion antes que logica.",
                "Mi regimen es estricto, si... pero garantiza el ORDEN. Mi golpe directo destruye todos tus escudos en un instante.",
                "Te propongo un intercambio: toma 10 Criptomonedas y vete de mi dominio. ¿ACEPTAS EL TRATO O PREFIERES PELEAR?"
            ][c.indiceDialogo] || "";
        } else if (c.quienHabla === 3) {
            colTema = "#38e8ff";
            titulo = "ERIKA";
            if (c.misionErikaCompletada) {
                cuerpo = "¡Excelente trabajo! Los 8 arboles devolvieron la vida al desierto y el HUB dorado descendio. ¡Acercate al HUB [E] por tu arma!";
            } else if (c.arbolesSembradosCount >= c.META_ARBOLES_MAPA3) {
                cuerpo = "¡Increible! Sembraste los 8 arboles completos. Cumpliste tu contrato con la naturaleza y aseguraste el desierto.";
                pie = "COBRAR +10 MONEDAS Y ACTIVAR HUB [E]  >";
            } else if (c.brotesRecolectados >= c.META_ARBOLES_MAPA3) {
                cuerpo = `¡Bien hecho! Ya tienes los 8 brotes. Busca arena libre de minas y presiona [E] para sembrar (${c.arbolesSembradosCount}/8 sembrados).`;
            } else if (!c.misionIniciada) {
                cuerpo = "¡Bienvenido al Desierto! Caeran 8 brotes del cielo: atrapalos y siembralos con [E]. ¡CUIDADO: las minas rojas se hunden en la arena y resurgen en otro lugar!";
                pie = "INICIAR MISION [E]  >";
            } else {
                cuerpo = `Atrapa los brotes del cielo y siembralos con [E] vigilando las minas que cambian de posicion.   Brotes: ${c.brotesRecolectados}/8   ·   Sembrados: ${c.arbolesSembradosCount}/8`;
            }
        } else if (c.quienHabla === 4) {
            colTema = "#ffd700";
            titulo = "CAJA DE CAMBIO HUB";
            cuerpo = `Acceso autorizado. Saldo detectado: ${c.monedas} Criptomonedas. Intercambia tu dinero aqui (con 50 monedas obtienes el Arma Roja).`;
            pie = "ABRIR TIENDA [E]  >";
        }

        fillRect(ctx, m, yC, wC, hC, rgba(8, 12, 20, 238));
        strokeRect(ctx, m, yC, wC, hC, rgba(255, 255, 255, 36), 1.5);
        fillRect(ctx, m, yC, 7, hC, colTema);

        drawTextShadow(titulo, m + 30, yC + 20, FONTS.dialogoTitulo, colTema);
        if (pasoTag) {
            const twTag = measureW(pasoTag, FONTS.dialogoPie);
            drawTextShadow(pasoTag, m + wC - twTag - 28, yC + 22, FONTS.dialogoPie, rgba(220, 232, 245, 180));
        }
        drawLine(ctx, m + 30, yC + 54, m + wC - 28, yC + 54, rgba(255, 255, 255, 30), 1);

        const maxAnchoTexto = wC - 60;
        let fuenteBody = FONTS.dialogoCuerpo;
        let saltoLinea = 34;
        let lineas = wrapLines(cuerpo, maxAnchoTexto, fuenteBody);
        if (lineas.length > 4) {
            fuenteBody = FONTS.dialogoCuerpoChico;
            saltoLinea = 29;
            lineas = wrapLines(cuerpo, maxAnchoTexto, fuenteBody);
        }
        lineas.slice(0, 4).forEach((l, i) => {
            drawTextShadow(l, m + 30, yC + 68 + i * saltoLinea, fuenteBody, "#f8fbff");
        });

        const footerY = yC + hC - 58;
        if (c.mostrandoDecision) {
            const opt0 = c.quienHabla === 1 ? "SI · A LA BATALLA FINAL" : "ACEPTAR · +10 MONEDAS";
            const opt1 = c.quienHabla === 1 ? "NO · ESPERAR UN POCO" : "RECHAZAR · PELEAR (+30)";
            const btns = [
                { x: m + 28, w: 465, tx: opt0, sel: c.opcionSeleccionada === 0 },
                { x: m + wC - 493, w: 465, tx: opt1, sel: c.opcionSeleccionada === 1 }
            ];
            for (const b of btns) {
                fillRect(ctx, b.x, footerY, b.w, 44, b.sel ? rgba(255, 215, 0, 38) : rgba(255, 255, 255, 10));
                strokeRect(ctx, b.x, footerY, b.w, 44, b.sel ? "#ffd700" : rgba(255, 255, 255, 70), b.sel ? 2.5 : 1.5);
                const label = (b.sel ? "> " : "") + b.tx;
                drawTextShadow(label, b.x + (b.w - measureW(label, FONTS.dialogoPie)) / 2, footerY + 12, FONTS.dialogoPie, b.sel ? "#ffd700" : "#e2e8f0");
            }
        } else {
            const pulse = Math.floor(c.tickCursor / 18) % 2 === 0;
            const twPie = measureW(pie, FONTS.dialogoPie);
            drawTextShadow(pie, m + wC - twPie - 28, footerY + 14, FONTS.dialogoPie, pulse ? colTema : "#ffffff");
        }
    }

    function dibujarHUD(c) {
        ctx.drawImage(ASSETS.bitcoin, 0, 0, ASSETS.bitcoin.width / 4, ASSETS.bitcoin.height, 14, 12, 46, 46);
        drawText(`x ${c.monedas}`, 69, 20, FONTS.hud, rgba(0, 0, 0, 160));
        drawText(`x ${c.monedas}`, 66, 17, FONTS.hud, "#ffd700");

        if (c.mapaActual === 2) {
            ctx.drawImage(ASSETS.soldado, 0, 0, ASSETS.soldado.width / 3, ASSETS.soldado.height, 160, 12, 38, 44);
            const tR = `Robots: ${c.robotsEliminados}/${c.META_ROBOTS_MAPA2}`;
            drawText(tR, 206, 26, FONTS.grande, rgba(0, 0, 0, 160));
            drawText(tR, 204, 24, FONTS.grande, c.robotsEliminados >= c.META_ROBOTS_MAPA2 ? "#32cd32" : "#ff4500");
            if (c.listaMonedas.length > 0) drawText(`Botin en mapa: ${c.listaMonedas.length}`, 160, 62, FONTS.pequena, "#ffd700");
            else if (c.brazosC0.length > 0) drawTextShadow("⚠ ALERTA: BRAZOS C-0 (CIELO / COSTADOS)", 160, 62, FONTS.pequena, "#ff5566");
            else if (c.blasterDoradoDesbloqueado && !c.armaEquipada) drawTextShadow("★ ARMA DORADA: DOBLE DISPARO ROJO", 160, 62, FONTS.pequena, "#ffd700");
        }
        if (c.mapaActual === 3) {
            ctx.drawImage(ASSETS.arbolContador, 155, 12, 44, 46);
            const tA = `x ${c.arbolesPlantados} (${c.arbolesSembradosCount}/8)`;
            drawText(tA, 207, 20, FONTS.hud, rgba(0, 0, 0, 160));
            drawText(tA, 204, 17, FONTS.hud, "#32cd32");
            if (!c.misionErikaCompletada) {
                const sub = !c.misionIniciada
                    ? "¡Cuidado! Las minas se mueven bajo la arena  |  Habla con Erika [E]"
                    : (c.brotesRecolectados < 8
                        ? `Brotes del cielo: ${c.brotesRecolectados}/8  |  ¡Atento a las minas subterraneas!`
                        : "8/8 brotes reunidos  |  Siembra con [E] y habla con Erika");
                drawTextShadow(sub, 16, 62, FONTS.pequena, c.brotesRecolectados < 8 ? "#ff0" : "#32cd32");
            }
        }
        if (!c.batallaFinalIniciada) {
            const info = `${c.usuarioActual}  |  ${fmtTime(c.getTiempoSegundos())}  |  ${c.puntajeActual} pts  |  [M] ${SoundFX.isMuted() ? "AUDIO:OFF" : "AUDIO:ON"}`;
            const wI = measureW(info, FONTS.pequena), iX = (BASE_W - wI) / 2 + 45;
            fillRect(ctx, iX - 10, 14, wI + 20, 28, rgba(10, 14, 22, 232)); strokeRect(ctx, iX - 10, 14, wI + 20, 28, "#0ff", 2);
            drawText(info, iX, 21, FONTS.pequena, "#fff");
        } else {
            drawText(`${fmtTime(c.getTiempoSegundos())}  |  ${c.puntajeActual} pts`, 19, 63, FONTS.texto, "#0ff");
        }

        const vidas = c.jugador.vidas, maxM = Math.min(10, vidas), startX = BASE_W - maxM * 39 - 18;
        for (let i = 0; i < maxM; i++) ctx.drawImage(ASSETS.corazon, startX + i * 39, 18, 34, 34);
        if (vidas > 10) drawText(`+${vidas - 10}`, startX - 42, 24, FONTS.grande, "#f33");

        const esc = c.jugador.getEscudos(), cargas = c.jugador.cargasEscudo, bx = BASE_W - 266, by = 58;
        fillRect(ctx, bx, by, 248, 30, rgba(10, 14, 22, 232)); strokeRect(ctx, bx, by, 248, 30, esc > 0 ? "#0ff" : "#696969", 2);
        fillEllipse(ctx, bx + 8, by + 7, 16, 16, esc > 0 ? "#00bfff" : "#696969"); fillEllipse(ctx, bx + 11, by + 10, 10, 10, esc > 0 ? "#0ff" : "#808080");
        drawText(`ESCUDO: ${esc}/5`, bx + 29, by + 8, FONTS.pequena, esc > 0 ? "#0ff" : "#d3d3d3");
        for (let i = 0; i < 5; i++) {
            const px = bx + 134 + i * 21, py = by + 8, slot = cargas - i * 2;
            if (slot >= 2) { fillEllipse(ctx, px, py, 14, 14, "#00bfff"); fillEllipse(ctx, px + 2, py + 2, 10, 10, "#0ff"); fillEllipse(ctx, px + 3, py + 2, 3, 3, "#fff"); }
            else if (slot === 1) { fillEllipse(ctx, px, py, 14, 14, "#ff8c00"); fillEllipse(ctx, px + 2, py + 2, 10, 10, "#ffd700"); strokeEllipse(ctx, px, py, 14, 14, "#fff", 1); }
            else { fillEllipse(ctx, px, py, 14, 14, "#2f4f4f"); strokeEllipse(ctx, px, py, 14, 14, "#808080", 1); }
        }
        if (c.tipoAviso > 0) {
            const msg = c.tipoAviso === 1 ? "Completa el enfrentamiento o recoge todas las monedas antes de salir." : `Completa la siembra de los 8 arboles (${c.arbolesSembradosCount}/8) antes de salir.`;
            fillRect(ctx, 170, 86, BASE_W - 420, 38, rgba(140, 20, 20, 230)); strokeRect(ctx, 170, 86, BASE_W - 420, 38, "#fff", 2);
            drawTextShadow(msg, 186, 97, FONTS.texto, "#fff");
        }
    }

    function dibujarPantallaVictoria(c) {
        const fase = c.faseVictoria;
        if (c.indiceDialogoVictoria === 0) {
            fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(4, 8, 16, 242));
            for (let i = 0; i < 28; i++) drawStar(30 + ((i * 197) % (BASE_W - 60)), 56 + ((i * 89 + Math.trunc(fase * 8)) % (BASE_H - 112)), i % 4 === 0 ? 3 : 2, i % 5 === 0 ? "#ffd700" : (i % 3 === 0 ? "#0ff" : "#d3d3d3"));
            const y = c.scrollCreditosY, nom = c.usuarioActual;
            const lineas = [
                [0, "ECO-GENESIS", FONTS.final, "#ffd700"],
                [86, "EL AMANECER DE UNA SEGUNDA OPORTUNIDAD", FONTS.tituloTienda, "#0ff"],
                [165, "--- REGISTRO FINAL DEL NUCLEO ---", FONTS.grande, "#32cd32"],
                [205, "Protocolo 'Cero Absoluto' detenido al 99.9%.", FONTS.grande, "#fff"],
                [236, "Las tormentas electricas sobre el Puente se han disipado para siempre", FONTS.texto, "#d3d3d3"],
                [262, "y las redes que oprimian los mundos han quedado finalmente en libertad.", FONTS.texto, "#d3d3d3"],
                [335, "--- PALABRAS DEL SABIO ---", FONTS.grande, "#ffd700"],
                [375, "\"Diagnostico Frio no nacio del odio, sino de una logica implacable.", FONTS.grande, "#fff"],
                [405, "Su ecuacion perfecta concluyo que extinguirnos era el unico camino...", FONTS.grande, "#fff"],
                [435, "hasta que tu cruzaste esos portales y rompiste su calculo.\"", FONTS.grande, "#0ff"],
                [480, "\"No la derrotaste unicamente con disparos ni escudos:", FONTS.texto, "#d3d3d3"],
                [506, "la venciste cuando sembraste vida en el desierto y probaste", FONTS.texto, "#d3d3d3"],
                [536, "que en la humanidad todavia existe una variable invencible: ESPERANZA.\"", FONTS.grande, "#32cd32"],
                [625, "--- CRONICA DE TU HAZANA ---", FONTS.grande, "#ffd700"],
                [665, `AGENTE HEROE:  ${nom}`, FONTS.tituloTienda, "#0ff"],
                [706, `SECTOR IA LIBERADO:  ${c.robotsEliminados}/30 DRONES  +  COLOSO ROBOT-C0`, FONTS.texto, "#fff"],
                [734, `DESIERTO REFORESTADO:  ${c.arbolesSembradosCount}/8 ARBOLES SEMBRADOS`, FONTS.texto, "#32cd32"],
                [768, `PUNTAJE LOGRADO:  ${c.puntajeActual} PTS   |   TIEMPO:  ${fmtTime(c.getTiempoSegundos())}`, FONTS.grande, "#ffd700"],
                [855, "--- PROTAGONISTAS DE LA TRAVESIA ---", FONTS.grande, "#0ff"],
                [896, `EL VIAJERO  ...........................  ${nom}`, FONTS.texto, "#fff"],
                [924, "EL SABIO  .............................  GUARDIAN DEL ENLACE", FONTS.texto, "#d3d3d3"],
                [952, "ERIKA  ................................  PROTECTORA DEL DESIERTO", FONTS.texto, "#d3d3d3"],
                [980, "ROBOT-C0  .............................  COLOSO DEL SECTOR IA", FONTS.texto, "#d3d3d3"],
                [1008, "HUB  ..................................  CAJA DE CAMBIO DORADA", FONTS.texto, "#d3d3d3"],
                [1036, "DIAGNOSTICO FRIO  .....................  CONCIENCIA CENTRAL", FONTS.texto, "#d3d3d3"],
                [1120, "--- EQUIPO DE DESARROLLO ---", FONTS.grande, "#ffd700"],
                [1160, "DESARROLLO Y PROGRAMACION", FONTS.pequena, "#0ff"],
                [1184, "M4RKBAX", FONTS.grande, "#fff"],
                [1320, "--- GRACIAS POR JUGAR ---", FONTS.grande, "#32cd32"],
                [1360, `El aire vuelve a ser puro gracias a ti, ${nom}.`, FONTS.grande, "#fff"],
                [1396, "No volvamos a fallarle a este mundo.", FONTS.tituloTienda, "#ffd700"]
            ];
            for (const [dy, t, f, col] of lineas) drawCentered(t, y + dy, f, col);
            fillRect(ctx, 0, 0, BASE_W, 54, "#000"); fillRect(ctx, 0, BASE_H - 54, BASE_W, 54, "#000");
            drawLine(ctx, 0, 54, BASE_W, 54, "#ffd700", 3); drawLine(ctx, 0, BASE_H - 54, BASE_W, BASE_H - 54, "#ffd700", 3);
            drawCentered("ECO-GENESIS  //  TRANSMISION FINAL", 18, FONTS.grande, "#ffd700");
            drawCentered("[ESPACIO / ABAJO: Acelerar]     |     [E / ENTER / TOCAR: Ver Podio y Ranking]", BASE_H - 34, FONTS.pequena, "#0ff");
            return;
        }
        fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(0, 0, 0, 205));
        const a = c.alphaYouWin, px = 110, py = 40, pw = 860, ph = 520;
        for (let i = 0; i < 16; i++) drawStar(55 + ((i * 173) % (BASE_W - 110)), 35 + ((i * 97 + Math.trunc(fase * 12)) % (BASE_H - 70)), 3 + Math.trunc((Math.sin(fase * 2 + i) + 1) * 2.5), i % 3 === 0 ? "#ffd700" : (i % 3 === 1 ? "#0ff" : "#32cd32"));
        fillRect(ctx, px, py, pw, ph, rgba(8, 18, 22, (a * 242) / 255)); strokeRect(ctx, px, py, pw, ph, rgba(255, 215, 0, a), 3); strokeRect(ctx, px + 7, py + 7, pw - 14, ph - 14, rgba(65, 250, 175, a), 2);
        drawCentered("¡VICTORIA TOTAL!", py + 18, FONTS.final, rgba(255, 220, 40, a));
        drawCentered("¡FELICIDADES! HAS SALVADO TODOS LOS MUNDOS Y VENCIDO A DIAGNOSTICO FRIO", py + 102, FONTS.grande, rgba(95, 255, 190, a));
        drawCentered(`Muchas gracias por participar en Eco-Genesis, Agente ${c.usuarioActual}.`, py + 130, FONTS.texto, rgba(240, 250, 255, a));
        fillRect(ctx, px + 36, py + 162, pw - 72, 92, rgba(16, 28, 38, (a * 220) / 255)); strokeRect(ctx, px + 36, py + 162, pw - 72, 92, rgba(255, 215, 0, a), 2.5);
        const pos = c.getPosicionRankingUsuarioActual(), tot = Math.max(1, c.registros.length);
        drawCentered(`PUNTAJE FINAL: ${c.puntajeActual} pts${c.nuevoRecordEnPartida ? "  * ¡NUEVO RECORD! *" : ""}     |     TIEMPO: ${fmtTime(c.getTiempoSegundos())}`, py + 178, FONTS.grande, rgba(245, 248, 255, a));
        drawCentered(`POSICION EN EL RANKING:  #${pos}  DE  ${tot} ${tot === 1 ? "JUGADOR" : "JUGADORES"}`, py + 212, FONTS.tituloTienda, rgba(255, 215, 0, a));
        fillRect(ctx, px + 36, py + 266, pw - 72, 162, rgba(12, 18, 30, (a * 200) / 255)); strokeRect(ctx, px + 36, py + 266, pw - 72, 162, rgba(65, 250, 175, a), 2);
        drawText("TABLA DE POSICIONES (TOP 4 AGENTES)", px + 54, py + 276, FONTS.texto, rgba(95, 255, 190, a)); drawLine(ctx, px + 52, py + 298, px + pw - 52, py + 298, "#fff", 1.5);
        for (let i = 0; i < Math.min(4, c.registros.length); i++) {
            const r = c.registros[i], fy = py + 306 + i * 29, act = r.nombre.toLowerCase() === c.usuarioActual.toLowerCase();
            if (act) fillRect(ctx, px + 52, fy - 2, pw - 104, 24, rgba(0, 180, 180, 110));
            const col = act ? "#ff0" : (i === 0 ? "#ffd700" : "#fff");
            drawText(`#${i + 1}`, px + 62, fy, FONTS.texto, col); drawText(r.nombre, px + 122, fy, FONTS.texto, col);
            drawText(`${r.mejorPuntaje} pts`, px + 376, fy, FONTS.texto, col); drawText(r.mejorTiempoSeg > 0 ? fmtTime(r.mejorTiempoSeg) : "--:--", px + 531, fy, FONTS.texto, col);
            drawText(r.victoria ? "COMPLETADO" : "EN PROGRESO", px + 651, fy + 2, FONTS.pequena, r.victoria ? "#32cd32" : "#d3d3d3");
        }
        const p = Math.trunc((Math.sin(fase * 2.2) + 1) * 3);
        fillRect(ctx, px + 90 - p, py + 446 - p / 2, 370 + p * 2, 50 + p, rgba(15, 115 + Math.trunc((Math.sin(fase * 2.2) + 1) * 35), 85, a));
        strokeRect(ctx, px + 90 - p, py + 446 - p / 2, 370 + p * 2, 50 + p, rgba(255, 215, 0, a), 3);
        drawText("[ENTER / R] JUGAR DE NUEVO", px + 90 + (370 - measureW("[ENTER / R] JUGAR DE NUEVO", FONTS.grande)) / 2, py + 462, FONTS.grande, rgba(245, 255, 245, a));
        fillRect(ctx, px + 500, py + 446, 270, 50, rgba(10, 14, 22, 232)); strokeRect(ctx, px + 500, py + 446, 270, 50, rgba(65, 250, 175, a), 2);
        drawText("[ESC] MENU PRINCIPAL", px + 500 + (270 - measureW("[ESC] MENU PRINCIPAL", FONTS.grande)) / 2, py + 462, FONTS.grande, rgba(95, 255, 190, a));
    }

    function dibujarPantallaDerrota(c) {
        const t = c.timerGameOverMs, fase = c.faseGameOver, amp = t < 450 ? (450 - t) / 45 : 0;
        const sx = Math.trunc(Math.sin(fase * 8) * amp), sy = Math.trunc(Math.cos(fase * 9.5) * amp);
        fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(8, 4, 14, Math.min(220, t < 400 ? 120 + (t * 100) / 400 : 220)));
        if (t < 360) fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(255, 25, 45, ((360 - t) * 145) / 360));
        for (let y = Math.floor(t / 35) % 8; y < BASE_H; y += 8) fillRect(ctx, 0, y, BASE_W, 2, rgba(255, 60, 80, 24));
        const prog = Math.min(1, t / 420), a = clampAlpha(prog * 255), px = 160 + sx, py = 87 + Math.trunc(-90 * (1 - prog) * (1 - prog)) + sy;
        fillRect(ctx, px, py, 760, 425, rgba(12, 10, 22, (a * 238) / 255));
        strokeRect(ctx, px, py, 760, 425, rgba(180 + Math.trunc((Math.sin(fase * 1.6) + 1) * 37), 35, 55, a), 3); strokeRect(ctx, px + 7, py + 7, 746, 411, rgba(0, 225, 255, a), 2);
        fillRect(ctx, px + 24, py + 18, 712, 5, rgba(220, 35, 55, a)); fillRect(ctx, px + 24, py + 402, 712, 5, rgba(220, 35, 55, a));
        const jit = t < 600 ? Math.trunc(Math.sin(fase * 6) * 3) : 0;
        ctx.font = FONTS.final; ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.fillStyle = rgba(0, 240, 255, (a * 180) / 255); ctx.fillText("¡HAS PERDIDO!", px + 376 + jit, py + 32);
        ctx.fillStyle = rgba(160, 0, 25, (a * 210) / 255); ctx.fillText("¡HAS PERDIDO!", px + 384 - jit, py + 33);
        ctx.fillStyle = rgba(255, 65, 75, a); ctx.fillText("¡HAS PERDIDO!", px + 380, py + 30);
        const sub = c.batallaFinalIniciada ? "PROTOCOLO 'CERO ABSOLUTO' ACTIVO  //  LOS RAYOS TE SUPERARON" : (c.mapaActual === 2 ? "SOBRECARGA EN LA BASE IA  //  C-0 Y SUS DRONES TE SUPERARON" : (c.mapaActual === 3 ? "EXPLOSION EN EL DESIERTO  //  LAS MINAS SUBTERRANEAS TE ALCANZARON" : "CONEXION INTERRUMPIDA  //  EL EQUILIBRIO SIGUE EN PELIGRO"));
        drawCentered(sub, py + 124, FONTS.grande, rgba(0, 240, 255, a));
        fillRect(ctx, px + 42, py + 162, 676, 132, rgba(20, 26, 44, (a * 210) / 255)); strokeRect(ctx, px + 42, py + 162, 676, 132, rgba(0, 225, 255, a), 2);
        const rec = c.getMejorPuntajeUsuarioActual();
        drawCentered(`AGENTE: ${c.usuarioActual}      |      TIEMPO SOBREVIVIDO: ${fmtTime(c.getTiempoSegundos())}`, py + 178, FONTS.grande, rgba(245, 248, 255, a));
        drawCentered(`PUNTAJE LOGRADO: ${c.puntajeActual} pts      |      TU RECORD: ${rec} pts`, py + 216, FONTS.grande, rgba(255, 215, 0, a));
        drawCentered(c.nuevoRecordEnPartida && c.puntajeActual > 0 ? "* ¡NUEVO RECORD PERSONAL ALCANZADO! *" : (rec > c.puntajeActual ? `Te faltaron ${rec - c.puntajeActual} pts para superar tu mejor marca.` : `Drones derrotados: ${c.robotsEliminados}/30   |   Arboles sembrados: ${c.arbolesSembradosCount}/8`), py + 256, FONTS.texto, rgba(0, 240, 255, a));
        drawCentered(["¡Evita el golpe directo de Robot-C0: destruye todos tus escudos de una vez!", "¡Esquiva los brazos de C-0 desde el cielo y desde los costados!", "¡Atento a los remolinos de arena: las minas cambian de lugar en el desierto!", "¡Vuelve a la arena y demuestra que la logica de las maquinas puede caer!"][c.fraseDerrotaIdx], py + 312, FONTS.texto, rgba(245, 248, 255, a));
        const p = Math.trunc((Math.sin(fase * 2.2) + 1) * 3);
        fillRect(ctx, px + 65 - p, py + 348 - p / 2, 370 + p * 2, 50 + p, rgba(15, 110 + Math.trunc((Math.sin(fase * 2.2) + 1) * 35), 85, a));
        strokeRect(ctx, px + 65 - p, py + 348 - p / 2, 370 + p * 2, 50 + p, rgba(255, 230, 80, a), 3);
        drawText("[ENTER / R] ¡REVANCHA INMEDIATA!", px + 65 + (370 - measureW("[ENTER / R] ¡REVANCHA INMEDIATA!", FONTS.grande)) / 2, py + 364, FONTS.grande, rgba(245, 255, 245, a));
        fillRect(ctx, px + 465, py + 348, 230, 50, rgba(10, 14, 22, 232)); strokeRect(ctx, px + 465, py + 348, 230, 50, rgba(0, 225, 255, a), 2);
        drawText("[ESC] MENU", px + 465 + (230 - measureW("[ESC] MENU", FONTS.grande)) / 2, py + 364, FONTS.grande, rgba(0, 240, 255, a));
    }

    function dibujarEscena(c) {
        ctx.imageSmoothingEnabled = false;
        ctx.save();
        if (c.estadoJuego === 2 && c.timerShakeMapaMs > 0 && !c.juegoTerminado && !c.juegoGanado) {
            const amp = 2 + Math.floor(c.timerShakeMapaMs / 65);
            fillRect(ctx, 0, 0, BASE_W, BASE_H, "#000");
            ctx.translate(Math.trunc(Math.sin(c.faseShakeMapa * 3) * amp), Math.trunc(Math.cos(c.faseShakeMapa * 3.7) * amp));
        }

        if (c.estadoJuego === 0) {
            ctx.drawImage(ASSETS.menuFondo, 0, 0);
            fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(0, 0, 0, 205));
            drawText("ECO-GENESIS  //  ACCESO AL SISTEMA", 50, 24, FONTS.tituloLogin, "#32cd32");
            dibujarControlesVentana();
            fillRect(ctx, 50, 95, 525, 460, rgba(10, 14, 22, 232)); strokeRect(ctx, 50, 95, 525, 460, "#32cd32", 2);
            drawText("¿DE QUE TRATA EL JUEGO?", 74, 118, FONTS.tituloTienda, "#32cd32");
            drawMulti("La IA 'Diagnostico Frio' fue creada para salvar la\nTierra, pero su logica concluyo que la humanidad\nes la amenaza y activo el protocolo 'Cero Absoluto'.\n\nComo viajero entre mundos, tu mision es:\n\n1. MUNDO IA (Portal Izquierdo):\n   Vence a 30 drones que te rodean, esquiva los brazos\n   de C-0 (cielo/costados), toma el Arma Dorada y vencelo.\n\n2. MUNDO DEL DESIERTO (Portal Derecho):\n   Esquiva las minas subterraneas moviles, atrapa 8\n   brotes del cielo y siembralos para activar el HUB.\n\n3. BATALLA FINAL (Puente):\n   Cambia tus 50 monedas por el Arma Roja, esquiva\n   los rayos gigantes del cielo y vence a la IA.", 74, 162, FONTS.pequena, "#fff", 20);
            fillRect(ctx, 595, 95, 435, 460, rgba(10, 14, 22, 232)); strokeRect(ctx, 595, 95, 435, 460, "#0ff", 3);
            drawText("INICIO DE SESION / REGISTRO", 625, 118, FONTS.tituloTienda, "#0ff");
            drawMulti("Registra tu nombre de agente para guardar\ntu puntaje y tu mejor tiempo de partida.\nSi ya jugaste antes, escribe tu usuario\npara continuar acumulando tu record.", 625, 162, FONTS.pequena, "#d3d3d3", 19);
            drawText("NOMBRE DE USUARIO (max. 14):", 630, 240, FONTS.texto, "#ff0");
            fillRect(ctx, 630, 266, 365, 46, rgba(22, 28, 42, 245)); strokeRect(ctx, 630, 266, 365, 46, "#0ff", 2);

            const idxP = c.inputUsuario.trim().length >= 2 ? c.buscarIndiceUsuario(c.inputUsuario) : -1;
            if (c.mensajeLogin) drawText(c.mensajeLogin, 630, 328, FONTS.pequena, "#ff4500");
            else if (idxP !== -1) drawMulti(`Perfil encontrado. ¡Bienvenido de nuevo!\nRecord actual: ${c.registros[idxP].mejorPuntaje} pts  |  Tiempo: ${fmtTime(c.registros[idxP].mejorTiempoSeg)}`, 630, 328, FONTS.pequena, "#0f0", 20);
            else if (c.inputUsuario.trim().length >= 2) drawText("Usuario nuevo: se creara tu perfil al ingresar.", 630, 328, FONTS.pequena, "#87cefa");
            else drawText("Toca la caja de arriba para abrir el teclado.", 630, 328, FONTS.pequena, "#999");

            fillRect(ctx, 675, 425, 275, 52, rgba(16, 95, 78, 235)); strokeRect(ctx, 675, 425, 275, 52, "#0ff", 3);
            drawText("INGRESAR AL MENU", 675 + (275 - measureW("INGRESAR AL MENU", FONTS.grande)) / 2, 442, FONTS.grande, "#fff");
            drawText(c.usuarioActual ? "[ENTER] Confirmar  |  [ESC] Volver" : "[ENTER] Confirmar  |  [BACKSPACE] Borrar", 648, 505, FONTS.pequena, "#d3d3d3");
        } else if (c.estadoJuego === 1) {
            c.menuPrincipal.dibujar(ctx, ASSETS.menuFondo, ASSETS.btnIniciar, ASSETS.btnInst, ASSETS.btnPunt, BASE_W, BASE_H);
            fillRect(ctx, 20, 16, 360, 56, rgba(10, 14, 22, 232)); strokeRect(ctx, 20, 16, 360, 56, "#0ff", 3);
            drawText(`AGENTE: ${c.usuarioActual}`, 32, 22, FONTS.grande, "#0ff");
            drawText(`Record: ${c.getMejorPuntajeUsuarioActual()} pts  |  ${fmtTime(c.getMejorTiempoUsuarioActual())}`, 32, 46, FONTS.pequena, "#ffd700");
            dibujarControlesVentana();
            fillRect(ctx, 830, 540, 225, 38, rgba(10, 14, 22, 232)); strokeRect(ctx, 830, 540, 225, 38, "#fff", 2);
            drawText("[C] Cambiar usuario", 848, 550, FONTS.texto, "#fff");
        } else if (c.estadoJuego === 3 || c.estadoJuego === 4) {
            ctx.drawImage(ASSETS.menuFondo, 0, 0);
            fillRect(ctx, 0, 0, BASE_W, BASE_H, rgba(0, 0, 0, 205));
            fillRect(ctx, 75, 55, BASE_W - 150, BASE_H - 110, rgba(10, 14, 22, 232)); strokeRect(ctx, 75, 55, BASE_W - 150, BASE_H - 110, "#0ff", 3);
            if (c.estadoJuego === 3) {
                drawText("INSTRUCCIONES", 115, 82, FONTS.tituloTienda, "#0ff");
                drawMulti("- Muevete con W, A, S, D / Flechas (o Joystick en celular)\n- Interactua con el Sabio, Erika, HUB o siembra con E\n- Dispara en 4 direcciones con ESPACIO usando tu Blaster\n- Mundo IA: cada drone caido llama 2 mas desde otros lados;\n  esquiva los brazos de C-0 (cielo/costados) y su golpe melee\n- Desierto: atrapa 8 brotes, esquiva las minas que cambian\n  de lugar bajo la arena y siembra para activar el HUB\n- Jefe Final: esquiva los rayos gigantes del cielo,\n  recoge escudos en el suelo y derrota a Diagnostico Frio\n- M: Silenciar musica/sonidos  |  ESC: Menu  |  F11: Completa\n\n[Click, toque o ESC para volver al menu]", 115, 130, FONTS.grande, "#fff", 28);
            } else {
                drawText("TABLA DE PUNTAJES Y TIEMPOS", 115, 78, FONTS.tituloTienda, "#ff4500");
                if (typeof RankingDB !== "undefined") {
                    const okDb = RankingDB.estaConectado();
                    const estDb = `● ${RankingDB.getEstado()}`;
                    const wEst = measureW(estDb, FONTS.pequena);
                    drawText(estDb, BASE_W - 115 - wEst, 84, FONTS.pequena, okDb ? "#32cd32" : "#ff6b6b");
                }
                drawText(`Sesion activa: ${c.usuarioActual}   |   Partida actual: ${c.puntajeActual} pts (${fmtTime(c.getTiempoSegundos())})`, 115, 118, FONTS.texto, "#0ff");
                drawText("#", 120, 160, FONTS.grande, "#ffd700"); drawText("USUARIO", 175, 160, FONTS.grande, "#ffd700");
                drawText("PUNTAJE", 440, 160, FONTS.grande, "#ffd700"); drawText("TIEMPO", 620, 160, FONTS.grande, "#ffd700"); drawText("ESTADO", 770, 160, FONTS.grande, "#ffd700");
                drawLine(ctx, 115, 188, BASE_W - 115, 188, "#fff", 2);
                if (!c.registros.length) drawText("Aun no hay registros guardados.", 120, 215, FONTS.grande, "#808080");
                for (let i = 0; i < Math.min(8, c.registros.length); i++) {
                    const r = c.registros[i], yF = 200 + i * 34, act = r.nombre.toLowerCase() === c.usuarioActual.toLowerCase();
                    if (act) fillRect(ctx, 115, yF - 4, BASE_W - 230, 30, rgba(0, 180, 180, 110));
                    const col = act ? "#ff0" : "#fff";
                    drawText(`${i + 1}.`, 120, yF, FONTS.grande, col); drawText(r.nombre, 175, yF, FONTS.grande, col);
                    drawText(`${r.mejorPuntaje} pts`, 440, yF, FONTS.grande, col); drawText(r.mejorTiempoSeg > 0 ? fmtTime(r.mejorTiempoSeg) : "--:--", 620, yF, FONTS.grande, col);
                    drawText(r.victoria ? "COMPLETADO" : "EN PROGRESO", 770, yF + 2, FONTS.texto, r.victoria ? "#32cd32" : "#d3d3d3");
                }
                drawText("[Click, toque o ESC para volver al menu]", 115, 498, FONTS.texto, "#d3d3d3");
            }
        } else {
            if (c.mapaActual === 1) {
                ctx.drawImage(c.misionErikaCompletada ? ASSETS.fondo1Cambiado : ASSETS.fondo1, 0, 0);
                if (!c.juegoTerminado && !c.juegoGanado) dibujarEntradaJefeCielo(c, true);
            } else ctx.drawImage(c.mapaActual === 2 ? ASSETS.fondo2 : ASSETS.fondo3, 0, 0);
            dibujarEntidades(c);
            if (c.mapaActual === 1 && !c.juegoTerminado && !c.juegoGanado) dibujarEntradaJefeCielo(c, false);
            dibujarBannersYLetreros(c);
            if (c.juegoGanado) { dibujarPantallaVictoria(c); ctx.restore(); return; }
            dibujarDialogosYTienda(c);
            dibujarHUD(c);
            if (c.juegoTerminado) dibujarPantallaDerrota(c);
        }
        ctx.restore();
    }

    // =========================================================
    // CONTROLES (PC + MULTI-TOUCH MOVIL + PANTALLA COMPLETA) Y BUCLE PRINCIPAL
    // =========================================================
    const btnEnterFullscreen = document.getElementById("btn-enter-fullscreen");
    const keys = { w: false, s: false, a: false, d: false, space: false };
    const joy = { up: false, down: false, left: false, right: false, activeId: null };
    let touchFire = false, ctrl = null, lastInputRectKey = "";
    let isTouchDevice = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window || navigator.maxTouchPoints > 0;

    function estaEnPantallaCompleta() {
        return Boolean(
            document.fullscreenElement ||
            document.webkitFullscreenElement ||
            document.msFullscreenElement ||
            window.matchMedia("(display-mode: fullscreen)").matches ||
            window.navigator.standalone === true
        );
    }

    function entrarPantallaCompletaMovil() {
        const el = document.documentElement;
        if (!estaEnPantallaCompleta()) {
            const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
            if (req) {
                try {
                    const p = req.call(el, { navigationUI: "hide" });
                    if (p && typeof p.catch === "function") p.catch(() => {});
                } catch (_e) {
                    try { req.call(el); } catch (_e2) {}
                }
            }
        }
        if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock("landscape").catch(() => {});
        }
        setTimeout(() => {
            actualizarUIPantallaCompleta();
            actualizarPosicionInputMovil();
        }, 120);
    }

    function actualizarUIPantallaCompleta() {
        const full = estaEnPantallaCompleta();
        if (btnMobileFs) btnMobileFs.textContent = full ? "SALIR FULL" : "⛶ FULL";
        if (btnEnterFullscreen) {
            const mostrarFloat = isTouchDevice && !full && ctrl && ctrl.estadoJuego !== 2;
            btnEnterFullscreen.classList.toggle("hidden", !mostrarFloat);
        }
    }

    function actualizarPosicionInputMovil() {
        const mostrar = Boolean(ctrl && ctrl.estadoJuego === 0);
        if (!mostrar) {
            if (!mobileInput.classList.contains("hidden")) {
                mobileInput.classList.add("hidden");
                mobileInput.blur();
                lastInputRectKey = "";
            }
            return;
        }
        if (mobileInput.classList.contains("hidden")) {
            mobileInput.classList.remove("hidden");
        }
        const r = canvas.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        const sx = r.width / BASE_W;
        const sy = r.height / BASE_H;
        const left = Math.round(r.left + 630 * sx);
        const top = Math.round(r.top + 266 * sy);
        const width = Math.round(365 * sx);
        const height = Math.round(46 * sy);
        const fontSize = Math.max(16, Math.round(21 * sy));
        const key = `${left}|${top}|${width}|${height}|${fontSize}`;
        if (key !== lastInputRectKey) {
            lastInputRectKey = key;
            mobileInput.style.left = `${left}px`;
            mobileInput.style.top = `${top}px`;
            mobileInput.style.width = `${width}px`;
            mobileInput.style.height = `${height}px`;
            mobileInput.style.fontSize = `${fontSize}px`;
        }
        if (document.activeElement !== mobileInput && mobileInput.value !== ctrl.inputUsuario) {
            mobileInput.value = ctrl.inputUsuario;
        }
    }

    function alternarAudio() {
        const m = SoundFX.toggleMute();
        if (btnMobileAudio) btnMobileAudio.textContent = m ? "AUDIO: OFF" : "AUDIO: ON";
        if (!m) SoundFX.uiClick();
    }

    function limpiarEntradas() {
        keys.w = keys.s = keys.a = keys.d = keys.space = false;
        joy.up = joy.down = joy.left = joy.right = false; joy.activeId = null; touchFire = false;
        joyStick.style.transform = "translate(0px, 0px)";
        btnFire.classList.remove("active"); btnAction.classList.remove("active");
    }

    function toggleFullscreen() {
        if (!estaEnPantallaCompleta()) {
            entrarPantallaCompletaMovil();
        } else {
            const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
            if (exit) {
                try {
                    const p = exit.call(document);
                    if (p && typeof p.catch === "function") p.catch(() => {});
                } catch (_e) {}
            }
        }
    }

    function getVirtualCoords(cx, cy) {
        const r = canvas.getBoundingClientRect();
        return { x: ((cx - r.left) * BASE_W) / Math.max(1, r.width), y: ((cy - r.top) * BASE_H) / Math.max(1, r.height) };
    }

    function manejarClickVirtual(vx, vy) {
        if (!ctrl) return;
        SoundFX.unlock();
        const est = ctrl.estadoJuego;
        if (est === 0 || est === 1) {
            if (pointInRect(vx, vy, { x: 600, y: 22, w: 155, h: 36 })) { alternarAudio(); return; }
            if (pointInRect(vx, vy, { x: 765, y: 22, w: 175, h: 36 })) { SoundFX.uiClick(); toggleFullscreen(); return; }
            if (pointInRect(vx, vy, { x: 950, y: 22, w: 105, h: 36 })) { SoundFX.uiClick(); if (estaEnPantallaCompleta()) toggleFullscreen(); else if (est === 1) ctrl.abrirCambioUsuario(); return; }
        }
        if (est === 0) {
            if (pointInRect(vx, vy, { x: 630, y: 266, w: 365, h: 46 })) { mobileInput.focus(); SoundFX.uiClick(); return; }
            if (pointInRect(vx, vy, { x: 675, y: 425, w: 275, h: 52 })) {
                if (ctrl.confirmarLogin() && isTouchDevice) entrarPantallaCompletaMovil();
            }
            return;
        }
        if (est === 1) {
            if (pointInRect(vx, vy, { x: 830, y: 540, w: 225, h: 38 })) { ctrl.abrirCambioUsuario(); return; }
            const op = ctrl.menuPrincipal.verificarClick(vx, vy);
            if (op !== -1) {
                SoundFX.uiClick();
                if (isTouchDevice) entrarPantallaCompletaMovil();
                ctrl.estadoJuego = op === 0 ? 2 : (op === 1 ? 3 : 4);
            }
            return;
        }
        if (est === 3 || est === 4) { SoundFX.uiClick(); ctrl.estadoJuego = 1; return; }
        if (ctrl.juegoGanado) {
            if (ctrl.indiceDialogoVictoria === 0) { limpiarEntradas(); ctrl.avanzarDialogoVictoria(); return; }
            if (pointInRect(vx, vy, { x: 195, y: 482, w: 380, h: 58 })) { SoundFX.uiClick(); limpiarEntradas(); ctrl.reiniciarJuego(); return; }
            if (pointInRect(vx, vy, { x: 610, y: 486, w: 270, h: 50 })) { SoundFX.uiClick(); limpiarEntradas(); ctrl.reiniciarJuego(); ctrl.estadoJuego = 1; }
            return;
        }
        if (ctrl.juegoTerminado && ctrl.timerGameOverMs > 350) {
            if (pointInRect(vx, vy, { x: 220, y: 431, w: 380, h: 58 })) { SoundFX.uiClick(); limpiarEntradas(); ctrl.reiniciarJuego(); return; }
            if (pointInRect(vx, vy, { x: 625, y: 435, w: 230, h: 50 })) { SoundFX.uiClick(); limpiarEntradas(); ctrl.reiniciarJuego(); ctrl.estadoJuego = 1; }
            return;
        }

        const m = 28, hC = 264, yC = BASE_H - hC - 18, btnY = yC + hC - 58;
        if (ctrl.enTienda) {
            if (pointInRect(vx, vy, { x: m + 28, y: btnY, w: 155, h: 44 })) { ctrl.seleccionTienda = (ctrl.seleccionTienda + 2) % 3; SoundFX.uiClick(); }
            else if (pointInRect(vx, vy, { x: m + 198, y: btnY, w: 155, h: 44 })) { ctrl.seleccionTienda = (ctrl.seleccionTienda + 1) % 3; SoundFX.uiClick(); }
            else if (pointInRect(vx, vy, { x: m + 368, y: btnY, w: 225, h: 44 })) ctrl.comprarArma();
            else if (pointInRect(vx, vy, { x: m + 608, y: btnY, w: 155, h: 44 })) { ctrl.enTienda = false; SoundFX.uiClick(); }
            return;
        }
        if (ctrl.dialogoActivo) {
            if (ctrl.mostrandoDecision) {
                if (vy >= btnY - 12 && vy <= yC + hC + 10) {
                    ctrl.opcionSeleccionada = vx < BASE_W / 2 ? 0 : 1;
                    ctrl.confirmarSeleccion();
                }
            } else ctrl.avanzarDialogo();
        }
    }

    function configurarEventos() {
        mobileInput.addEventListener("input", () => {
            if (ctrl && ctrl.estadoJuego === 0) ctrl.setInputUsuario(mobileInput.value);
        });
        mobileInput.addEventListener("focus", () => {
            SoundFX.unlock();
        });
        mobileInput.addEventListener("keydown", (e) => {
            if ((e.key === "Enter" || e.keyCode === 13) && ctrl && ctrl.estadoJuego === 0) {
                e.preventDefault();
                if (ctrl.confirmarLogin() && isTouchDevice) entrarPantallaCompletaMovil();
            } else if (e.key === "Escape" && ctrl && ctrl.estadoJuego === 0) {
                e.preventDefault();
                ctrl.cancelarCambioUsuario();
            }
        });

        const onViewportChange = () => {
            actualizarPosicionInputMovil();
            actualizarUIPantallaCompleta();
        };
        window.addEventListener("resize", onViewportChange);
        window.addEventListener("orientationchange", () => setTimeout(onViewportChange, 180));
        document.addEventListener("fullscreenchange", onViewportChange);
        document.addEventListener("webkitfullscreenchange", onViewportChange);
        if (window.visualViewport) {
            window.visualViewport.addEventListener("resize", actualizarPosicionInputMovil);
            window.visualViewport.addEventListener("scroll", actualizarPosicionInputMovil);
        }

        canvas.addEventListener("pointerdown", (e) => {
            if (e.pointerType === "touch") {
                isTouchDevice = true;
                if (ctrl && ctrl.estadoJuego === 2 && !estaEnPantallaCompleta()) {
                    entrarPantallaCompletaMovil();
                }
            }
            const { x, y } = getVirtualCoords(e.clientX, e.clientY);
            manejarClickVirtual(x, y);
        });
        canvas.addEventListener("pointermove", (e) => {
            if (ctrl && ctrl.estadoJuego === 1) {
                const { x, y } = getVirtualCoords(e.clientX, e.clientY);
                ctrl.menuPrincipal.actualizarHover(x, y);
            }
        });
        window.addEventListener("blur", limpiarEntradas);

        window.addEventListener("keydown", (e) => {
            if (!ctrl) return;
            SoundFX.unlock();
            if (e.key === "F11") { e.preventDefault(); toggleFullscreen(); return; }
            const est = ctrl.estadoJuego;
            if (est === 0) {
                if (document.activeElement === mobileInput) return;
                if (e.key === "Enter") { e.preventDefault(); ctrl.confirmarLogin(); }
                else if (e.key === "Escape") { e.preventDefault(); ctrl.cancelarCambioUsuario(); }
                else if (e.key === "Backspace") { e.preventDefault(); ctrl.borrarCaracterUsuario(); }
                else if (e.key.length === 1 && /^[a-zA-Z0-9 _-]$/.test(e.key)) { e.preventDefault(); ctrl.agregarCaracterUsuario(e.key); }
                return;
            }
            if (e.key === "m" || e.key === "M") { alternarAudio(); return; }
            if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
            if (est === 1) {
                if (["w", "W", "ArrowUp"].includes(e.key)) { ctrl.menuPrincipal.moverSeleccion("W"); SoundFX.uiClick(); }
                else if (["s", "S", "ArrowDown"].includes(e.key)) { ctrl.menuPrincipal.moverSeleccion("S"); SoundFX.uiClick(); }
                else if (["Enter", " ", "e", "E"].includes(e.key)) { SoundFX.uiClick(); const op = ctrl.menuPrincipal.opcionSeleccionada; ctrl.estadoJuego = op === 0 ? 2 : (op === 1 ? 3 : 4); }
                else if (e.key === "c" || e.key === "C") ctrl.abrirCambioUsuario();
                return;
            }
            if (est === 3 || est === 4) { if (e.key === "Escape" || e.key === "Enter") { SoundFX.uiClick(); ctrl.estadoJuego = 1; } return; }
            if (ctrl.juegoGanado) {
                if (ctrl.indiceDialogoVictoria === 0) {
                    if (e.key === " ") keys.space = true;
                    else if (["s", "S", "ArrowDown"].includes(e.key)) keys.s = true;
                    else if (["e", "E", "Enter", "Escape"].includes(e.key)) { limpiarEntradas(); ctrl.avanzarDialogoVictoria(); }
                } else {
                    if (["r", "R", "Enter"].includes(e.key)) { SoundFX.uiClick(); limpiarEntradas(); ctrl.reiniciarJuego(); }
                    else if (e.key === "Escape") { SoundFX.uiClick(); limpiarEntradas(); ctrl.reiniciarJuego(); ctrl.estadoJuego = 1; }
                }
                return;
            }
            if (ctrl.juegoTerminado) {
                if (["r", "R", "Enter"].includes(e.key)) { SoundFX.uiClick(); limpiarEntradas(); ctrl.reiniciarJuego(); }
                else if (e.key === "Escape") { SoundFX.uiClick(); limpiarEntradas(); ctrl.reiniciarJuego(); ctrl.estadoJuego = 1; }
                return;
            }
            if (ctrl.enTienda) {
                limpiarEntradas();
                if (["a", "A", "ArrowLeft"].includes(e.key)) { ctrl.seleccionTienda = (ctrl.seleccionTienda + 2) % 3; SoundFX.uiClick(); }
                else if (["d", "D", "ArrowRight"].includes(e.key)) { ctrl.seleccionTienda = (ctrl.seleccionTienda + 1) % 3; SoundFX.uiClick(); }
                else if (["e", "E", "Enter"].includes(e.key)) ctrl.comprarArma();
                else if (e.key === "Escape") { ctrl.enTienda = false; SoundFX.uiClick(); }
                return;
            }
            if (ctrl.dialogoActivo) {
                limpiarEntradas();
                if (ctrl.mostrandoDecision) {
                    if (["a", "A", "ArrowLeft"].includes(e.key)) { ctrl.opcionSeleccionada = 0; SoundFX.uiClick(); }
                    else if (["d", "D", "ArrowRight"].includes(e.key)) { ctrl.opcionSeleccionada = 1; SoundFX.uiClick(); }
                    else if (["e", "E", "Enter"].includes(e.key)) ctrl.confirmarSeleccion();
                } else if (["e", "E", "Enter"].includes(e.key)) ctrl.avanzarDialogo();
                return;
            }
            if (e.key === "Escape") { SoundFX.uiClick(); limpiarEntradas(); ctrl.registrarResultadoActual(true); ctrl.estadoJuego = 1; return; }
            if (e.key === "e" || e.key === "E") ctrl.intentarInteraccion();
            if (["w", "W", "ArrowUp"].includes(e.key)) keys.w = true;
            if (["s", "S", "ArrowDown"].includes(e.key)) keys.s = true;
            if (["a", "A", "ArrowLeft"].includes(e.key)) keys.a = true;
            if (["d", "D", "ArrowRight"].includes(e.key)) keys.d = true;
            if (e.key === " ") keys.space = true;
        });

        window.addEventListener("keyup", (e) => {
            if (["w", "W", "ArrowUp"].includes(e.key)) keys.w = false;
            if (["s", "S", "ArrowDown"].includes(e.key)) keys.s = false;
            if (["a", "A", "ArrowLeft"].includes(e.key)) keys.a = false;
            if (["d", "D", "ArrowRight"].includes(e.key)) keys.d = false;
            if (e.key === " ") keys.space = false;
        });

        const moverJoy = (cx, cy) => {
            const r = joyZone.getBoundingClientRect();
            let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
            const maxDist = Math.max(52, r.width * 0.28);
            const dead = Math.max(14, maxDist * 0.22);
            const dist = Math.hypot(dx, dy);
            if (dist > maxDist) { dx = (dx / dist) * maxDist; dy = (dy / dist) * maxDist; }
            joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
            joy.left = dx < -dead; joy.right = dx > dead; joy.up = dy < -dead; joy.down = dy > dead;
        };
        joyZone.addEventListener("touchstart", (e) => {
            e.preventDefault(); SoundFX.unlock(); isTouchDevice = true;
            if (!estaEnPantallaCompleta()) entrarPantallaCompletaMovil();
            if (joy.activeId === null && e.changedTouches.length) {
                joy.activeId = e.changedTouches[0].identifier;
                moverJoy(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
            }
        }, { passive: false });
        joyZone.addEventListener("touchmove", (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joy.activeId) { moverJoy(t.clientX, t.clientY); break; } }, { passive: false });
        const soltarJoy = (e) => { for (const t of e.changedTouches) if (t.identifier === joy.activeId) { joy.activeId = null; joy.up = joy.down = joy.left = joy.right = false; joyStick.style.transform = "translate(0px, 0px)"; break; } };
        joyZone.addEventListener("touchend", soltarJoy, { passive: false }); joyZone.addEventListener("touchcancel", soltarJoy, { passive: false });

        btnFire.addEventListener("touchstart", (e) => { e.preventDefault(); SoundFX.unlock(); touchFire = true; btnFire.classList.add("active"); }, { passive: false });
        const offFire = (e) => { e.preventDefault(); touchFire = false; btnFire.classList.remove("active"); };
        btnFire.addEventListener("touchend", offFire, { passive: false }); btnFire.addEventListener("touchcancel", offFire, { passive: false });

        btnAction.addEventListener("touchstart", (e) => { e.preventDefault(); SoundFX.unlock(); btnAction.classList.add("active"); if (ctrl && ctrl.estadoJuego === 2) ctrl.intentarInteraccion(); }, { passive: false });
        const offAct = (e) => { e.preventDefault(); btnAction.classList.remove("active"); };
        btnAction.addEventListener("touchend", offAct, { passive: false }); btnAction.addEventListener("touchcancel", offAct, { passive: false });

        btnMobileMenu.addEventListener("click", () => { if (!ctrl) return; SoundFX.uiClick(); limpiarEntradas(); ctrl.registrarResultadoActual(true); ctrl.estadoJuego = 1; });
        btnMobileFs.addEventListener("click", () => { SoundFX.uiClick(); toggleFullscreen(); });
        if (btnMobileAudio) btnMobileAudio.addEventListener("click", alternarAudio);
        if (btnEnterFullscreen) {
            btnEnterFullscreen.addEventListener("click", () => {
                SoundFX.unlock();
                SoundFX.uiClick();
                entrarPantallaCompletaMovil();
            });
        }
        btnIgnoreRotate.addEventListener("click", () => {
            SoundFX.unlock();
            SoundFX.uiClick();
            rotateOverlay.classList.add("dismissed");
            entrarPantallaCompletaMovil();
        });
    }

    async function iniciar() {
        configurarEventos();
        await cargarTodosLosAssets();
        ctrl = new Controladora();
        ctrl.actualizarMusicaAmbiente();
        loadingOverlay.classList.add("hidden");
        actualizarUIPantallaCompleta();

        let lastTime = performance.now(), acc = 0;
        function loop(now) {
            acc += Math.min(150, now - lastTime);
            lastTime = now;
            while (acc >= TICK_MS) {
                ctrl.actualizarTick(TICK_MS, keys.w || joy.up, keys.s || joy.down, keys.a || joy.left, keys.d || joy.right, keys.space || touchFire);
                acc -= TICK_MS;
            }
            const showTouch = isTouchDevice && ctrl.estadoJuego === 2 && !ctrl.juegoGanado && !ctrl.juegoTerminado && !ctrl.dialogoActivo && !ctrl.enTienda;
            touchControls.classList.toggle("hidden", !showTouch);
            mobileTopBar.classList.toggle("hidden", !isTouchDevice || ctrl.estadoJuego !== 2 || ctrl.juegoGanado || ctrl.juegoTerminado);
            actualizarUIPantallaCompleta();
            actualizarPosicionInputMovil();
            dibujarEscena(ctrl);
            requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
    }

    iniciar();
})();
