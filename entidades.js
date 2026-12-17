"use strict";

// --- UTILIDADES GRAFICAS Y GEOMETRICAS ---
function clampAlpha(a) {
    return a < 0 ? 0 : (a > 255 ? 255 : Math.round(a));
}

function rgba(r, g, b, a255) {
    return `rgba(${r},${g},${b},${(clampAlpha(a255) / 255).toFixed(3)})`;
}

function randInt(min, maxExclusive) {
    return min + Math.floor(Math.random() * Math.max(1, maxExclusive - min));
}

function rectsIntersect(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function fillEllipse(ctx, x, y, w, h, color) {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.5, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
}

function strokeEllipse(ctx, x, y, w, h, color, lw = 1) {
    if (w <= 0 || h <= 0) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.5, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
}

function strokeArc(ctx, x, y, w, h, startDeg, sweepDeg, color, lw = 2) {
    if (w <= 0 || h <= 0) return;
    const rad = Math.PI / 180;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.5, w * 0.5, h * 0.5, 0, startDeg * rad, (startDeg + sweepDeg) * rad);
    ctx.stroke();
}

function drawLine(ctx, x1, y1, x2, y2, color, lw = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
}

function fillRect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function strokeRect(ctx, x, y, w, h, color, lw = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
}

// =========================================================
// JUGADOR (84x96 + 5 escudos + ruptura total + Blaster Normal / Dorado)
// =========================================================
class Jugador {
    constructor(x, y, anchoFrame, altoFrame) {
        this.MAX_ESCUDOS = 5;
        this.RESISTENCIA_POR_ESCUDO = 2;
        this.MAX_CARGAS_ESCUDO = 10;

        this.x = x; this.y = y;
        this.anchoFrame = anchoFrame; this.altoFrame = altoFrame;
        this.ancho = 84; this.alto = 96;
        this.velocidad = 8.8;
        this.idX = 0; this.idY = 0;
        this.retardoAnimacion = 0;
        this.direccion = "S";
        this.moviendo = false;
        this.vidas = 3;

        this.cargasEscudo = 0; this.faseEscudo = 0;
        this.flashEscudo = 0; this.flashRecogerEscudo = 0; this.flashDano = 0;
        this.flashRupturaEscudo = 0;
        this.fragmentosEscudo = [];
        this.faseBlaster = 0; this.recoilBlaster = 0;
        this.flashMuzzle = 0; this.flashDesbloqueoBlaster = 0; this.flashDesbloqueoDorado = 0;
    }

    animarEfectos() {
        this.faseEscudo = (this.faseEscudo + 0.13) % 62.8318;
        this.faseBlaster = (this.faseBlaster + 0.16) % 62.8318;
        if (this.flashEscudo > 0) this.flashEscudo--;
        if (this.flashRecogerEscudo > 0) this.flashRecogerEscudo--;
        if (this.flashDano > 0) this.flashDano--;
        if (this.flashRupturaEscudo > 0) this.flashRupturaEscudo--;
        if (this.recoilBlaster > 0) this.recoilBlaster = Math.max(0, this.recoilBlaster - 2);
        if (this.flashMuzzle > 0) this.flashMuzzle--;
        if (this.flashDesbloqueoBlaster > 0) this.flashDesbloqueoBlaster--;
        if (this.flashDesbloqueoDorado > 0) this.flashDesbloqueoDorado--;

        for (let i = this.fragmentosEscudo.length - 1; i >= 0; i--) {
            const f = this.fragmentosEscudo[i];
            f.x += f.vx;
            f.y += f.vy;
            f.vy += 0.22;
            f.vx *= 0.96;
            if (--f.vida <= 0) this.fragmentosEscudo.splice(i, 1);
        }
    }

    dibujarMiniOrbe(ctx, cx, cy, danado) {
        if (danado) {
            fillEllipse(ctx, cx - 7, cy - 7, 14, 14, "#ff8c00");
            fillEllipse(ctx, cx - 5, cy - 5, 10, 10, "#ffd700");
            fillEllipse(ctx, cx - 2, cy - 3, 4, 4, "#ffffff");
        } else {
            fillEllipse(ctx, cx - 7, cy - 7, 14, 14, "#00bfff");
            fillEllipse(ctx, cx - 5, cy - 5, 10, 10, "#00ffff");
            fillEllipse(ctx, cx - 2, cy - 3, 4, 4, "#ffffff");
        }
    }

    dibujarBlaster(ctx, drawX, drawY) {
        const bob = this.moviendo ? Math.trunc(Math.sin(this.faseBlaster * 2.2) * 2.5) : 0;
        const coreColor = Math.sin(this.faseBlaster * 2.8) > 0 ? "#00ffff" : "#00bfff";
        let mx = 0, my = 0;

        if (this.direccion === "D") {
            const rx = drawX + this.ancho - 15 - this.recoilBlaster, ry = drawY + 46 + bob;
            fillRect(ctx, rx + 2, ry + 10, 7, 9, "#696969"); strokeRect(ctx, rx + 2, ry + 10, 7, 9, "#000", 1);
            fillRect(ctx, rx, ry, 22, 11, "#2f4f4f"); strokeRect(ctx, rx, ry, 22, 11, "#000", 1);
            fillRect(ctx, rx + 2, ry - 2, 16, 3, "#708090"); fillRect(ctx, rx + 6, ry + 3, 10, 5, coreColor);
            fillRect(ctx, rx + 21, ry + 2, 6, 7, "#e0ffff"); strokeRect(ctx, rx + 21, ry + 2, 6, 7, "#008b8b", 1);
            mx = rx + 28; my = ry + 5;
        } else if (this.direccion === "A") {
            const rx = drawX - 7 + this.recoilBlaster, ry = drawY + 46 + bob;
            fillRect(ctx, rx + 13, ry + 10, 7, 9, "#696969"); strokeRect(ctx, rx + 13, ry + 10, 7, 9, "#000", 1);
            fillRect(ctx, rx, ry, 22, 11, "#2f4f4f"); strokeRect(ctx, rx, ry, 22, 11, "#000", 1);
            fillRect(ctx, rx + 4, ry - 2, 16, 3, "#708090"); fillRect(ctx, rx + 6, ry + 3, 10, 5, coreColor);
            fillRect(ctx, rx - 5, ry + 2, 6, 7, "#e0ffff"); strokeRect(ctx, rx - 5, ry + 2, 6, 7, "#008b8b", 1);
            mx = rx - 6; my = ry + 5;
        } else if (this.direccion === "S") {
            const rx = drawX + this.ancho - 21, ry = drawY + 48 - this.recoilBlaster + bob;
            fillRect(ctx, rx + 10, ry + 3, 3, 12, "#708090");
            fillRect(ctx, rx, ry, 11, 21, "#2f4f4f"); strokeRect(ctx, rx, ry, 11, 21, "#000", 1);
            fillRect(ctx, rx + 3, ry + 5, 5, 10, coreColor);
            fillRect(ctx, rx + 1, ry + 20, 9, 6, "#e0ffff"); strokeRect(ctx, rx + 1, ry + 20, 9, 6, "#008b8b", 1);
            mx = rx + 5; my = ry + 27;
        } else {
            const rx = drawX + this.ancho - 21, ry = drawY + 22 + this.recoilBlaster + bob;
            fillRect(ctx, rx + 10, ry + 6, 3, 12, "#708090");
            fillRect(ctx, rx, ry, 11, 21, "#2f4f4f"); strokeRect(ctx, rx, ry, 11, 21, "#000", 1);
            fillRect(ctx, rx + 3, ry + 6, 5, 10, coreColor);
            fillRect(ctx, rx + 1, ry - 5, 9, 6, "#e0ffff"); strokeRect(ctx, rx + 1, ry - 5, 9, 6, "#008b8b", 1);
            mx = rx + 5; my = ry - 6;
        }

        if (this.flashMuzzle > 0) {
            const r = 6 + this.flashMuzzle * 2;
            fillRect(ctx, mx - r, my - 2, r * 2, 5, "#00ffff");
            fillRect(ctx, mx - 2, my - r, 5, r * 2, "#00ffff");
            fillEllipse(ctx, mx - 5, my - 5, 10, 10, "#ffffff");
        }
    }

    dibujarBlasterDorado(ctx, drawX, drawY) {
        const bob = this.moviendo ? Math.trunc(Math.sin(this.faseBlaster * 2.4) * 2.5) : 0;
        const pulso = Math.sin(this.faseBlaster * 3.4) > 0;
        const coreCol = pulso ? "#ff2233" : "#ff6644";
        let m1x = 0, m1y = 0, m2x = 0, m2y = 0;

        if (this.direccion === "D") {
            const rx = drawX + this.ancho - 16 - this.recoilBlaster, ry = drawY + 41 + bob;
            fillRect(ctx, rx + 2, ry + 18, 9, 10, "#8b5a00"); strokeRect(ctx, rx + 2, ry + 18, 9, 10, "#3b2200", 1);
            fillRect(ctx, rx, ry, 28, 9, "#ffd700"); strokeRect(ctx, rx, ry, 28, 9, "#5c3a00", 1);
            fillRect(ctx, rx, ry + 12, 28, 9, "#ffd700"); strokeRect(ctx, rx, ry + 12, 28, 9, "#5c3a00", 1);
            fillRect(ctx, rx + 2, ry + 1, 20, 3, "#fff4a3");
            fillRect(ctx, rx + 2, ry + 13, 20, 3, "#fff4a3");
            fillRect(ctx, rx + 4, ry + 8, 18, 5, "#8b0000");
            fillRect(ctx, rx + 7, ry + 9, 12, 3, coreCol);
            fillRect(ctx, rx + 27, ry + 1, 6, 7, "#ff3344"); strokeRect(ctx, rx + 27, ry + 1, 6, 7, "#fff0cc", 1);
            fillRect(ctx, rx + 27, ry + 13, 6, 7, "#ff3344"); strokeRect(ctx, rx + 27, ry + 13, 6, 7, "#fff0cc", 1);
            m1x = rx + 34; m1y = ry + 4;
            m2x = rx + 34; m2y = ry + 16;
        } else if (this.direccion === "A") {
            const rx = drawX - 16 + this.recoilBlaster, ry = drawY + 41 + bob;
            fillRect(ctx, rx + 17, ry + 18, 9, 10, "#8b5a00"); strokeRect(ctx, rx + 17, ry + 18, 9, 10, "#3b2200", 1);
            fillRect(ctx, rx, ry, 28, 9, "#ffd700"); strokeRect(ctx, rx, ry, 28, 9, "#5c3a00", 1);
            fillRect(ctx, rx, ry + 12, 28, 9, "#ffd700"); strokeRect(ctx, rx, ry + 12, 28, 9, "#5c3a00", 1);
            fillRect(ctx, rx + 6, ry + 1, 20, 3, "#fff4a3");
            fillRect(ctx, rx + 6, ry + 13, 20, 3, "#fff4a3");
            fillRect(ctx, rx + 6, ry + 8, 18, 5, "#8b0000");
            fillRect(ctx, rx + 9, ry + 9, 12, 3, coreCol);
            fillRect(ctx, rx - 5, ry + 1, 6, 7, "#ff3344"); strokeRect(ctx, rx - 5, ry + 1, 6, 7, "#fff0cc", 1);
            fillRect(ctx, rx - 5, ry + 13, 6, 7, "#ff3344"); strokeRect(ctx, rx - 5, ry + 13, 6, 7, "#fff0cc", 1);
            m1x = rx - 6; m1y = ry + 4;
            m2x = rx - 6; m2y = ry + 16;
        } else if (this.direccion === "S") {
            const rx = drawX + this.ancho - 25, ry = drawY + 48 - this.recoilBlaster + bob;
            fillRect(ctx, rx, ry, 9, 25, "#ffd700"); strokeRect(ctx, rx, ry, 9, 25, "#5c3a00", 1);
            fillRect(ctx, rx + 12, ry, 9, 25, "#ffd700"); strokeRect(ctx, rx + 12, ry, 9, 25, "#5c3a00", 1);
            fillRect(ctx, rx + 2, ry + 2, 3, 18, "#fff4a3");
            fillRect(ctx, rx + 14, ry + 2, 3, 18, "#fff4a3");
            fillRect(ctx, rx + 8, ry + 4, 5, 16, "#8b0000");
            fillRect(ctx, rx + 9, ry + 6, 3, 12, coreCol);
            fillRect(ctx, rx + 1, ry + 24, 7, 6, "#ff3344"); strokeRect(ctx, rx + 1, ry + 24, 7, 6, "#fff0cc", 1);
            fillRect(ctx, rx + 13, ry + 24, 7, 6, "#ff3344"); strokeRect(ctx, rx + 13, ry + 24, 7, 6, "#fff0cc", 1);
            m1x = rx + 4; m1y = ry + 31;
            m2x = rx + 16; m2y = ry + 31;
        } else {
            const rx = drawX + this.ancho - 25, ry = drawY + 18 + this.recoilBlaster + bob;
            fillRect(ctx, rx, ry, 9, 25, "#ffd700"); strokeRect(ctx, rx, ry, 9, 25, "#5c3a00", 1);
            fillRect(ctx, rx + 12, ry, 9, 25, "#ffd700"); strokeRect(ctx, rx + 12, ry, 9, 25, "#5c3a00", 1);
            fillRect(ctx, rx + 2, ry + 4, 3, 18, "#fff4a3");
            fillRect(ctx, rx + 14, ry + 4, 3, 18, "#fff4a3");
            fillRect(ctx, rx + 8, ry + 4, 5, 16, "#8b0000");
            fillRect(ctx, rx + 9, ry + 6, 3, 12, coreCol);
            fillRect(ctx, rx + 1, ry - 5, 7, 6, "#ff3344"); strokeRect(ctx, rx + 1, ry - 5, 7, 6, "#fff0cc", 1);
            fillRect(ctx, rx + 13, ry - 5, 7, 6, "#ff3344"); strokeRect(ctx, rx + 13, ry - 5, 7, 6, "#fff0cc", 1);
            m1x = rx + 4; m1y = ry - 6;
            m2x = rx + 16; m2y = ry - 6;
        }

        if (this.flashMuzzle > 0) {
            const r = 6 + this.flashMuzzle * 2;
            for (const [mx, my] of [[m1x, m1y], [m2x, m2y]]) {
                fillEllipse(ctx, mx - r, my - r, r * 2, r * 2, rgba(255, 50, 40, 140));
                fillRect(ctx, mx - r, my - 2, r * 2, 4, "#ff3344");
                fillRect(ctx, mx - 2, my - r, 4, r * 2, "#ffd700");
                fillEllipse(ctx, mx - 4, my - 4, 8, 8, "#ffffff");
            }
        }
    }

