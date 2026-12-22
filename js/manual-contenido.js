// Contenido del manual de uso (#/manual). Se actualiza en cada entrega que cambie algo que se ve:
// subir VERSION y FECHA, añadir la entrega arriba de NOVEDADES y tocar los capítulos afectados.
// Formato del texto: **Botón** se pinta como botón, {icono} como icono de la app (los de iconos.js), *cursiva*.

export const VERSION = '0.21.1';
export const FECHA = '19 de diciembre de 2026';

export const NOVEDADES = [
  { version: '0.21', titulo: 'Recetario más despejado en el móvil', capitulo: 'empezar',
    texto: 'Los filtros del Recetario están ahora en el botón {filtros} **Filtros**, junto al buscador. Los que tengas puestos se ven debajo y se quitan con su ✕.' },
  { version: '0.20', titulo: 'Compartir todo de una vez', capitulo: 'compartir',
    texto: 'En {perfil} **Perfil → Compartir mis recetas** pasas todas tus recetas a «Todos» y eliges cómo salen las nuevas. Al compartir un menú, Bocao te ofrece compartir también tu lista de la compra.' },
  { version: '0.19', titulo: 'Sin recetas repetidas en la compra', capitulo: 'compra',
    texto: 'Bocao recuerda qué recetas has pasado a la lista. En la receta el botón dice **En la lista**, y en un menú cada plato enviado lleva «✓ En la lista»: así no se pasa dos veces.' },
  { version: '0.18', titulo: 'Raciones repartidas en los menús', capitulo: 'menus',
    texto: 'Con varios platos en un apartado, cada uno se hace para una parte de los comensales (con un poco de margen), no para todos. Con {ajustes} cambias las raciones de un plato a mano.' },
  { version: '0.17', titulo: 'Al plan, la compra en el inicio y mejor importación', capitulo: 'semana',
    texto: 'En una receta, {plan} **Plan** la pone en un día de la semana sin salir de ella. En el Inicio ves lo que falta de la compra. Y al importar de una web, las líneas que eran pasos ya no se quedan entre los ingredientes.' },
  { version: '0.16', titulo: 'Enlace con QR para compartir', capitulo: 'compartir',
    texto: 'En una receta tuya, {compartir} **Compartir → Enlace para compartir** crea un enlace y un código QR para verla sin Bocao. Dura 30 días; puedes alargarlo, acortarlo o anularlo.' },
  { version: '0.15', titulo: 'Favoritas con un toque', capitulo: 'receta',
    texto: 'El {corazon} marca o quita la favorita al momento, también desde las tarjetas. Colecciones y menús van ahora en {guardar} **Guardar en…**.' },
  { version: '0.14', titulo: 'Platos que trae otra persona', capitulo: 'menus',
    texto: 'En un menú, **Añadir plato → Sin receta**: el postre que trae Ana o el vino de los compañeros, con quién lo trae y una nota. No va a la compra.' },
  { version: '0.13', titulo: 'Receta en imagen para WhatsApp', capitulo: 'compartir',
    texto: 'En una receta, {compartir} **Compartir → Imagen para WhatsApp** crea una tarjeta con la foto, los ingredientes y los pasos resumidos, con las raciones que tengas puestas.' },
  { version: '0.12', titulo: 'Plan de la semana', capitulo: 'semana',
    texto: 'En {calendario} **Menús → Semana** pones recetas, menús o notas en la comida y la cena de cada día, y con **Pasar a la compra** llevas sus ingredientes a tu lista.' },
  { version: '0.11', titulo: 'Lista de la compra y despensa', capitulo: 'compra',
    texto: 'Nueva pestaña {carrito} **Compra**: una lista que suma lo repetido, se ordena por secciones del súper y se comparte. La despensa guarda lo que siempre tienes.' },
  { version: '0.10', titulo: 'Compartir menús y colecciones', capitulo: 'compartir',
    texto: 'En **¿Quién lo ve?** eliges **Solo yo**, **Algunas** o **Todos**, y si pueden **Ver** o **Editar**.' },
  { version: '0.9', titulo: 'Ordenar menús y platos', capitulo: 'menus',
    texto: 'Arrastra el asa {asa} para ordenar tus menús y los platos, incluso entre apartados.' },
  { version: '0.8', titulo: 'Cronograma', capitulo: 'cronograma',
    texto: 'Planifica a qué hora empezar cada paso para servir a tu hora, con un diagrama que puedes ajustar.' },
  { version: '0.7', titulo: 'Libros de recetas en PDF', capitulo: 'libros',
    texto: 'Elige recetas y Bocao prepara un libro A4 con portada, índice y una receta por página.' }
];

