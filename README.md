# GeoMatriz Studio — Laboratorio Interactivo de Transformaciones 2D y 3D

Aplicación web educativa para aprender las transformaciones geométricas con matrices. Tiene dos laboratorios en la misma página:

- **Laboratorio 2D:** traslación, rotación y escalado con **matrices homogéneas de 3×3** sobre un plano cartesiano (la aplicación GeoMatriz 2D de la Unidad I).
- **Laboratorio 3D:** traslación, rotación en X, Y o Z y escalado con **matrices de 4×4**, cámara con proyección en **perspectiva y ortogonal**, mallas poligonales con sus **normales** e **iluminación de Phong** con luz ambiental, puntual y direccional.

En los dos se ve al mismo tiempo el objeto original y el transformado, cada matriz, la matriz compuesta y las coordenadas antes y después de transformar.

Proyecto de **Computación Gráfica** — Escuela Profesional de Ingeniería de Sistemas, Universidad Nacional José María Arguedas, semestre 2026-II.
- Unidad I (laboratorio 2D): Computación Gráfica (IIAD65), docente Mtro. Jhamer Anderson Rojas Silva. Tema N.º 3: *Laboratorio de geometría con matrices visibles*.
- Unidad 2 (laboratorio 3D): propuesta *GeoMatriz Studio: Laboratorio Interactivo de Transformaciones 2D y 3D*, Computación Gráfica (IIAD52), docente Mtro. Nicmar Nico García Reynaga.

## Integrantes (Grupo 3)

| Integrante | Rol |
|---|---|
| Oscco Zarabia Rider Gilmar | Coordinación, renderizado y plano cartesiano, repositorio |
| Vargas Alhuay Hernan | Núcleo matemático, composición de matrices, pruebas |
| Chilingano Lazo Albert | Interfaz, validación, explicaciones, manual de usuario |

## Cómo ejecutar

**En línea (sin descargar nada):** https://zarabia123.github.io/COMPUTACION-GRAFICA/ (GitHub Pages; abre directamente el programa).

**En la computadora:** no requiere instalación, servidor ni conexión a internet.

1. Descarga o clona este repositorio: `git clone https://github.com/zarabia123/COMPUTACION-GRAFICA.git`
2. Abre la carpeta `src/` y haz **doble clic en `index.html`**.
3. Se abre en el navegador (Chrome, Edge o Firefox actualizados). Arriba se elige **Laboratorio 2D** o **Laboratorio 3D**; `index.html#3d` abre directamente el 3D.

El laboratorio 3D necesita un navegador con WebGL (lo tienen todos los navegadores actuales). Three.js está incluido como copia local en `src/lib/`, así que tampoco necesita internet.

Para ejecutar las pruebas, abre `tests/test-runner.html` de la misma forma (81 pruebas: 2D, 3D y contraste con Three.js; además, botones para medir el rendimiento 2D y 3D).

## Funcionalidades del laboratorio 2D

- El programa empieza con el plano vacío; se dibuja con las herramientas o se elige una figura predefinida.
- Plano cartesiano con cuadrícula fina, ejes numerados y coordenadas de un punto al acercar el puntero.
- Navegación como en GeoGebra: arrastrar para mover el plano, rueda o pellizco para el zoom hacia el cursor.
- Herramientas Mover, Punto, Segmento, Polígono, Desplazar vista y Borrar.
- Figuras: punto, segmento, triángulo, cuadrado, rectángulo y polígono de hasta 12 vértices.
- Lista de puntos al estilo de GeoGebra: coordenadas editables, bolita para mostrar u ocultar cada punto y menú ⋮ para duplicarlo o borrarlo.
- Vértices editables con el teclado, arrastrándolos en el plano o colocándolos con clics, con ajuste opcional a la cuadrícula.
- Traslación T(tx, ty), rotación R(θ) y escalado S(sx, sy); rotación y escalado respecto al origen, al centroide o a un punto personalizado.
- Lista ordenable de hasta 10 transformaciones, que se pueden activar o desactivar.
- Matrices 3×3 de cada transformación, matriz compuesta M y su determinante.
- Tabla de coordenadas homogéneas originales y transformadas, con las longitudes de los lados y el área (Área′ = |det(M)| · Área).
- Explicación paso a paso del cálculo de un vértice, por dos caminos que deben coincidir.
- Pasos intermedios y comparación con el orden inverso (para mostrar que T·R ≠ R·T).
- Ejemplos listos para clase, ventana de Guía, Ajustes de la vista y botón Reiniciar todo.
- Validación de entradas: no se aceptan valores vacíos, texto, escala 0 ni valores fuera de rango, y se explica el motivo.
- Exportar: imagen del plano (PNG), informe completo con matrices y pasos de cada punto (PDF, con «Guardar como PDF» del navegador) y resumen como imagen (PNG).
- Diseño adaptable a computadora, tableta y celular.