    dibujar(ctx, bmp, mostrarBlaster = false, esDorado = false) {
        const jitterX = (this.flashDano > 0 || this.flashRupturaEscudo > 16) ? ((this.flashDano + this.flashRupturaEscudo) % 2 === 0 ? 5 : -5) : 0;
        const drawX = Math.trunc(this.x) + jitterX, drawY = Math.trunc(this.y);
        const cx = drawX + this.ancho / 2, cy = drawY + this.alto / 2 + 2;
        const pulso = Math.trunc(Math.sin(this.faseEscudo * 1.4) * 3);
        const radioW = 54 + pulso, radioH = 58 + pulso;
        const escudosActivos = this.getEscudos();
        const ultimoDanado = this.cargasEscudo % this.RESISTENCIA_POR_ESCUDO === 1;

        if (escudosActivos > 0) {
            fillEllipse(ctx, cx - radioW, cy - radioH, radioW * 2, radioH * 2, rgba(0, 220, 255, 62));
            for (let i = 0; i < escudosActivos; i++) {
                const ang = this.faseEscudo + i * ((Math.PI * 2) / escudosActivos);
                if (Math.sin(ang) < 0) {
                    this.dibujarMiniOrbe(ctx, cx + Math.trunc(Math.cos(ang) * (radioW + 6)), cy + Math.trunc(Math.sin(ang) * 22), ultimoDanado && i === escudosActivos - 1);
                }
            }
        }

        if (mostrarBlaster && this.direccion === "W") {
            if (esDorado) this.dibujarBlasterDorado(ctx, drawX, drawY);
            else this.dibujarBlaster(ctx, drawX, drawY);
        }

        ctx.drawImage(bmp, this.idX * this.anchoFrame, this.idY * this.altoFrame, this.anchoFrame, this.altoFrame, drawX, drawY, this.ancho, this.alto);

        if (mostrarBlaster && this.direccion !== "W") {
            if (esDorado) this.dibujarBlasterDorado(ctx, drawX, drawY);
            else this.dibujarBlaster(ctx, drawX, drawY);
        }

        if (this.flashDesbloqueoBlaster > 0) {
            const p = 32 - this.flashDesbloqueoBlaster, rw = 34 + p * 2, rh = 38 + p * 2;
            strokeEllipse(ctx, cx - rw, cy - rh, rw * 2, rh * 2, "#ffd700", 2.5);
            strokeEllipse(ctx, cx - rw + 4, cy - rh + 4, (rw - 4) * 2, (rh - 4) * 2, "#00ffff", 3);
            for (let k = 0; k < 6; k++) {
                const ang = this.faseBlaster * 2 + k * 1.0472;
                fillRect(ctx, cx + Math.trunc(Math.cos(ang) * (rw - 6)) - 2, cy + Math.trunc(Math.sin(ang) * (rh - 6)) - 2, 5, 5, k % 2 === 0 ? "#ffd700" : "#00ffff");
            }
        }

        if (this.flashDesbloqueoDorado > 0) {
            const p = 40 - this.flashDesbloqueoDorado, rw = 36 + p * 3, rh = 40 + p * 3;
            if (this.flashDesbloqueoDorado > 28) {
                fillEllipse(ctx, cx - 58, cy - 62, 116, 124, rgba(255, 215, 60, 120));
            }
            strokeEllipse(ctx, cx - rw, cy - rh, rw * 2, rh * 2, "#ffd700", 4);
            strokeEllipse(ctx, cx - rw + 6, cy - rh + 6, (rw - 6) * 2, (rh - 6) * 2, "#ff2233", 3);
            for (let k = 0; k < 10; k++) {
                const ang = this.faseBlaster * 2.5 + k * 0.6283;
                fillRect(ctx, cx + Math.trunc(Math.cos(ang) * (rw - 8)) - 3, cy + Math.trunc(Math.sin(ang) * (rh - 8)) - 3, 6, 6, k % 2 === 0 ? "#ffd700" : "#ff3344");
            }
        }

        if (this.flashDano > 0) {
            if (Math.floor(this.flashDano / 2) % 2 === 0) fillEllipse(ctx, cx - 44, cy - 48, 88, 96, rgba(255, 45, 30, 135));
            const exp = (18 - this.flashDano) * 2;
            strokeEllipse(ctx, cx - 36 - exp, cy - 40 - exp, (36 + exp) * 2, (40 + exp) * 2, "#ff4500", 2.5);
            if (this.flashDano > 10) strokeEllipse(ctx, cx - 26 - exp, cy - 30 - exp, (26 + exp) * 2, (30 + exp) * 2, "#ffff00", 2);
        }

        if (escudosActivos > 0) {
            const angBase = this.faseEscudo * 57.2958, bx = cx - radioW, by = cy - radioH, bw = radioW * 2, bh = radioH * 2;
            strokeArc(ctx, bx, by, bw, bh, angBase, 75, "#00ffff", 3);
            strokeArc(ctx, bx, by, bw, bh, angBase + 120, 75, "#00ffff", 3);
            strokeArc(ctx, bx, by, bw, bh, angBase + 240, 75, "#00ffff", 3);
            strokeEllipse(ctx, bx + 2, by + 2, bw - 4, bh - 4, ultimoDanado ? "#ffd700" : "#e0ffff", 1.5);
            for (let i = 0; i < escudosActivos; i++) {
                const ang = this.faseEscudo + i * ((Math.PI * 2) / escudosActivos);
                if (Math.sin(ang) >= 0) {
                    this.dibujarMiniOrbe(ctx, cx + Math.trunc(Math.cos(ang) * (radioW + 6)), cy + Math.trunc(Math.sin(ang) * 22), ultimoDanado && i === escudosActivos - 1);
                }
            }
        }

        if (this.flashRecogerEscudo > 0) {
            const exp = (18 - this.flashRecogerEscudo) * 2, rw = 46 + exp, rh = 50 + exp;
            strokeEllipse(ctx, cx - rw, cy - rh, rw * 2, rh * 2, "#ffffff", 2);
            strokeEllipse(ctx, cx - rw + 3, cy - rh + 3, (rw - 3) * 2, (rh - 3) * 2, "#00ffff", 3);
        }

        if (this.flashEscudo > 0) {
            const p = 22 - this.flashEscudo, rw = 48 + p * 3, rh = 52 + p * 3;
            if (this.flashEscudo > 14) fillEllipse(ctx, cx - radioW, cy - radioH, radioW * 2, radioH * 2, rgba(190, 252, 255, 145));
            strokeEllipse(ctx, cx - rw, cy - rh, rw * 2, rh * 2, "#00ffff", 3);
            strokeEllipse(ctx, cx - rw + 4, cy - rh + 4, (rw - 4) * 2, (rh - 4) * 2, "#ffffff", 2);
        }

        // Efecto dramatico de ruptura total de escudos (golpe de Robot-C0)
        if (this.flashRupturaEscudo > 0) {
            const p = (28 - this.flashRupturaEscudo) / 28;
            const rw = 50 + p * 86, rh = 54 + p * 90;
            if (this.flashRupturaEscudo > 20) {
                fillEllipse(ctx, cx - 58, cy - 62, 116, 124, rgba(180, 252, 255, ((this.flashRupturaEscudo - 20) / 8) * 195));
            }
            strokeEllipse(ctx, cx - rw, cy - rh, rw * 2, rh * 2, rgba(0, 245, 255, (1 - p) * 255), 5 * (1 - p * 0.5));
            strokeEllipse(ctx, cx - rw * 0.72, cy - rh * 0.72, rw * 1.44, rh * 1.44, rgba(255, 55, 65, (1 - p) * 240), 3);
            if (this.flashRupturaEscudo > 6) {
                ctx.font = "bold 16px Consolas, monospace";
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                const ty = drawY - 26 - Math.trunc(p * 26);
                ctx.fillStyle = "rgba(0,0,0,0.85)";
                ctx.fillText("¡ESCUDOS ROTOS!", cx + 2, ty + 2);
                ctx.fillStyle = this.flashRupturaEscudo % 4 < 2 ? "#00ffff" : "#ff4455";
                ctx.fillText("¡ESCUDOS ROTOS!", cx, ty);
            }
        }

        for (const f of this.fragmentosEscudo) {
            const a = (f.vida / f.vidaMax) * 255;
            const col = f.tipo === 0 ? rgba(0, 245, 255, a) : (f.tipo === 1 ? rgba(255, 255, 255, a) : rgba(255, 210, 60, a));
            fillRect(ctx, f.x - f.tam / 2, f.y - f.tam / 2, f.tam, f.tam, col);
        }
    }

    moverContinuo(up, down, left, right, w, h, limSupY) {
        let vx = (right ? 1 : 0) - (left ? 1 : 0);
        let vy = (down ? 1 : 0) - (up ? 1 : 0);
        if (vx === 0 && vy === 0) { this.detener(); return; }
        this.moviendo = true;
        if (vx !== 0 && vy !== 0) { vx *= 0.7071; vy *= 0.7071; }
        this.x = Math.max(0, Math.min(w - this.ancho, this.x + vx * this.velocidad));
        this.y = Math.max(limSupY, Math.min(h - this.alto, this.y + vy * this.velocidad));
        if (Math.abs(vx) >= Math.abs(vy)) { this.idY = vx < 0 ? 2 : 3; this.direccion = vx < 0 ? "A" : "D"; }
        else { this.idY = vy < 0 ? 1 : 0; this.direccion = vy < 0 ? "W" : "S"; }
        if (++this.retardoAnimacion >= 3) { this.retardoAnimacion = 0; this.idX = (this.idX + 1) % 4; }
    }

    aplicarEmpuje(dx, dy, w, h, limSupY) {
        this.x = Math.max(0, Math.min(w - this.ancho, this.x + dx));
        this.y = Math.max(limSupY, Math.min(h - this.alto, this.y + dy));
    }

    activarFlashDano() { this.flashDano = 18; }
    activarDisparoBlaster() { this.recoilBlaster = 6; this.flashMuzzle = 4; }
    desbloquearBlaster() { this.flashDesbloqueoBlaster = 32; }
    desbloquearBlasterDorado() { this.flashDesbloqueoDorado = 40; }

    getBlasterMuzzleX() { return this.direccion === "D" ? Math.trunc(this.x) + this.ancho + 13 : (this.direccion === "A" ? Math.trunc(this.x) - 13 : Math.trunc(this.x) + this.ancho - 16); }
    getBlasterMuzzleY() { return this.direccion === "W" ? Math.trunc(this.y) + 16 : (this.direccion === "S" ? Math.trunc(this.y) + 75 : Math.trunc(this.y) + 51); }

    getBlasterMuzzlesDobles() {
        const px = Math.trunc(this.x), py = Math.trunc(this.y);
        if (this.direccion === "D") return [{ x: px + this.ancho + 16, y: py + 44 }, { x: px + this.ancho + 16, y: py + 58 }];
        if (this.direccion === "A") return [{ x: px - 18, y: py + 44 }, { x: px - 18, y: py + 58 }];
        if (this.direccion === "S") return [{ x: px + this.ancho - 21, y: py + 79 }, { x: px + this.ancho - 9, y: py + 79 }];
        return [{ x: px + this.ancho - 21, y: py + 12 }, { x: px + this.ancho - 9, y: py + 12 }];
    }

    detener() { this.moviendo = false; this.idX = 0; this.retardoAnimacion = 0; }

    recibirImpacto(danoEscudo = 1) {
        if (this.cargasEscudo > 0) {
            this.cargasEscudo = Math.max(0, this.cargasEscudo - danoEscudo);
            this.flashEscudo = 22;
            SoundFX.shieldBlock();
            return true;
        }
        if (this.vidas > 0) this.vidas--;
        SoundFX.hit();
        return false;
    }

    // Golpe rompe-escudos de Robot-C0: quita TODOS los escudos de un solo golpe con estallido
    destruirTodosLosEscudos() {
        if (this.cargasEscudo > 0) {
            this.cargasEscudo = 0;
            this.flashRupturaEscudo = 28;
            const cx = this.x + this.ancho / 2, cy = this.y + this.alto / 2;
            for (let i = 0; i < 24; i++) {
                const ang = Math.random() * Math.PI * 2;
                const vel = 3.0 + Math.random() * 6.8;
                const vida = randInt(16, 30);
                this.fragmentosEscudo.push({
                    x: cx + Math.cos(ang) * 28,
                    y: cy + Math.sin(ang) * 32,
                    vx: Math.cos(ang) * vel,
                    vy: Math.sin(ang) * vel - 2.0,
                    tam: randInt(4, 9),
                    tipo: i % 3,
                    vida,
                    vidaMax: vida
                });
            }
            SoundFX.shieldShatter();
            return true;
        }
        if (this.vidas > 0) this.vidas--;
        this.flashDano = 22;
        SoundFX.hit();
        return false;
    }

    agregarEscudo() {
        if (this.cargasEscudo >= this.MAX_CARGAS_ESCUDO) return false;
        this.cargasEscudo = Math.min(this.MAX_CARGAS_ESCUDO, this.cargasEscudo + this.RESISTENCIA_POR_ESCUDO);
        this.flashRecogerEscudo = 18;
        SoundFX.shieldPickup();
        return true;
    }

    resetEscudos() {
        this.cargasEscudo = 0; this.flashEscudo = 0; this.flashRecogerEscudo = 0;
        this.flashDano = 0; this.flashRupturaEscudo = 0; this.fragmentosEscudo = [];
        this.flashDesbloqueoBlaster = 0; this.flashDesbloqueoDorado = 0;
        this.recoilBlaster = 0; this.flashMuzzle = 0;
    }
    getEscudos() { return Math.ceil(this.cargasEscudo / this.RESISTENCIA_POR_ESCUDO); }
    getRectangle() { return { x: Math.trunc(this.x) + 18, y: Math.trunc(this.y) + 22, w: this.ancho - 36, h: this.alto - 26 }; }
}

// =========================================================
// ENTIDADES DEL MUNDO
// =========================================================
class Portal {
    constructor(x, y, w, h, mapaDestino, xDestino, yDestino) {
        this.x = x; this.y = y; this.ancho = w; this.alto = h;
        this.mapaDestino = mapaDestino; this.xDestino = xDestino; this.yDestino = yDestino;
        this.idX = 0; this.retardo = 0;
    }
    animar() { if (++this.retardo >= 5) { this.retardo = 0; this.idX = (this.idX + 1) % 4; } }
    dibujar(ctx, bmp) { const fw = bmp.width / 4; ctx.drawImage(bmp, this.idX * fw, 0, fw, bmp.height, this.x, this.y, this.ancho, this.alto); }
    getRectangle() { return { x: this.x + 24, y: this.y + 30, w: this.ancho - 48, h: this.alto - 56 }; }
}

class Consejero {
    constructor(x, y, bmpW, bmpH) {
        this.x = x; this.y = y; this.ancho = 82; this.alto = 98;
        this.fw = bmpW / 3; this.fh = bmpH / 2;
        this.idX = 0; this.idY = 0; this.retardo = 0;
    }
    animar() { if (++this.retardo >= 10) { this.retardo = 0; if (++this.idX > 2) { this.idX = 0; this.idY = (this.idY + 1) % 2; } } }
    dibujar(ctx, bmp) { ctx.drawImage(bmp, this.idX * this.fw, this.idY * this.fh, this.fw, this.fh, this.x, this.y, this.ancho, this.alto); }
    getRectangle() { return { x: this.x + 8, y: this.y + 10, w: this.ancho - 16, h: this.alto - 12 }; }
}

// ERIKA (direcciones corregidas: 0=Der, 1=Izq, 2=Arriba, 3=Abajo)
class Erika {
    constructor(x, y, bmpW, bmpH) {
        this.x = x; this.y = y; this.ancho = 78; this.alto = 96;
        this.fw = bmpW / 4; this.fh = bmpH / 4;
        this.idX = 0; this.idY = 3;
        this.retardo = 0;
        this.vx = 0; this.vy = 0; this.timerDir = 30;
    }
    moverAleatorio(w, h) {
        if (--this.timerDir <= 0) {
            this.timerDir = randInt(40, 100);
            const r = randInt(0, 6);
            if (r === 0) { this.vx = 1.6; this.vy = 0; this.idY = 0; }
            else if (r === 1) { this.vx = -1.6; this.vy = 0; this.idY = 1; }
            else if (r === 2) { this.vx = 0; this.vy = 1.6; this.idY = 3; }
            else if (r === 3) { this.vx = 0; this.vy = -1.6; this.idY = 2; }
            else { this.vx = 0; this.vy = 0; this.idX = 0; }
        }
        this.x += this.vx; this.y += this.vy;
        if (this.x < 175) { this.x = 175; this.vx = Math.abs(this.vx); this.idY = 0; }
        if (this.x + this.ancho > w - 260) { this.x = w - 260 - this.ancho; this.vx = -Math.abs(this.vx); this.idY = 1; }
        if (this.y < 220) { this.y = 220; this.vy = Math.abs(this.vy); this.idY = 3; }
        if (this.y + this.alto > h - 70) { this.y = h - 70 - this.alto; this.vy = -Math.abs(this.vy); this.idY = 2; }
    }
    detenerParaDialogo() { this.vx = 0; this.vy = 0; this.idX = 0; this.idY = 3; }
    animar() { if (this.vx === 0 && this.vy === 0) { this.idX = 0; return; } if (++this.retardo >= 6) { this.retardo = 0; this.idX = (this.idX + 1) % 4; } }
    dibujar(ctx, bmp) { ctx.drawImage(bmp, this.idX * this.fw, this.idY * this.fh, this.fw, this.fh, Math.trunc(this.x), Math.trunc(this.y), this.ancho, this.alto); }
    getRectangle() { return { x: Math.trunc(this.x) + 8, y: Math.trunc(this.y) + 10, w: this.ancho - 16, h: this.alto - 12 }; }
}

class Moneda {
    constructor(x, y, bmpW, bmpH) {
        this.x = x; this.y = y; this.ancho = 48; this.alto = 48;
        this.fw = bmpW / 4; this.fh = bmpH;
        this.idX = randInt(0, 4); this.retardo = 0; this.fase = Math.random() * 6;
    }
    animar() { this.fase += 0.14; if (++this.retardo >= 5) { this.retardo = 0; this.idX = (this.idX + 1) % 4; } }
    dibujar(ctx, bmp) {
        const bob = Math.trunc(Math.sin(this.fase) * 4);
        fillEllipse(ctx, this.x + 8, this.y + this.alto - 4, this.ancho - 16, 7, "rgba(0,0,0,0.45)");
        ctx.drawImage(bmp, this.idX * this.fw, 0, this.fw, this.fh, this.x, this.y + bob, this.ancho, this.alto);
    }
    getRectangle() { return { x: this.x, y: this.y, w: this.ancho, h: this.alto }; }
}

class Arbol {
    constructor(startX, targetY, bmpW, bmpH) {
        this.baseX = startX; this.x = startX; this.y = -92; this.destinoY = targetY;
        this.velocidadCaida = 2.1 + randInt(0, 9) * 0.1;
        this.faseViento = randInt(0, 60) * 0.1;
        this.aterrizado = false; this.tiempoEnSueloMs = 6000;
        this.fw = bmpW / 4; this.fh = bmpH;
        this.ancho = 80; this.alto = 92; this.idX = 0; this.retardo = 0;
    }
    actualizar(deltaMs) {
        if (++this.retardo >= 6) { this.retardo = 0; this.idX = (this.idX + 1) % 4; }
        if (!this.aterrizado) {
            this.faseViento += 0.08; this.y += this.velocidadCaida;
            this.x = this.baseX + Math.sin(this.faseViento) * 14;
            if (this.y >= this.destinoY) { this.y = this.destinoY; this.aterrizado = true; }
        } else this.tiempoEnSueloMs -= deltaMs;
    }
    expirado() { return this.aterrizado && this.tiempoEnSueloMs <= 0; }
    dibujar(ctx, bmp) {
        if (this.aterrizado && this.tiempoEnSueloMs < 1600 && Math.floor(this.tiempoEnSueloMs / 90) % 2 === 0) return;
        if (!this.aterrizado) {
            const p = Math.max(0, Math.min(1, (this.y + 92) / (this.destinoY + 92)));
            const sw = 18 + Math.trunc(p * 34), sh = 6 + Math.trunc(p * 8);
            const cx = Math.trunc(this.x) + this.ancho / 2, sy = Math.trunc(this.destinoY) + this.alto - 10;
            fillEllipse(ctx, cx - sw / 2, sy - sh / 2, sw, sh, "rgba(0,0,0,0.75)");
            strokeEllipse(ctx, cx - sw / 2 - 2, sy - sh / 2 - 1, sw + 4, sh + 2, "#32cd32", 1.5);
        }
        ctx.drawImage(bmp, this.idX * this.fw, 0, this.fw, this.fh, Math.trunc(this.x), Math.trunc(this.y), this.ancho, this.alto);
    }
    getRectangle() { return { x: Math.trunc(this.x) + 10, y: Math.trunc(this.y) + 12, w: this.ancho - 20, h: this.alto - 16 }; }
}

class ArbolPlantado {
    constructor(cx, piesY, bmpW, bmpH) {
        this.ancho = 148; this.alto = 188;
        this.x = Math.trunc(cx - this.ancho / 2); this.y = Math.trunc(piesY - this.alto);
        this.fw = bmpW / 3; this.fh = bmpH; this.idX = 0; this.retardo = 0;
    }
    animar() { if (this.idX < 2 && ++this.retardo >= 14) { this.retardo = 0; this.idX++; } }
    dibujar(ctx, bmp) {
        fillEllipse(ctx, this.x + 26, this.y + this.alto - 20, this.ancho - 52, 22, "rgba(0,0,0,0.34)");
        ctx.drawImage(bmp, this.idX * this.fw, 0, this.fw, this.fh, this.x, this.y, this.ancho, this.alto);
    }
}

