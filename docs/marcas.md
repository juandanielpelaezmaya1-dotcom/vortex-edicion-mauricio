# Identidad de cada marca

Antes de montar la pieza de un cliente, mira su fila. Si el cliente no está aquí o le
falta algo (logo, colores exactos, tipografía), **pídeselo a JD**: no se improvisa ni se
copia el estilo de otro cliente.

| Marca | Texto en pantalla | Colores | Lo que no se toca |
|---|---|---|---|
| **Vortex** (la agencia) | Montserrat (títulos) + Inter (texto) | Royal `#305aa3`, Sky `#7cb9f2`, Navy `#060835`, Slate `#5c6972`, Fog `#d4d5d5` | El verde de WhatsApp `#25d366` solo en lo que abre un chat. Fondo por capas, nunca navy liso |
| **Dejaste Huella** | Poppins SemiBold + Playfair Display itálica (perfil por defecto de `subtitulos`) | Dorado `#CFAA58` | Sin sombra, todo centrado |
| **Mi Vieja Burger** | Fjalla One en mayúsculas + Permanent Marker, cinta naranja (`"marca": "mi-vieja-burger"`) | Naranja `#F24405` | Con sombra; su sello arriba a la izquierda todo el video; sin precio en pantalla |
| **MT** | Archivo Black, Permanent Marker, IBM Plex Mono | Amarillo `#ffe10a` sobre negro `#0e0d0b` | «La calle de noche». Todavía no es perfil de `MARCAS`: si te toca, se agrega |
| **Daniel Peláez** (marca personal de JD) | Poppins blanca sola, sin variación tipográfica | — | POV crudo y orgánico |
| **Tradición de mi Abuela** (Empanadas Majo) | Sin tipografía entregada: el logo es vector (PDF del cliente, `empanadas-majo-logo/material/LOGO TA.pdf`) | Naranja camisa `#f08e12`, café pelo `#352415`, morado hojas `#80569d`, rojo flor `#e4363a`, coral `#e7522a`, amarillo corazón `#fbc74f` (del PDF) | Logo sobre fondo blanco. Animado en `_render/src/TradicionAbuela.tsx`; no se redibuja |
| **Salud Can** (casa veterinaria, cliente de Julissa K) | Causten Round (comercial: va en `material/fuentes/` del proyecto, no en git). Medium de base, Bold en lo importante (`"marca": "salud-can"`) | Azul vivo `#0068F0`, marino del logo `#0B3B6B`, ámbar `#F5A20A` (medidos) | Logo blanco sobre azul. Capas del logo con `salud-can-video-01/capas.py`; cortina en `_render/src/SaludCanCierre.tsx` |
| **Cubanitos Express Las Cuadras** (comida rapida, cliente de Julissa K) | Sin tipografia entregada: Arimo Bold de base (metrica de Arial, como «Las Cuadras») + Baloo 2 ExtraBold amarilla con contorno rojo para la palabra grande | Rojo letras `#E00F1C`, fondo `#C2000B`, amarillo de la C `#F8AD12` (medidos del logo) | Logo = JPEG con fondo rojo y dibujos (`julissa-k-cubanitos/material/logo/`): va como tarjeta recortada, no se recorta la silueta (se muerden «express» y «Las Cuadras»). Composicion `_render/src/CubanitosNavidad.tsx` |
| **Khronox Times** (cronometraje deportivo) | Manual sin tipografía de texto (el lema es Helvetica Neue, comercial): Unbounded (OFL) Bold de base, Black blanca mediana y Black azul con resplandor para lo importante | Azul eléctrico `#0C0CF5` (del PDF), negro, blanco | Logo = vector del manual (`khronox-video-01-navidad/material/marca/`, piezas con `motion/logo.py`); blanco sobre azul o azul sobre negro. Composición `_render/src/KhronoxNavidad.tsx` |
| **U. Mariana** | Sin manual | Azul `#244BC5`, cian `#00B6ED`, logo `#0050A0` (medidos) | Registro formal si lo ve la directiva |

## Agregar un perfil de subtítulos

1. Pon las fuentes del cliente en `_render/src/fuentes/` con su licencia al lado (solo
   fuentes libres: OFL, Apache; si la marca usa una comercial, pregúntale a JD).
2. Agrega una entrada a `MARCAS` en `_render/src/SubtitulosEditorial.tsx`, copiando la de
   `mi-vieja-burger` y cambiando familias, escala y acento. Importa la fuente arriba del
   archivo y cárgala en `useFuentes()` (un `new FontFace` más), o el render usa la de respaldo.
3. Úsala con `"subtitulos": { "marca": "<nombre>" }` y saca un cuadro de estilo para JD
   antes de montar el video entero.
