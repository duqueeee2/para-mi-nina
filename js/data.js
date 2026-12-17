// FOTOS: ponlas en una carpeta llamada "fotos".
// Ejemplo: fotos/foto4.jpg
//
// ANIM (opcional): elige cómo aparece la foto al hacer scroll.
// Opciones: "polaroid" | "zoom" | "slide" | "fade"
// Si no pones "anim", usa "fade" por defecto.
const memories = [
  {image:"fotos/foto02.jpg", title:"Nuestro primer recuerdo", text:"El día que cambió todo. El día de tu cumpleaños, el día que rompimos esa distancia de seguridad y comenzamos a escribir nuestra propia historia.", anim:"polaroid"},
  {video:"videos/mejor_dia.mp4", title:"El mejor día de mi vida", text:"El único recuerdo de ese día tan bonito que pasamos los dos en el Parque Explora.", anim:"zoom"},
  {image:"fotos/foto03.jpg", title:"Nosotros ❤️", text:"Cualquier momento contigo es inolvidable.", anim:"slide"}
,
  {image:"fotos/foto04.jpg", title:"Durmiendo, mi vida", text:"Tan linda te ves durmiendo, mi vida.", anim:"fade"},
  {image:"fotos/foto05.jpg", title:"4 horas que volaron", text:"Un día hermoso. Supuestamente íbamos a vernos 1 hora, y duramos más de 4 horas juntos que pasaron volando, dando vueltas por el mismo lado jajaja.", anim:"zoom"},
  {image:"fotos/foto06.jpg", title:"Conociste a mi familia", text:"Nos reímos, la pasamos bien los dos, y lo importante es que estabas cómoda.", anim:"polaroid"}];