## Funcionalidades del laboratorio 3D

- Objetos predefinidos como mallas poligonales: cubo, pirámide, prisma triangular, octaedro y esfera, con su número de vértices, aristas y caras.
- Se puede mostrar u ocultar caras, aristas, vértices, el objeto original, los ejes y la cuadrícula, y ver las normales de las caras o de los vértices.
- Traslación T(tx, ty, tz), rotación Rx, Ry o Rz y escalado S(sx, sy, sz); rotación y escalado respecto al origen, al centroide o a un punto.
- Lista ordenable de hasta 10 transformaciones que se pueden activar o desactivar, y comparación con el orden inverso.
- Objeto original (café, discontinuo) y transformado (iluminado) en la misma escena.
- Matrices 4×4 de cada transformación, matriz compuesta con su determinante y matriz de normales (M⁻¹)ᵀ.
- Cámara: posición, objetivo, campo de visión y proyección en perspectiva u ortogonal; se gira arrastrando, se desplaza con Shift y se acerca con la rueda o con el pellizco. Vistas rápidas de frente, lado, arriba e isométrica. Se muestran la matriz de vista y la de proyección.
- Iluminación de Phong con luz ambiental, puntual y direccional (color e intensidad), material (color, ka, kd, ks y brillo n) y sombreado plano, de Gouraud o de Phong.
- Tabla de vértices en coordenadas homogéneas y paso a paso de un vértice: transformación (por pasos y con M), normal, proyección a la pantalla y color de Phong.
- Ejemplos para clase, validación de todas las entradas y exportación de la escena (PNG) y de un informe completo (PDF).

![Laboratorio 3D: orden de las transformaciones](assets/capturas/18_3d_orden.png)

![Laboratorio 3D: escalado no uniforme y normales](assets/capturas/19_3d_normales.png)

## Convención matemática

- Puntos como vectores columna homogéneos: `P = [x, y, 1]ᵀ`, `P′ = M · P`.
- Ángulo en grados; positivo = antihorario.
- Si se aplica M₁, luego M₂, …, luego Mₙ: `M = Mₙ · … · M₂ · M₁` (la primera aplicada queda a la derecha).
- Pivote: `T(p) · R(θ) · T(−p)`.
- En 3D, lo mismo con matrices de 4×4 y `P = [x, y, z, 1]ᵀ`. Las normales se transforman con `(M⁻¹)ᵀ`.
- Cámara como en OpenGL/WebGL: `P_pantalla = Proy · V · M · P`, luego se divide entre w.
- Phong: `I = ka·Ia + Σ [kd·Il·(N·L) + ks·Il·(R·V)ⁿ]`, con `R = 2(N·L)N − L`.

Detalle del 2D en [docs/diseno.md](docs/diseno.md).

## Estructura del repositorio

```
├── README.md
├── src/                     código fuente (abrir src/index.html)
│   ├── index.html
│   ├── css/estilos.css
│   ├── lib/                 three.min.js (Three.js r159, licencia MIT) — solo dibuja el 3D
│   └── js/
│       ├── math/            2D: matrix.js, transforms.js · 3D: matrix4.js, transforms3d.js, camera.js, lighting.js   (sin DOM)
│       ├── scene/           2D: shapes.js, state.js · 3D: meshes.js, state3d.js                                     (sin DOM)
│       ├── render/          renderer.js (Canvas 2D) · renderer3d.js (Three.js / WebGL)
│       ├── ui/              2D: validation.js, controls.js, panels.js, explanations.js, canvas-input.js, export.js
│       │                    3D: controls3d.js, panels3d.js, viewport-input3d.js, export3d.js · shell.js (pestañas 2D | 3D)
│       ├── main.js          arranque del laboratorio 2D
│       └── main3d.js        arranque del laboratorio 3D
├── tests/                   test-runner.html, math.test.js (2D), math3d.test.js (3D y contraste con Three.js)
├── assets/capturas/         capturas reales del programa
├── assets/rsu/              capturas de la actividad RSU (con consentimiento)
├── assets/institucional/    escudo de la UNAJMA (portadas)
└── docs/                    planificación, diseño, pruebas, manuales, informe
```

