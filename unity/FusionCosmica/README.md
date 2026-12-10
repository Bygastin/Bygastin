# Fusión Cósmica (Unity)

Juego de **soltar y fusionar con física**, el género de varios de los juegos más virales
de internet (ver [ANALISIS.md](ANALISIS.md)). Soltás cuerpos celestes en un recipiente; dos
iguales se fusionan en el siguiente. Si algo queda arriba de la línea roja, perdés.

![Los 11 cuerpos y el cometa](docs/cuerpos.png)

## Cómo abrirlo

**Opción A: abrir esta carpeta.** En Unity Hub: *Add → Add project from disk* y elegí
`unity/FusionCosmica`. Funciona con Unity 2021.3 LTS o más nuevo (Unity 6 recomendado).
Al abrirse, crea sola la escena `Assets/FusionCosmica/Scenes/Main.unity` y la agrega a
Build Settings. Abrila y dale **Play**.

**Opción B: copiar a un proyecto tuyo.** Copiá `Assets/FusionCosmica` a cualquier proyecto
(2D, 3D, URP o Built-in) y dale Play en cualquier escena: el juego se arma solo.

No hay que importar imágenes ni sonidos: todo se genera por código al arrancar.

## Controles

| Acción | Mouse / toque | Teclado |
|---|---|---|
| Apuntar | Mover / arrastrar | ← → o A D |
| Soltar | Soltar el clic / el dedo | Espacio o Enter |
| Reiniciar | Tocar en el fin de partida | R |
| Sonido | | M |

Funciona con el Input Manager clásico y con el Input System nuevo.

## Reglas

- Dos iguales que se tocan se fusionan en el siguiente nivel (11 niveles).
- Fusiones seguidas = **combo** (multiplica hasta x5).
- Las fusiones cargan la barra del **cometa**: cuando se llena, la próxima pieza es un
  cometa que hace subir de nivel a lo que toque.
- El **agujero negro** se traga lo que tiene cerca y colapsa, dejando lugar y dando bonus.
- Perdés si algo queda más de 2,5 s arriba de la línea roja. El récord se guarda.

## Código

| Archivo | Qué hace |
|---|---|
| `GameManager.cs` | Estados, apuntar y soltar, fusiones, combos, cometa, agujero negro, derrota |
| `CosmicBody.cs` | Cuerpo con física; detecta a su igual y pide la fusión |
| `Tiers.cs` | Datos de los 11 niveles (nombre, tamaño, colores, puntos) |
| `ProceduralArt.cs` | Dibuja los planetas con sombreado, cráteres, bandas y caritas |
| `ProceduralAudio.cs` | Sintetiza los sonidos y la música ambiente |
| `Fx.cs` | Temblor de cámara, partículas, textos flotantes, fondo de estrellas |
| `Hud.cs` | Puntaje, siguiente pieza, barra del cometa, cadena de evolución, paneles |
| `InputBridge.cs` | Mouse, toque y teclado con cualquiera de los dos sistemas de entrada |
| `GameBootstrap.cs` | Arranca el juego al dar Play |
| `Editor/FusionCosmicaSetup.cs` | Crea la escena principal (menú *Fusión Cósmica*) |

Para ajustar la dificultad: `DangerLimit`, `ComboWindow`, `CometCost` y `RollTier()` en
`GameManager.cs`, y los tamaños en `Tiers.Radius`.
