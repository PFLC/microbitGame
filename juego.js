'use strict'

/* ============================================================
   MICRO NAVE · juego básico en JavaScript + micro:bit
   ============================================================
   La micro:bit envía por USB líneas de texto:

       ax,ay,botonA,botonB        ejemplo: 120,-45,0,1

   ax, ay  -> acelerómetro (-1024 a 1024)
   botones -> 1 si está pulsado, 0 si no

   Conecta con el botón "Conectar" (Chrome o Edge).
   Sin micro:bit también se juega con el teclado.
   ============================================================ */

/* ------------------------- Ajustes ------------------------- */
const INVERTIR_X = false   // pon true si la nave se mueve al lado contrario
const INVERTIR_Y = false
const SENSIBILIDAD = 1     // 0.6 = más suave · 1.5 = más sensible
const RANGO_TILT = 850     // inclinación que cuenta como "a tope"

/* ------------------------- Lienzo -------------------------- */
const ANCHO = 480
const ALTO = 720
const canvas = document.getElementById('juego')
const ctx = canvas.getContext('2d')
const DPR = Math.min(window.devicePixelRatio || 1, 2)

canvas.width = ANCHO * DPR
canvas.height = ALTO * DPR
ctx.setTransform(DPR, 0, 0, DPR, 0, 0)

/* ------------------------ Utilidades ----------------------- */
const azar = (min, max) => min + Math.random() * (max - min)
const limitar = (valor, min, max) => Math.max(min, Math.min(max, valor))
const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const FUENTE = '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif'

/* -------------------------- Estado ------------------------- */
let estado = 'inicio'        // inicio | jugando | pausa | final
let tiempo = 0
let tiempoRonda = 0
let puntos = 0
let vidas = 3
let nivel = 1
let combo = 1
let tiempoCombo = 0
let sacudida = 0
let ondas = 3
let recargaOnda = 0
let ultimoDisparo = 0
let temporizadorMeteoro = 0.8
let temporizadorPremio = 5
let siguienteId = 1

const guardado = (() => {
    try {
        const valor = Number(localStorage.getItem('microNaveRecord'))
        return Number.isFinite(valor) ? valor : 0
    } catch (error) {
        return 0
    }
})()
let record = guardado

const nave = { x: ANCHO / 2, y: ALTO - 130, vx: 0, vy: 0, r: 15, invulnerable: 0 }

let balas = []
let meteoros = []
let premios = []
let particulas = []
let anillos = []
let textos = []
let onda = null
let fondo = []

/* -------------------------- Entrada ------------------------ */
const micro = { activo: false, ax: 0, ay: 0, a: false, b: false, ultimoDato: 0 }
const teclado = {
    izquierda: false,
    derecha: false,
    arriba: false,
    abajo: false,
    a: false,
    b: false
}
let botonAnterior = false
let botonBAnterior = false

/* ---------------------- Elementos del DOM ------------------ */
const estadoEl = document.getElementById('estado')
const pilotoEl = document.getElementById('piloto')
const btnConectar = document.getElementById('btn-conectar')
const btnSonido = document.getElementById('btn-sonido')
const recordInicioEl = document.getElementById('record-inicio')

recordInicioEl.textContent = record

/* ------------------------- Fondos -------------------------- */
const degradadoFondo = ctx.createLinearGradient(0, 0, 0, ALTO)
degradadoFondo.addColorStop(0, '#091026')
degradadoFondo.addColorStop(0.6, '#080a1c')
degradadoFondo.addColorStop(1, '#04050c')

const neblinaFondo = ctx.createRadialGradient(
    ANCHO * 0.5, ALTO * 0.15, 20,
    ANCHO * 0.5, ALTO * 0.15, ALTO * 0.8
)
neblinaFondo.addColorStop(0, 'rgba(60, 140, 255, 0.16)')
neblinaFondo.addColorStop(0.45, 'rgba(90, 60, 200, 0.07)')
neblinaFondo.addColorStop(1, 'rgba(0, 0, 0, 0)')

function crearFondo() {
    fondo = []
    for (let i = 0; i < 110; i++) {
        fondo.push({
            x: azar(0, ANCHO),
            y: azar(0, ALTO),
            z: azar(0.2, 1),
            fase: azar(0, Math.PI * 2)
        })
    }
}

function actualizarFondo(dt) {
    const velocidad = estado === 'jugando' ? 1 + nivel * 0.05 : 1
    for (const estrella of fondo) {
        estrella.y += (12 + estrella.z * 58) * dt * velocidad
        estrella.fase += dt * 2.5
        if (estrella.y > ALTO + 2) {
            estrella.y = -2
            estrella.x = azar(0, ANCHO)
        }
    }
}

