# PROMPT MAESTRO — «Micro Nave» · juego web en JavaScript + micro:bit

> Copia todo el contenido de este archivo y úsalo como prompt en un agente de código.
> Describe el juego completo, el protocolo con la micro:bit y los criterios para darlo por terminado.

---

## 0. Rol y misión

Actúa como un **desarrollador senior de videojuegos web** y profesor de programación.
Tu misión es construir desde cero, en una sola sesión, un juego arcade completo llamado **«Micro Nave»**:

- Juego en **JavaScript básico**, sin frameworks, sin librerías y sin paso de compilación.
- La **micro:bit** se usa como mando por cable USB: el **acelerómetro** mueve la nave y los **botones A y B** disparan y usan la onda de choque.
- Debe ser **divertido, rápido de entender y visualmente llamativo**, pero con código legible y comentado en español, apto para un estudiante.

No entregues fragmentos ni pseudocódigo: entrega todos los archivos completos y funcionales.

---

## 1. Contexto de uso

- Usuario final: estudiante con una **micro:bit V1 o V2**, un ordenador con **Windows** y **Chrome o Edge**.
- La micro:bit se conecta por **USB**; el juego corre en el navegador y lee los datos con la **Web Serial API**.
- No hay servidor ni base de datos: son archivos estáticos que se abren con doble clic (`file://`) o con un servidor local (`http://localhost`).
- El juego **también debe funcionar con teclado**, para poder probarlo sin hardware.

---

## 2. Entregables

Crea una carpeta `microbit_juego/` con exactamente estos archivos:

| Archivo | Contenido |
|---|---|
| `index.html` | Estructura, estilos y capas de menú. Carga `juego.js` con `<script src>` normal (no módulos). |
| `juego.js` | Todo el juego: canvas, entradas, conexión serie, lógica, dibujo, sonido y eventos. |
| `microbit_juego.js` | Programa de la micro:bit para **MakeCode** (pestaña JavaScript). |
| `microbit_juego.py` | Programa equivalente para **MicroPython** (alternativa). |
| `README.md` | Instrucciones en español: cargar la micro:bit, abrir el juego, controles, cómo funciona y solución de problemas. |

---

## 3. Restricciones técnicas

- **JavaScript clásico** (`'use strict'`, `const`/`let`, funciones y objetos). Sin clases obligatorias, sin TypeScript, sin npm, sin CDN, sin imágenes externas.
- Un solo `<canvas>` 2D con tamaño lógico **480 × 720** (proporción 2:3) y escalado por `devicePixelRatio` (máximo 2).
- El canvas se adapta con CSS: ocupa el ancho disponible sin deformarse y cabe en pantallas bajas.
- **Web Serial** solo está en Chrome/Edge de escritorio; si el navegador no la soporta, el juego debe avisarlo y seguir funcionando con teclado.
- La interfaz, los textos, los comentarios del código y el README van **en español**.
- Sonido **sintetizado con Web Audio** (osciladores y ruido), sin archivos de audio.
- Nada de `alert()` para la mecánica normal; solo como aviso puntual si falta Web Serial.

---

## 4. Programa de la micro:bit

### 4.1 Versión MakeCode (`microbit_juego.js`)

Debe:

1. Llamar a `serial.redirectToUSB()` y `serial.setBaudRate(BaudRate.BaudRate115200)`.
2. Mostrar un icono breve al arrancar (`basic.showIcon(IconNames.SmallHeart)`) y limpiar la pantalla.
3. En un `basic.forever` enviar **25 veces por segundo** (pausa de 40 ms) una línea de texto:

```
ax,ay,botonA,botonB
```

- `ax`, `ay`: `input.acceleration(Dimension.X)` y `Dimension.Y`, enteros de −1024 a 1024.
- `botonA`, `botonB`: `1` si `input.buttonIsPressed(Button.A/B)`, si no `0`.
- Ejemplo real: `120,-45,0,1`.

### 4.2 Versión MicroPython (`microbit_juego.py`)

Equivalente, con `from microbit import *`, `accelerometer.get_x/get_y()`, `button_a.is_pressed()`, `button_b.is_pressed()`, `print(...)` y `sleep(40)`.

### 4.3 Protocolo

- 115200 baudios, 8N1, texto plano, una línea por muestra.
- Acepta finales `\n` o `\r\n`; ignora líneas vacías, mensajes de arranque y datos inválidos.
- El juego debe tolerar que la micro:bit se desconecte o deje de enviar datos sin romperse.