export const CAPITULOS = [
  {
    id: 'empezar', icono: 'movil', titulo: 'Primeros pasos', resumen: 'Entrar, instalar Bocao en el móvil y moverte por la app.',
    secciones: [
      { titulo: 'Entrar', pasos: [
        'Abre el enlace del correo de invitación (bocaoapp.github.io).',
        'Escribe tu correo y pulsa **Enviarme el código**. Llega en unos segundos.',
        'Escribe el código de 6 cifras. En ese móvil no te lo volverá a pedir en 60 días.'
      ], consejo: 'Si el código no llega, mira en la carpeta de correo no deseado.' },
      { titulo: 'Instalarla como una app', lista: [
        '*iPhone y iPad:* en Safari, {compartir} **Compartir → Añadir a pantalla de inicio**. Abre Bocao siempre desde ese icono.',
        '*Android:* en Chrome, menú **⋮ → Instalar aplicación**.',
        '*Ordenador:* en Chrome, el icono de instalar de la barra de direcciones.'
      ] },
      { titulo: 'La barra de abajo', lista: [
        '{inicio} **Inicio**: favoritas, por probar, últimas, colecciones y recetas de la familia.',
        '{libro} **Recetario**: todas las recetas que puedes ver, tus colecciones y tus libros. En el móvil, el botón {filtros} **Filtros**, junto al buscador, reúne favoritas, por probar, tipo de plato, categoría, etiquetas y orden; los que tengas puestos salen debajo con una ✕ para quitarlos.',
        '{calendario} **Menús**: dos pestañas, **Menús** (para comidas y celebraciones; es la que se abre) y **Semana** (el plan de lunes a domingo).',
        '{carrito} **Compra**: la lista de la compra y la despensa.',
        '{personas} **Familia**: lo que otras personas comparten contigo.',
        '{perfil} **Perfil**: tus datos, el aspecto, la copia de seguridad y este manual.'
      ], consejo: 'En el ordenador y en el iPad la barra está a la izquierda, con los nombres.' },
      { titulo: 'Actualizar Bocao', texto: 'Bocao se actualiza sola. Si te han avisado de una versión nueva y no la ves, cierra la app del todo y vuelve a abrirla. La versión que tienes aparece al final de {perfil} **Perfil**.' }
    ]
  },
  {
    id: 'anadir', icono: 'mas', titulo: 'Añadir recetas', resumen: 'Escribirlas, traerlas de una web o con tu asistente de IA.',
    secciones: [
      { titulo: 'Las formas de añadir', texto: 'Pulsa **Añadir receta** en el Inicio o en el Recetario y elige:', lista: [
        '{editar} **Escribirla a mano**: ingredientes, pasos y fotos.',
        '{enlace} **Desde un enlace**: pega la dirección de una web de recetas.',
        '{idea} **Con mi asistente de IA**: para Instagram, fotos o capturas. Usas tu propio ChatGPT, Claude o Gemini y pegas lo que te responde.',
        '{bandeja} **Bandeja de entrada**: lo que guardas desde otras apps con «Compartir».',
        '{codigo} **Archivo JSON**: recetas en el formato de Bocao, como las de la copia de seguridad.'
      ], consejo: 'Todo lo que importas se abre en el editor para que lo revises antes de guardar. Si ya tienes una receta igual, Bocao te avisa. Si la web había metido pasos entre los ingredientes («Mezcla…», «Hornea…»), Bocao los pasa a los pasos y los marca como **Movido**; si se ha equivocado, pulsa **Deshacer**.' },
      { titulo: 'Escribir una receta', lista: [
        '*Ingredientes:* escríbelos como los dirías («200 g de harina», «2 huevos», «sal al gusto»). Debajo ves cómo los ha entendido Bocao. **Pegar lista** añade muchos de golpe y **Grupo** separa partes («Para la salsa»).',
        '*Pasos:* uno por recuadro, con minutos (serán un temporizador), temperatura y un consejo si quieres.',
        '*Tipo de plato y categoría:* entrante, principal, postre…; carnes, pescados… Sirven para filtrar y para colocar la receta en los menús.',
        '*¿Quién puede verla?:* **Solo yo**, **Algunas** personas o **Todos**.',
        '*Ordenar:* arrastra el asa {asa} de un ingrediente o de un paso.'
      ], consejo: 'Si cierras la app a medias, al volver te ofrece recuperar lo que estabas escribiendo.' },
      { titulo: 'Fotos', lista: [
        '*Portada y galería:* con {camara} **Añadir foto** subes la portada y, después, más fotos.',
        '*Foto de cada paso:* el recuadro de foto que hay junto a cada paso.',
        '*Pegar:* en el ordenador puedes copiar una imagen de una web y pegarla en el editor.'
      ] },
      { titulo: 'Bandeja de entrada', texto: 'En el iPhone, entra en **Bandeja → Crear mi Atajo** y añade el Atajo «Guardar en Bocao». Desde entonces, al compartir desde cualquier app aparece Bocao. En Android, **Compartir → Bocao**. Lo guardado espera en la bandeja hasta que lo importas.' }
    ]
  },
  {
    id: 'receta', icono: 'libro', titulo: 'Una receta', resumen: 'Raciones, guardar, notas y lo que puedes hacer con ella.',
    secciones: [
      { titulo: 'Leer una receta', lista: [
        'Pulsa **+** y **−** en **Raciones**: las cantidades se recalculan.',
        'Toca un ingrediente para tacharlo mientras lo preparas.',
        'Toca una foto para verla en grande.'
      ] },
      { titulo: 'Favorita y Guardar en…', texto: 'Arriba en la receta hay dos botones:', lista: [
        '{corazon} **Favorita**: un toque y el corazón se pone rojo; otro toque la quita. También en el corazón de cada tarjeta del Recetario.',
        '{guardar} **Guardar en…**: en qué colecciones (puedes marcar varias o crear una nueva) y en qué menús la quieres, y cómo está para ti: *Por probar*, *Probada* o *Habitual*. El marcador sale relleno si ya está guardada. **Gestionar colecciones** te lleva a cambiarlas o borrarlas.',
        '*Notas privadas*: solo las ves tú.'
      ], consejo: 'Guardar no hace una copia: si su autor la mejora, tú ves la versión nueva.' },
      { titulo: 'Botones de la receta', lista: [
        '{cocinar} **Cocinar**: el modo cocina, paso a paso.',
        '{carrito} **Compra**: añade los ingredientes a tu lista, con las raciones que elijas.',
        '{compartir} **Compartir**: imagen para WhatsApp, PDF o texto.',
        '{editar} El lápiz de arriba: editarla (solo quien la creó).'
      ] }
    ]
  },
  {
    id: 'cocinar', icono: 'cocinar', titulo: 'Cocinar', resumen: 'Modo cocina, temporizadores y tus recetas cocinadas.',
    secciones: [
      { titulo: 'El modo cocina', pasos: [
        'En la receta pulsa {cocinar} **Cocinar**.',
        'Primero ves los ingredientes para tenerlo todo preparado.',
        'Después, un paso cada vez, en grande, con los ingredientes que se nombran en ese paso. Pasa de paso con los botones o deslizando.',
        'Al terminar pulsa **La he cocinado**: puedes valorarla y apuntar notas para la próxima vez.'
      ], consejo: 'La pantalla no se apaga mientras cocinas. Si sales, al volver el botón dice **Seguir · paso N**.' },
      { titulo: 'Temporizadores', lista: [
        'Si un paso tiene tiempo (o el texto lo dice: «hornea 25 minutos»), aparece un botón {temporizador} para ponerlo en marcha.',
        'Puedes tener varios a la vez. Tócalos para sumar tiempo, pausar o quitarlos.',
        'Al terminar suenan y vibran. El sonido (Campana, Marimba o Pitido) se elige en el modo cocina.'
      ] }
    ]
  },
  {
    id: 'cronograma', icono: 'reloj', titulo: 'Cronograma', resumen: 'A qué hora empezar cada paso para servir a tu hora.',
    secciones: [
      { titulo: 'Planificar con la hora de servir', pasos: [
        'En la receta, pulsa **Cronograma**.',
        'Escribe la hora a la que quieres servir: Bocao calcula cuándo empezar.',
        'Pulsa el reloj de un paso para empezarlo y **Completar paso** para pasar al siguiente.'
      ], consejo: 'Mantén abierta la pantalla para oír los avisos.' },
      { titulo: 'Ajustar el diagrama', lista: [
        '**Editar tareas** abre el diagrama: arrastra las barras para cambiar el inicio y sus extremos para cambiar la duración.',
        'Arrastra el asa del nombre para cambiar el orden de las filas.',
        '**Día anterior** y **Hoy** separan lo que se prepara la víspera.',
        'Marca **Seleccionar para agrupar** en varias tareas y pulsa **Agrupar** para unirlas.',
        '**Deshacer** recupera el último cambio y **Restaurar plan** vuelve al original.'
      ], consejo: 'El plan se guarda y lo ves igual en todos tus dispositivos.' }
    ]
  },
  {
    id: 'colecciones', icono: 'estrella', titulo: 'Colecciones', resumen: 'Agrupa recetas: «Navidad», «Para el táper»…',
    secciones: [
      { titulo: 'Crear y llenar', pasos: [
        'Entra en {libro} **Recetario → Colecciones** y crea una nueva, con nombre y color.',
        'Para añadir una receta: en la receta, {guardar} **Guardar en…** y marca una o varias colecciones.'
      ], consejo: 'Borrar una colección no borra sus recetas.' },
      { titulo: 'Compartir una colección', texto: 'Con el lápiz {editar} de la colección eliges **¿Quién la ve?**. Lo explica el capítulo *Compartir*.' }
    ]
  },
  {
    id: 'menus', icono: 'calendario', titulo: 'Menús', resumen: 'Comidas y celebraciones: platos, comensales, compra y plan.',
    secciones: [
      { titulo: 'Crear un menú', pasos: [
        'Toca {calendario} **Menús** en la barra de abajo, y pulsa **Nuevo menú**. Pon nombre, fecha y comensales.',
        'Añade platos con **Añadir plato**, o desde una receta: {guardar} **Guardar en…** y marca el menú.'
      ] },
      { titulo: 'Las pestañas del menú', lista: [
        '{libro} **Platos**: por apartados (entrantes, principales, postres…). Arrastra el asa {asa} para ordenarlos o moverlos de apartado. Con {ajustes} cambias o quitas un plato.',
        '{check} **Compra**: todo lo que hay que comprar, sumado y calculado para los comensales. Lo que marcas lo ven todas las personas del menú. **Pasar a mi lista de la compra** lo lleva a tu lista.',
        '{reloj} **Plan**: qué conviene preparar antes según los reposos de cada receta.'
      ], consejo: 'Con **+** y **−** de **Comensales** se recalculan las cantidades de la compra.' },
      { titulo: 'Raciones de cada plato', texto: 'Si en un apartado hay varios platos, no se hace cada uno para todos: los comensales se reparten entre ellos, con un 15 % de margen por cada plato de más (como mucho, el doble de comensales). Por ejemplo, para 20 personas con 4 entrantes, cada entrante se hace para 8; con 2 principales, cada uno para 12. Los platos sin receta cuentan en su apartado.', lista: [
        'Junto a cada plato ves sus raciones y por cuánto se multiplica la receta («8 rac. · ×1,3»). Al abrir la receta desde el menú ya viene con esas raciones.',
        'Para cambiarlas, {ajustes} en el plato → **Raciones de este plato** → **Usar estas raciones** (se marcan «a mano» y ya no se recalculan). **Volver al reparto** las deja como antes.',
        'Si prefieres que cada plato sea para todos, apaga **Repartir raciones entre los platos**, arriba de la lista.'
      ] },
      { titulo: 'Platos que trae otra persona', pasos: [
        'En el menú pulsa **Añadir plato** y elige {bandeja} **Sin receta**.',
        'Escribe el plato («Tarta de queso»), **¿Quién lo trae?** («Ana», «los compañeros», «la pastelería») y, si quieres, una nota («para 12»). Elige el apartado.',
        'Sale en su apartado con {bandeja} y «Lo trae Ana». Se ordena con el asa {asa} como los demás y con {ajustes} lo cambias o lo quitas.'
      ], consejo: 'Los platos sin receta no van a la lista de la compra.' },
      { titulo: 'Ordenar tus menús', texto: 'En la lista de Menús, arrastra el asa {asa} de un menú. En el móvil, mantén pulsado un instante y arrastra.' }
    ]
  },
  {
    id: 'semana', icono: 'calendario', titulo: 'Plan de la semana', resumen: 'Comidas y cenas de lunes a domingo, y su compra.', nuevo: '0.12',
    secciones: [
      { titulo: 'Rellenar la semana', pasos: [
        'Toca {calendario} **Menús** y luego la pestaña **Semana**: de lunes a domingo, con la comida {sol} y la cena {luna} de cada día. El día de hoy va recuadrado.',
        'Toca **Añadir** en un hueco y elige **Receta** (con buscador), **Menú** (uno de tus menús entero) o **Nota** (por ejemplo, «Cenamos fuera» o «Sobras»).',
        'Desde una receta es más rápido: {plan} **Plan**, eliges el día (hoy y los seis siguientes), comida o cena y las raciones, y **Añadir al plan**.',
        'En cada hueco caben varias cosas: un primero y un segundo, por ejemplo.',
        'Con las flechas {anterior} {siguiente} cambias de semana; **Ir a hoy** te devuelve a la actual.'
      ] },
      { titulo: 'Raciones', texto: 'Toca **¿Cuántos sois en casa?** y ponlo una vez: las recetas se ajustan solas a esas raciones. Si un día tenéis invitados, toca el plato y elige **Otras raciones solo aquí**.' },
      { titulo: 'Cambiar o quitar', lista: [
        'Toca un plato para **Abrir la receta** (o el menú), cambiar sus raciones, **Moverlo** a otro día o a la otra comida, o **Quitarlo del plan**.',
        '**Copiar la semana pasada** repite lo que pusiste la semana anterior. Lo que ya esté igual no se duplica.'
      ] },
      { titulo: 'Pasar a la compra', pasos: [
        'Pulsa {carrito} **Pasar a la compra** y marca los días (de hoy en adelante vienen marcados).',
        'Bocao suma los ingredientes de esos platos, ajustados a las raciones, y los lleva a tu lista. Lo que tienes en la despensa y lo opcional no se añaden.',
        'Lo que ya has pasado queda con {check} *en la compra* y no se vuelve a sumar, salvo que marques **Volver a pasar**.'
      ], consejo: 'Si cambias las raciones de un plato ya pasado, vuelve a quedar pendiente para la compra.' },
      { titulo: 'Compartir el plan', texto: 'Con {usuarios} (arriba a la derecha) eliges **¿Quién lo ve?**. Con **Ver** pueden mirarlo y pasar los platos a su propia compra; con **Editar** además ponen y quitan comidas. Arriba aparecen como **Mi plan** y **De Ana**, para cambiar de uno a otro.' },
      { titulo: 'En el inicio', texto: 'Si hoy hay algo en el plan, el inicio lo enseña en una tarjeta. Puedes ocultarla en **Perfil → Qué ver en el inicio**.' }
    ]
  },
  {
    id: 'compra', icono: 'carrito', titulo: 'Lista de la compra y despensa', resumen: 'Una lista por secciones del súper, compartida y sin cobertura.',
    secciones: [
      { titulo: '¿Ya la he pasado?', texto: 'Bocao recuerda qué recetas has pasado a la lista (solas, desde un menú o desde el plan de la semana) y no deja pasarlas otra vez mientras lo suyo siga sin comprar.', lista: [
        'En la receta, el botón {carrito} **Compra** cambia a {check} **En la lista**. Tócalo para ver cuándo la pasaste, con cuántas raciones y desde dónde.',
        'En un menú, cada plato enviado lleva «{check} En la lista». **Pasar a mi lista** solo envía los que faltan; si están todos, lo dice.',
        'Si te equivocaste de raciones o al final no la haces: en la receta, {check} **En la lista** → **Quitar de la lista**. Se resta lo suyo y lo de otras recetas se queda.',
        'Cuando compras todo lo de una receta o vacías la lista, se puede volver a pasar (por ejemplo, si repites el plato otra semana).'
      ] },
      { titulo: 'En el Inicio', texto: 'Mientras quede algo por comprar en tu lista, el Inicio muestra una tarjeta con cuántas cosas faltan y una barra de lo ya comprado. Tócala para abrir la lista. Puedes ocultarla en {perfil} **Perfil → Inicio**.' },
      { titulo: 'Añadir a la lista', lista: [
        '*Escribiendo:* arriba de {carrito} **Compra**. Puedes poner varias cosas separadas por comas y la cantidad delante o detrás: «2 l de leche, papel de cocina, huevos 12».',
        '*Desde una receta:* {carrito} **Compra**, eliges las raciones y desmarcas lo que no quieras.',
        '*Desde un menú:* en su pestaña **Compra**, **Pasar a mi lista de la compra**.'
      ], consejo: 'Lo repetido se suma aunque venga en kilos y gramos o en plural, y lo que una receta pone «al gusto» se junta con lo que otra pide con cantidad. Debajo de cada cosa ves de qué receta o menú viene.' },
      { titulo: 'En el súper', lista: [
        'La lista se ordena por secciones: frutería, carnicería, pescadería, lácteos y huevos, panadería, despensa, congelados y bebidas.',
        'Toca el círculo para marcar lo que ya has cogido.',
        'Con la rueda {ajustes} cambias el nombre, la cantidad o la sección (Bocao la recordará la próxima vez), lo mandas a la despensa o lo quitas.',
        'Sin cobertura puedes seguir marcando: se envía al volver la conexión.'
      ] },
      { titulo: 'La despensa', texto: 'Es lo que siempre tienes en casa: sal, aceite, harina… Lo de la despensa no se suma a la lista: aparece plegado en **Ya lo tienes en la despensa**. Si se te ha acabado algo, pulsa **Lo necesito**.', lista: [
        'Pulsa **Despensa** para añadir o quitar cosas.',
        'Desde la rueda {ajustes} de algo de la lista: **Lo tengo siempre: a la despensa**.'
      ] },
      { titulo: 'Compartir la lista', pasos: [
        'Pulsa el botón de las personas {usuarios} junto al título.',
        'Elige **Algunas** y pon **Editar** a quien vaya a comprar contigo.',
        'Lo que marca uno lo ve el otro en unos segundos. Arriba podréis cambiar entre **Mi lista** y la de la otra persona.'
      ] },
      { titulo: 'Al terminar', lista: [
        '{texto} **Copiar para WhatsApp**: la lista por secciones, sin lo ya cogido.',
        '**Quitar lo comprado** deja solo lo que falta.',
        '**Vaciar lista** la deja en blanco (la despensa no se toca).'
      ] }
    ]
  },
  {
    id: 'compartir', icono: 'compartir', titulo: 'Compartir', resumen: 'Con quién compartes recetas, menús, colecciones y la compra.',
    secciones: [
      { titulo: '¿Quién lo ve?', texto: 'Recetas, menús, colecciones y la lista de la compra tienen la misma opción:', lista: [
        '{candado} **Solo yo**: nadie más lo ve.',
        '{personas} **Algunas**: eliges personas. En menús y colecciones, para cada una **Ver** o **Editar**. La lista de la compra siempre se comparte para editar: quien la tiene puede marcar lo comprado.',
        '{usuarios} **Todos**: toda la familia, también quien entre más adelante.'
      ] },
      { titulo: 'Ver o editar', lista: [
        '*Ver:* lo abre con sus recetas, pero no cambia nada.',
        '*Editar:* en un menú añade, quita y ordena platos y cambia comensales, fecha y notas; en una colección añade y quita recetas; en la lista añade, marca y quita cosas.',
        'Borrar y decidir quién lo ve, solo quien lo creó.'
      ], consejo: 'Si en un menú o colección compartida hay recetas tuyas privadas, las verán desde ahí, pero no en su recetario.' },
      { titulo: 'Todas tus recetas a la vez', lista: [
        '{perfil} **Perfil → Compartir mis recetas → Compartir todas mis recetas con todos** pasa a {usuarios} **Todos** las que has creado tú (las de otras personas no cambian).',
        'En **Recetas nuevas** eliges si las que crees o importes salen como **Solo yo** o **Todos**. En cada receta lo puedes cambiar.'
      ] },
      { titulo: 'El menú y la lista de la compra', texto: 'Compartir un menú no comparte tu lista de la compra: son cosas distintas. Al guardar un menú compartido, Bocao te pregunta si quieres compartir también tu lista con esas personas (con **Editar**), para que lo que paséis a la compra vaya a la misma lista. Si dices que no, cada uno lo pasa a la suya.' },
      { titulo: 'Mandar una receta', lista: [
        '{compartir} **Compartir → Imagen para WhatsApp**: una tarjeta con la foto, los ingredientes y los pasos resumidos, que se envía como una foto y se ve entera en la pantalla. Elige **Con pasos resumidos** o **Solo ingredientes** y pulsa **Compartir** (o **Guardar**). En el Mac, la app de WhatsApp no sale en Compartir: pulsa **Copiar** y pega la imagen en el chat con Cmd + V. La receta completa, con todos los detalles, va mejor en PDF.',
        '**PDF · Ficha rápida**: una página con ingredientes y pasos.',
        '**PDF · Receta clásica**: con la foto grande, consejos y conservación.',
        '**Texto para WhatsApp**: la receta escrita, que puedes retocar.'
      ], consejo: 'En el iPhone, **Compartir o guardar** te deja guardarlo en Archivos, imprimirlo o enviarlo.' },
      { titulo: 'Enlace para quien no usa Bocao', texto: 'Solo en las recetas que has creado tú. Quien abra el enlace ve esa receta (foto, ingredientes con raciones y pasos) y nada más: ni tus notas, ni el resto del recetario.', pasos: [
        'En la receta, {compartir} **Compartir → Enlace para compartir**.',
        'Elige cuánto dura (30 días si no tocas nada) y pulsa **Crear enlace**.',
        'Pulsa **Copiar enlace** o **Compartir**, o enseña el código QR para que lo lean con la cámara.'
      ], consejo: 'Para alargarlo, acortarlo o cortarlo, vuelve a **Enlace para compartir**: **Cambiar duración** cuenta desde hoy y **Anular enlace** lo deja sin efecto al momento. Todos tus enlaces están en {perfil} **Perfil → Enlaces compartidos**.' }
    ]
  },
  {
    id: 'libros', icono: 'texto', titulo: 'Libros de recetas', resumen: 'Un PDF profesional con las recetas que elijas.',
    secciones: [
      { titulo: 'Crear un libro', pasos: [
        'Entra en {libro} **Recetario → Libros → Crear libro** y pon un título.',
        '**Elegir recetas**: marca hasta 60 y ordénalas arrastrando el asa {asa}.',
        'Si quieres, añade subtítulo, autoría, dedicatoria y la foto de portada.',
        '**Crear PDF**: tarda unos segundos (con muchas recetas, hasta un minuto). Luego lo compartes, lo guardas o lo imprimes.'
      ], consejo: 'El libro queda guardado: si cambias recetas, vuelve a pulsar **Crear PDF**. Es A4, para imprimir en casa o en una copistería.' }
    ]
  },
  {
    id: 'perfil', icono: 'perfil', titulo: 'Tu perfil y tus datos', resumen: 'Aspecto, inicio, copia de seguridad, dispositivos y privacidad.',
    secciones: [
      { titulo: 'En Perfil', texto: 'Cada apartado se abre y se cierra tocando su título.', lista: [
        '*Aspecto:* tema claro {sol} u oscuro {luna}.',
        '*Qué ver en el inicio:* oculta las secciones que no uses.',
        '*Copia de seguridad:* descarga todo lo tuyo. El JSON lleva tus recetas (se pueden volver a importar) y además tus colecciones, menús, plan de la semana, listas de la compra con la despensa, favoritas, estados y notas privadas. El CSV se abre con Excel. Las fotos no van dentro.',
        '*Dispositivos:* dónde tienes la sesión abierta. Puedes cerrarla en cualquiera.'
      ] },
      { titulo: 'Privacidad', texto: 'Tus recetas son privadas salvo que decidas compartirlas. Nadie más, ni siquiera quien administra Bocao, puede leer tus recetas privadas. Las fotos están en un Drive privado, nunca en enlaces públicos.' },
      { titulo: 'Invitar a la familia', texto: 'Solo quien administra Bocao ve {escudo} **Perfil → Administración**, desde donde invita a nuevas personas por correo.' }
    ]
  }
];

