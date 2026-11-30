<img width="622" height="563" alt="image" src="https://github.com/user-attachments/assets/ca0b647c-21de-432a-a2f4-6a34b056bc6c" />



# 🚀 Micro Nave · juego en JavaScript + micro:bit

Un juego arcade sencillo y adictivo: tu nave esquiva y destruye meteoros.
La micro:bit es el mando: **inclínala para moverte**, **A dispara** y **B lanza una onda de choque**.

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Abre el juego en el navegador |
| `juego.js` | Toda la lógica del juego (JavaScript puro, sin librerías) |
| `microbit_juego.js` | Programa de la micro:bit para **MakeCode** |
| `microbit_juego.py` | Programa de la micro:bit para **MicroPython** (alternativa) |

## 1. Cargar el programa en la micro:bit

Elige **una** de las dos opciones:

### Opción A · MakeCode (recomendada)

1. Entra en <https://makecode.microbit.org>.
2. Arriba, cambia de bloques a **JavaScript**.
3. Borra el código que haya y pega todo `microbit_juego.js`.
4. Pulsa **Descargar** y copia el `.hex` a la micro:bit.

### Opción B · MicroPython

1. Entra en <https://python.microbit.org>.
2. Pega todo `microbit_juego.py` y pulsa **Flash**.

> Al terminar, la micro:bit muestra una carita y luego la pantalla queda apagada.
> Eso es normal: está enviando datos por USB.

## 2. Abrir el juego

1. Conecta la micro:bit al ordenador con el cable USB.
2. Abre `index.html` con **Chrome** o **Edge** (importante: Web Serial no existe en Firefox ni Safari).
3. Pulsa **Conectar** (debajo del juego) y elige el puerto de la micro:bit.
4. Cuando el punto se ponga **verde**, pulsa **Empezar**.

> Si el puerto no aparece, cierra MakeCode, el editor de Python o cualquier
> programa que esté usando la micro:bit, y vuelve a intentarlo.
> Si el navegador dice que Web Serial no está disponible, sirve la carpeta con
> un servidor local, por ejemplo `python -m http.server`, y abre
> `http://localhost:8000`.

## 3. Controles

| Micro:bit | Teclado | Acción |
|---|---|---|
| Inclinar | Flechas / WASD | Mover la nave |
| Botón A | Espacio o J | Disparar |
| Botón B | K | Onda de choque |
| Botón A (en menús) | Enter | Empezar / repetir |
| — | P o Esc | Pausa |

También puedes jugar **sin micro:bit** desde el primer momento con el teclado.

## 4. Cómo se juega

- Cada meteoro destruido da **10 puntos × combo**.
- El combo sube con cada impacto seguido y se pierde si pasan ~2,5 s sin acertar.
- Las **estrellas doradas** dan +25 puntos y **+1 onda de choque**.
- Tienes **3 vidas** y 2 segundos de escudo al recibir un golpe.
- Cada **15 segundos** sube el nivel: caen meteoros más rápido.
- El récord se guarda en el navegador.

## 5. Cómo funciona la conexión

La micro:bit envía por USB 25 líneas por segundo:

```
ax,ay,botonA,botonB
```

Por ejemplo `120,-45,0,1`. El juego las lee con la **Web Serial API**
y mueve la nave con `ax`/`ay` (acelerómetro de −1024 a 1024).
Los botones van como `1` o `0`.

Si quieres cambiar el formato, toca a la vez:

- `microbit_juego.js` / `.py` (lo que se envía)
- la función `leerLinea()` de `juego.js` (lo que se lee)

## 6. Ajustes rápidos en `juego.js`

Al principio del archivo:

```javascript
const INVERTIR_X = false   // true si la nave se mueve al lado contrario
const INVERTIR_Y = false
const SENSIBILIDAD = 1     // 0.6 = más suave · 1.5 = más sensible
const RANGO_TILT = 850     // inclinación que cuenta como "a tope"
```

## 7. Problemas frecuentes

| Problema | Solución |
|---|---|
| «Web Serial no disponible» | Usa Chrome o Edge de escritorio, no Firefox/Safari/móvil |
| No sale el puerto | Cierra MakeCode, el editor Python o el monitor serie; reconecta el USB y usa un cable de datos (no solo de carga) |
| El punto queda amarillo | El puerto abrió pero no llegan datos: revisa que el programa esté cargado y pulsa el reset de la micro:bit |
| La nave se mueve al revés | Cambia `INVERTIR_X` o `INVERTIR_Y` a `true` |
| La nave se mueve demasiado | Baja `SENSIBILIDAD` a `0.6` |
| Se mueve sola | Sujeta la placa en el aire, con el cable hacia arriba; el juego ignora las inclinaciones muy pequeñas |

---

¿Quieres regenerar o ampliar el juego con ayuda de una IA?
Usa el prompt completo de [`PROMPT_MAESTRO.md`](PROMPT_MAESTRO.md).
