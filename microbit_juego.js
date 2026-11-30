/**
 * ============================================================
 *  MICRO NAVE · mando para la micro:bit  ·  MakeCode
 * ============================================================
 *  1. Abre https://makecode.microbit.org
 *  2. Pestaña "JavaScript" (arriba).
 *  3. Borra lo que haya, pega TODO este archivo.
 *  4. Pulsa "Descargar" y copia el .hex a la micro:bit.
 *
 *  La micro:bit envía 25 veces por segundo una línea:
 *
 *      ax,ay,botonA,botonB
 *
 *  Por ejemplo:  120,-45,0,1
 *    ax, ay  -> acelerómetro (-1024 a 1024)
 *    botones -> 1 pulsado / 0 suelto
 *
 *  El juego (index.html) lee esos datos por USB con Web Serial.
 * ============================================================
 */

serial.redirectToUSB()
serial.setBaudRate(BaudRate.BaudRate115200)

// Carita para saber que el programa está funcionando
basic.showIcon(IconNames.SmallHeart)
basic.pause(400)
basic.clearScreen()

basic.forever(function () {
    const ax = input.acceleration(Dimension.X)
    const ay = input.acceleration(Dimension.Y)
    const a = input.buttonIsPressed(Button.A) ? 1 : 0
    const b = input.buttonIsPressed(Button.B) ? 1 : 0

    serial.writeLine("" + ax + "," + ay + "," + a + "," + b)
    basic.pause(40)
})