export const PREGUNTAS = [
  { p: '¿Dónde están mis menús de celebraciones?', r: 'En {calendario} **Menús** (barra de abajo): es lo primero que se abre. El plan de la semana está al lado, en la pestaña **Semana**.' },
  { p: 'Un familiar no ve las fotos (o la receta) que he compartido.', r: 'Revisa **¿Quién puede verla?** en la receta: si está en **Solo yo**, nadie más la ve. Cámbiala a **Algunas** o **Todos**.' },
  { p: 'No me llega el código para entrar.', r: 'Mira en la carpeta de correo no deseado y espera un minuto. Si sigue sin llegar, vuelve a pedirlo.' },
  { p: 'No veo lo nuevo que me han contado.', r: 'Cierra Bocao del todo y vuelve a abrirla. Comprueba la versión al final de **Perfil**.' },
  { p: '¿Puedo usar Bocao sin conexión?', r: 'Puedes ver lo último que abriste y marcar la lista de la compra; lo marcado se envía al volver la conexión. Para añadir o editar recetas hace falta conexión.' },
  { p: '¿Se pierde algo si borro una colección o un menú?', r: 'No: las recetas siguen en tu recetario. Solo desaparece la agrupación.' },
  { p: '¿Qué pasa con mi lista si la comparto?', r: 'Sigue siendo tuya. Quien tenga **Editar** puede añadir, marcar y quitar cosas; tú decides en cualquier momento quién la ve.' }
];