class Arma {
    constructor(tipo) {
        this.tipo = tipo; this.ancho = 48; this.alto = 86;
        this.x = 0; this.y = 0; this.recoil = 0; this.fase = 0;
    }
    actualizarPosicion(jx, jy, jw, jh, dir, moviendo) {
        this.fase += 0.2;
        const bob = moviendo ? Math.trunc(Math.sin(this.fase) * 2.5) : 0;
        if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - 2);
        this.x = jx + jw - 22; this.y = jy - 8 + bob + this.recoil;
    }
    activarRetroceso() { this.recoil = 9; }
    getMuzzleX() { return Math.trunc(this.x + this.ancho * 0.5); }
    getMuzzleY() { return Math.trunc(this.y - 6); }
    dibujar(ctx, bmp) { ctx.drawImage(bmp, Math.trunc(this.x), Math.trunc(this.y), this.ancho, this.alto); }
}

class Bala {
    constructor(cx, cy, w, h, arg5, arg6, arg7 = 0, arg8 = false, arg9 = false) {
        this.ancho = w; this.alto = h;
        this.x = cx - w / 2; this.y = cy - h / 2;
        this.frame = 0; this.retardo = 0;
        if (typeof arg5 === "string") {
            this.tipo = arg6;
            this.enemiga = false;
            this.esDorada = Boolean(arg7);
            const vel = this.esDorada ? 15.2 : 13.2;
            this.vx = arg5 === "A" ? -vel : (arg5 === "D" ? vel : 0);
            this.vy = arg5 === "W" ? -vel : (arg5 === "S" ? vel : 0);
        } else {
            this.vx = arg5; this.vy = arg6; this.tipo = arg7; this.enemiga = arg8; this.esDorada = Boolean(arg9);
        }
    }
    mover() { this.x += this.vx; this.y += this.vy; if (++this.retardo >= 2) { this.retardo = 0; this.frame = (this.frame + 1) % 4; } }
    dibujar(ctx, bmp) {
        if (!bmp) return;
        if (!this.enemiga && this.esDorada) {
            const cx = Math.trunc(this.x + this.ancho / 2), cy = Math.trunc(this.y + this.alto / 2);
            fillEllipse(ctx, cx - 19, cy - 19, 38, 38, rgba(255, 40, 40, 95));
            strokeEllipse(ctx, cx - 15, cy - 15, 30, 30, "#ffd700", 1.5);
        }
        if (this.tipo >= 1 && this.tipo <= 3) {
            const fw = bmp.width / 4;
            ctx.drawImage(bmp, this.frame * fw, 0, fw, bmp.height, Math.trunc(this.x), Math.trunc(this.y), this.ancho, this.alto);
        } else ctx.drawImage(bmp, Math.trunc(this.x), Math.trunc(this.y), this.ancho, this.alto);
    }
    getRectangle() { return { x: Math.trunc(this.x) + 3, y: Math.trunc(this.y) + 3, w: this.ancho - 6, h: this.alto - 6 }; }
}

// =========================================================
// BRAZO BOT DE ROBOT-C0 (ARRIBA, IZQUIERDA O DERECHA)
// =========================================================
class BrazoC0Cielo {
    constructor(startX, startY, lado = "arriba") {
        this.lado = lado; // "arriba" | "izquierda" | "derecha"
        this.targetX = Math.max(70, Math.min(945, startX));
        this.targetY = Math.max(180, Math.min(542, startY));
        this.armY = -90;
        this.armX = lado === "izquierda" ? -110 : (lado === "derecha" ? 1190 : this.targetX);
        this.estado = 0; // 0: persiguiendo, 1: fijando, 2: golpe, 3: impacto, 4: retrayendo
        this.tiempoEstadoMs = 0;
        this.duracionPersecucionMs = lado === "arriba" ? 1650 : 1250;
        this.duracionBloqueoMs = lado === "arriba" ? 500 : 480;
        this.duracionGolpeMs = lado === "arriba" ? 180 : 210;
        this.duracionSueloMs = 580;
        this.duracionRetraccionMs = 500;
        this.fase = 0;
        this.particulas = [];
        SoundFX.armC0Appear();
    }

    agregarChispas(cx, cy, cant) {
        for (let i = 0; i < cant; i++) {
            const ang = Math.random() * Math.PI * 2;
            const vel = 2.8 + Math.random() * 8.2;
            const vida = randInt(340, 720);
            this.particulas.push({
                x: cx + randInt(-18, 19),
                y: cy + randInt(-10, 11),
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - 2.2,
                tam: randInt(3, 8),
                colorTipo: i % 3,
                vidaMs: vida,
                vidaMaxMs: vida
            });
        }
    }

    actualizar(deltaMs, jugCX, jugCY, w, h) {
        this.tiempoEstadoMs += deltaMs;
        this.fase += 0.2;
        let ev = 0;

        if (this.lado === "arriba") {
            if (this.estado === 0) {
                const objX = Math.max(70, Math.min(w - 135, jugCX));
                const objY = Math.max(185, Math.min(h - 55, jugCY));
                const vx = objX - this.targetX, vy = objY - this.targetY;
                const dist = Math.hypot(vx, vy);
                const velChase = 4.6;
                if (dist > velChase) {
                    this.targetX += (vx / dist) * velChase;
                    this.targetY += (vy / dist) * velChase;
                } else {
                    this.targetX = objX;
                    this.targetY = objY;
                }
                const p = Math.min(1, this.tiempoEstadoMs / 360);
                this.armY = -90 + p * 176 + Math.sin(this.fase) * 4;

                if (this.tiempoEstadoMs >= this.duracionPersecucionMs) {
                    this.estado = 1;
                    this.tiempoEstadoMs = 0;
                    SoundFX.armC0Lock();
                }
            } else if (this.estado === 1) {
                const p = Math.min(1, this.tiempoEstadoMs / this.duracionBloqueoMs);
                this.armY = 86 - p * 46;
                if (this.tiempoEstadoMs >= this.duracionBloqueoMs) {
                    this.estado = 2;
                    this.tiempoEstadoMs = 0;
                }
            } else if (this.estado === 2) {
                const p = Math.min(1, this.tiempoEstadoMs / this.duracionGolpeMs);
                this.armY = 40 + (this.targetY - 26 - 40) * (p * p);
                if (this.tiempoEstadoMs >= this.duracionGolpeMs) {
                    this.armY = this.targetY - 26;
                    this.estado = 3;
                    this.tiempoEstadoMs = 0;
                    this.agregarChispas(this.targetX, this.targetY, 34);
                    SoundFX.armC0Slam();
                    ev = 2;
                }
            } else if (this.estado === 3) {
                this.armY = this.targetY - 26 + (this.tiempoEstadoMs < 140 ? (Math.floor(this.tiempoEstadoMs / 25) % 2 === 0 ? 3 : -3) : 0);
                if (this.tiempoEstadoMs >= this.duracionSueloMs) {
                    this.estado = 4;
                    this.tiempoEstadoMs = 0;
                    SoundFX.armC0Retract();
                }
            } else if (this.estado === 4) {
                const p = Math.min(1, this.tiempoEstadoMs / this.duracionRetraccionMs);
                this.armY = (this.targetY - 26) + (-125 - (this.targetY - 26)) * (p * p);
            }
        } else {
            // ATAQUE LATERAL DESDE IZQUIERDA O DERECHA
            const esIzq = this.lado === "izquierda";
            const xBorde = esIzq ? 56 : w - 56;
            const xCarga = esIzq ? 16 : w - 16;
            const xFuera = esIzq ? -135 : w + 135;

            if (this.estado === 0) {
                const objY = Math.max(175, Math.min(h - 58, jugCY));
                const dy = objY - this.targetY;
                const velY = 4.4;
                if (Math.abs(dy) > velY) this.targetY += dy > 0 ? velY : -velY;
                else this.targetY = objY;

                this.targetX = esIzq
                    ? Math.max(460, Math.min(w - 115, jugCX + 135))
                    : Math.min(w - 460, Math.max(115, jugCX - 135));

                const p = Math.min(1, this.tiempoEstadoMs / 340);
                const xIni = esIzq ? -110 : w + 110;
                this.armX = xIni + (xBorde - xIni) * p + Math.sin(this.fase) * (esIzq ? 4 : -4);

                if (this.tiempoEstadoMs >= this.duracionPersecucionMs) {
                    this.estado = 1;
                    this.tiempoEstadoMs = 0;
                    SoundFX.armC0Lock();
                }
            } else if (this.estado === 1) {
                const p = Math.min(1, this.tiempoEstadoMs / this.duracionBloqueoMs);
                this.armX = xBorde + (xCarga - xBorde) * p;
                if (this.tiempoEstadoMs >= this.duracionBloqueoMs) {
                    this.estado = 2;
                    this.tiempoEstadoMs = 0;
                    SoundFX.armC0SideSlam();
                }
            } else if (this.estado === 2) {
                const p = Math.min(1, this.tiempoEstadoMs / this.duracionGolpeMs);
                this.armX = xCarga + (this.targetX - xCarga) * (p * p);
                if (randInt(0, 2) === 0) this.agregarChispas(this.armX, this.targetY, 2);
                if (this.tiempoEstadoMs >= this.duracionGolpeMs) {
                    this.armX = this.targetX;
                    this.estado = 3;
                    this.tiempoEstadoMs = 0;
                    this.agregarChispas(this.targetX + (esIzq ? 28 : -28), this.targetY, 32);
                    ev = 2;
                }
            } else if (this.estado === 3) {
                const vib = this.tiempoEstadoMs < 150 ? (Math.floor(this.tiempoEstadoMs / 25) % 2 === 0 ? 4 : -4) : 0;
                this.armX = this.targetX + vib;
                if (this.tiempoEstadoMs >= this.duracionSueloMs) {
                    this.estado = 4;
                    this.tiempoEstadoMs = 0;
                    SoundFX.armC0Retract();
                }
            } else if (this.estado === 4) {
                const p = Math.min(1, this.tiempoEstadoMs / this.duracionRetraccionMs);
                this.armX = this.targetX + (xFuera - this.targetX) * (p * p);
            }
        }

        for (let i = this.particulas.length - 1; i >= 0; i--) {
            const pt = this.particulas[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vy += 0.24;
            pt.vx *= 0.97;
            pt.vidaMs -= deltaMs;
            if (pt.vidaMs <= 0) this.particulas.splice(i, 1);
        }
        return ev;
    }

    estaDanando() {
        if (this.lado === "arriba") {
            return (this.estado === 2 && this.tiempoEstadoMs >= this.duracionGolpeMs * 0.72) ||
                   (this.estado === 3 && this.tiempoEstadoMs <= 190);
        }
        return (this.estado === 2 && this.tiempoEstadoMs >= this.duracionGolpeMs * 0.15) ||
               (this.estado === 3 && this.tiempoEstadoMs <= 180);
    }

    impactaRectangulo(r) {
        if (!this.estaDanando()) return false;
        if (this.lado === "arriba") {
            const px = r.x + r.w / 2, py = r.y + r.h / 2;
            return Math.hypot(px - this.targetX, py - this.targetY) <= 58;
        }
        if (this.lado === "izquierda") {
            return rectsIntersect(r, { x: 0, y: this.targetY - 36, w: Math.max(0, this.armX + 42), h: 72 });
        }
        const bx = this.armX - 42;
        return rectsIntersect(r, { x: bx, y: this.targetY - 36, w: Math.max(0, 1080 - bx), h: 72 });
    }

    getEmpuje(jugCX, jugCY) {
        if (this.lado === "arriba") {
            let vx = jugCX - this.targetX, vy = jugCY - this.targetY, d = Math.hypot(vx, vy) || 1;
            return { dx: (vx / d) * 44, dy: (vy / d) * 44 };
        }
        return { dx: this.lado === "izquierda" ? 48 : -48, dy: jugCY < this.targetY ? -38 : 38 };
    }

    expirado() {
        return this.estado === 4 && this.tiempoEstadoMs >= this.duracionRetraccionMs;
    }

    dibujarSuelo(ctx) {
        const tx = Math.trunc(this.targetX), ty = Math.trunc(this.targetY);

        if (this.lado === "arriba") {
            if (this.estado === 0 || this.estado === 1) {
                const locked = this.estado === 1;
                const blink = Math.floor(this.tiempoEstadoMs / (locked ? 60 : 120)) % 2 === 0;
                const r = locked ? 50 - Math.min(10, (this.tiempoEstadoMs / this.duracionBloqueoMs) * 10) : 54 + Math.sin(this.fase) * 4;

                fillEllipse(ctx, tx - r, ty - r * 0.45, r * 2, r * 0.9, locked ? rgba(255, 30, 45, 95) : rgba(0, 220, 255, 48));
                strokeEllipse(ctx, tx - r, ty - r * 0.45, r * 2, r * 0.9, locked ? (blink ? "#ff2233" : "#ffff00") : "#00f0ff", locked ? 3.5 : 2.5);
                strokeEllipse(ctx, tx - r * 0.58, ty - r * 0.26, r * 1.16, r * 0.52, "#ff3344", 1.8);

                drawLine(ctx, tx - r - 8, ty, tx - 14, ty, locked ? "#ffff00" : "#ff4500", 2);
                drawLine(ctx, tx + 14, ty, tx + r + 8, ty, locked ? "#ffff00" : "#ff4500", 2);
                drawLine(ctx, tx, ty - r * 0.52, tx, ty - 10, locked ? "#ffff00" : "#ff4500", 2);
                drawLine(ctx, tx, ty + 10, tx, ty + r * 0.52, locked ? "#ffff00" : "#ff4500", 2);
                drawLine(ctx, tx, Math.max(0, this.armY + 26), tx, ty, locked ? rgba(255, 45, 55, 165) : rgba(0, 240, 255, 95), locked ? 3 : 1.5);
            } else if (this.estado === 2) {
                const p = Math.min(1, this.tiempoEstadoMs / this.duracionGolpeMs);
                const rs = 28 + p * 34;
                fillEllipse(ctx, tx - rs, ty - rs * 0.45, rs * 2, rs * 0.9, rgba(0, 0, 0, 150));
                strokeEllipse(ctx, tx - rs, ty - rs * 0.45, rs * 2, rs * 0.9, "#ff2233", 3);
            } else if (this.estado === 3) {
                const p = Math.min(1, this.tiempoEstadoMs / this.duracionSueloMs);
                fillEllipse(ctx, tx - 56, ty - 22, 112, 44, rgba(12, 16, 26, (1 - p * 0.35) * 195));
                const rO = 36 + p * 120, aO = (1 - p) * 235;
                strokeEllipse(ctx, tx - rO, ty - rO * 0.45, rO * 2, rO * 0.9, rgba(255, 55, 65, aO), 4 * (1 - p * 0.5));
                strokeEllipse(ctx, tx - rO * 0.72, ty - rO * 0.32, rO * 1.44, rO * 0.64, rgba(0, 240, 255, aO), 2.5);
            }
            return;
        }

        // CARRILES DE ALERTA PARA BRAZOS LATERALES
        const esIzq = this.lado === "izquierda";
        const x0 = esIzq ? 0 : tx - 42;
        const anchoCarril = esIzq ? tx + 42 : 1080 - (tx - 42);

        if (this.estado === 0 || this.estado === 1) {
            const locked = this.estado === 1;
            const blink = Math.floor(this.tiempoEstadoMs / (locked ? 55 : 115)) % 2 === 0;
            const colBorde = locked ? (blink ? "#ff2233" : "#ffff00") : "#00f0ff";
            fillRect(ctx, x0, ty - 38, anchoCarril, 76, locked ? rgba(255, 30, 45, 78) : rgba(0, 210, 255, 34));
            drawLine(ctx, x0, ty - 38, x0 + anchoCarril, ty - 38, colBorde, locked ? 3 : 2);
            drawLine(ctx, x0, ty + 38, x0 + anchoCarril, ty + 38, colBorde, locked ? 3 : 2);
            drawLine(ctx, x0, ty, x0 + anchoCarril, ty, locked ? rgba(255, 235, 60, 175) : rgba(255, 70, 70, 95), locked ? 2.5 : 1.5);

            const desp = Math.trunc((this.tiempoEstadoMs * 0.24) % 90);
            ctx.font = "bold 20px Consolas, monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = locked ? "#ffff00" : "rgba(0, 240, 255, 0.75)";
            for (let gx = x0 + 50; gx < x0 + anchoCarril - 40; gx += 90) {
                const px = esIzq ? gx + desp - 45 : gx - desp + 45;
                if (px > x0 + 25 && px < x0 + anchoCarril - 25) {
                    ctx.fillText(esIzq ? ">>" : "<<", px, ty);
                }
            }
        } else if (this.estado === 3) {
            const p = Math.min(1, this.tiempoEstadoMs / this.duracionSueloMs);
            const pxImp = esIzq ? tx + 32 : tx - 32;
            const rO = 26 + p * 110, aO = (1 - p) * 235;
            strokeEllipse(ctx, pxImp - rO * 0.55, ty - rO, rO * 1.1, rO * 2, rgba(255, 55, 65, aO), 4 * (1 - p * 0.5));
            strokeEllipse(ctx, pxImp - rO * 0.36, ty - rO * 0.7, rO * 0.72, rO * 1.4, rgba(0, 240, 255, aO), 2.5);
        }
    }

    dibujarBrazo(ctx) {
        const locked = this.estado === 1 || this.estado === 2;
        const pulso = Math.sin(this.fase * 2) > 0;
        const colCore = locked ? (pulso ? "#ff2233" : "#ffff00") : "#00f0ff";

        if (this.lado === "arriba") {
            const tx = Math.trunc(this.targetX);
            const ay = Math.trunc(this.armY);

            if (ay > -80) {
                const segH = 44;
                for (let sy = ay - 46; sy > -segH; sy -= segH) {
                    fillRect(ctx, tx - 26, sy, 8, segH, "#1f2a3a");
                    fillRect(ctx, tx + 18, sy, 8, segH, "#1f2a3a");
                    fillRect(ctx, tx - 18, sy, 36, segH, "#38465a");
                    fillRect(ctx, tx - 14, sy, 7, segH, "#6d809c");
                    strokeRect(ctx, tx - 18, sy, 36, segH, "#0e141f", 2);
                    fillRect(ctx, tx - 4, sy + 4, 8, segH - 8, colCore);
                    fillRect(ctx, tx - 22, sy + segH - 7, 44, 7, "#202b3b");
                    strokeRect(ctx, tx - 22, sy + segH - 7, 44, 7, "#0b1018", 1.5);
                }

                fillRect(ctx, tx - 32, ay - 26, 64, 34, "#2a3548");
                fillRect(ctx, tx - 28, ay - 22, 12, 26, "#5c6f8a");
                strokeRect(ctx, tx - 32, ay - 26, 64, 34, "#0a0f18", 2.5);
                fillRect(ctx, tx - 16, ay - 16, 32, 14, "#140914");
                fillRect(ctx, tx - 12, ay - 13, 24, 8, locked ? "#ff1f33" : "#ff4500");
                fillRect(ctx, tx - 6, ay - 11, 12, 4, "#ffffff");

                const apertura = (this.estado === 0 || this.estado === 1) ? 10 : 0;
                fillRect(ctx, tx - 36 - apertura, ay + 6, 14, 30, "#47576e");
                fillRect(ctx, tx - 33 - apertura, ay + 28, 12, 12, "#ff3344");
                strokeRect(ctx, tx - 36 - apertura, ay + 6, 14, 34, "#0b1018", 2);
                fillRect(ctx, tx - 10, ay + 8, 20, 34, "#566882");
                fillRect(ctx, tx - 6, ay + 30, 12, 12, colCore);
                strokeRect(ctx, tx - 10, ay + 8, 20, 34, "#0b1018", 2);
                fillRect(ctx, tx + 22 + apertura, ay + 6, 14, 30, "#47576e");
                fillRect(ctx, tx + 21 + apertura, ay + 28, 12, 12, "#ff3344");
                strokeRect(ctx, tx + 22 + apertura, ay + 6, 14, 34, "#0b1018", 2);

                if (this.estado === 1) {
                    const rg = 18 + (Math.floor(this.tiempoEstadoMs / 45) % 4) * 5;
                    strokeEllipse(ctx, tx - rg, ay + 14 - rg, rg * 2, rg * 2, "#ff2233", 2.5);
                    fillEllipse(ctx, tx - 9, ay + 5, 18, 18, "#ffff00");
                }
            }

            if (this.estado === 0 || this.estado === 1) {
                ctx.font = "bold 13px Consolas, monospace";
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                const msg = this.estado === 1 ? "!! IMPACTO C-0 !!" : "BRAZO C-0";
                ctx.fillStyle = "rgba(0,0,0,0.85)";
                ctx.fillText(msg, tx + 1, Math.max(8, ay - 46) + 1);
                ctx.fillStyle = this.estado === 1 ? "#ffff00" : "#ff5566";
                ctx.fillText(msg, tx, Math.max(8, ay - 46));
            }
        } else {
            // BRAZO HORIZONTAL DESDE LOS COSTADOS
            const ax = Math.trunc(this.armX);
            const ty = Math.trunc(this.targetY);
            const esIzq = this.lado === "izquierda";
            const distBorde = esIzq ? ax + 60 : (1080 - ax) + 60;

            if (distBorde > 0) {
                ctx.save();
                ctx.translate(ax, ty);
                if (!esIzq) ctx.scale(-1, 1);

                const segW = 44;
                for (let sx = -46; sx > -distBorde - segW; sx -= segW) {
                    fillRect(ctx, sx, -26, segW, 8, "#1f2a3a");
                    fillRect(ctx, sx, 18, segW, 8, "#1f2a3a");
                    fillRect(ctx, sx, -18, segW, 36, "#38465a");
                    fillRect(ctx, sx, -14, segW, 7, "#6d809c");
                    strokeRect(ctx, sx, -18, segW, 36, "#0e141f", 2);
                    fillRect(ctx, sx + 4, -4, segW - 8, 8, colCore);
                    fillRect(ctx, sx + segW - 7, -22, 7, 44, "#202b3b");
                    strokeRect(ctx, sx + segW - 7, -22, 7, 44, "#0b1018", 1.5);
                }

                fillRect(ctx, -26, -32, 34, 64, "#2a3548");
                fillRect(ctx, -22, -28, 26, 12, "#5c6f8a");
                strokeRect(ctx, -26, -32, 34, 64, "#0a0f18", 2.5);
                fillRect(ctx, -16, -16, 14, 32, "#140914");
                fillRect(ctx, -13, -12, 8, 24, locked ? "#ff1f33" : "#ff4500");
                fillRect(ctx, -11, -6, 4, 12, "#ffffff");

                const ap = (this.estado === 0 || this.estado === 1) ? 10 : 0;
                fillRect(ctx, 6, -36 - ap, 30, 14, "#47576e");
                fillRect(ctx, 28, -33 - ap, 12, 12, "#ff3344");
                strokeRect(ctx, 6, -36 - ap, 34, 14, "#0b1018", 2);

                fillRect(ctx, 8, -10, 34, 20, "#566882");
                fillRect(ctx, 30, -6, 12, 12, colCore);
                strokeRect(ctx, 8, -10, 34, 20, "#0b1018", 2);

                fillRect(ctx, 6, 22 + ap, 30, 14, "#47576e");
                fillRect(ctx, 28, 21 + ap, 12, 12, "#ff3344");
                strokeRect(ctx, 6, 22 + ap, 34, 14, "#0b1018", 2);

                if (this.estado === 2) {
                    fillEllipse(ctx, 18, -42, 40, 84, rgba(255, 50, 50, 110));
                    strokeArc(ctx, -10, -48, 66, 96, -75, 150, "#ffff00", 3.5);
                } else if (this.estado === 1) {
                    const rg = 18 + (Math.floor(this.tiempoEstadoMs / 45) % 4) * 5;
                    strokeEllipse(ctx, 16 - rg, -rg, rg * 2, rg * 2, "#ff2233", 2.5);
                    fillEllipse(ctx, 7, -9, 18, 18, "#ffff00");
                }
                ctx.restore();
            }

            if (this.estado === 0 || this.estado === 1) {
                ctx.font = "bold 14px Consolas, monospace";
                ctx.textAlign = esIzq ? "left" : "right";
                ctx.textBaseline = "top";
                const msg = this.estado === 1 ? "!! GOLPE LATERAL C-0 !!" : "BRAZO LATERAL C-0";
                const lx = esIzq ? 22 : 1058;
                const ly = Math.max(80, ty - 56);
                ctx.fillStyle = "rgba(0,0,0,0.88)";
                ctx.fillText(msg, lx + 2, ly + 2);
                ctx.fillStyle = this.estado === 1 ? "#ffff00" : "#ff5566";
                ctx.fillText(msg, lx, ly);
            }
        }

        for (const pt of this.particulas) {
            const a = (pt.vidaMs / pt.vidaMaxMs) * 255;
            const col = pt.colorTipo === 0 ? rgba(255, 65, 55, a) : (pt.colorTipo === 1 ? rgba(0, 240, 255, a) : rgba(255, 225, 80, a));
            fillRect(ctx, pt.x - pt.tam / 2, pt.y - pt.tam / 2, pt.tam, pt.tam, col);
        }
    }
}
// === FIN DE LA PARTE 2 (pega la Parte 3 justo debajo) ===
// =========================================================
// ARMA DORADA DEL CIELO (animacion epica de descenso e impacto)
// =========================================================
class ArmaDoradaCaida {
    constructor(targetX, targetY) {
        this.targetX = targetX;
        this.targetY = targetY;
        this.x = targetX;
        this.y = -120;
        this.estado = 0;
        this.tiempoMs = 0;
        this.duracionCaidaMs = 2400;
        this.duracionImpactoMs = 750;
        this.fase = 0;
        this.seed = randInt(0, 1000);
        this.particulas = [];
        this.impactoDisparado = false;
    }