---

## 5. Arquitectura del juego (`juego.js`)

Organiza el archivo en secciones comentadas:

1. **Ajustes** (constantes fáciles de tocar).
2. **Lienzo** y utilidades.
3. **Estado** de la partida y entidades.
4. **Entrada** (micro:bit, teclado).
5. **Fondos** y estrellas parallax.
6. **Sonido**.
7. **Conexión Web Serial**.
8. **Menús y capas**.
9. **Lógica del juego**.
10. **Dibujo** (fondo, entidades, HUD).
11. **Bucle principal** con `requestAnimationFrame` y `dt` limitado a 0,05 s.
12. **Eventos** de teclado, botones y conexión.

El estado global debe incluir al menos: `estado` (`inicio | jugando | pausa | final`), `puntos`, `vidas`, `nivel`, `combo`, `ondas`, `record` y el tiempo de ronda.

---

## 6. Diseño del juego (valores de referencia)

Usa estos valores para que el resultado sea equivalente al original; puedes mejorar la estética sin cambiar las mecánicas.

### Nave y movimiento

- Nave triangular con estela, cabina y escudo circular cuando es invulnerable.
- Posición inicial: centro, a 130 px del borde inferior.
- El acelerómetro se normaliza: `RANGO_TILT = 850`, `SENSIBILIDAD = 1`, **zona muerta del 6 %** para que no derive quieta.
- `INVERTIR_X` e `INVERTIR_Y` al principio del archivo (por si la placa se siente al revés).
- Velocidad máxima: **330 px/s** horizontal y **260 px/s** vertical.
- Suavizado del movimiento: `velocidad += (objetivo - velocidad) * min(1, dt * 10)`.
- Límites: `x` entre 22 y 458; `y` entre 110 y 690.
- Teclado: flechas o WASD; las teclas tienen prioridad sobre la inclinación.

### Disparo

- Botón **A** (o espacio/J): disparo automático mientras se mantiene, con recarga de **0,15 s**.
- Bala: línea luminosa de 620 px/s hacia arriba.

### Onda de choque

- Botón **B** (o K): onda expansiva circular desde la nave.
- Empieza con **3 cargas**, máximo **5**; recarga **1 carga cada 12 s**.
- Radio de **14 a 360 px** en **0,55 s**; destruye meteoros que alcanza.
- No se puede lanzar otra onda hasta que termine la actual.
- Se muestra como un anillo cian con brillo y una onda interior tenue.

### Meteoros

- Polígonos irregulares de 9 vértices, radio **13–31 px**, color por tono aleatorio, con cráteres.
- Aparecen arriba y caen con `vy = 75–125 + nivel * 16`; rebotan en los laterales.
- Cadencia inicial: 0,8 s; después `max(0,3; 1 − nivel · 0,06)` multiplicado por un azar de 0,7–1,3.
- Los que salen por abajo se eliminan sin penalización.

### Estrellas doradas

- Aparecen cada **9–14 s**, caen despacio y giran.
- Al recogerlas: **+25 puntos** y **+1 carga de onda** (hasta 5).

### Puntuación y combos

- Meteoro destruido con bala: **10 × combo**.
- Meteoro destruido con onda: **5 × combo**.
- Cada impacto sube el combo hasta **x5** y reinicia su temporizador.
- Si pasan **2,6 s** sin acertar, el combo vuelve a 1.
- Texto flotante `+puntos` en cada impacto.

### Vidas y dificultad

- **3 vidas**. Al chocar con un meteoro: −1 vida, combo a 1, **2 s de invulnerabilidad**, sacudida de pantalla y explosión.
- El meteoro que choca desaparece.
- La nave parpadea mientras es invulnerable.
- Al empezar hay **1,2 s** de gracia.
- El nivel es `1 + floor(tiempoRonda / 15)` y acelera la aparición y la caída.

### Efectos

- Partículas cuadradas con desvanecido y fricción.
- Anillos de explosión.
- Sacudida de cámara temporal.
- Estrellas de fondo con parallax y titileo.
- Nada de imágenes externas: todo dibujado con canvas.

---

## 7. Estados, menús y flujo

### Pantalla de inicio (overlay)

