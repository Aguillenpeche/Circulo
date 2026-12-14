// Texto del guion del Círculo, copiado tal cual del documento original.

export const PLAN = [
  ['Diariamente', 'Ofrecimiento de obras. Oración mental. Santa Misa. Sagrada Comunión. Visita al Santísimo. Lectura del Nuevo Testamento y de algún libro espiritual. Preces. Santo Rosario. Exámenes de conciencia. Angelus o Regina cœli.'],
  ['Semanalmente', 'Confesión sacramental. Una mortificación corporal y rezo de una Antífona mariana, los sábados.'],
  ['Mensualmente', 'Un día de retiro.'],
  ['Cada año', 'Curso de retiro espiritual.'],
  ['Siempre', 'Presencia de Dios. Considerar nuestra filiación divina. Comuniones espirituales. Acciones de gracias. Actos de desagravio. Oraciones jaculatorias. Mortificación. Estudio. Trabajo. Orden. Alegría.'],
];

export const EXAMEN = [
  '¿He omitido la meditación, o he disminuido su tiempo, fuera de caso de enfermedad?',
  '¿Me he ejercitado en la presencia de Dios y he considerado frecuentemente mi filiación divina cada día?',
  '¿Procuré que mi primer pensamiento y el último de cada día fueran para Dios?',
  '¿He omitido el examen particular o he hecho con precipitación el general?',
  '¿He dejado de hacer a diario un memento en la Santa Misa, por la Obra de Dios, por mis hermanos y de modo especial por los Directores?',
  '¿He llevado bien las contrariedades de la jornada?',
  '¿He dejado de hacer las mortificaciones acostumbradas?',
  '¿Estoy decidido a hacer los sacrificios oportunos para adquirir la formación ascética y espiritual que exige mi vocación?',
  '¿Procuro adquirir el espíritu de penitencia?',
  '¿He rectificado la intención, buscando en todas mis cosas solamente la gloria de Dios?',
  '¿He rezado con pausa y atención las Preces de la Obra y las demás oraciones vocales?',
  '¿He vivido el espíritu de sacrificio en el cumplimiento de los apostolados que por los Directores se me encomiendan?',
  '¿Procuro promover y fomentar, con mi asistencia habitual, tertulias que amplíen y hagan más eficaz mi labor apostólica?',
  '¿He sido dócil con mis Directores, en lo que se refiere a mi vida espiritual y al apostolado?',
  '¿He puesto la debida diligencia en los encargos apostólicos que la Obra me ha confiado?',
  '¿Me he esmerado en la práctica de la caridad al tratar con mis hermanos?',
  '¿Tengo presentes de modo especial las normas de la caridad y de la prudencia, al hacer o recibir, siempre que sea precisa, la corrección fraterna?',
  '¿Manifiesto con hechos mi deseo de encontrar muchas almas que puedan pertenecer al Opus Dei y me preocupo de modo especial de fomentar las vocaciones de Numerarios y Agregados? ¿Pongo medios para acercar chicos jóvenes a la labor de San Rafael?',
  'En lo profesional o en lo social, ¿procuro estar presente en los ambientes en que pueda hacer una labor apostólica eficaz?',
  '¿Soy consciente de haber causado un mal cierto a la Obra de Dios, por mi apatía, por mi imprudencia, por mi tibieza o frialdad en el desempeño de mis deberes religiosos, sociales, familiares o profesionales?',
  '¿Procuro, con mi ejemplo y mi dedicación a la familia, hacer de mi casa un hogar luminoso y alegre?',
  '¿Considero frecuentemente que debo santificarme en el cumplimiento fiel de mis deberes familiares? ¿Procuro que la atención a mi familia no sufra nunca menoscabo por una desordenada dedicación a mis ocupaciones profesionales, sociales, etc.?',
  '¿Sé ceder gustosamente en mis preferencias personales, para hacer más amable la vida de familia en mi hogar, dándome generosamente a los demás, con olvido de mí mismo?',
  '¿Qué conducta he observado en la labor cultural o profesional, indispensable para el cumplimiento de mi fin, en el trabajo y en el aprovechamiento del tiempo?',
  '¿Procuro concretamente mejorar mi formación profesional, dedicando el tiempo y estudio necesarios para desarrollar mi prestigio profesional y poder así servir mejor a los demás?',
  '¿He hecho gastos superfluos, por lujo, capricho, vanidad, comodidad, etc.?',
  '¿He sido siempre profundamente sincero con mis Directores, conjugando la capacidad de iniciativa y la responsabilidad personal con la humildad, para aceptar rendidamente los consejos recibidos sobre mi vida espiritual y mi labor apostólica, y para identificarme con esas sugerencias?',
  '¿He desdeñado el sacrificio en las cosas pequeñas de cada día?',
  '¿Procuro con el orden de mi trabajo dar mayor eficacia a mi labor y a Dios más gloria?',
  '¿Hago mi trabajo cuando debo, hoy, ahora, o me engaño con retardos que equivalen a no cumplirlo?',
  '¿Cuido de que no haya en mi porte exterior algo molesto, chocante o extraño que desdiga del cargo y posición que ocupo?',
  '¿Me dejo dominar por la tristeza, sin considerar que es aliada del enemigo?',
  '¿Realizo mis trabajos con la alegría del que se sabe hijo de Dios?',
];

// Forma del guion y variante para los asistentes cuando dirige un sacerdote (tibi, pater / te, pater).
export const confiteor = (aSacerdote: boolean) =>
  `Confíteor Deo omnipoténti, beátæ Maríæ semper Vírgini, beáto Michaëli Archángelo, beáto Ioánni Baptístæ, sanctis Apóstolis Petro et Paulo, ómnibus Sanctis, et ${aSacerdote ? '<b>tibi, pater</b>' : 'vobis, fratres'}, quia peccávi nimis cogitatióne, verbo et ópere: mea culpa, mea culpa, mea máxima culpa. Ideo precor beátam Maríam semper Vírginem, beátum Michaëlem Archángelum, beátum Ioánnem Baptístam, sanctos Apóstolos Petrum et Paulum, omnes Sanctos, et ${aSacerdote ? '<b>te, pater</b>' : 'vos, fratres'}, oráre pro me ad Dóminum, Deum nostrum.`;