    agregarChispas(cx, cy, cant, vMin, vMax, conGravedad = true) {
        for (let i = 0; i < cant; i++) {
            const ang = Math.random() * Math.PI * 2;
            const vel = vMin + Math.random() * (vMax - vMin);
            const vida = randInt(420, 960);
            this.particulas.push({
                x: cx + randInt(-14, 15),
                y: cy + randInt(-14, 15),
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel - (conGravedad ? 2.1 : 0.4),
                tam: randInt(3, 8),
                esRoja: i % 3 === 0,
                esBlanca: i % 7 === 0,
                vidaMs: vida,
                vidaMaxMs: vida,
                grav: conGravedad ? 0.22 : -0.05
            });
        }
    }

    actualizar(deltaMs) {
        this.tiempoMs += deltaMs;
        this.fase += 0.14;
        this.seed += 29;
        let ev = 0;

        if (this.estado === 0) {
            const p = Math.min(1, this.tiempoMs / this.duracionCaidaMs);
            const ease = p * p * (1.8 - 0.8 * p);
            this.y = -120 + (this.targetY - (-120)) * Math.min(1, ease);

            if (this.seed % 2 === 0) {
                this.agregarChispas(this.x, this.y - 10, 2, 0.8, 3.2, false);
            }
            if (this.tiempoMs >= this.duracionCaidaMs) {
                this.estado = 1;
                this.y = this.targetY;
                if (!this.impactoDisparado) {
                    this.impactoDisparado = true;
                    ev = 2;
                    this.agregarChispas(this.targetX, this.targetY + 12, 44, 2.5, 11.5, true);
                }
            }
        } else if (this.estado === 1) {
            const dt = this.tiempoMs - this.duracionCaidaMs;
            const bounce = Math.sin((dt / this.duracionImpactoMs) * Math.PI) * 26 * (1 - dt / this.duracionImpactoMs);
            this.y = this.targetY - Math.max(0, bounce);
            if (dt >= this.duracionImpactoMs) {
                this.estado = 2;
                this.y = this.targetY;
            }
        } else {
            this.y = this.targetY - 6 + Math.sin(this.fase * 1.1) * 7;
            if (randInt(0, 4) === 0) {
                const ang = Math.random() * Math.PI * 2;
                this.particulas.push({
                    x: this.targetX + Math.cos(ang) * randInt(24, 52),
                    y: this.targetY + 18,
                    vx: (Math.random() - 0.5) * 0.8,
                    vy: -1.6 - Math.random() * 1.4,
                    tam: randInt(3, 6),
                    esRoja: randInt(0, 2) === 0,
                    esBlanca: false,
                    vidaMs: 650,
                    vidaMaxMs: 650,
                    grav: -0.02
                });
            }
        }

        for (let i = this.particulas.length - 1; i >= 0; i--) {
            const pt = this.particulas[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vy += pt.grav;
            pt.vx *= 0.98;
            pt.vidaMs -= deltaMs;
            if (pt.vidaMs <= 0) this.particulas.splice(i, 1);
        }
        return ev;
    }

    puedeRecogerse() {
        return this.estado === 2 || (this.estado === 1 && this.tiempoMs >= this.duracionCaidaMs + 250);
    }

    getRectangle() {
        return { x: Math.trunc(this.targetX) - 56, y: Math.trunc(this.targetY) - 50, w: 112, h: 108 };
    }

    dibujarIconoArma(ctx, cx, cy, escala, angulo) {
        const pulso = Math.sin(this.fase * 2.4) > 0;
        ctx.save();
        ctx.translate(Math.round(cx), Math.round(cy));
        ctx.rotate(angulo);
        ctx.scale(escala, escala);

        fillEllipse(ctx, -48, -32, 96, 64, rgba(255, 200, 40, 88));
        fillEllipse(ctx, -34, -22, 68, 44, rgba(255, 35, 50, 95));
        fillRect(ctx, -36, -15, 10, 5, "#b8860b");
        fillRect(ctx, -36, 10, 10, 5, "#b8860b");
        fillRect(ctx, -18, 8, 12, 17, "#7a4d00");
        strokeRect(ctx, -18, 8, 12, 17, "#331d00", 1.5);
        fillRect(ctx, -6, 10, 10, 4, "#b8860b");
        fillRect(ctx, -30, -12, 48, 22, "#ffd700");
        fillRect(ctx, -30, 3, 48, 7, "#c99700");
        fillRect(ctx, -28, -10, 42, 4, "#fff6b3");
        strokeRect(ctx, -30, -12, 48, 22, "#4a2c00", 2);
        fillRect(ctx, -20, -6, 26, 10, "#660000");
        fillRect(ctx, -17, -4, 20, 6, pulso ? "#ff1f33" : "#ff5e3a");
        fillRect(ctx, -14, -2, 14, 2, "#ffd4cc");
        fillRect(ctx, 18, -13, 22, 9, "#ffd700");
        strokeRect(ctx, 18, -13, 22, 9, "#4a2c00", 1.5);
        fillRect(ctx, 20, -11, 16, 2, "#fff6b3");
        fillRect(ctx, 23, -8, 10, 2, "#ff1f33");
        fillRect(ctx, 18, 2, 22, 9, "#ffd700");
        strokeRect(ctx, 18, 2, 22, 9, "#4a2c00", 1.5);
        fillRect(ctx, 20, 4, 16, 2, "#fff6b3");
        fillRect(ctx, 23, 7, 10, 2, "#ff1f33");
        fillRect(ctx, 39, -12, 6, 7, pulso ? "#ff2233" : "#ff7744");
        strokeRect(ctx, 39, -12, 6, 7, "#fff3cc", 1);
        fillRect(ctx, 39, 3, 6, 7, pulso ? "#ff2233" : "#ff7744");
        strokeRect(ctx, 39, 3, 6, 7, "#fff3cc", 1);

        ctx.restore();
    }

    dibujar(ctx) {
        const tx = this.targetX, ty = this.targetY;

        if (this.estado === 0) {
            const p = Math.min(1, this.tiempoMs / this.duracionCaidaMs);
            const wExt = 150 - p * 40, wInt = 64 - p * 10;
            fillRect(ctx, tx - wExt / 2, 0, wExt, ty + 28, rgba(255, 205, 50, 55 + p * 60));
            fillRect(ctx, tx - wInt / 2, 0, wInt, ty + 28, rgba(255, 65, 55, 65 + p * 55));
            fillRect(ctx, tx - 14, 0, 28, ty + 28, rgba(255, 250, 210, 145 + p * 80));

            const rSuelo = 28 + p * 64;
            fillEllipse(ctx, tx - rSuelo, ty + 20 - rSuelo * 0.34, rSuelo * 2, rSuelo * 0.68, rgba(255, 200, 30, 75));
            strokeEllipse(ctx, tx - rSuelo, ty + 20 - rSuelo * 0.34, rSuelo * 2, rSuelo * 0.68, "#ffd700", 3);
            strokeEllipse(ctx, tx - rSuelo * 0.65, ty + 20 - rSuelo * 0.22, rSuelo * 1.3, rSuelo * 0.44, "#ff3344", 2);

            const angR = this.fase * 57.2958;
            strokeArc(ctx, tx - 62, this.y - 38, 124, 76, angR, 110, "#ffd700", 3);
            strokeArc(ctx, tx - 62, this.y - 38, 124, 76, angR + 180, 110, "#ff2233", 3);
            this.dibujarIconoArma(ctx, this.x, this.y, 1.35 + (1 - p) * 0.35, (1 - p) * Math.PI * 1.5);
        } else if (this.estado === 1) {
            const dt = this.tiempoMs - this.duracionCaidaMs;
            const pI = Math.min(1, dt / this.duracionImpactoMs);
            const alphaBeam = (1 - pI) * 140;
            if (alphaBeam > 4) {
                fillRect(ctx, tx - 70 * (1 - pI * 0.5), 0, 140 * (1 - pI * 0.5), ty + 28, rgba(255, 215, 70, alphaBeam));
                fillRect(ctx, tx - 24 * (1 - pI * 0.5), 0, 48 * (1 - pI * 0.5), ty + 28, rgba(255, 255, 230, alphaBeam));
            }
            const r1 = 30 + pI * 260, r2 = 16 + pI * 190, aO = (1 - pI) * 255;
            strokeEllipse(ctx, tx - r1, ty + 18 - r1 * 0.42, r1 * 2, r1 * 0.84, rgba(255, 215, 0, aO), 6 * (1 - pI * 0.6));
            strokeEllipse(ctx, tx - r2, ty + 18 - r2 * 0.42, r2 * 2, r2 * 0.84, rgba(255, 35, 50, aO), 4 * (1 - pI * 0.5));
            if (pI < 0.25) fillEllipse(ctx, tx - 90, ty - 70, 180, 140, rgba(255, 245, 210, (1 - pI / 0.25) * 210));
            this.dibujarIconoArma(ctx, this.x, this.y, 1.38, Math.sin(pI * Math.PI * 3) * 0.14);
        } else {
            const pulso = Math.sin(this.fase * 1.6) * 8;
            fillRect(ctx, tx - 38, ty - 140, 76, 165, rgba(255, 215, 50, 26));
            fillEllipse(ctx, tx - 56 - pulso / 2, ty + 10, 112 + pulso, 34, rgba(255, 200, 35, 78));
            strokeEllipse(ctx, tx - 50 - pulso / 2, ty + 14, 100 + pulso, 26, "#ffd700", 2.5);
            strokeEllipse(ctx, tx - 32, ty + 18, 64, 18, "#ff2233", 2);
            const ang = this.fase * 57.2958;
            strokeArc(ctx, tx - 54, this.y - 40, 108, 80, ang, 85, "#ffd700", 2.5);
            strokeArc(ctx, tx - 54, this.y - 40, 108, 80, ang + 180, 85, "#ff2233", 2);
            this.dibujarIconoArma(ctx, this.x, this.y, 1.32, Math.sin(this.fase * 0.7) * 0.08);
        }

        for (const pt of this.particulas) {
            const a = (pt.vidaMs / pt.vidaMaxMs) * 255;
            const col = pt.esBlanca ? rgba(255, 255, 240, a) : (pt.esRoja ? rgba(255, 45, 55, a) : rgba(255, 215, 45, a));
            fillRect(ctx, pt.x - pt.tam / 2, pt.y - pt.tam / 2, pt.tam, pt.tam, col);
        }
    }
}

// =========================================================
// HUB (Caja de Cambio Dorada con animacion y destellos)
// =========================================================
class Hub {
    constructor(x, y, bmpW, bmpH, conAnimacionDorada = false) {
        this.x = x; this.y = y; this.fw = bmpW / 2; this.fh = bmpH / 2;
        this.ancho = 220; this.alto = 192;
        this.idX = 0; this.idY = 0; this.retardo = 0;
        this.duracionTransicionMs = 3000;
        this.enTransicionDorada = conAnimacionDorada;
        this.tiempoTransicionMs = conAnimacionDorada ? 0 : this.duracionTransicionMs;
        this.faseDorada = 0;
    }
    actualizar(deltaMs) {
        this.faseDorada = (this.faseDorada + 0.14) % 62.8318;
        if (this.enTransicionDorada) {
            this.tiempoTransicionMs += deltaMs;
            if (this.tiempoTransicionMs >= this.duracionTransicionMs) {
                this.tiempoTransicionMs = this.duracionTransicionMs;
                this.enTransicionDorada = false;
            }
        }
        if (++this.retardo >= 10) {
            this.retardo = 0;
            if (++this.idX > 1) { this.idX = 0; this.idY = (this.idY + 1) % 2; }
        }
    }
    dibujar(ctx, bmp) {
        const cx = this.x + this.ancho / 2, pulso = Math.trunc(Math.sin(this.faseDorada) * 5);
        const oroAura = rgba(255, 205, 35, 72), oroFlash = rgba(255, 242, 130, 145);
        fillEllipse(ctx, this.x - 18 - pulso, this.y + this.alto - 46, this.ancho + 36 + pulso * 2, 54, oroAura);
        strokeEllipse(ctx, this.x - 12 - pulso / 2, this.y + this.alto - 40, this.ancho + 24 + pulso, 40, "#ffd700", 1.5);

        if (this.enTransicionDorada) {
            const p = Math.min(1, this.tiempoTransicionMs / this.duracionTransicionMs);
            const pW = Math.trunc((1 - p) * 195) + 22;
            fillRect(ctx, cx - pW / 2, 0, pW, this.y + this.alto - 14, oroAura);
            if (p < 0.72) { const cW = Math.trunc((0.72 - p) * 76) + 10; fillRect(ctx, cx - cW / 2, 0, cW, this.y + this.alto - 14, oroFlash); }
            const rO = 34 + Math.trunc(p * 150);
            strokeEllipse(ctx, cx - rO, (this.y + this.alto - 22) - rO / 3, rO * 2, (rO * 2) / 3, "#ffd700", 3);
            strokeEllipse(ctx, cx - rO + 10, (this.y + this.alto - 22) - (rO - 10) / 3, (rO - 10) * 2, ((rO - 10) * 2) / 3, "#fafad2", 1.5);
            const ang = this.faseDorada * 57.2958;
            strokeArc(ctx, this.x - 20, this.y - 4, this.ancho + 40, this.alto + 16, ang, 100, "#ffd700", 3);
            strokeArc(ctx, this.x - 20, this.y - 4, this.ancho + 40, this.alto + 16, ang + 180, 100, "#ffd700", 3);
            strokeArc(ctx, this.x - 20, this.y - 4, this.ancho + 40, this.alto + 16, -ang, 60, "#ffffff", 1.5);

            if (p < 0.38) {
                const hD = Math.max(6, Math.trunc(this.alto * (p / 0.38)));
                ctx.drawImage(bmp, this.idX * this.fw, this.idY * this.fh, this.fw, this.fh, this.x, this.y + (this.alto - hD), this.ancho, hD);
                fillEllipse(ctx, this.x + 15, this.y + (this.alto - hD) - 10, this.ancho - 30, hD + 14, oroFlash);
            } else {
                ctx.drawImage(bmp, this.idX * this.fw, this.idY * this.fh, this.fw, this.fh, this.x, this.y, this.ancho, this.alto);
                if (p < 0.62) fillEllipse(ctx, this.x - 8, this.y - 8, this.ancho + 16, this.alto + 16, oroFlash);
            }
            for (let i = 0; i < 12; i++) {
                const tP = ((this.faseDorada * 1.4 + i * 0.55) % Math.PI) / Math.PI;
                const sx = cx + Math.trunc(Math.cos(i * 1.15 + this.faseDorada) * (78 + (i % 3) * 24));
                const sy = (this.y + this.alto - 12) - Math.trunc(tP * 225);
                const tam = i % 2 === 0 ? 7 : 5;
                fillEllipse(ctx, sx - tam / 2, sy - tam / 2, tam, tam, i % 2 === 0 ? "#ffd700" : "#ffff00");
                fillRect(ctx, sx - 1, sy - 1, 2, 2, "#ffffff");
            }
        } else {
            ctx.drawImage(bmp, this.idX * this.fw, this.idY * this.fh, this.fw, this.fh, this.x, this.y, this.ancho, this.alto);
            for (let i = 0; i < 4; i++) {
                const tP = ((this.faseDorada * 0.8 + i * 0.8) % Math.PI) / Math.PI;
                const sx = cx + Math.trunc(Math.sin(i * 1.7 + this.faseDorada * 0.7) * 86);
                const sy = (this.y + this.alto - 16) - Math.trunc(tP * 145);
                fillRect(ctx, sx - 2, sy - 2, 4, 4, i % 2 === 0 ? "#ffd700" : "#fafad2");
            }
        }
    }
    getProgresoTransicion() { return this.tiempoTransicionMs / this.duracionTransicionMs; }
    getRectangle() { return { x: this.x + 25, y: this.y + 42, w: this.ancho - 50, h: this.alto - 48 }; }
}

// =========================================================
// ENEMIGOS: SOLDADO ROBOT (flanqueo 360), ROBOT-C0 (golpe melee + dash), JEFE FINAL
// =========================================================
class SoldadoRobot {
    constructor(x, y, bmpW, bmpH, variante = 0, conEntrada = false, anguloFlanqueo = null) {
        this.x = x; this.y = y; this.tipo = variante;
        this.ancho = 70; this.alto = 80;
        this.fw = bmpW / 3; this.fh = bmpH;
        this.idX = randInt(0, 3); this.retardo = 0;
        this.velocidad = variante === 1 ? 4.3 : (variante === 2 ? 2.8 : 3.25);
        this.fase = Math.random() * 6;
        this.timerDisparo = variante === 2 ? randInt(48, 100) : 9999;
        this.spawnTimerMs = conEntrada ? 620 : 0;

        this.anguloFlanqueo = anguloFlanqueo !== null ? anguloFlanqueo : Math.random() * Math.PI * 2;
        this.sentidoOrbita = Math.random() < 0.5 ? 1 : -1;
        this.radioFlanqueo = variante === 2 ? randInt(165, 235) : (variante === 1 ? randInt(95, 145) : randInt(75, 125));
        this.timerCambioFlanco = randInt(95, 185);
    }