## Tecnologías

HTML5, CSS3, JavaScript (ES2015+, scripts clásicos sin módulos para permitir la apertura con doble clic), la API Canvas 2D para el laboratorio 2D y **Three.js r159** (WebGL) para dibujar el laboratorio 3D.

Las matrices, las transformaciones, la cámara (vista y proyecciones), las normales y la iluminación de Phong las programa el grupo en `src/js/math/`. Three.js solo dibuja: recibe los vértices ya transformados, las normales ya calculadas y las matrices de nuestra cámara, y el color se calcula con la fórmula de Phong del grupo dentro de un sombreador. Las pruebas `C3T01–C3T09` comparan nuestras matrices con las de Three.js (tolerancia 1·10⁻⁶).

Se usa la versión «build» de Three.js (un solo archivo, sin módulos ES) porque permite abrir el programa con doble clic. De ese archivo se quitó únicamente el aviso que mostraba en la consola sobre su retiro en versiones futuras; su licencia está en `src/lib/LICENSE-three.txt`.

## Video de demostración

- Unidad I (laboratorio 2D): video grabado; enlace: [por completar] (guion en `docs/entrega/5_Video_Guion.pdf`).
- Unidad 2 (laboratorio 3D): enlace: [por completar] (guion en `docs/entrega_u2/5_Video_Guion.pdf`).

## Documentos de entrega

### Unidad 2 — GeoMatriz Studio (laboratorio 3D)

En `docs/entrega_u2/`, en PDF y en su versión editable (Word / PowerPoint):

| N.º | Documento |
|---|---|
| 1 | Código: carpeta `src/` (y la carpeta `1_Codigo` del paquete de entrega) |
| 2 | `2_Informe_Final.pdf` — informe final del proyecto (2D y 3D) |
| 3 | `3_Manual_Usuario.pdf` — uso del laboratorio 3D (y novedades del 2D) |
| 4 | `4_Manual_Tecnico.pdf` — arquitectura, módulos, integración con Three.js y pruebas |
| 5 | `5_Video_Guion.pdf` — guion para grabar el video |
| 6 | `6_Presentacion.pptx` — diapositivas de la sustentación |
| 7 | `7_Evidencias_RSU.pdf` — actividad RSU de la Unidad 2: ficha, fotos y formatos **en blanco** para completar con los datos de la institución educativa |
| 8 | `8_Ficha_Proyecto.pdf` — Anexo A (para la firma del docente) |
| 9 | `9_Declaracion_IA.pdf` |

El estado de cada ítem está en `docs/entrega_u2/LISTA_DE_COTEJO.md`.

### Unidad I — GeoMatriz 2D

En `docs/entrega/` están los documentos de la entrega, en PDF y en su versión editable (Word / PowerPoint):

| N.º | Documento |
|---|---|
| 2 | `2_Informe.pdf` — informe técnico (11 partes) |
| 3 | `3_Manual_Usuario.pdf` |
| 4 | `4_Manual_Tecnico.pdf` |
| 5 | `5_Video_Guion.pdf` — guion para grabar el video |
| 6 | `6_Presentacion.pptx` — diapositivas de la sustentación |
| 7 | `7_Evidencias_RSU.pdf` — actividad RSU realizada (ficha y capturas) y formatos para la siguiente etapa |
| 8 | `8_Ficha_Proyecto.pdf` — Anexo A (para la firma del docente) |
| 9 | `9_Declaracion_IA.pdf` |

El estado de cada ítem está en `docs/entrega/LISTA_DE_COTEJO.md`. Las capturas reales del programa están en `assets/capturas/` y los diagramas en `assets/diagramas/`.

## Uso de inteligencia artificial

Se usó un asistente de IA (Claude, de Anthropic) como apoyo en la planificación, el diseño, la escritura del código y la verificación. La declaración completa estará en `docs/`. Los integrantes revisan, comprenden y pueden explicar todo el código.

## Licencia

Proyecto académico. Uso educativo.
