# Sombra secreta

Unas piezas de colores flotan sin ningún sentido, pero **su sombra esconde una figura**. Gira la escultura hasta encontrar el ángulo exacto y la figura cobra vida.

Rompecabezas 3D para el navegador, hecho con [Three.js](https://threejs.org).

**[▶ Jugar ahora](https://iptonx.github.io/sombra-secreta/)** (en computadora o celular, sin instalar nada)

| Primero parece un desorden... | ...hasta que das con el ángulo |
| --- | --- |
| ![Piezas sueltas y una sombra sin forma](docs/llama-antes.jpg) | ![Las piezas forman una llama de colores](docs/llama.jpg) |
| ![Otras piezas sueltas sobre una pared rosada](docs/gato-antes.jpg) | ![Las piezas forman un gato](docs/gato.jpg) |

## Qué trae

- **12 figuras**, cada una con más piezas que la anterior.
- **Pistas**, por si te trabas: acercan la escultura a la solución.
- **Tus propias figuras:** dibujas una silueta, el juego la convierte en escultura y se la pasas a alguien para que la descubra.
- **Galería** con las que ya resolviste. Todo se guarda en tu navegador.

![Galería con las figuras descubiertas](docs/galeria.jpg)

## Cómo se juega

| Acción | Computadora | Celular |
| --- | --- | --- |
| Girar la escultura | Arrastrar con el mouse o usar las flechas | Arrastrar con el dedo |
| Pedir ayuda | Botón Pista | Igual |
| Crear una figura | Botón Dibujar la mía | Botón Dibujar |

El cartelito de abajo te dice si estás frío o caliente.

## Probarlo

Necesitas [Node.js](https://nodejs.org).

```bash
npm install
npm run dev     # http://localhost:5202
npm run build   # deja todo el juego en dist/index.html
```

`dist/index.html` es un solo archivo: se abre con doble clic y funciona sin internet.

## El truco

La silueta se corta en trozos y cada uno se coloca a distinta distancia dentro del cono de luz que va del foco a la pared. Vistos desde el foco todos encajan; desde cualquier otro ángulo parecen recortes al azar.

| Archivo | Qué tiene |
| --- | --- |
| `src/escultura.js` | Corta la silueta y arma las piezas |
| `src/figuras.js` | Las 12 siluetas |
| `src/main.js` | Partida, controles, galería y dibujo |
| `src/sonido.js` | Sonidos generados con código |

![Un dinosaurio armado con piezas de colores](docs/dinosaurio.jpg)

## Otras webs de la serie

[Mini planeta](https://github.com/Iptonx/mini-planeta) · [Vuelo de papel](https://github.com/Iptonx/vuelo-de-papel) · [Bolaza](https://github.com/Iptonx/bolaza) · [Tumbatodo](https://github.com/Iptonx/tumbatodo)