    listoParaAtacar() { return this.spawnTimerMs <= 0; }

    animar(deltaMs = 33) {
        this.fase += 0.14;
        if (this.spawnTimerMs > 0) this.spawnTimerMs = Math.max(0, this.spawnTimerMs - deltaMs);
        if (++this.retardo >= 5) { this.retardo = 0; this.idX = (this.idX + 1) % 3; }
        if (this.listoParaAtacar() && this.tipo === 2 && this.timerDisparo > 0) this.timerDisparo--;
    }

    perseguir(objX, objY, w, h, otros = []) {
        if (!this.listoParaAtacar()) return;

        this.anguloFlanqueo += this.sentidoOrbita * (this.tipo === 2 ? 0.015 : 0.009);
        if (--this.timerCambioFlanco <= 0) {
            this.timerCambioFlanco = randInt(90, 180);
            if (randInt(0, 100) < 40) this.sentidoOrbita *= -1;
        }

        const cx = this.x + this.ancho * 0.5;
        const cy = this.y + this.alto * 0.5;
        const dxJ = objX - cx;
        const dyJ = objY - cy;
        const distJ = Math.hypot(dxJ, dyJ) || 1;

        const flankX = Math.max(48, Math.min(w - 48, objX + Math.cos(this.anguloFlanqueo) * this.radioFlanqueo));
        const flankY = Math.max(155, Math.min(h - 48, objY + Math.sin(this.anguloFlanqueo) * this.radioFlanqueo));

        let destX = flankX;
        let destY = flankY;

        if (this.tipo !== 2) {
            const factorFlanco = Math.max(0, Math.min(1, (distJ - 95) / 145));
            destX = objX * (1 - factorFlanco) + flankX * factorFlanco;
            destY = objY * (1 - factorFlanco) + flankY * factorFlanco;
        }

        let mvX = 0, mvY = 0;
        const vx = destX - cx, vy = destY - cy;
        const distDest = Math.hypot(vx, vy);
        if (distDest > 6) {
            const nx = vx / distDest, ny = vy / distDest;
            const onda = Math.sin(this.fase) * (this.tipo === 1 ? 0.28 : 0.14);
            mvX = nx - ny * onda;
            mvY = ny + nx * onda;
        }

        let sepX = 0, sepY = 0;
        const radioSep = 96;
        for (const o of otros) {
            if (o === this) continue;
            const sx = cx - (o.x + o.ancho * 0.5);
            const sy = cy - (o.y + o.alto * 0.5);
            const d = Math.hypot(sx, sy);
            if (d < radioSep) {
                if (d < 0.5) {
                    sepX += Math.cos(this.anguloFlanqueo) * 1.8;
                    sepY += Math.sin(this.anguloFlanqueo) * 1.8;
                } else {
                    const fuerza = ((radioSep - d) / radioSep) * 2.4;
                    sepX += (sx / d) * fuerza;
                    sepY += (sy / d) * fuerza;
                }
            }
        }

        const totalX = mvX + sepX;
        const totalY = mvY + sepY;
        const norm = Math.hypot(totalX, totalY);
        if (norm > 0.05) {
            this.x += (totalX / norm) * this.velocidad;
            this.y += (totalY / norm) * this.velocidad;
        }

        this.x = Math.max(10, Math.min(w - this.ancho - 10, this.x));
        this.y = Math.max(135, Math.min(h - this.alto - 10, this.y));
    }

    listoParaDisparar() { return this.listoParaAtacar() && this.tipo === 2 && this.timerDisparo <= 0; }
    reiniciarDisparo() { this.timerDisparo = randInt(65, 115); }
    getCentroX() { return Math.trunc(this.x + this.ancho / 2); }
    getCentroY() { return Math.trunc(this.y + this.alto / 2); }

    dibujar(ctx, bmp) {
        const dx = Math.trunc(this.x), dy = Math.trunc(this.y);
        if (this.spawnTimerMs > 0) {
            const p = 1 - this.spawnTimerMs / 620;
            const r = 18 + (1 - p) * 28;
            strokeEllipse(ctx, dx + this.ancho / 2 - r, dy + this.alto - 14 - r * 0.32, r * 2, r * 0.64, this.tipo === 2 ? "#ff4500" : (this.tipo === 1 ? "#ffd700" : "#00f0ff"), 2.5);
            ctx.save();
            ctx.globalAlpha = 0.28 + p * 0.72;
            ctx.drawImage(bmp, this.idX * this.fw, 0, this.fw, this.fh, dx, dy - (1 - p) * 18, this.ancho, this.alto);
            ctx.restore();
            return;
        }
        if (this.tipo === 1) strokeEllipse(ctx, dx + 6, dy + this.alto - 16, this.ancho - 12, 14, "#ffd700", 2);
        else if (this.tipo === 2) strokeEllipse(ctx, dx + 6, dy + this.alto - 16, this.ancho - 12, 14, "#ff4500", 2);
        ctx.drawImage(bmp, this.idX * this.fw, 0, this.fw, this.fh, dx, dy, this.ancho, this.alto);
    }

    getRectangle() { return { x: Math.trunc(this.x) + 10, y: Math.trunc(this.y) + 10, w: this.ancho - 20, h: this.alto - 18 }; }
}

class RobotC0 {
    constructor(startX, startY, bmpW, bmpH) {
        this.x = startX; this.y = startY;
        this.anchoVis = 220; this.altoVis = 242;
        this.fw = bmpW / 4; this.fh = bmpH / 2;
        this.idX = 0; this.idY = 0; this.retardo = 0;
        this.faseFlote = 0; this.faseMovimiento = 0;
        this.vidasMax = 40; this.vidas = 40; this.furiaActivada = false;

        // Un poquito mas lento en persecucion normal, manteniendo dash veloz y combos implacables
        this.velocidadBase = 2.45;
        this.comboActual = 0; this.esperaEntreCombos = 32; this.tickCombo = 0; this.telegrafoCarga = 0;
        this.telegrafoDash = 0; this.tiempoDash = 0; this.dashDirX = 1; this.dashDirY = 0; this.remateDashPendiente = false;
        this.estelaDash = [];

        // Animacion de golpeo cuerpo a cuerpo rompe-escudos + retroceso limpio
        this.timerGolpeMeleeMs = 0;
        this.duracionGolpeMeleeMs = 480;
        this.retardoPostGolpeMs = 0;
        this.golpeDirX = 1;
        this.golpeDirY = 0;
        this.particulasGolpe = [];
    }

    esFaseFuria() { return this.vidas <= this.vidasMax / 2; }

    siguienteCombo() {
        this.comboActual = (this.comboActual + 1) % 4;
        this.tickCombo = 0; this.telegrafoDash = 0; this.tiempoDash = 0; this.remateDashPendiente = false;
        this.esperaEntreCombos = this.esFaseFuria() ? 22 : 34;
    }

    activarGolpeMelee(objX, objY) {
        const cx = this.getCentroX(), cy = this.getCentroY();
        const vx = objX - cx, vy = objY - cy, dist = Math.hypot(vx, vy) || 1;
        this.golpeDirX = vx / dist;
        this.golpeDirY = vy / dist;
        this.timerGolpeMeleeMs = this.duracionGolpeMeleeMs;
        this.retardoPostGolpeMs = 580;

        if (this.tiempoDash > 0) {
            this.tiempoDash = 0;
            this.remateDashPendiente = true;
        }

        const ix = cx + this.golpeDirX * 72;
        const iy = cy + this.golpeDirY * 72;
        for (let i = 0; i < 24; i++) {
            const ang = Math.atan2(this.golpeDirY, this.golpeDirX) + (Math.random() - 0.5) * 2.1;
            const vel = 3.0 + Math.random() * 8.5;
            const vida = randInt(240, 520);
            this.particulasGolpe.push({
                x: ix + randInt(-12, 13),
                y: iy + randInt(-12, 13),
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel,
                tam: randInt(4, 9),
                tipo: i % 3,
                vidaMs: vida,
                vidaMaxMs: vida
            });
        }
        SoundFX.robotC0Melee();
    }

    dibujarGolpeMelee(ctx, cx, cy) {
        if (this.timerGolpeMeleeMs <= 0) return;
        const p = 1 - (this.timerGolpeMeleeMs / this.duracionGolpeMeleeMs);
        const ang = Math.atan2(this.golpeDirY, this.golpeDirX);
        const ext = Math.sin(Math.min(1, p * 1.45) * Math.PI) * 76;
        const alpha = clampAlpha((1 - p * 0.85) * 255);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);

        // Brazo piston cibernetico proyectandose hacia el jugador
        const armLen = 36 + ext;
        fillRect(ctx, 14, -12, armLen, 24, "#38465a");
        fillRect(ctx, 14, -9, armLen, 6, "#6d809c");
        strokeRect(ctx, 14, -12, armLen, 24, "#0b1018", 2);
        fillRect(ctx, 18, -3, Math.max(4, armLen - 8), 6, p < 0.45 ? "#ffff00" : "#ff2233");

        // Puño pesado de energia de Robot-C0
        const fx = 14 + armLen;
        fillRect(ctx, fx - 12, -26, 30, 52, "#2a3548");
        fillRect(ctx, fx - 6, -22, 18, 44, "#566882");
        strokeRect(ctx, fx - 12, -26, 30, 52, "#0b1018", 2.5);
        fillRect(ctx, fx + 12, -22, 10, 44, "#ff2233");
        fillRect(ctx, fx + 16, -16, 6, 32, "#ffff66");

        // Arco de corte / impacto rompe-escudos
        if (p < 0.78) {
            const pS = p / 0.78;
            const rArc = 68 + pS * 44;
            strokeArc(ctx, fx - rArc * 0.65, -rArc, rArc * 1.3, rArc * 2, -68, 136, rgba(255, 45, 55, (1 - pS) * 245), 9 * (1 - pS * 0.5));
            strokeArc(ctx, fx - rArc * 0.52, -rArc * 0.84, rArc * 1.04, rArc * 1.68, -62, 124, rgba(0, 245, 255, (1 - pS) * 240), 5 * (1 - pS * 0.4));
            strokeArc(ctx, fx - rArc * 0.42, -rArc * 0.72, rArc * 0.84, rArc * 1.44, -55, 110, rgba(255, 255, 210, (1 - pS) * 255), 3);
        }

        // Onda expansiva en el punto de choque
        if (p < 0.55) {
            const pI = p / 0.55;
            const rO = 16 + pI * 60;
            fillEllipse(ctx, fx + 14 - rO * 0.4, -rO * 0.4, rO * 0.8, rO * 0.8, rgba(255, 220, 90, (1 - pI) * 195));
            strokeEllipse(ctx, fx + 14 - rO, -rO, rO * 2, rO * 2, rgba(255, 70, 55, alpha), 3);
        }

        ctx.restore();
    }

    dibujar(ctx, bmp, enCombate = true) {
        const furia = this.esFaseFuria();
        const pGolpe = this.timerGolpeMeleeMs > 0 ? 1 - (this.timerGolpeMeleeMs / this.duracionGolpeMeleeMs) : 0;
        const lunge = this.timerGolpeMeleeMs > 0 ? Math.sin(Math.min(1, pGolpe * 1.6) * Math.PI) * 18 : 0;
        const drawX = Math.trunc(this.x + this.golpeDirX * lunge);
        const drawY = Math.trunc(this.y + this.golpeDirY * lunge) + Math.trunc(Math.sin(this.faseFlote) * 5);
        const cx = drawX + this.anchoVis / 2;
        const cy = drawY + this.altoVis / 2;

        // Estela luminosa durante la embestida rapida (Dash)
        for (const est of this.estelaDash) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, (est.vida / est.vidaMax) * 0.42);
            ctx.drawImage(bmp, est.idX * this.fw, est.idY * this.fh, this.fw, this.fh, Math.trunc(est.x), Math.trunc(est.y), this.anchoVis, this.altoVis);
            ctx.restore();
        }