// LÍNEA DE TIEMPO: agrega objetos cuando pase algo importante.
const timelineEvents = [
  {date:"11 de julio de 2026", title:"Empezamos a hablar", text:"Empezamos a hablar por Instagram porque querías saber la marca de mi buso, y desde ahí empezamos a hablar todos los días hasta muy tarde.", icon:"💬"},
  {date:"16 de julio de 2026", title:"El día que empezamos a escribir nuestra historia", text:"El día de tu cumpleaños. El día que rompimos esa distancia de seguridad y comenzamos a escribir nuestra propia historia.", icon:"✍️"},
  {date:"18 de julio de 2026", title:"Me di cuenta de lo enamorado que estaba", text:"El día que tu mamá volvió de viaje, y ahí me di cuenta de lo enamorado que estaba de ti. No te quería perder, e iba a hacer lo que fuera para que me dejaran estar contigo.", icon:"💓"},
  {date:"05 de agosto de 2026", title:"Te pedí ser mi novia", text:"El día que te pedí ser mi novia en el Parque Explora, en la parte del acuario. Ha sido el día más bonito que hemos tenido estando los dos. Recuerdo que llegué a mi casa con una felicidad increíble.", icon:"💍"},
  {date:"05 de septiembre de 2026", title:"Nuestro primer mes", text:"Aunque no fue el mejor ni como me lo imaginé, y salió todo mal, lo importante es que estuvimos los dos juntos: caminamos, hablamos, nos abrazamos, nos besamos y estuvimos felices estando al lado del otro.", icon:"🎉"},
  {date:"19 de septiembre de 2026", title:"Amor y amistad", text:"Día hermoso de estar juntos, yendo a la Feria del Libro para que te firmaran el libro y pudieras conocer en persona a Virginia y Ana. Estuvimos más de 3 horas de pie haciendo fila, pero valió la pena para verte saltando de la felicidad porque todo salió bien. Después nos devolvimos para tu casa en Metrocable y vimos la ciudad. Todo fue muy bonito porque estuve a tu lado.", icon:"🤎"},
  {date:"05 de octubre de 2026", title:"2 meses a tu lado", text:"Aunque no pasamos el día juntos, pudimos vernos un ratito, y la sensación que siento cada vez que te veo me llena el cuerpo de felicidad y de tranquilidad. Te amo demasiado, mi niña.", icon:"🥰"},
  {date:"05 de noviembre de 2026", title:"3 meses, eres la mejor novia del mundo", text:"Tres meses a tu lado, y cada día me confirma lo afortunado que soy de tenerte. Eres la mejor novia del mundo, mi niña. Te amo demasiado.", icon:"💐"},
];
// ===== Mini álbum clicable =====
const albums = {
  amor_amistad: {
    image: "fotos/foto01.jpg",   // portada del álbum
    title: "Amor y amistad con el amor de mi vida",
    items: [
      {type:"image", src:"fotos/foto07.jpg"},
      {type:"image", src:"fotos/foto08.jpg"},
      {type:"video", src:"videos/album_video1.mp4"},
      {type:"image", src:"fotos/foto09.jpg"},
      {type:"image", src:"fotos/foto10.jpg"},
      {type:"video", src:"videos/album_video2.mp4"},
    ]
  },
  me_encanta: {
    image: "fotos/foto19.jpg",   // portada del álbum
    icon: "💐",
    title: "Me encanta estar a tu lado mi vida",
    theme: "garden",
    items: [
      {type:"image", src:"fotos/foto19.jpg", caption:"Mi niña hermosa"},
      {type:"image", src:"fotos/foto12.jpg", caption:"Te amo"},
      {type:"image", src:"fotos/foto11.jpg", caption:"Tus ojitos"},
      {type:"image", src:"fotos/foto22.jpg", caption:"Mi cosita linda"},
      {type:"image", src:"fotos/foto15.jpg", caption:"Contigo"},
      {type:"image", src:"fotos/foto21.jpg", caption:"Celebrando"},
      {type:"video", src:"videos/me_encanta.mp4", caption:"Mi vida", featured:true},
      {type:"image", src:"fotos/foto16.jpg", caption:"Paseando"},
      {type:"image", src:"fotos/foto13.jpg", caption:"Arte y tú"},
      {type:"image", src:"fotos/foto14.jpg", caption:"Mi lugar favorito"},
      {type:"image", src:"fotos/foto17.jpg", caption:"Detalles"},
      {type:"image", src:"fotos/foto18.jpg", caption:"Flores"},
      {type:"image", src:"fotos/foto20.jpg", caption:"Siempre juntos"},
    ]
  },
  mas_momentos: {
    image: "fotos/mas_momentos_12.jpg",   // portada del álbum
    icon: "🎃",
    title: "Más momentos junto a ti y Halloween, mi niña hermosa",
    items: [
      {type:"image", src:"fotos/mas_momentos_01.jpg"},
      {type:"image", src:"fotos/mas_momentos_02.jpg"},
      {type:"image", src:"fotos/mas_momentos_03.jpg"},
      {type:"image", src:"fotos/mas_momentos_04.jpg"},
      {type:"image", src:"fotos/mas_momentos_05.jpg"},
      {type:"image", src:"fotos/mas_momentos_06.jpg"},
      {type:"image", src:"fotos/mas_momentos_07.jpg"},
      {type:"image", src:"fotos/mas_momentos_08.jpg"},
      {type:"image", src:"fotos/mas_momentos_09.jpg"},
      {type:"image", src:"fotos/mas_momentos_10.jpg"},
      {type:"image", src:"fotos/mas_momentos_11.jpg"},
      {type:"image", src:"fotos/mas_momentos_12.jpg"},
      {type:"image", src:"fotos/mas_momentos_13.jpg"},
      {type:"image", src:"fotos/mas_momentos_14.jpg"},
      {type:"image", src:"fotos/mas_momentos_15.jpg"},
      {type:"image", src:"fotos/mas_momentos_16.jpg"},
      {type:"image", src:"fotos/mas_momentos_17.jpg"},
      {type:"image", src:"fotos/mas_momentos_18.jpg"},
      {type:"image", src:"fotos/mas_momentos_19.jpg"},
      {type:"image", src:"fotos/mas_momentos_20.jpg"},
    ]
  }
};
// =====================================================
// 💗 RAZONES POR LAS QUE TE AMO
// Solo agrega objetos aquí, uno por razón. El emoji es opcional.
// {emoji:"😊", text:"Porque tu risa me alegra el día."},
// =====================================================
const loveReasons = [
  {emoji:"😍", text:"Tus ojos"},
  {emoji:"🤗", text:"Tus abrazos"},
  {emoji:"😘", text:"Tus besos"},
  {emoji:"🥰", text:"Tus mimos"},
  {emoji:"💪", text:"La manera en que me ayudas a seguir adelante"},
  {emoji:"✨", text:"Tu forma de ser"},
  {emoji:"😊", text:"Tu carita"},
  {emoji:"💫", text:"Tu pelo"},
  {emoji:"🥹", text:"La forma en que me miras"},
  {emoji:"🏡", text:"Que eres mi familia"},
  {emoji:"🙏", text:"Tu paciencia conmigo"},
];
// =====================================================
// 🎵 PLAYLIST: agrega aquí las canciones de ustedes dos.
//
// Sube el archivo de audio (mp3, m4a, etc.) a la misma carpeta donde
// está este index.html, y agrega una línea nueva aquí abajo con el
// nombre exacto del archivo:
// {src:"nombre_del_archivo.mp3", title:"Nombre de la canción", artist:"Artista"},
// =====================================================
const playlist = [
  {src:"FOR EVA.m4a", title:"For Eva", artist:"Camilo"},
  {src:"MILO J - M.A.I.m4a", title:"M.A.I", artist:"Milo J"},
];