function dibujarFondo() {
    ctx.fillStyle = degradadoFondo
    ctx.fillRect(0, 0, ANCHO, ALTO)
    ctx.fillStyle = neblinaFondo
    ctx.fillRect(0, 0, ANCHO, ALTO)

    ctx.fillStyle = '#cfe9ff'
    for (const estrella of fondo) {
        const titileo = 0.65 + 0.35 * Math.sin(estrella.fase)
        ctx.globalAlpha = (0.12 + estrella.z * 0.55) * titileo
        const tamano = 0.8 + estrella.z * 1.9
        ctx.fillRect(estrella.x, estrella.y, tamano, tamano)
    }
    ctx.globalAlpha = 1
}

/* ------------------------- Sonido -------------------------- */
let audioCtx = null
let sonidoActivo = true
let bufferRuido = null

function iniciarAudio() {
    if (!audioCtx) {
        const ClaseAudio = window.AudioContext || window.webkitAudioContext
        if (!ClaseAudio) return
        try { audioCtx = new ClaseAudio() } catch (error) { audioCtx = null }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
}

function tono(frecuenciaInicio, frecuenciaFin, duracion, tipo, volumen) {
    if (!audioCtx || !sonidoActivo) return
    const ahora = audioCtx.currentTime
    const oscilador = audioCtx.createOscillator()
    const ganancia = audioCtx.createGain()

    oscilador.type = tipo || 'square'
    oscilador.frequency.setValueAtTime(frecuenciaInicio, ahora)
    oscilador.frequency.exponentialRampToValueAtTime(Math.max(1, frecuenciaFin), ahora + duracion)

    ganancia.gain.setValueAtTime(volumen || 0.05, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.0001, ahora + duracion)

    oscilador.connect(ganancia).connect(audioCtx.destination)
    oscilador.start(ahora)
    oscilador.stop(ahora + duracion + 0.02)
}

function sonidoDisparo() {
    tono(980, 320, 0.09, 'square', 0.035)
}

function sonidoExplosion(volumen) {
    if (!audioCtx || !sonidoActivo) return

    if (!bufferRuido) {
        const largo = Math.floor(audioCtx.sampleRate * 0.5)
        bufferRuido = audioCtx.createBuffer(1, largo, audioCtx.sampleRate)
        const datos = bufferRuido.getChannelData(0)
        for (let i = 0; i < largo; i++) datos[i] = Math.random() * 2 - 1
    }

    const ahora = audioCtx.currentTime
    const fuente = audioCtx.createBufferSource()
    const filtro = audioCtx.createBiquadFilter()
    const ganancia = audioCtx.createGain()

    fuente.buffer = bufferRuido
    filtro.type = 'lowpass'
    filtro.frequency.setValueAtTime(1500, ahora)
    filtro.frequency.exponentialRampToValueAtTime(120, ahora + 0.3)

    ganancia.gain.setValueAtTime(volumen || 0.2, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.0001, ahora + 0.36)

    fuente.connect(filtro).connect(ganancia).connect(audioCtx.destination)
    fuente.start(ahora)
    fuente.stop(ahora + 0.4)
}

function sonidoOnda() {
    tono(160, 900, 0.4, 'sine', 0.07)
}

function sonidoGolpe() {
    tono(220, 55, 0.5, 'sawtooth', 0.08)
}

function sonidoPremio() {
    tono(660, 1320, 0.18, 'triangle', 0.06)
}

/* ------------------ Conexión con la micro:bit -------------- */
let puerto = null
let lector = null

function mostrarEstado(texto, tipo) {
    estadoEl.textContent = texto
    pilotoEl.className = 'piloto' + (tipo ? ' ' + tipo : '')
}

async function conectar() {
    if (!('serial' in navigator)) {
        mostrarEstado('Web Serial no disponible', 'aviso')
        alert(
            'Para conectar la micro:bit abre el juego en Chrome o Edge (en computador).\n\n' +
            'Mientras tanto puedes jugar con el teclado: flechas o WASD, espacio para disparar y K para la onda.'
        )
        return
    }

    if (puerto) {
        await desconectar()
        return
    }

    try {
        const elegido = await navigator.serial.requestPort()
        await elegido.open({ baudRate: 115200 })

        puerto = elegido
        iniciarAudio()
        btnConectar.textContent = 'Desconectar'
        mostrarEstado('Puerto abierto, esperando datos…', 'aviso')
        leerPuerto()
    } catch (error) {
        if (error && error.name !== 'NotFoundError') {
            console.warn(error)
            mostrarEstado('No se pudo abrir el puerto', 'aviso')
        }
    }
}

async function desconectar() {
    try {
        if (lector) await lector.cancel()
        else if (puerto) await puerto.close()
    } catch (error) {
        /* el puerto ya podía estar cerrado */
    }
}

function alPerderConexion() {
    micro.activo = false
    micro.a = false
    micro.b = false
    btnConectar.textContent = 'Conectar'
    mostrarEstado('micro:bit desconectada', '')
}

async function leerPuerto() {
    const decodificador = new TextDecoder()
    let resto = ''

    try {
        lector = puerto.readable.getReader()
        while (true) {
            const { value, done } = await lector.read()
            if (done) break

            resto += decodificador.decode(value, { stream: true })
            const lineas = resto.split('\n')
            resto = lineas.pop()
            for (const linea of lineas) leerLinea(linea.trim())
        }
    } catch (error) {
        /* la micro:bit se ha desconectado */
    } finally {
        try { if (lector) lector.releaseLock() } catch (error) { /* nada */ }
        lector = null

        if (puerto) {
            const abierto = puerto
            puerto = null
            try { await abierto.close() } catch (error) { /* nada */ }
        }
        alPerderConexion()
    }
}

function convertirEje(valor, signo) {
    const normalizado = limitar((valor / RANGO_TILT) * SENSIBILIDAD * signo, -1, 1)
    const zonaMuerta = 0.06
    const signoEje = normalizado < 0 ? -1 : 1
    const magnitud = Math.max(0, (Math.abs(normalizado) - zonaMuerta) / (1 - zonaMuerta))
    return signoEje * magnitud
}

function leerLinea(linea) {
    if (!linea) return

    const partes = linea.split(',')
    if (partes.length < 4) return

    const ax = Number(partes[0])
    const ay = Number(partes[1])
    if (!Number.isFinite(ax) || !Number.isFinite(ay)) return

    micro.ax = convertirEje(ax, INVERTIR_X ? -1 : 1)
    micro.ay = convertirEje(ay, INVERTIR_Y ? -1 : 1)
    micro.a = partes[2].trim() !== '0'
    micro.b = partes[3].trim() !== '0'
    micro.ultimoDato = performance.now()

    if (!micro.activo) {
        micro.activo = true
        mostrarEstado('micro:bit conectada', 'ok')
    }
}

/* ---------------------- Capas / menús ---------------------- */
function mostrarCapa(id) {
    document.querySelectorAll('.capa').forEach((capa) => {
        capa.classList.toggle('oculta', capa.id !== id)
    })
}

function ocultarCapas() {
    document.querySelectorAll('.capa').forEach((capa) => capa.classList.add('oculta'))
}

/* ---------------------- Lógica del juego ------------------- */
function nuevoJuego() {
    puntos = 0
    vidas = 3
    nivel = 1
    combo = 1
    tiempoCombo = 0
    tiempoRonda = 0
    ondas = 3
    recargaOnda = 0
    sacudida = 0
    ultimoDisparo = 0
    temporizadorMeteoro = 0.8
    temporizadorPremio = 5

    balas = []
    meteoros = []
    premios = []
    particulas = []
    anillos = []
    textos = []
    onda = null

    nave.x = ANCHO / 2
    nave.y = ALTO - 130
    nave.vx = 0
    nave.vy = 0
    nave.invulnerable = 1.2

    botonBAnterior = false
}

function empezar() {
    iniciarAudio()
    nuevoJuego()
    estado = 'jugando'
    ocultarCapas()
    botonAnterior = true // evita disparar con el mismo toque que inicia
}

function alternarPausa() {
    if (estado === 'jugando') {
        estado = 'pausa'
        mostrarCapa('capa-pausa')
    } else if (estado === 'pausa') {
        estado = 'jugando'
        ocultarCapas()
    }
}

function terminar() {
    estado = 'final'

    if (puntos > record) {
        record = puntos
        try {
            localStorage.setItem('microNaveRecord', String(record))
        } catch (error) {
            /* modo privado o almacenamiento bloqueado */
        }
    }

    document.getElementById('puntos-final').textContent = puntos
    document.getElementById('record-final').textContent = record

    crearParticulas(nave.x, nave.y, '#7df9ff', 42, 330)
    crearAnillo(nave.x, nave.y, 12, 270, 'rgba(120, 230, 255, 0.95)', 0.6)
    sacudida = 22
    sonidoExplosion(0.35)
    mostrarCapa('capa-final')
}

function disparar() {
    if (tiempo - ultimoDisparo < 0.15) return
    ultimoDisparo = tiempo
    balas.push({ x: nave.x, y: nave.y - 20, r: 4, viva: true })
    sonidoDisparo()
}

function usarOnda() {
    if (ondas <= 0 || onda) return
    ondas--
    recargaOnda = 0
    onda = {
        x: nave.x,
        y: nave.y,
        radio: 14,
        radioMax: 360,
        vida: 0,
        duracion: 0.55
    }
    sacudida = Math.max(sacudida, 7)
    sonidoOnda()
}

function golpearMeteoro(meteoro, porOnda) {
    if (!meteoro.vivo) return

    meteoro.vivo = false
    combo = Math.min(5, combo + 1)
    tiempoCombo = 2.6

    const ganancia = (porOnda ? 5 : 10) * combo
    puntos += ganancia

    crearParticulas(meteoro.x, meteoro.y, '#c9a7ff', 15, 230)
    crearAnillo(meteoro.x, meteoro.y, meteoro.r * 0.7, meteoro.r + 26, 'rgba(190, 160, 255, 0.9)', 0.35)
    crearTexto(meteoro.x, meteoro.y - meteoro.r, '+' + ganancia, '#ffe27a')
    sonidoExplosion(0.14)
}

function golpearNave() {
    if (nave.invulnerable > 0) return

    vidas--
    nave.invulnerable = 2
    combo = 1
    tiempoCombo = 0
    sacudida = 18

    crearParticulas(nave.x, nave.y, '#ff7ab8', 26, 280)
    crearAnillo(nave.x, nave.y, 10, 150, 'rgba(255, 120, 170, 0.9)', 0.5)
    sonidoGolpe()
}

function crearMeteoro() {
    const radio = azar(13, 31)
    const vertices = []
    const cantidad = 9

    for (let i = 0; i < cantidad; i++) vertices.push(azar(0.72, 1.12))

    meteoros.push({
        id: siguienteId++,
        x: azar(radio + 12, ANCHO - radio - 12),
        y: -radio - 12,
        r: radio,
        vx: azar(-30, 30),
        vy: azar(75, 125) + nivel * 16,
        giro: azar(-1.4, 1.4),
        angulo: azar(0, Math.PI * 2),
        tono: azar(245, 325),
        vertices,
        vivo: true
    })
}

function crearPremio() {
    premios.push({
        x: azar(40, ANCHO - 40),
        y: -24,
        r: 12,
        vy: azar(95, 140),
        giro: azar(0, Math.PI * 2),
        vivo: true
    })
}

function crearParticulas(x, y, color, cantidad, fuerza) {
    const potencia = fuerza || 220
    for (let i = 0; i < cantidad; i++) {
        const angulo = azar(0, Math.PI * 2)
        const rapidez = azar(potencia * 0.15, potencia)
        const vida = azar(0.3, 0.8)

        particulas.push({
            x,
            y,
            vx: Math.cos(angulo) * rapidez,
            vy: Math.sin(angulo) * rapidez,
            vida,
            vidaMax: vida,
            color,
            tamano: azar(1.5, 4)
        })
    }
}

function crearAnillo(x, y, desde, hasta, color, duracion) {
    anillos.push({ x, y, desde, hasta, radio: desde, color, vida: 0, duracion })
}

function crearTexto(x, y, contenido, color) {
    textos.push({ x, y, texto: contenido, color, vida: 0.8 })
}

/* ------------------- Actualización global ------------------ */
function actualizar(dt) {
    tiempo += dt
    actualizarFondo(dt)
    actualizarParticulas(dt)
    actualizarAnillos(dt)
    actualizarTextos(dt)
    sacudida = Math.max(0, sacudida - dt * 45)

    if (micro.activo && performance.now() - micro.ultimoDato > 2500) {
        micro.activo = false
        micro.a = false
        micro.b = false
        mostrarEstado('Sin datos de la micro:bit', 'aviso')
    }

    const botonA = (micro.activo && micro.a) || teclado.a
    const botonB = (micro.activo && micro.b) || teclado.b
    const pulsoA = botonA && !botonAnterior

    if (estado === 'inicio' || estado === 'final') {
        if (pulsoA) empezar()
    } else if (estado === 'pausa') {
        if (pulsoA) alternarPausa()
    } else {
        actualizarJuego(dt, botonA, botonB)
    }

    botonAnterior = botonA
}

function actualizarJuego(dt, botonA, botonB) {
    tiempoRonda += dt
    nivel = 1 + Math.floor(tiempoRonda / 15)

    /* ---- Movimiento ---- */
    const teclasX = (teclado.derecha ? 1 : 0) - (teclado.izquierda ? 1 : 0)
    const teclasY = (teclado.abajo ? 1 : 0) - (teclado.arriba ? 1 : 0)
    const objetivoX = teclasX !== 0 ? teclasX : (micro.activo ? micro.ax : 0)
    const objetivoY = teclasY !== 0 ? teclasY : (micro.activo ? micro.ay : 0)

    const suavizado = Math.min(1, dt * 10)
    nave.vx += (objetivoX * 330 - nave.vx) * suavizado
    nave.vy += (objetivoY * 260 - nave.vy) * suavizado

    nave.x = limitar(nave.x + nave.vx * dt, 22, ANCHO - 22)
    nave.y = limitar(nave.y + nave.vy * dt, 110, ALTO - 30)

    if (nave.invulnerable > 0) nave.invulnerable -= dt

    /* ---- Disparos y onda ---- */
    if (botonA) disparar()
    if (botonB && !botonBAnterior) usarOnda()
    botonBAnterior = botonB

    if (combo > 1) {
        tiempoCombo -= dt
        if (tiempoCombo <= 0) combo = 1
    }

    if (ondas < 5) {
        recargaOnda += dt
        if (recargaOnda >= 12) {
            recargaOnda = 0
            ondas++
        }
    } else {
        recargaOnda = 0
    }

    /* ---- Aparición de meteoros ---- */
    temporizadorMeteoro -= dt
    if (temporizadorMeteoro <= 0) {
        crearMeteoro()
        temporizadorMeteoro = Math.max(0.3, 1 - nivel * 0.06) * azar(0.7, 1.3)
    }

    temporizadorPremio -= dt
    if (temporizadorPremio <= 0) {
        crearPremio()
        temporizadorPremio = azar(9, 14)
    }

    /* ---- Balas ---- */
    for (const bala of balas) {
        bala.y -= 620 * dt
        if (bala.y < -20) bala.viva = false
    }

    /* ---- Meteoros ---- */
    for (const meteoro of meteoros) {
        meteoro.x += meteoro.vx * dt
        meteoro.y += meteoro.vy * dt
        meteoro.angulo += meteoro.giro * dt

        if (meteoro.x < meteoro.r) {
            meteoro.x = meteoro.r
            meteoro.vx *= -1
        }
        if (meteoro.x > ANCHO - meteoro.r) {
            meteoro.x = ANCHO - meteoro.r
            meteoro.vx *= -1
        }
        if (meteoro.y > ALTO + meteoro.r + 30) meteoro.vivo = false
    }

    /* ---- Colisiones bala / meteoro ---- */
    for (const bala of balas) {
        if (!bala.viva) continue
        for (const meteoro of meteoros) {
            if (!meteoro.vivo) continue
            if (distancia(bala, meteoro) < meteoro.r + bala.r) {
                bala.viva = false
                golpearMeteoro(meteoro, false)
                break
            }
        }
    }

    /* ---- Colisiones nave / meteoro ---- */
    if (nave.invulnerable <= 0) {
        for (const meteoro of meteoros) {
            if (!meteoro.vivo) continue
            if (distancia(nave, meteoro) < meteoro.r + nave.r) {
                meteoro.vivo = false
                golpearNave()
                break
            }
        }
    }

    /* ---- Premios ---- */
    for (const premio of premios) {
        premio.y += premio.vy * dt
        premio.giro += dt * 2
        if (premio.y > ALTO + 30) premio.vivo = false

        if (premio.vivo && distancia(nave, premio) < nave.r + premio.r + 6) {
            premio.vivo = false
            puntos += 25
            ondas = Math.min(5, ondas + 1)
            crearParticulas(premio.x, premio.y, '#ffe27a', 20, 220)
            crearTexto(premio.x, premio.y - 16, '+25', '#ffe27a')
            sonidoPremio()
        }
    }

    /* ---- Onda de choque ---- */
    if (onda) {
        onda.vida += dt
        const avance = Math.min(1, onda.vida / onda.duracion)
        onda.radio = 14 + (onda.radioMax - 14) * avance

        for (const meteoro of meteoros) {
            if (!meteoro.vivo) continue
            if (distancia(meteoro, onda) < onda.radio + meteoro.r) {
                golpearMeteoro(meteoro, true)
            }
        }

        if (onda.vida >= onda.duracion) onda = null
    }

    /* ---- Limpieza ---- */
    balas = balas.filter((bala) => bala.viva)
    meteoros = meteoros.filter((meteoro) => meteoro.vivo)
    premios = premios.filter((premio) => premio.vivo)

    if (vidas <= 0) terminar()
}

function actualizarParticulas(dt) {
    for (let i = particulas.length - 1; i >= 0; i--) {
        const p = particulas[i]
        p.x += p.vx * dt
        p.y += p.vy * dt
        const freno = Math.exp(-2.6 * dt)
        p.vx *= freno
        p.vy *= freno
        p.vida -= dt
        if (p.vida <= 0) particulas.splice(i, 1)
    }
}

function actualizarAnillos(dt) {
    for (let i = anillos.length - 1; i >= 0; i--) {
        const anillo = anillos[i]
        anillo.vida += dt
        const avance = Math.min(1, anillo.vida / anillo.duracion)
        anillo.radio = anillo.desde + (anillo.hasta - anillo.desde) * avance
        if (anillo.vida >= anillo.duracion) anillos.splice(i, 1)
    }
}

function actualizarTextos(dt) {
    for (let i = textos.length - 1; i >= 0; i--) {
        const texto = textos[i]
        texto.y -= 38 * dt
        texto.vida -= dt
        if (texto.vida <= 0) textos.splice(i, 1)
    }
}

/* ------------------------- Dibujo -------------------------- */
function dibujar() {
    dibujarFondo()

    ctx.save()
    if (sacudida > 0.2) {
        ctx.translate(azar(-sacudida, sacudida) * 0.45, azar(-sacudida, sacudida) * 0.45)
    }

    dibujarPremios()
    dibujarMeteoros()
    dibujarBalas()
    dibujarOnda()
    dibujarNave()
    dibujarParticulas()
    dibujarAnillos()
    dibujarTextos()

    ctx.restore()

    if (estado === 'jugando' || estado === 'pausa') dibujarHUD()
}

function dibujarNave() {
    if (nave.invulnerable > 0 && Math.floor(tiempo * 12) % 2 === 0) return

    ctx.save()
    ctx.translate(nave.x, nave.y)

    // Llama del motor
    const llama = 9 + Math.sin(tiempo * 42) * 4
    ctx.beginPath()
    ctx.moveTo(-5, 13)
    ctx.lineTo(0, 15 + llama)
    ctx.lineTo(5, 13)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255, 176, 74, 0.9)'
    ctx.shadowColor = '#ff9d3c'
    ctx.shadowBlur = 16
    ctx.fill()

    // Cuerpo
    ctx.beginPath()
    ctx.moveTo(0, -20)
    ctx.lineTo(13, 10)
    ctx.lineTo(6, 13)
    ctx.lineTo(0, 8)
    ctx.lineTo(-6, 13)
    ctx.lineTo(-13, 10)
    ctx.closePath()

    const cuerpo = ctx.createLinearGradient(0, -20, 0, 14)
    cuerpo.addColorStop(0, '#e5ffff')
    cuerpo.addColorStop(0.45, '#58e7ff')
    cuerpo.addColorStop(1, '#1b7fd6')

    ctx.fillStyle = cuerpo
    ctx.shadowColor = '#4be3ff'
    ctx.shadowBlur = 22
    ctx.fill()

    ctx.shadowBlur = 0
    ctx.strokeStyle = 'rgba(225, 255, 255, 0.85)'
    ctx.lineWidth = 1.4
    ctx.stroke()

    // Cabina
    ctx.beginPath()
    ctx.arc(0, -3, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#062238'
    ctx.fill()

    ctx.restore()

    // Escudo cuando es invulnerable
    if (nave.invulnerable > 0) {
        ctx.save()
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(tiempo * 10)
        ctx.beginPath()
        ctx.arc(nave.x, nave.y, nave.r + 13, 0, Math.PI * 2)
        ctx.strokeStyle = '#8ff6ff'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.restore()
    }
}

function dibujarBalas() {
    ctx.save()
    ctx.strokeStyle = '#a8f7ff'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.shadowColor = '#4be3ff'
    ctx.shadowBlur = 14

    for (const bala of balas) {
        ctx.beginPath()
        ctx.moveTo(bala.x, bala.y + 8)
        ctx.lineTo(bala.x, bala.y - 8)
        ctx.stroke()
    }
    ctx.restore()
}

function dibujarMeteoros() {
    for (const meteoro of meteoros) {
        ctx.save()
        ctx.translate(meteoro.x, meteoro.y)
        ctx.rotate(meteoro.angulo)

        ctx.beginPath()
        for (let i = 0; i < meteoro.vertices.length; i++) {
            const angulo = (i / meteoro.vertices.length) * Math.PI * 2
            const radio = meteoro.r * meteoro.vertices[i]
            const px = Math.cos(angulo) * radio
            const py = Math.sin(angulo) * radio
            if (i === 0) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
        }
        ctx.closePath()

        ctx.fillStyle = `hsl(${meteoro.tono}, 42%, 26%)`
        ctx.fill()
        ctx.strokeStyle = `hsl(${meteoro.tono}, 90%, 72%)`
        ctx.lineWidth = 1.6
        ctx.stroke()

        // Cráteres
        ctx.fillStyle = `hsla(${meteoro.tono}, 50%, 16%, 0.7)`
        ctx.beginPath()
        ctx.arc(-meteoro.r * 0.22, -meteoro.r * 0.15, meteoro.r * 0.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(meteoro.r * 0.28, meteoro.r * 0.22, meteoro.r * 0.14, 0, Math.PI * 2)
        ctx.fill()

        ctx.restore()
    }
}

function dibujarPremios() {
    for (const premio of premios) {
        const pulso = 1 + 0.12 * Math.sin(tiempo * 6 + premio.giro)
        ctx.save()
        ctx.translate(premio.x, premio.y)
        ctx.rotate(premio.giro)

        ctx.beginPath()
        for (let i = 0; i < 10; i++) {
            const radio = (i % 2 === 0 ? premio.r : premio.r * 0.45) * pulso
            const angulo = (i / 10) * Math.PI * 2 - Math.PI / 2
            const px = Math.cos(angulo) * radio
            const py = Math.sin(angulo) * radio
            if (i === 0) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
        }
        ctx.closePath()

        ctx.fillStyle = '#ffe27a'
        ctx.shadowColor = '#ffb703'
        ctx.shadowBlur = 20
        ctx.fill()
        ctx.strokeStyle = '#fff8d6'
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.restore()
    }
}

function dibujarOnda() {
    if (!onda) return

    const avance = Math.min(1, onda.vida / onda.duracion)
    const alfa = 1 - avance

    ctx.save()
    ctx.beginPath()
    ctx.arc(onda.x, onda.y, onda.radio, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(120, 250, 255, ${0.75 * alfa})`
    ctx.lineWidth = 10 * alfa + 2
    ctx.shadowColor = '#4be3ff'
    ctx.shadowBlur = 26
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(onda.x, onda.y, onda.radio * 0.78, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.3 * alfa})`
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
}

function dibujarParticulas() {
    for (const p of particulas) {
        ctx.globalAlpha = Math.max(0, p.vida / p.vidaMax)
        ctx.fillStyle = p.color
        ctx.fillRect(p.x - p.tamano / 2, p.y - p.tamano / 2, p.tamano, p.tamano)
    }
    ctx.globalAlpha = 1
}

function dibujarAnillos() {
    for (const anillo of anillos) {
        const avance = Math.min(1, anillo.vida / anillo.duracion)
        ctx.globalAlpha = 1 - avance
        ctx.beginPath()
        ctx.arc(anillo.x, anillo.y, anillo.radio, 0, Math.PI * 2)
        ctx.strokeStyle = anillo.color
        ctx.lineWidth = 2
        ctx.stroke()
    }
    ctx.globalAlpha = 1
}

function dibujarTextos() {
    ctx.save()
    ctx.textAlign = 'center'
    ctx.font = '700 16px ' + FUENTE

    for (const texto of textos) {
        ctx.globalAlpha = Math.max(0, texto.vida / 0.8)
        ctx.fillStyle = texto.color
        ctx.fillText(texto.texto, texto.x, texto.y)
    }

    ctx.globalAlpha = 1
    ctx.restore()
}

/* --------------------------- HUD --------------------------- */
function dibujarHUD() {
    ctx.save()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'

    ctx.font = '600 11px ' + FUENTE
    ctx.fillStyle = 'rgba(150, 200, 235, 0.85)'
    ctx.fillText('PUNTOS', 20, 29)

    ctx.font = '800 30px ' + FUENTE
    ctx.fillStyle = '#eaffff'
    ctx.shadowColor = '#3fe6ff'
    ctx.shadowBlur = 16
    ctx.fillText(String(puntos), 20, 60)
    ctx.shadowBlur = 0

    if (combo > 1) {
        ctx.font = '800 17px ' + FUENTE
        ctx.fillStyle = '#ffd166'
        ctx.shadowColor = '#ff9f1c'
        ctx.shadowBlur = 12
        ctx.fillText('COMBO x' + combo, 20, 86)
        ctx.shadowBlur = 0
    }

    ctx.textAlign = 'center'
    ctx.font = '700 12px ' + FUENTE
    ctx.fillStyle = 'rgba(160, 205, 240, 0.75)'
    ctx.fillText('NIVEL ' + nivel, ANCHO / 2, 29)

    // Vidas (mini naves)
    for (let i = 0; i < vidas; i++) {
        ctx.save()
        ctx.translate(ANCHO - 28 - i * 26, 40)
        ctx.scale(0.55, 0.55)
        ctx.beginPath()
        ctx.moveTo(0, -20)
        ctx.lineTo(13, 10)
        ctx.lineTo(0, 6)
        ctx.lineTo(-13, 10)
        ctx.closePath()
        ctx.fillStyle = '#ff7ab8'
        ctx.shadowColor = '#ff4f9a'
        ctx.shadowBlur = 12
        ctx.fill()
        ctx.restore()
    }

    // Ondas de choque
    ctx.textAlign = 'left'
    ctx.font = '600 10px ' + FUENTE
    ctx.fillStyle = 'rgba(150, 200, 235, 0.8)'
    ctx.fillText('ONDAS', 20, ALTO - 46)

    for (let i = 0; i < 5; i++) {
        const x = 23 + i * 18
        const y = ALTO - 27
        ctx.beginPath()
        ctx.arc(x, y, 5, 0, Math.PI * 2)

        if (i < ondas) {
            ctx.fillStyle = '#7ef9ff'
            ctx.shadowColor = '#3fe6ff'
            ctx.shadowBlur = 12
            ctx.fill()
        } else {
            ctx.strokeStyle = 'rgba(120, 170, 210, 0.35)'
            ctx.lineWidth = 1.5
            ctx.stroke()
        }
    }
    ctx.shadowBlur = 0

    ctx.restore()
}

/* ---------------------- Bucle principal -------------------- */
let anterior = performance.now()

function bucle(ahora) {
    const dt = Math.min(0.05, (ahora - anterior) / 1000)
    anterior = ahora

    actualizar(dt)
    dibujar()

    requestAnimationFrame(bucle)
}

/* ------------------------- Eventos ------------------------- */
btnConectar.addEventListener('click', conectar)

document.addEventListener('pointerdown', iniciarAudio, { once: true })

document.getElementById('btn-empezar').addEventListener('click', empezar)
document.getElementById('btn-continuar').addEventListener('click', alternarPausa)
document.getElementById('btn-reiniciar').addEventListener('click', empezar)
document.getElementById('btn-otra').addEventListener('click', empezar)

btnSonido.addEventListener('click', () => {
    sonidoActivo = !sonidoActivo
    btnSonido.textContent = sonidoActivo ? '🔊' : '🔇'
    if (sonidoActivo) iniciarAudio()
})

window.addEventListener('keydown', (evento) => {
    const tecla = evento.key.toLowerCase()

    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(tecla)) {
        evento.preventDefault()
    }

    if (evento.repeat && (tecla === 'p' || tecla === 'escape' || tecla === 'enter')) return

    if (tecla === 'arrowleft' || tecla === 'a') teclado.izquierda = true
    if (tecla === 'arrowright' || tecla === 'd') teclado.derecha = true
    if (tecla === 'arrowup' || tecla === 'w') teclado.arriba = true
    if (tecla === 'arrowdown' || tecla === 's') teclado.abajo = true
    if (tecla === ' ' || tecla === 'j') teclado.a = true
    if (tecla === 'k') teclado.b = true

    if (tecla === 'p' || tecla === 'escape') {
        if (estado === 'jugando' || estado === 'pausa') alternarPausa()
    }

    if (tecla === 'enter' && (estado === 'inicio' || estado === 'final')) empezar()
})

window.addEventListener('keyup', (evento) => {
    const tecla = evento.key.toLowerCase()

    if (tecla === 'arrowleft' || tecla === 'a') teclado.izquierda = false
    if (tecla === 'arrowright' || tecla === 'd') teclado.derecha = false
    if (tecla === 'arrowup' || tecla === 'w') teclado.arriba = false
    if (tecla === 'arrowdown' || tecla === 's') teclado.abajo = false
    if (tecla === ' ' || tecla === 'j') teclado.a = false
    if (tecla === 'k') teclado.b = false
})

window.addEventListener('blur', () => {
    for (const tecla in teclado) teclado[tecla] = false
})

document.addEventListener('visibilitychange', () => {
    if (document.hidden && estado === 'jugando') alternarPausa()
})

if ('serial' in navigator) {
    navigator.serial.addEventListener('disconnect', () => {
        if (puerto) alPerderConexion()
    })
}

/* --------------------------- Inicio ------------------------ */
if ('serial' in navigator) {
    mostrarEstado('micro:bit desconectada', '')
} else {
    mostrarEstado('Sin Web Serial · usa el teclado', 'aviso')
    btnConectar.textContent = 'Solo teclado'
    btnConectar.disabled = true
    btnConectar.style.opacity = '0.55'
    btnConectar.style.cursor = 'default'
    btnConectar.title = 'Abre el juego en Chrome o Edge de escritorio para conectar la micro:bit'
}

crearFondo()
requestAnimationFrame(bucle)