        if (enCombate) {
            if (this.telegrafoDash > 0) {
                drawLine(ctx, cx, cy, cx + this.dashDirX * 360, cy + this.dashDirY * 360, Math.floor(this.telegrafoDash / 2) % 2 === 0 ? rgba(255, 255, 0, 195) : rgba(255, 35, 55, 195), 4);
                strokeEllipse(ctx, drawX + 12, drawY + 12, this.anchoVis - 24, this.altoVis - 24, Math.floor(this.telegrafoDash / 2) % 2 === 0 ? "#ffff00" : "#dc143c", 2.5);
                strokeEllipse(ctx, drawX + 4, drawY + 4, this.anchoVis - 8, this.altoVis - 8, "#ff4500", 2);
            } else if (this.tiempoDash > 0) {
                strokeEllipse(ctx, drawX + 8, drawY + 8, this.anchoVis - 16, this.altoVis - 16, "#00ffff", 3);
                strokeEllipse(ctx, drawX + 16, drawY + 16, this.anchoVis - 32, this.altoVis - 32, "#ffffff", 2);
            } else if (furia) {
                strokeEllipse(ctx, drawX + 16, drawY + 16, this.anchoVis - 32, this.altoVis - 32, Math.floor(this.retardo / 2) % 2 === 0 ? "#ff00ff" : "#00ffff", 2.5);
            }
        }

        ctx.drawImage(bmp, this.idX * this.fw, this.idY * this.fh, this.fw, this.fh, drawX, drawY, this.anchoVis, this.altoVis);

        if (enCombate && this.timerGolpeMeleeMs > 0) {
            this.dibujarGolpeMelee(ctx, cx, cy);
        }

        for (const pt of this.particulasGolpe) {
            const a = (pt.vidaMs / pt.vidaMaxMs) * 255;
            const col = pt.tipo === 0 ? rgba(255, 50, 50, a) : (pt.tipo === 1 ? rgba(0, 245, 255, a) : rgba(255, 230, 70, a));
            fillRect(ctx, pt.x - pt.tam / 2, pt.y - pt.tam / 2, pt.tam, pt.tam, col);
        }

        if (enCombate && this.telegrafoCarga > 0) {
            const r = 14 + (this.telegrafoCarga % 6) * 3;
            fillEllipse(ctx, cx - 9, cy - 29, 18, 18, Math.floor(this.telegrafoCarga / 2) % 2 === 0 ? "#ffff00" : "#00ffff");
            strokeEllipse(ctx, cx - r, cy - 20 - r, r * 2, r * 2, "#ff4500", 2);
        }
        if (enCombate) {
            const yB = Math.max(58, drawY - 22);
            fillRect(ctx, drawX, yB, this.anchoVis, 13, "#2f4f4f");
            fillRect(ctx, drawX, yB, Math.trunc((this.anchoVis * this.vidas) / this.vidasMax), 13, furia ? "#ff00ff" : (this.vidas > (this.vidasMax * 7) / 10 ? "#32cd32" : "#ffa500"));
            strokeRect(ctx, drawX, yB, this.anchoVis, 13, furia ? "#00ffff" : "#ffffff", 1.5);
            const segW = 26, sx = drawX + (this.anchoVis - (4 * segW + 18)) / 2;
            for (let i = 0; i < 4; i++) fillRect(ctx, sx + i * (segW + 6), yB + 16, segW, 4, i === this.comboActual ? (furia ? "#00ffff" : "#ffd700") : "#696969");
        }
    }

    animar(deltaMs = 33) {
        const furia = this.esFaseFuria();
        this.faseFlote += furia ? 0.17 : 0.11; this.faseMovimiento += furia ? 0.10 : 0.065;
        if (this.telegrafoCarga > 0) this.telegrafoCarga--;
        if (this.timerGolpeMeleeMs > 0) this.timerGolpeMeleeMs = Math.max(0, this.timerGolpeMeleeMs - deltaMs);
        if (this.retardoPostGolpeMs > 0) this.retardoPostGolpeMs = Math.max(0, this.retardoPostGolpeMs - deltaMs);

        for (let i = this.estelaDash.length - 1; i >= 0; i--) {
            if (--this.estelaDash[i].vida <= 0) this.estelaDash.splice(i, 1);
        }
        for (let i = this.particulasGolpe.length - 1; i >= 0; i--) {
            const pt = this.particulasGolpe[i];
            pt.x += pt.vx; pt.y += pt.vy; pt.vx *= 0.94; pt.vy *= 0.94; pt.vidaMs -= deltaMs;
            if (pt.vidaMs <= 0) this.particulasGolpe.splice(i, 1);
        }

        if (++this.retardo >= (this.tiempoDash > 0 || furia ? 3 : 4)) {
            this.retardo = 0;
            if (++this.idX > 3) { this.idX = 0; this.idY = (this.idY + 1) % 2; }
        }
    }

    perseguir(objX, objY, w, h) {
        const furia = this.esFaseFuria();
        const vx = objX - (this.x + this.anchoVis * 0.5), vy = objY - (this.y + this.altoVis * 0.5), dist = Math.hypot(vx, vy);

        if (this.retardoPostGolpeMs > 0) {
            // Retrocede ligeramente tras dar el golpe para no quedarse pegado encima del jugador
            if (this.retardoPostGolpeMs > 260) {
                this.x -= this.golpeDirX * 2.1;
                this.y -= this.golpeDirY * 2.1;
            }
        } else if (this.tiempoDash > 0) {
            if (this.tiempoDash % 2 === 0) {
                this.estelaDash.push({ x: this.x, y: this.y, idX: this.idX, idY: this.idY, vida: 10, vidaMax: 10 });
            }
            const velDash = furia ? 9.4 : 8.2;
            this.x += this.dashDirX * velDash; this.y += this.dashDirY * velDash;
            if (--this.tiempoDash === 0) this.remateDashPendiente = true;
        } else if (this.telegrafoDash > 0) {
            if (--this.telegrafoDash === 0) { this.tiempoDash = 19; SoundFX.robotC0Dash(); }
        } else if (dist > 6) {
            const nx = vx / dist, ny = vy / dist, onda = Math.sin(this.faseMovimiento) * 0.58;
            let vel = furia ? this.velocidadBase + 0.55 : this.velocidadBase;
            if (this.esperaEntreCombos === 0 && this.comboActual === 3) vel *= 0.3;
            else if (this.esperaEntreCombos === 0 && this.comboActual === 2) vel *= 1.08;
            const mx = nx - ny * onda, my = ny + nx * onda, norm = Math.hypot(mx, my) || 1;
            this.x += (mx / norm) * vel; this.y += (my / norm) * vel;
        }
        this.x = Math.max(10, Math.min(w - this.anchoVis - 10, this.x));
        this.y = Math.max(100, Math.min(h - this.altoVis - 10, this.y));
    }

    actualizarAtaque(objX, objY) {
        const furia = this.esFaseFuria();
        if (this.esperaEntreCombos > 0) {
            this.esperaEntreCombos--;
            if (this.esperaEntreCombos === 10 && this.comboActual !== 1) { this.telegrafoCarga = 12; SoundFX.robotC0Charge(); }
            return 0;
        }
        this.tickCombo++;
        let ev = 0;
        if (this.comboActual === 0) {
            if (this.tickCombo === 10) { ev = 1; if (furia) this.telegrafoCarga = 12; }
            else if (furia && this.tickCombo === 26) ev = 1;
            if (this.tickCombo >= (furia ? 34 : 18)) this.siguienteCombo();
        } else if (this.comboActual === 1) {
            if (this.tickCombo === 1) {
                const vx = objX - this.getCentroX(), vy = objY - this.getCentroY(), dist = Math.hypot(vx, vy) || 1;
                this.dashDirX = vx / dist; this.dashDirY = vy / dist;
                this.telegrafoDash = 16; this.remateDashPendiente = false;
                SoundFX.robotC0Charge();
            }
            if (this.remateDashPendiente) { this.remateDashPendiente = false; ev = 2; }
            if (this.tickCombo >= 48) this.siguienteCombo();
        } else if (this.comboActual === 2) {
            const sep = furia ? 8 : 10;
            if (this.tickCombo === 8) { ev = 3; this.telegrafoCarga = sep; }
            else if (this.tickCombo === 8 + sep) { ev = 3; this.telegrafoCarga = sep; }
            else if (this.tickCombo === 8 + sep * 2) { ev = 3; if (furia) this.telegrafoCarga = sep; }
            else if (furia && this.tickCombo === 8 + sep * 3) ev = 3;
            if (this.tickCombo >= 8 + sep * (furia ? 3 : 2) + 10) this.siguienteCombo();
        } else {
            if (this.tickCombo === 1) { this.telegrafoCarga = 14; SoundFX.robotC0Charge(); }
            else if (this.tickCombo === 14) { ev = 4; if (furia) this.telegrafoCarga = 12; }
            else if (this.tickCombo === 24) { ev = 6; } // Invoca combo de brazos del cielo y costados
            else if (furia && this.tickCombo === 30) ev = 5;
            if (this.tickCombo >= (furia ? 38 : 28)) this.siguienteCombo();
        }
        return ev;
    }

    recibirDano(cantidad = 1) {
        this.vidas = Math.max(0, this.vidas - cantidad);
        SoundFX.robotC0Hit();
        if (!this.furiaActivada && this.vidas > 0 && this.esFaseFuria()) {
            this.furiaActivada = true;
            SoundFX.robotC0Fury();
        }
    }
    getCentroX() { return Math.trunc(this.x + this.anchoVis / 2); }
    getCentroY() { return Math.trunc(this.y + this.altoVis / 2); }
    getRectangle() { return { x: Math.trunc(this.x) + 34, y: Math.trunc(this.y) + 26, w: this.anchoVis - 68, h: this.altoVis - 48 }; }
}

class ProyectilJefe {
    constructor(centroX, startY, velX = 0, velY = 10.5) {
        this.ancho = 42; this.alto = 62;
        this.x = centroX - this.ancho / 2; this.y = startY;
        this.dx = velX; this.dy = velY;
    }
    mover() { this.x += this.dx; this.y += this.dy; }
    dibujar(ctx, bmp) { ctx.drawImage(bmp, Math.trunc(this.x), Math.trunc(this.y), this.ancho, this.alto); }
    getRectangle() { return { x: Math.trunc(this.x) + 9, y: Math.trunc(this.y) + 9, w: this.ancho - 18, h: this.alto - 18 }; }
}

class JefeFinal {
    constructor(anchoVentana, bmpW, bmpH) {
        this.fw = bmpW / 3; this.fh = bmpH;
        this.ancho = 350; this.alto = 212;
        this.x = anchoVentana / 2 - this.ancho / 2; this.baseY = 20; this.y = 20;
        this.pasoParpadeo = 0; this.dx = 4.8;
        this.vidasMax = 280; this.vidas = 280; this.furiaActivada = false;
        this.contadorTiempo = 0; this.retardo = 0; this.faseFlote = 0;

        this.enEntrada = true; this.tiempoEntradaMs = 0; this.duracionEntradaMs = 4200;
        this.shakeGrietaHecho = false; this.shakeOndaHecho = false;
        this.sfxMatHecho = false; this.sfxBarHecho = false;
        this.seedEntrada = randInt(0, 1000);

        this.comboActual = 0; this.esperaEntreCombos = 26; this.tickCombo = 0; this.telegrafoCarga = 0;
    }

    esFaseFuria() { return this.vidas <= this.vidasMax / 2; }

    actualizarEntrada(deltaMs) {
        if (!this.enEntrada) return 0;
        this.tiempoEntradaMs += deltaMs; this.seedEntrada += 47; this.faseFlote += 0.1;
        let ev = 0;
        if (!this.shakeGrietaHecho && this.tiempoEntradaMs >= 180) { this.shakeGrietaHecho = true; ev = 1; }
        if (!this.sfxMatHecho && this.tiempoEntradaMs >= 1100) { this.sfxMatHecho = true; SoundFX.bossMaterialize(); }
        if (!this.shakeOndaHecho && this.tiempoEntradaMs >= 2450) { this.shakeOndaHecho = true; ev = 2; }
        if (!this.sfxBarHecho && this.tiempoEntradaMs >= 3100) { this.sfxBarHecho = true; SoundFX.bossBarCharge(); }
        if (this.tiempoEntradaMs >= this.duracionEntradaMs) {
            this.tiempoEntradaMs = this.duracionEntradaMs; this.enEntrada = false; this.y = this.baseY;
        }
        return ev;
    }

    dibujarEntrada(ctx, bmp) {
        const cx = this.x + this.ancho * 0.5, cyR = this.baseY + this.alto * 0.48, t = this.tiempoEntradaMs;
        if (t < 2750) {
            const ap = Math.max(0, Math.min(1, t < 1100 ? t / 1100 : (t > 2150 ? 1 - (t - 2150) / 600 : 1)));
            const rW = 24 + Math.trunc(ap * 420), rH = 6 + Math.trunc(ap * 94);
            fillEllipse(ctx, cx - rW / 2 - 22, cyR - rH / 2 - 14, rW + 44, rH + 28, rgba(0, 210, 255, ap * 115));
            fillEllipse(ctx, cx - rW / 2, cyR - rH / 2, rW, rH, rgba(10, 6, 26, ap * 235));
            strokeEllipse(ctx, cx - rW / 2, cyR - rH / 2, rW, rH, rgba(235, 65, 255, ap * 245), 4);
            strokeEllipse(ctx, cx - rW / 2 + 6, cyR - rH / 2 + 4, rW - 12, rH > 10 ? rH - 8 : 4, rgba(180, 252, 255, ap * 255), 2);
            for (let a = 0; a < 6; a++) {
                const ang = ((this.seedEntrada + a * 67) % 360) * 0.017453, largo = (74 + (a % 3) * 48) * ap;
                const xA = cx + Math.cos(ang) * (rW * 0.25), yA = cyR + Math.sin(ang) * (rH * 0.25);
                const xM = xA + Math.cos(ang) * largo * 0.55 + (((this.seedEntrada + a * 31) % 25) - 12);
                const yM = yA + Math.sin(ang) * largo * 0.55 + (((this.seedEntrada + a * 19) % 21) - 10);
                const xB = xA + Math.cos(ang + 0.18) * largo, yB = yA + Math.sin(ang + 0.18) * largo;
                drawLine(ctx, xA, yA, xM, yM, rgba(70, 240, 255, ap * 230), 2.5);
                drawLine(ctx, xM, yM, xB, yB, rgba(70, 240, 255, ap * 230), 2.5);
                drawLine(ctx, xA, yA, xM, yM, rgba(255, 255, 255, ap * 240), 1.5);
                drawLine(ctx, xM, yM, xB, yB, rgba(255, 255, 255, ap * 240), 1.5);
            }
        }
        if (t >= 1100) {
            const pD = Math.min(1, (t - 1100) / 1350), ease = 1 - Math.pow(1 - pD, 3), esc = 0.14 + ease * 0.86;
            const dW = Math.max(8, Math.trunc(this.ancho * esc)), dH = Math.max(8, Math.trunc(this.alto * esc));
            const dX = Math.trunc(cx - dW * 0.5), yIni = Math.trunc(cyR - dH * 0.5 - 28);
            const yFin = t >= 2450 ? Math.trunc(this.baseY + Math.sin(this.faseFlote) * 6) : this.baseY;
            const dY = Math.trunc(yIni + (yFin - yIni) * ease);
            if (t < 2650) {
                const pH = Math.max(0, Math.min(1, t < 2000 ? (t - 1100) / 900 : 1 - (t - 2000) / 650));
                const hW = Math.trunc(dW * 0.72);
                fillRect(ctx, cx - hW / 2, 0, hW, dY + dH - 20, rgba(80, 235, 255, pH * 90));
            }
            const frame = t >= 2650 ? 0 : (t >= 2450 ? 1 : 2);
            ctx.drawImage(bmp, frame * this.fw, 0, this.fw, this.fh, dX, dY, dW, dH);
            if (t < 2450) {
                fillEllipse(ctx, dX + 8, dY + 8, dW - 16, dH - 16, rgba(190, 250, 255, (1 - pD) * 185));
                const ang = t * 0.42, cA = rgba(0, 240, 255, 110 + pD * 130);
                strokeArc(ctx, dX - 16, dY - 12, dW + 32, dH + 24, ang, 100, cA, 3);
                strokeArc(ctx, dX - 16, dY - 12, dW + 32, dH + 24, ang + 180, 100, cA, 3);
            }
            if (t >= 2450 && t < 3350) {
                const pO = Math.min(1, (t - 2450) / 900), ox = dX + dW / 2, oy = dY + 56;
                if (pO < 0.65) {
                    const pOj = 1 - pO / 0.65, rH = 14 + Math.trunc(pOj * 80), rV = 10 + Math.trunc(pOj * 48);
                    fillRect(ctx, ox - rH, oy - 3, rH * 2, 7, rgba(255, 65, 95, pOj * 240));
                    fillRect(ctx, ox - 3, oy - rV, 7, rV * 2, rgba(255, 65, 95, pOj * 240));
                    fillEllipse(ctx, ox - 8, oy - 8, 16, 16, "#ffffff");
                }
                const r1 = 40 + Math.trunc(pO * 460), r2 = 20 + Math.trunc(pO * 330), aO = (1 - pO) * 245;
                strokeEllipse(ctx, cx - r1, cyR - r1 * 0.62, r1 * 2, r1 * 1.24, rgba(0, 245, 255, aO), 6 * (1 - pO * 0.55));
                strokeEllipse(ctx, cx - r2, cyR - r2 * 0.62, r2 * 2, r2 * 1.24, rgba(255, 55, 130, aO), 3.5);
            }
        }
        if (t >= 3100) {
            const pB = Math.min(1, (t - 3100) / 1000), lleno = Math.trunc(this.ancho * pB);
            fillRect(ctx, this.x, 10, this.ancho, 14, "#2f4f4f");
            if (lleno > 0) { fillRect(ctx, this.x, 10, lleno, 14, "#dc143c"); fillRect(ctx, this.x + lleno - 4, 10, 4, 14, "#ffffff"); }
            strokeRect(ctx, this.x, 10, this.ancho, 14, "#00ffff", 1.5);
            const segW = 22, sx = this.x + (this.ancho - (5 * segW + 24)) / 2, enc = Math.trunc(pB * 5);
            for (let i = 0; i < 5; i++) fillRect(ctx, sx + i * (segW + 6), 27, segW, 4, i < enc ? "#ffd700" : "#696969");
        }
    }

