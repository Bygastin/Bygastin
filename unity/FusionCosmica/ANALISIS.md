# Análisis: qué hace viral a un juego (y qué elegimos)

## Los juegos más virales de los últimos años

| Juego | Género / mecánica | Por qué explotó |
|---|---|---|
| Flappy Bird (2013) | Un toque, esquivar | Frustración graciosa, partidas de segundos, "una más" |
| 2048 (2014) | Fusionar números | Una regla, progreso visible, fácil de clonar y compartir |
| Crossy Road (2014) | Arcade de un toque | Personajes coleccionables, estética fuerte |
| Agar.io / Hole.io | .io: crecer comiendo | Crecer se ve en pantalla, caos multijugador |
| Getting Over It / Only Up | Escalar con castigo | Las caídas son clips perfectos para streamers |
| Wordle (2022) | Puzzle diario | Resultado compartible (cuadraditos), uno por día |
| Vampire Survivors (2022) | "Survivors-like" | Poder creciente, pantalla llena de efectos, barato |
| **Suika Game (2023)** | **Soltar y fusionar con física** | **Reacciones en cadena, tensión al llenarse, clips cortos** |
| Balatro (2024) | Roguelike de cartas | Combos que rompen los números |
| Block Blast (2024-25) | Puzzle de bloques | Sesiones cortas, satisfacción de limpiar líneas |
| PEAK, R.E.P.O., Chained Together (2025) | Cooperativo con física | Torpeza física = momentos graciosos en grupo |
| Grow a Garden / Steal a Brainrot (Roblox, 2025) | Coleccionar / idle social | Memes, rarezas, intercambio entre amigos |

## Los patrones que se repiten

1. **Se entiende en 3 segundos** sin tutorial (sirve en un video vertical sin sonido).
2. **Un solo control**: tocar, arrastrar o soltar.
3. **Física o caos emergente**: cada partida genera momentos distintos, "clipeables".
4. **Reacción en cadena / combo**: el pico de satisfacción que la gente graba.
5. **Progreso visible**: una "cadena de evolución" o tabla que querés completar.
6. **Tensión creciente** y casi-derrotas ("¡casi lo pierdo!").
7. **Partidas cortas** con reinicio instantáneo ("una más").
8. **Estética simpática y fácil de reconocer** (caritas, colores fuertes).
9. **Fácil de compartir**: un puntaje o récord que dan ganas de mostrar.

## Puntaje de géneros para este proyecto (1 a 5)

| Género | Viralidad | Fácil en Unity | Funciona en celu | Clips cortos | Total |
|---|---|---|---|---|---|
| **Soltar y fusionar con física** | 5 | 5 | 5 | 5 | **20** |
| Survivors-like | 4 | 3 | 4 | 4 | 15 |
| Escalar con castigo | 4 | 3 | 2 | 5 | 14 |
| .io / crecer comiendo | 4 | 2 (online) | 4 | 4 | 14 |
| Puzzle de bloques | 4 | 4 | 5 | 2 | 15 |

Gana **soltar y fusionar con física**: cumple los 9 patrones, la física 2D de Unity
lo resuelve bien, y se juega igual con mouse o con el dedo.

## Nuestro juego: Fusión Cósmica

Es un juego **original** de ese género (no una copia de ningún juego en particular):
tema espacial propio, arte y sonido generados por código, y tres giros propios:

- **Cadena cósmica de 11 niveles**: polvo estelar → meteorito → asteroide → luna →
  planeta rojo → planeta océano → planeta anillado → gigante gaseoso → enana roja →
  estrella → **agujero negro**.
- **El agujero negro se traga todo** lo que tiene cerca (puntos extra) y después
  colapsa, liberando espacio: es el momento "clip" del juego.
- **Combos**: fusiones encadenadas en poco tiempo multiplican los puntos (hasta x5).
- **Cometa comodín**: las fusiones cargan una barra; cuando se llena, la siguiente
  pieza es un cometa que hace subir de nivel a lo que toque.

Para que se viralice después: grabar clips verticales del agujero negro, un desafío de
récord semanal y una versión WebGL para portales (CrazyGames, Poki, itch.io).