// Cartas iniciales de ejemplo: Juan puede reemplazar los textos antes de publicar.
const openWhenLetters = [
  {icon:"🤎", title:"Me extrañes", body:["Mi niña, si hoy me extrañas, quiero que recuerdes lo bonito que es tenernos. Aunque estemos lejos un ratito, sigo pensando en ti.", "Te mando el abrazo más largo del mundo. Te amo demasiado."]},
  {icon:"🌷", title:"Tengas un día difícil", body:["Mi vida, no tienes que tener todo resuelto hoy. Date un momento para respirar y descansar.", "Cuando quieras hablar, aquí estoy para escucharte. Te quiero tal y como eres."]},
  {icon:"🌙", title:"No puedas dormir", body:["Cierra tus ojitos un momento, mi amor. Ojalá pudiera estar a tu lado, abrazándote y haciéndote reír.", "Que descanses bonito, mi niña. Mañana tenemos otro día para seguir escribiendo nuestra historia."]},
  {icon:"✨", title:"Quieras sonreír", body:["Recuerda ese día en el acuario, cuando empezó nuestra historia como novios. Todavía me pone feliz pensarlo.", "Me encanta compartir contigo hasta los momentos más sencillos."]},
  {icon:"🫂", title:"Necesites un abrazo", body:["Si pudiera atravesar esta pantalla, te daría un abrazo muyy largo.", "Por ahora, guarda esta cartita como un abrazo de tu osito."]},
  {icon:"💌", title:"Quieras recordar cuánto te amo", body:["Gracias por cruzarte en mi camino. Me encanta seguir descubriendo cosas de ti y guardar nuestros recuerdos.", "Quiero seguir aprendiendo a cuidarte y a construir cosas bonitas contigo. Te amo, mi niña."]}
];
const romanticVouchers = [
  {id:"abrazo", icon:"🫂", title:"Un abrazo muyy largo", text:"Para quedarnos abrazados un buen rato."},
  {id:"pelis", icon:"🎬", title:"Una tarde de películas", text:"Tú eliges la película y yo preparo los mimos."},
  {id:"cita", icon:"🌷", title:"Una cita sorpresa", text:"Planearemos juntos un día bonito."},
  {id:"antojo", icon:"🍪", title:"Un antojito juntos", text:"Algo rico y un rato para conversar."}
];