- Título **MICRO NAVE** con degradado cian.
- Texto: «Inclina la placa para moverte. A dispara · B onda de choque.»
- Botón **▶ Empezar**.
- Pista: «Conecta la micro:bit abajo y pulsa A. También funciona con el teclado.»
- **RÉCORD** del jugador.

### Pausa

- Se activa con **P** o **Esc**, o al ocultar la pestaña.
- Overlay con **Continuar** y **Reiniciar partida**.
- El fondo puede seguir animándose, pero la partida se congela.
- Con la micro:bit conectada, **A** también reanuda.

### Final

- Al quedarse sin vidas: explosión, sacudida y overlay.
- Muestra **puntos**, **récord** y botón **Jugar otra vez**.
- Guarda el récord en `localStorage` con clave `microNaveRecord` dentro de `try/catch`.
- **Enter** o **A** en la micro:bit reinician.

---

## 8. Controles

| Micro:bit | Teclado | Acción |
|---|---|---|
| Inclinar | Flechas / WASD | Mover |
| Botón A | Espacio / J | Disparar |
| Botón B | K | Onda de choque |
| Botón A en menús | Enter | Empezar / repetir |
| — | P / Esc | Pausa |

- Evita que flechas y espacio hagan scroll en la página.
- Limpia las teclas al perder el foco (`blur`).
- La entrada de la micro:bit y el teclado deben combinarse con `OR` para los botones.

---

## 9. Conexión Web Serial

Requisitos de implementación:

- La conexión se inicia con un **clic** del usuario (gesto válido): `navigator.serial.requestPort()` → `port.open({ baudRate: 115200 })`.
- Leer con `port.readable.getReader()` y un `TextDecoder` en modo streaming; acumular un búfer y separar por `\n`.
- La lectura se hace en una función `async` con `try/finally`; al cerrar: `reader.releaseLock()`, cerrar el puerto y actualizar la interfaz.
- Barra de estado bajo el juego con:
  - piloto gris / verde / amarillo;
  - texto de estado;
  - botón **Conectar / Desconectar**;
  - botón de **sonido**.
- Estados de texto: «micro:bit desconectada», «Puerto abierto, esperando datos…», «micro:bit conectada», «Sin datos de la micro:bit», «No se pudo abrir el puerto».
- **Watchdog**: si no llegan datos en 2,5 s, marcar la micro:bit como inactiva pero no cerrar la partida.
- Escuchar `navigator.serial` `disconnect` para actualizar la interfaz.
- Si no existe `navigator.serial`, mostrar «Sin Web Serial · usa el teclado», desactivar el botón de conexión y explicar que hace falta Chrome/Edge de escritorio.
- Evitar *unhandled promise rejections*: todos los `pipeTo`/lecturas/cierres van con `catch`.

---

## 10. Interfaz y estilo visual

- Estética **espacial neón**: fondo azul muy oscuro con degradados, cian, violeta y rosa.
- Fuente del sistema (`"Segoe UI", system-ui, …`), títulos en negrita y mayúsculas.
- Paneles tipo tarjeta con borde translúcido y sombras suaves.
- Layout:
  - columna del juego con ancho `max(210px, min(92vw, 410px, calc((100dvh - 120px) * 2 / 3)))`;
  - panel lateral de ayuda de 300 px en pantallas anchas;
  - debajo del juego en pantallas de menos de 940 px.
- Las capas de menú se escalan con **container queries** (`cqh`) para que quepan en canvas pequeños; en alturas menores de 430 px oculta pistas secundarias.
- HUD dibujado en el canvas:
  - **PUNTOS** arriba a la izquierda;
  - **COMBO xN** debajo;
  - **NIVEL N** arriba al centro;
  - vidas como mini naves rosas arriba a la derecha;
  - **ONDAS** con 5 puntos cian abajo a la izquierda.
- Textos de botones claros y en español; `aria-label` en el canvas y en el botón de sonido.
- Nada de emojis dentro del canvas (solo en la interfaz HTML).

---

## 11. Sonido

- Crear el `AudioContext` de forma perezosa en el primer gesto (`click`/`pointerdown`).
- Disparo: oscilador cuadrado 980 → 320 Hz, 90 ms, volumen bajo.
- Explosión: ruido blanco filtrado con paso bajo descendente y envolvente corta.
- Onda: barrido senoidal 160 → 900 Hz.
- Golpe: sierra 220 → 55 Hz.
- Estrella: triángulo 660 → 1320 Hz.
- Botón 🔊/🔇 que silencia todo sin errores si el audio aún no existe.
- No saturar: la explosión se repite mucho, usa volúmenes suaves.

