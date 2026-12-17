// Texto del guion del Círculo, copiado tal cual del documento original.

export const PLAN = [
  ['Diariamente', 'Ofrecimiento de obras. Oración mental. Santa Misa. Sagrada Comunión. Visita al Santísimo. Lectura del Nuevo Testamento y de algún libro espiritual. Preces. Santo Rosario. Exámenes de conciencia. Angelus o Regina cœli.'],
  ['Semanalmente', 'Confesión sacramental. Una mortificación corporal y rezo de una Antífona mariana, los sábados.'],
  ['Mensualmente', 'Un día de retiro.'],
  ['Cada año', 'Curso de retiro espiritual.'],
  ['Siempre', 'Presencia de Dios. Considerar nuestra filiación divina. Comuniones espirituales. Acciones de gracias. Actos de desagravio. Oraciones jaculatorias. Mortificación. Estudio. Trabajo. Orden. Alegría.'],
];

// Forma del guion y variante para los asistentes cuando dirige un sacerdote (tibi, pater / te, pater).
export const confiteor = (aSacerdote: boolean) =>
  `Confíteor Deo omnipoténti, beátæ Maríæ semper Vírgini, beáto Michaëli Archángelo, beáto Ioánni Baptístæ, sanctis Apóstolis Petro et Paulo, ómnibus Sanctis, et ${aSacerdote ? '<b>tibi, pater</b>' : 'vobis, fratres'}, quia peccávi nimis cogitatióne, verbo et ópere: mea culpa, mea culpa, mea máxima culpa. Ideo precor beátam Maríam semper Vírginem, beátum Michaëlem Archángelum, beátum Ioánnem Baptístam, sanctos Apóstolos Petrum et Paulum, omnes Sanctos, et ${aSacerdote ? '<b>te, pater</b>' : 'vos, fratres'}, oráre pro me ad Dóminum, Deum nostrum.`;