    dibujar(ctx, bmp) {
        if (this.enEntrada) { this.dibujarEntrada(ctx, bmp); return; }
        const furia = this.esFaseFuria();
        if (furia) {
            strokeEllipse(ctx, this.x + 10, this.y + 16, this.ancho - 20, this.alto - 30, Math.floor(this.contadorTiempo / 4) % 2 === 0 ? "#ff00ff" : "#00ffff", 2);
            strokeEllipse(ctx, this.x + 2, this.y + 8, this.ancho - 4, this.alto - 14, "#00bfff", 1.5);
        }
        const frame = this.telegrafoCarga > 0 ? 0 : [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 1][this.pasoParpadeo];
        ctx.drawImage(bmp, frame * this.fw, 0, this.fw, this.fh, Math.trunc(this.x), Math.trunc(this.y), this.ancho, this.alto);
        if (this.telegrafoCarga > 0) {
            const ox = this.getOjoX(), oy = this.getOjoY(), r = 10 + (this.telegrafoCarga % 6) * 3;
            fillEllipse(ctx, ox - 8, oy - 8, 16, 16, Math.floor(this.telegrafoCarga / 2) % 2 === 0 ? "#00ffff" : "#ffff00");
            strokeEllipse(ctx, ox - r, oy - r, r * 2, r * 2, "#ff4500", 2);
        }
        fillRect(ctx, this.x, 10, this.ancho, 14, "#2f4f4f");
        if (this.vidas > 0) fillRect(ctx, this.x, 10, Math.trunc((this.ancho * this.vidas) / this.vidasMax), 14, furia ? "#ff00ff" : "#dc143c");
        strokeRect(ctx, this.x, 10, this.ancho, 14, furia ? "#00ffff" : "#ffffff", 1.5);
        const segW = 22, sx = this.x + (this.ancho - (5 * segW + 24)) / 2;
        for (let i = 0; i < 5; i++) fillRect(ctx, sx + i * (segW + 6), 27, segW, 4, i === this.comboActual ? (furia ? "#00ffff" : "#ffd700") : "#696969");
    }

    animar() {
        const furia = this.esFaseFuria();
        this.faseFlote += furia ? 0.17 : 0.11; this.y = this.baseY + Math.sin(this.faseFlote) * (furia ? 12 : 9);
        this.contadorTiempo++; if (this.telegrafoCarga > 0) this.telegrafoCarga--;
        if (++this.retardo >= (furia ? 4 : 5)) { this.retardo = 0; this.pasoParpadeo = (this.pasoParpadeo + 1) % 11; }
    }

    mover(w, jugCX) {
        const furia = this.esFaseFuria();
        if (this.esperaEntreCombos === 0 && this.comboActual === 3) {
            const objX = jugCX - this.ancho / 2, dif = objX - this.x, vel = furia ? 8.2 : 6.4;
            this.x += Math.abs(dif) > vel ? (dif > 0 ? vel : -vel) : dif;
        } else {
            let f = furia ? 1.35 : 1;
            if (this.esperaEntreCombos === 0 && this.comboActual === 4) f *= 1.45;
            this.x += this.dx * f;
            if (this.x < 0) { this.x = 0; this.dx = Math.abs(this.dx); }
            else if (this.x + this.ancho > w) { this.x = w - this.ancho; this.dx = -Math.abs(this.dx); }
        }
        this.x = Math.max(0, Math.min(w - this.ancho, this.x));
        if (this.contadorTiempo % 210 === 0) this.dx = Math.max(-8.8, Math.min(8.8, this.dx + (this.dx > 0 ? 0.5 : -0.5)));
    }

    actualizarAtaque() {
        const furia = this.esFaseFuria();
        if (this.esperaEntreCombos > 0) {
            this.esperaEntreCombos--;
            if (this.esperaEntreCombos === 10) { this.telegrafoCarga = 12; SoundFX.bossFinalCharge(); }
            return 0;
        }
        this.tickCombo++;
        let ev = 0;
        if (this.comboActual === 0) {
            if (this.tickCombo === 10) { ev = 1; if (furia) this.telegrafoCarga = 12; }
            else if (furia && this.tickCombo === 24) ev = 6;
            else if (furia && this.tickCombo === 34) ev = 1;
            if (this.tickCombo >= (furia ? 42 : 18)) this.siguienteCombo();
        } else if (this.comboActual === 1) {
            const sep = furia ? 18 : 22;
            if (this.tickCombo === 6) { ev = 6; this.telegrafoCarga = sep; }
            else if (this.tickCombo === 6 + sep) { ev = 7; if (furia) this.telegrafoCarga = sep; }
            else if (furia && this.tickCombo === 6 + sep * 2) ev = 7;
            if (this.tickCombo >= 6 + sep * (furia ? 2 : 1) + 14) this.siguienteCombo();
        } else if (this.comboActual === 2) {
            const paso = furia ? 12 : 15;
            if (this.tickCombo === paso) ev = 2;
            else if (this.tickCombo === paso * 2) ev = 3;
            else if (this.tickCombo === paso * 3) ev = 2;
            else if (furia && this.tickCombo === paso * 4) ev = 3;
            if (this.tickCombo >= paso * (furia ? 4 : 3) + 6) this.siguienteCombo();
        } else if (this.comboActual === 3) {
            const sep = furia ? 8 : 10;
            if (this.tickCombo === 6) { ev = 4; this.telegrafoCarga = sep; }
            else if (this.tickCombo === 6 + sep) { ev = 4; this.telegrafoCarga = sep; }
            else if (this.tickCombo === 6 + sep * 2) { ev = 4; this.telegrafoCarga = sep; }
            else if (this.tickCombo === 6 + sep * 3) ev = 6;
            if (this.tickCombo >= 6 + sep * 3 + 12) this.siguienteCombo();
        } else {
            const sep = furia ? 12 : 15;
            if (this.tickCombo === sep) ev = 2;
            else if (this.tickCombo === sep * 2) { ev = 2; this.telegrafoCarga = sep; }
            else if (this.tickCombo === sep * 3) ev = 5;
            else if (furia && this.tickCombo === sep * 4) ev = 3;
            if (this.tickCombo >= sep * (furia ? 4 : 3) + 12) this.siguienteCombo();
        }
        return ev;
    }

    siguienteCombo() { this.comboActual = (this.comboActual + 1) % 5; this.tickCombo = 0; this.esperaEntreCombos = this.esFaseFuria() ? 20 : 32; }
    recibirDano(c) {
        this.vidas = Math.max(0, this.vidas - c);
        SoundFX.bossFinalHit();
        if (!this.furiaActivada && this.vidas > 0 && this.esFaseFuria()) {
            this.furiaActivada = true;
            SoundFX.bossFinalFury();
        }
    }
    getRectangle() { return { x: Math.trunc(this.x) + 28, y: Math.trunc(this.y) + 22, w: this.ancho - 56, h: this.alto - 44 }; }
    getCanonIzqX() { return Math.trunc(this.x) + 88; }
    getCanonDerX() { return Math.trunc(this.x) + this.ancho - 88; }
    getCanonY() { return Math.trunc(this.y) + this.alto - 34; }
    getOjoX() { return Math.trunc(this.x) + this.ancho / 2; }
    getOjoY() { return Math.trunc(this.y) + 56; }
}

// =========================================================
// EFECTOS ESPECIALES: ORBE ESCUDO, MINA SUBTERRANEA, RAYO, EXPLOSION
// =========================================================
class OrbeEscudo {
    constructor(cx, cy) {
        this.ancho = 44; this.alto = 44; this.x = cx - 22; this.y = cy - 22;
        this.tiempoMaxMs = 9000; this.tiempoVidaMs = 9000; this.fase = randInt(0, 60) * 0.1;
    }
    actualizar(deltaMs) { this.tiempoVidaMs -= deltaMs; this.fase += 0.18; }
    expirado() { return this.tiempoVidaMs <= 0; }
    getCentroX() { return this.x + 22; }
    getCentroY() { return this.y + 22; }
    dibujar(ctx) {
        if (this.tiempoVidaMs < 2000 && Math.floor(this.tiempoVidaMs / 95) % 2 === 0) return;
        const bob = Math.trunc(Math.sin(this.fase) * 5), cx = this.x + 22, cy = this.y + 22 + bob, sw = 28 - Math.trunc(bob / 2);
        fillEllipse(ctx, cx - sw / 2, this.y + 48, sw, 8, "#000");
        fillEllipse(ctx, cx - 28, cy - 28, 56, 56, rgba(0, 220, 255, 62));
        fillEllipse(ctx, cx - 18, cy - 18, 36, 36, "#1e90ff");
        fillEllipse(ctx, cx - 14, cy - 14, 28, 28, "#00bfff");
        fillEllipse(ctx, cx - 9, cy - 9, 18, 18, "#00ffff");
        fillEllipse(ctx, cx - 6, cy - 8, 8, 8, "#ffffff");
        const ang = this.fase * 57.2958;
        strokeArc(ctx, cx - 23, cy - 23, 46, 46, ang, 110, "#00ffff", 2.5);
        strokeArc(ctx, cx - 23, cy - 23, 46, 46, ang + 180, 110, "#ffffff", 1.5);
        const fW = this.tiempoVidaMs > 0 ? Math.trunc((42 * this.tiempoVidaMs) / this.tiempoMaxMs) : 0;
        fillRect(ctx, cx - 21, this.y + 58, 42, 5, "#2f4f4f");
        fillRect(ctx, cx - 21, this.y + 58, fW, 5, this.tiempoVidaMs < 2000 ? "#ffff00" : "#00ffff");
    }
    getRectangle() { return { x: this.x - 6, y: this.y - 6, w: 56, h: 56 }; }
}

class MinaDesierto {
    constructor(cx, cy) {
        this.x = cx; this.y = cy;
        this.destinoX = cx; this.destinoY = cy;
        this.estado = 0;
        this.tiempoEstadoMs = 0;
        this.tiempoExplosionMs = 0;
        this.faseLuz = randInt(0, 60) * 0.1;
        this.desactivada = false;
        this.particulasArena = [];
    }

    agregarArena(cx, cy, cant, haciaAdentro) {
        for (let i = 0; i < cant; i++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = haciaAdentro ? randInt(16, 36) : randInt(2, 10);
            const vel = haciaAdentro ? -(0.9 + Math.random() * 1.4) : (1.2 + Math.random() * 2.8);
            const vida = randInt(320, 640);
            this.particulasArena.push({
                x: cx + Math.cos(ang) * dist,
                y: cy + Math.sin(ang) * dist * 0.5,
                vx: Math.cos(ang) * vel,
                vy: Math.sin(ang) * vel * 0.45 - (haciaAdentro ? 0.3 : 1.7),
                tam: randInt(3, 7),
                tono: i % 3,
                vidaMs: vida,
                vidaMaxMs: vida,
                grav: haciaAdentro ? 0.04 : 0.15
            });
        }
    }

    iniciarAbsorcion(nuevoX, nuevoY) {
        if (this.estado !== 0 || this.desactivada) return false;
        this.estado = 3;
        this.tiempoEstadoMs = 0;
        this.destinoX = nuevoX;
        this.destinoY = nuevoY;
        this.agregarArena(this.x, this.y, 16, true);
        SoundFX.mineSink();
        return true;
    }