---

## 12. Robustez y calidad

- `requestAnimationFrame` con `dt` acotado; nunca valores negativos o gigantes.
- Filtrar entidades muertas al final de cada frame; no dejar arrays creciendo.
- Comprobar colisiones con distancia circular; recorrer arrays al revés si se eliminan elementos.
- Nada de `NaN`: valida los datos serie con `Number.isFinite`.
- Todos los accesos a `localStorage` con `try/catch`.
- No bloquear el hilo principal; no usar bucles `while` síncronos largos.
- Código comentado con encabezados de sección y nombres de variables en español.
- Sin dependencias, sin CDN, sin `fetch` a servicios externos.

---

## 13. Criterios de aceptación

Marca mentalmente cada punto antes de entregar:

- [ ] `index.html` abre en Chrome/Edge sin errores en consola y muestra el menú.
- [ ] El botón **Empezar** inicia la partida y aparecen meteoros.
- [ ] Las flechas/WASD mueven la nave, espacio/J dispara y K usa la onda.
- [ ] Se puede pausar con P/Esc y reanudar con el botón o P.
- [ ] Al perder las 3 vidas aparece la pantalla final con puntos y récord.
- [ ] **Jugar otra vez** reinicia todos los valores (vidas 3, puntos 0, nivel 1, ondas 3).
- [ ] La puntuación, el combo y el nivel funcionan y se ven en el HUD.
- [ ] La onda destruye meteoros y descuenta cargas; las cargas se recargan solas.
- [ ] Las estrellas doradas dan puntos y una carga.
- [ ] La conexión Web Serial se abre, lee líneas `ax,ay,a,b` y mueve la nave.
- [ ] Al desconectar la micro:bit, el juego no se rompe y se puede seguir con teclado.
- [ ] Los menús caben en un canvas de 210 px de ancho y en uno de 410 px.
- [ ] No hay solapamientos raros ni scroll horizontal.
- [ ] El README explica los pasos y resuelve los fallos típicos.

---

## 14. Cómo probar sin hardware

Añade (o documenta) esta prueba manual desde la consola del navegador:

```javascript
leerLinea("30,20,0,0")        // placa quieta: la nave no debe derivar
leerLinea("400,-850,0,0")     // inclinación fuerte: la nave se mueve
leerLinea("0,0,1,0")          // botón A: debe empezar la partida / disparar
leerLinea("0,0,0,1")          // botón B: debe lanzar la onda
```

Comprueba también que una línea basura (`"hola"`) no rompe nada y que la desconexión del puerto no genera errores.

---

## 15. Qué evitar

- No uses React, Vue, Phaser, p5.js, jQuery ni ninguna librería.
- No uses imágenes, fuentes ni sonidos externos.
- No pidas permisos de cámara/micrófono; solo el puerto serie.
- No dibujes con `innerHTML` dentro del canvas ni con formularios.
- No uses `alert()` para cada evento del juego.
- No inventes un protocolo distinto al descrito: el juego y la micro:bit deben hablar el mismo.
- No entregues código incompleto, con `TODO`, ni con rutas absolutas de tu máquina.
- No uses `http://` remoto para abrir el juego; funciona en `file://` o `localhost`.

---

## 16. Formato de entrega

1. Crea los 5 archivos con los nombres exactos.
2. Escribe el código completo y comentado.
3. Explica en el README cómo cargar el programa en la micro:bit, cómo abrir el juego, los controles y qué hacer si el puerto no aparece.
4. Termina con un resumen breve de lo entregado y de cómo probarlo.
5. Si algo no se puede cumplir en el entorno del usuario, dilo claramente y ofrece la alternativa.

---

## 17. Ampliaciones opcionales (solo si el resultado base ya funciona)

- Enviar desde el navegador una orden a la micro:bit para **vibrar** al recibir un golpe (lectura serie en MakeCode).
- Tabla de los 5 mejores récords.
- Modo «doble jugador» con dos micro:bit.
- Selector de dificultad.
- Vibración del mando y luces en la matriz de LEDs según la inclinación.

No sacrifiques la simplicidad ni el funcionamiento base por estas ampliaciones.
