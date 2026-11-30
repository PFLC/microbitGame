"""
============================================================
 MICRO NAVE · mando para la micro:bit  ·  MicroPython
============================================================
 1. Abre https://python.microbit.org
 2. Pega TODO este archivo.
 3. Pulsa "Flash" (o arrastra el .hex a la micro:bit).

 La micro:bit envía 25 veces por segundo una línea:

     ax,ay,botonA,botonB

 Ejemplo:  120,-45,0,1
   ax, ay  -> acelerómetro (-1024 a 1024)
   botones -> 1 pulsado / 0 suelto

 El juego (index.html) lee esos datos por USB con Web Serial.
============================================================
"""

from microbit import *

# Carita para saber que el programa está funcionando
display.show(Image.HAPPY)
sleep(500)
display.clear()

while True:
    ax = accelerometer.get_x()
    ay = accelerometer.get_y()
    a = 1 if button_a.is_pressed() else 0
    b = 1 if button_b.is_pressed() else 0

    print("{},{},{},{}".format(ax, ay, a, b))
    sleep(40)