    actualizar(deltaMs) {
        for (let i = this.particulasArena.length - 1; i >= 0; i--) {
            const p = this.particulasArena[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += p.grav;
            p.vx *= 0.96;
            p.vidaMs -= deltaMs;
            if (p.vidaMs <= 0) this.particulasArena.splice(i, 1);
        }

        if (this.estado === 0 && !this.desactivada) {
            this.faseLuz += 0.14;
        } else if (this.estado === 1) {
            this.tiempoExplosionMs += deltaMs;
            if (this.tiempoExplosionMs >= 720) this.estado = 2;
        } else if (this.estado === 3) {
            this.tiempoEstadoMs += deltaMs;
            this.faseLuz += 0.35;
            if (randInt(0, 3) === 0) this.agregarArena(this.x, this.y, 2, true);
            if (this.tiempoEstadoMs >= 780) {
                this.estado = 4;
                this.tiempoEstadoMs = 0;
            }
        } else if (this.estado === 4) {
            this.tiempoEstadoMs += deltaMs;
            if (this.tiempoEstadoMs >= 540) {
                this.x = this.destinoX;
                this.y = this.destinoY;
                this.estado = 5;
                this.tiempoEstadoMs = 0;
                this.agregarArena(this.x, this.y, 20, false);
                SoundFX.mineEmerge();
            }
        } else if (this.estado === 5) {
            this.tiempoEstadoMs += deltaMs;
            this.faseLuz += 0.28;
            if (this.tiempoEstadoMs < 500 && randInt(0, 3) === 0) this.agregarArena(this.x, this.y, 2, false);
            if (this.tiempoEstadoMs >= 860) {
                this.estado = 0;
                this.tiempoEstadoMs = 0;
                this.faseLuz = 0;
            }
        }
    }

    detonar() { if (this.estado === 0) { this.estado = 1; this.tiempoExplosionMs = 0; } }
    desactivar() {
        this.desactivada = true;
        if (this.estado === 3 || this.estado === 4 || this.estado === 5) {
            this.estado = 0;
            this.tiempoEstadoMs = 0;
            this.particulasArena = [];
        }
    }
    estaArmada() { return this.estado === 0 && !this.desactivada; }
    puedeTransportarse() { return this.estado === 0 && !this.desactivada; }
    getRectangle() { return { x: this.x - 20, y: this.y - 12, w: 40, h: 24 }; }

    dibujarCuerpoMina(ctx, cx, cy, escala, soloVerde = false, alertaFuerte = false) {
        if (escala <= 0.06) return;
        ctx.save();
        ctx.translate(Math.round(cx), Math.round(cy));
        ctx.scale(escala, escala);
        fillEllipse(ctx, -22, -7, 44, 19, "#8b4513");
        fillEllipse(ctx, -17, -9, 34, 17, "#2f4f4f");
        strokeEllipse(ctx, -17, -9, 34, 17, "#000", 1.5);
        fillRect(ctx, -20, -2, 5, 4, "#808080");
        fillRect(ctx, 15, -2, 5, 4, "#808080");
        fillRect(ctx, -2, -12, 5, 4, "#808080");
        if (soloVerde) {
            fillEllipse(ctx, -4, -4, 8, 8, "#32cd32");
        } else {
            const p = alertaFuerte || Math.sin(this.faseLuz) > 0.2;
            fillEllipse(ctx, -5, -6, 10, 9, p ? "#ff0000" : "#8b0000");
            if (p) {
                fillEllipse(ctx, -2, -4, 4, 4, "#ffff00");
                strokeEllipse(ctx, -22, -13, 44, 24, "#ff4500", 2);
            }
        }
        ctx.restore();
    }

    dibujarParticulasArena(ctx) {
        for (const p of this.particulasArena) {
            const a = (p.vidaMs / p.vidaMaxMs) * 235;
            const col = p.tono === 0 ? rgba(232, 186, 118, a) : (p.tono === 1 ? rgba(176, 120, 58, a) : rgba(112, 68, 28, a));
            fillRect(ctx, p.x - p.tam / 2, p.y - p.tam / 2, p.tam, p.tam, col);
        }
    }

    dibujarSuelo(ctx) {
        const { x, y } = this;
        if (this.estado === 0) {
            this.dibujarCuerpoMina(ctx, x, y, 1, this.desactivada, false);
        } else if (this.estado === 1 || this.estado === 2) {
            fillEllipse(ctx, x - 28, y - 13, 56, 26, "#000");
            fillEllipse(ctx, x - 19, y - 8, 38, 16, "#8b4513");
            fillRect(ctx, x - 30, y + 5, 5, 4, "#000");
            fillRect(ctx, x + 25, y - 7, 5, 4, "#000");
            fillRect(ctx, x - 9, y + 12, 6, 4, "#696969");
        } else if (this.estado === 3) {
            const p = Math.min(1, this.tiempoEstadoMs / 780);
            const rPozo = Math.max(4, Math.sin(p * Math.PI) * 34 + (1 - p) * 10);
            const ang = this.faseLuz * 58;

            fillEllipse(ctx, x - rPozo * 1.25, y - rPozo * 0.56, rPozo * 2.5, rPozo * 1.12, rgba(160, 108, 48, 160));
            fillEllipse(ctx, x - rPozo, y - rPozo * 0.44, rPozo * 2, rPozo * 0.88, rgba(38, 20, 8, 225));
            strokeArc(ctx, x - rPozo * 1.15, y - rPozo * 0.5, rPozo * 2.3, rPozo, ang, 115, rgba(242, 204, 138, 210), 2.5);
            strokeArc(ctx, x - rPozo * 0.82, y - rPozo * 0.36, rPozo * 1.64, rPozo * 0.72, -ang * 1.3, 120, rgba(255, 110, 40, 190), 2);

            const esc = Math.max(0.05, 1 - p * 0.96);
            const jit = Math.sin(p * 34) * (1 - p) * 3;
            this.dibujarCuerpoMina(ctx, x + jit, y + p * 10, esc, false, true);
        } else if (this.estado === 5) {
            const p = Math.min(1, this.tiempoEstadoMs / 860);
            const ang = -this.faseLuz * 52;
            if (p < 0.35) {
                const pA = p / 0.35;
                const rM = 12 + pA * 26;
                const jit = Math.floor(this.tiempoEstadoMs / 45) % 2 === 0 ? 2 : -2;
                fillEllipse(ctx, x - rM + jit, y - rM * 0.46, rM * 2, rM * 0.92, rgba(145, 94, 40, 195));
                fillEllipse(ctx, x - rM * 0.65, y - rM * 0.28, rM * 1.3, rM * 0.56, rgba(46, 24, 10, 220));
                strokeEllipse(ctx, x - rM * 1.1, y - rM * 0.5, rM * 2.2, rM, rgba(255, 120, 40, 140 + pA * 100), 2);
            } else {
                const pE = (p - 0.35) / 0.65;
                const rH = (1 - pE) * 30 + 14;
                fillEllipse(ctx, x - rH * 1.2, y - rH * 0.52, rH * 2.4, rH * 1.04, rgba(168, 114, 52, (1 - pE * 0.55) * 190));
                fillEllipse(ctx, x - rH * 0.85, y - rH * 0.36, rH * 1.7, rH * 0.72, rgba(38, 20, 8, (1 - pE * 0.7) * 210));
                strokeArc(ctx, x - rH * 1.15, y - rH * 0.5, rH * 2.3, rH, ang, 115, rgba(242, 204, 138, (1 - pE * 0.6) * 210), 2);
                const esc = 0.22 + pE * 0.78;
                const yOff = (1 - pE) * 13 - Math.sin(pE * Math.PI) * 5;
                this.dibujarCuerpoMina(ctx, x, y + yOff, esc, false, true);
            }
        }
        this.dibujarParticulasArena(ctx);
    }

    dibujarExplosion(ctx) {
        if (this.estado !== 1) return;
        const { x, y } = this, p = Math.min(1, this.tiempoExplosionMs / 720), rO = 16 + Math.trunc(p * 70);
        strokeEllipse(ctx, x - rO, y - (rO * 3) / 4, rO * 2, (rO * 3) / 2, p < 0.45 ? "#ffff00" : "#ff4500", 2.5);
        if (p < 0.65) {
            const rf = 18 + Math.trunc(Math.sin((p / 0.65) * Math.PI) * 44), rc = Math.trunc(rf * 0.62);
            fillEllipse(ctx, x - rf, y - rf, rf * 2, rf * 2, rgba(255, 85, 10, 195));
            fillEllipse(ctx, x - rc, y - rc, rc * 2, rc * 2, rgba(255, 225, 45, 225));
            if (p < 0.25) { const rw = Math.trunc(rf * 0.36); fillEllipse(ctx, x - rw, y - rw, rw * 2, rw * 2, "#ffffff"); }
        } else {
            const ph = (p - 0.65) / 0.35, rh = 24 - Math.trunc(ph * 15);
            if (rh > 3) {
                fillEllipse(ctx, x - rh - 10, y - rh - Math.trunc(ph * 20), rh * 2, rh * 2, "#696969");
                fillEllipse(ctx, x - rh + 12, y - rh - Math.trunc(ph * 26), (rh * 3) / 2, (rh * 3) / 2, "#808080");
            }
        }
        const dC = 12 + Math.trunc(p * 62), gY = Math.trunc(p * p * 24);
        for (let k = 0; k < 8; k++) {
            const ang = k * 0.785398 + 0.25, tam = p < 0.5 ? 7 : 5;
            fillRect(ctx, x + Math.trunc(Math.cos(ang) * dC) - tam / 2, y + Math.trunc(Math.sin(ang) * dC * 0.75) + gY - 8 - tam / 2, tam, tam, k % 2 === 0 ? "#ffff00" : "#ff4500");
        }
    }
}

class RayoGigante {
    constructor(x1, y1, x2, y2, furia) {
        this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2;
        this.tiempoMs = 0; this.duracionAvisoMs = furia ? 560 : 740; this.duracionRayoMs = 460;
        this.shakeActivado = false; this.seedZig = randInt(0, 1000);
        SoundFX.lightningWarn();
    }
    actualizar(deltaMs) { this.tiempoMs += deltaMs; if (this.tiempoMs >= this.duracionAvisoMs) this.seedZig += 37; }
    recienImpacto() { if (!this.shakeActivado && this.tiempoMs >= this.duracionAvisoMs) { this.shakeActivado = true; return true; } return false; }
    estaDanando() { return this.tiempoMs >= this.duracionAvisoMs && this.tiempoMs <= this.duracionAvisoMs + 320; }
    expirado() { return this.tiempoMs >= this.duracionAvisoMs + this.duracionRayoMs; }
    impactaRectangulo(r) {
        if (!this.estaDanando()) return false;
        const px = r.x + r.w / 2, py = r.y + r.h / 2, vx = this.x2 - this.x1, vy = this.y2 - this.y1, len2 = vx * vx + vy * vy;
        if (len2 < 1) return false;
        const t = Math.max(0, Math.min(1, ((px - this.x1) * vx + (py - this.y1) * vy) / len2));
        return Math.hypot(px - (this.x1 + t * vx), py - (this.y1 + t * vy)) <= 28;
    }
    dibujar(ctx) {
        const sueloY = 530, gx = Math.trunc(this.x1 + (this.x2 - this.x1) * (this.y2 !== this.y1 ? (sueloY - this.y1) / (this.y2 - this.y1) : 1));
        if (this.tiempoMs < this.duracionAvisoMs) {
            const f = Math.floor(this.tiempoMs / 65) % 2 === 0;
            drawLine(ctx, this.x1, this.y1, this.x2, this.y2, f ? rgba(255, 65, 65, 190) : "#ffff00", 3);
            strokeEllipse(ctx, gx - 28, sueloY - 12, 56, 24, f ? "#ff0000" : "#ffff00", 2);
            strokeEllipse(ctx, gx - 16, sueloY - 7, 32, 14, "#ff4500", 1.5);
            fillEllipse(ctx, this.x1 - 10, 4, 20, 20, f ? "#ffff00" : "#dc143c");
            return;
        }
        const segs = 9, vx = this.x2 - this.x1, vy = this.y2 - this.y1, len = Math.hypot(vx, vy) || 1;
        const pX = -vy / len, pY = vx / len, pts = [];
        for (let i = 0; i <= segs; i++) {
            const j = i > 0 && i < segs ? ((this.seedZig + i * 73) % 41) - 20 : 0;
            pts.push([this.x1 + vx * (i / segs) + pX * j, this.y1 + vy * (i / segs) + pY * j]);
        }
        const trace = (col, lw) => {
            ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.lineJoin = "round";
            ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
            ctx.stroke();
        };
        trace(rgba(0, 210, 255, 115), 28); trace(rgba(135, 245, 255, 210), 13); trace("#ffffff", 5);
        fillEllipse(ctx, gx - 48, sueloY - 22, 96, 44, rgba(70, 210, 255, 72));
        fillEllipse(ctx, gx - 24, sueloY - 11, 48, 22, "#00ffff");
        fillEllipse(ctx, gx - 12, sueloY - 6, 24, 12, "#ffffff");
    }
}

class ExplosionJefe {
    constructor(tipo, drawX, drawY, w, h) {
        this.tipoJefe = tipo; this.x = drawX; this.y = drawY; this.ancho = w; this.alto = h;
        this.tiempoMs = 0; this.climaxDisparado = false; this.seedArco = randInt(0, 1000);
        this.estallidos = []; this.particulas = [];
        this.tiempoClimaxMs = tipo === 0 ? 1850 : 2550;
        this.duracionTotalMs = tipo === 0 ? 2600 : 3600;
        const n = tipo === 0 ? 11 : 16;
        for (let i = 0; i < n; i++) {
            this.estallidos.push({
                relX: (tipo === 0 ? 0.18 : 0.12) + Math.random() * (tipo === 0 ? 0.65 : 0.76),
                relY: (tipo === 0 ? 0.15 : 0.18) + Math.random() * (tipo === 0 ? 0.68 : 0.64),
                inicioMs: (tipo === 0 ? 80 : 70) + i * (tipo === 0 ? 145 : 135),
                duracionMs: tipo === 0 ? 460 : 520,
                radioMax: (tipo === 0 ? 30 : 36) + randInt(0, tipo === 0 ? 26 : 32),
                estilo: tipo === 0 ? (i % 3 === 0 ? 1 : 0) : i % 3,
                sacudio: false
            });
        }
    }

    agregarChispas(cx, cy, cant, vMin, vMax, esFinal) {
        for (let i = 0; i < cant; i++) {
            const ang = Math.random() * Math.PI * 2, vel = vMin + Math.random() * (vMax - vMin);
            const vida = esFinal ? randInt(650, 1100) : randInt(380, 680);
            this.particulas.push({
                x: cx + randInt(-15, 16), y: cy + randInt(-15, 16),
                vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel - (esFinal ? 1.8 : 0.8),
                tam: esFinal ? randInt(4, 11) : randInt(3, 8), tipoColor: randInt(0, 4), vidaMs: vida, vidaMaxMs: vida
            });
        }
    }

    actualizar(deltaMs) {
        this.tiempoMs += deltaMs; this.seedArco += 41;
        let sh = 0; const cx = this.x + this.ancho * 0.5, cy = this.y + this.alto * 0.5;
        for (const e of this.estallidos) {
            if (!e.sacudio && this.tiempoMs >= e.inicioMs) {
                e.sacudio = true; sh = 1; SoundFX.bossExplosionStep();
                this.agregarChispas(this.x + this.ancho * e.relX, this.y + this.alto * e.relY, this.tipoJefe === 1 ? 8 : 6, 2.5, 7.5, false);
            }
        }
        if (!this.climaxDisparado && this.tiempoMs >= this.tiempoClimaxMs) {
            this.climaxDisparado = true; sh = 2; SoundFX.bossExplosionFinal();
            this.agregarChispas(cx, cy, this.tipoJefe === 1 ? 56 : 42, 3.5, 13.5, true);
        }
        for (let i = this.particulas.length - 1; i >= 0; i--) {
            const p = this.particulas[i];
            p.x += p.vx; p.y += p.vy; p.vy += 0.24; p.vx *= 0.985; p.vidaMs -= deltaMs;
            if (p.vidaMs <= 0) this.particulas.splice(i, 1);
        }
        return sh;
    }

    terminada() { return this.tiempoMs >= this.duracionTotalMs; }

    dibujar(ctx, bmpJefe, wP, hP) {
        const cx = this.x + this.ancho * 0.5, cy = this.y + this.alto * 0.5;
        if (this.tiempoMs < this.tiempoClimaxMs) {
            const pPre = this.tiempoMs / this.tiempoClimaxMs, amp = 3 + Math.trunc(pPre * 11);
            const jx = Math.trunc(((this.seedArco % 5) - 2) * amp / 2), jy = Math.trunc(((Math.floor(this.seedArco / 3) % 5) - 2) * amp / 2);
            const dx = Math.trunc(this.x) + jx, dy = Math.trunc(this.y) + jy;
            if (bmpJefe) {
                const cols = this.tipoJefe === 0 ? 4 : 3, filas = this.tipoJefe === 0 ? 2 : 1;
                const fw = bmpJefe.width / cols, fh = bmpJefe.height / filas;
                const fr = this.tipoJefe === 0 ? Math.floor(this.tiempoMs / 80) % 4 : Math.floor(this.tiempoMs / 90) % 3;
                ctx.drawImage(bmpJefe, fr * fw, 0, fw, fh, dx, dy, this.ancho, this.alto);
            }
            if (Math.floor(this.tiempoMs / 55) % 2 === 0) {
                fillEllipse(ctx, dx + 12, dy + 12, this.ancho - 24, this.alto - 24, this.tipoJefe === 0 ? rgba(80, 235, 255, 55 + pPre * 115) : rgba(255, 220, 120, 55 + pPre * 115));
            }
            const colA = this.tipoJefe === 0 ? "#00ffff" : rgba(255, 90, 220, 240);
            for (let a = 0; a < (this.tipoJefe === 1 ? 5 : 4); a++) {
                const ang = ((this.seedArco + a * 97) % 360) * 0.017453, xA = cx + jx, yA = cy + jy;
                const xM = xA + Math.cos(ang) * (this.ancho * 0.28) + (((this.seedArco + a * 29) % 21) - 10);
                const yM = yA + Math.sin(ang) * (this.alto * 0.28) + (((this.seedArco + a * 43) % 21) - 10);
                const xB = xA + Math.cos(ang + 0.22) * (this.ancho * 0.56), yB = yA + Math.sin(ang + 0.22) * (this.alto * 0.56);
                drawLine(ctx, xA, yA, xM, yM, colA, 3); drawLine(ctx, xM, yM, xB, yB, colA, 3);
                drawLine(ctx, xA, yA, xM, yM, "#fff", 1.5); drawLine(ctx, xM, yM, xB, yB, "#fff", 1.5);
            }
            const iniI = this.tiempoClimaxMs - 650;
            if (this.tiempoMs >= iniI) {
                const pI = Math.min(1, (this.tiempoMs - iniI) / 650), rC = Math.trunc((1 - pI) * (this.ancho * 0.72)) + 16;
                strokeEllipse(ctx, cx - rC, cy - rC, rC * 2, rC * 2, this.tipoJefe === 0 ? rgba(0, 240, 255, 230) : rgba(255, 215, 60, 240), 4);
                const nR = this.tipoJefe === 1 ? 10 : 6, lR = pI * (this.tipoJefe === 1 ? 260 : 170);
                for (let r = 0; r < nR; r++) {
                    const ang = pI * 1.4 + r * ((Math.PI * 2) / nR);
                    drawLine(ctx, cx, cy, cx + Math.cos(ang) * lR, cy + Math.sin(ang) * lR, rgba(255, 255, 220, pI * 235), 4 + pI * 5);
                }
                const rN = 10 + Math.trunc(pI * (this.tipoJefe === 1 ? 58 : 40));
                fillEllipse(ctx, cx - rN, cy - rN, rN * 2, rN * 2, rgba(255, 255, 255, pI * 245));
            }
        }
        for (const e of this.estallidos) {
            const dt = this.tiempoMs - e.inicioMs;
            if (dt < 0 || dt > e.duracionMs) continue;
            const p = dt / e.duracionMs, ex = this.x + this.ancho * e.relX, ey = this.y + this.alto * e.relY;
            const rad = 8 + Math.trunc(Math.sin(p * Math.PI) * e.radioMax), a = (1 - p) * 240;
            const c1 = e.estilo === 1 ? rgba(0, 210, 255, a) : (e.estilo === 2 ? rgba(230, 45, 195, a) : rgba(255, 95, 15, a));
            const c2 = e.estilo === 1 ? rgba(210, 255, 255, a) : (e.estilo === 2 ? rgba(255, 210, 255, a) : rgba(255, 235, 70, a));
            fillEllipse(ctx, ex - rad, ey - rad, rad * 2, rad * 2, c1);
            fillEllipse(ctx, ex - rad * 0.6, ey - rad * 0.6, rad * 1.2, rad * 1.2, c2);
            if (p < 0.35) fillEllipse(ctx, ex - rad / 3, ey - rad / 3, (rad * 2) / 3, (rad * 2) / 3, "#fff");
            const rR = 10 + p * (e.radioMax * 1.65);
            strokeEllipse(ctx, ex - rR, ey - rR, rR * 2, rR * 2, rgba(255, 240, 160, a), 2);
        }
        if (this.tiempoMs >= this.tiempoClimaxMs) {
            const pP = Math.min(1, (this.tiempoMs - this.tiempoClimaxMs) / (this.duracionTotalMs - this.tiempoClimaxMs));
            if (pP < 0.42) fillRect(ctx, 0, 0, wP, hP, this.tipoJefe === 1 ? rgba(255, 252, 235, (1 - pP / 0.42) * 235) : rgba(190, 248, 255, (1 - pP / 0.42) * 165));
            const rB = 24 + Math.trunc(pP * (this.tipoJefe === 1 ? 260 : 170)), aB = (1 - pP) * 220;
            fillEllipse(ctx, cx - rB, cy - rB, rB * 2, rB * 2, this.tipoJefe === 1 ? rgba(255, 190, 40, aB) : rgba(0, 200, 255, aB));
            fillEllipse(ctx, cx - rB * 0.55, cy - rB * 0.55, rB * 1.1, rB * 1.1, this.tipoJefe === 1 ? rgba(255, 255, 220, aB + 20) : rgba(220, 255, 255, aB + 20));
            const maxO = this.tipoJefe === 1 ? 560 : 340, rO1 = 20 + pP * maxO, rO2 = 10 + pP * maxO * 0.78, aO = (1 - pP) * 255;
            strokeEllipse(ctx, cx - rO1, cy - rO1 * 0.72, rO1 * 2, rO1 * 1.44, this.tipoJefe === 1 ? rgba(255, 215, 45, aO) : rgba(0, 245, 255, aO), 6 * (1 - pP * 0.6));
            strokeEllipse(ctx, cx - rO2, cy - rO2 * 0.72, rO2 * 2, rO2 * 1.44, this.tipoJefe === 1 ? rgba(90, 255, 200, aO) : rgba(255, 225, 80, aO), 3.5);
        }
        for (const p of this.particulas) {
            const a = (p.vidaMs / p.vidaMaxMs) * 255;
            const col = p.tipoColor === 0 ? rgba(255, 205, 40, a) : (p.tipoColor === 1 ? rgba(55, 240, 255, a) : (p.tipoColor === 2 ? rgba(110, 120, 130, a) : rgba(255, 255, 240, a)));
            fillRect(ctx, p.x - p.tam / 2, p.y - p.tam / 2, p.tam, p.tam, col);
        }
    }
}

class MenuJuego {
    constructor() {
        this.opcionSeleccionada = 0;
        this.botones = [
            { x: 390, y: 265, w: 300, h: 74 },
            { x: 390, y: 360, w: 300, h: 74 },
            { x: 390, y: 455, w: 300, h: 74 }
        ];
    }
    verificarClick(x, y) {
        for (let i = 0; i < 3; i++) if (pointInRect(x, y, this.botones[i])) { this.opcionSeleccionada = i; return i; }
        return -1;
    }
    actualizarHover(x, y) {
        for (let i = 0; i < 3; i++) if (pointInRect(x, y, this.botones[i])) { this.opcionSeleccionada = i; return; }
    }
    moverSeleccion(t) { if (t === "W") this.opcionSeleccionada = (this.opcionSeleccionada + 2) % 3; if (t === "S") this.opcionSeleccionada = (this.opcionSeleccionada + 1) % 3; }
    dibujar(ctx, menuBg, btnIni, btnInst, btnPunt, w, h) {
        if (menuBg) ctx.drawImage(menuBg, 0, 0, w, h);
        const imgs = [btnIni, btnInst, btnPunt];
        for (let i = 0; i < 3; i++) {
            const b = this.botones[i], sel = i === this.opcionSeleccionada, pad = sel ? 6 : 0;
            if (sel) {
                fillRect(ctx, b.x - pad - 4, b.y - pad - 4, b.w + (pad + 4) * 2, b.h + (pad + 4) * 2, rgba(0, 230, 255, 45));
                strokeRect(ctx, b.x - pad - 3, b.y - pad - 3, b.w + (pad + 3) * 2, b.h + (pad + 3) * 2, "#ffd700", 3);
            }
            if (imgs[i]) ctx.drawImage(imgs[i], b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
        }
    }
}