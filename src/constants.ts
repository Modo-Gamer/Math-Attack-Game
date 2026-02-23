import { Character, Achievement } from "./types";

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'novato', name: 'Novato', description: 'Acerte 10 perguntas sem usar o especial.', isHidden: false, target: 10 },
  { id: 'hardcore', name: 'Hardcore', description: 'Acerte 10 perguntas sem usar o especial no modo extreme.', isHidden: true, target: 10 },
  { id: 'prodigo', name: 'Garoto Prodígio', description: 'Acerte 50 perguntas no modo easy sem usar especial.', isHidden: false, target: 50 },
  { id: 'olho', name: 'Olho que tudo vê', description: 'Acerte 25 perguntas usando somente o especial do PH.', isHidden: true, target: 25 },
  { id: 'orgulho', name: 'Orgulho da Prof', description: 'Acerte 70 perguntas no modo extreme.', isHidden: false, target: 70 },
  { id: 'future', name: 'Back To The Future', description: 'Mude o gráfico para o modo ARCADE.', isHidden: true, target: 1 },
  { id: 'conquista', name: 'Conquista?', description: 'Libere 5 conquistas.', isHidden: false, target: 5 },
  { id: 'camera', name: 'Luz, Câmera, Ação', description: 'Libere o personagem RAMBO pela primeira vez.', isHidden: true, target: 1 },
  { id: 'yamauchi', name: 'Fusajiro Yamauchi', description: 'Ative Extreme, Arcade e JP ao mesmo tempo.', isHidden: true, target: 1 },
  { id: 'colecionador', name: 'Colecionador de Conquistas', description: 'Conclua 9 conquistas.', isHidden: false, target: 9 },
  { id: 'wintergatan', name: 'Wintergatan', description: 'Atinge 1500 de pontuação final com a Maria.', isHidden: true, target: 1500 },
  { id: 'adm', name: 'ADM?', description: 'Atinge 999999 de pontuação final.', isHidden: true, target: 999999 },
];

export const CHARACTERS: Character[] = [
  {
    id: 'ph',
    name: 'PH',
    ability: 'Olho de Deus',
    description: 'Um jovem que, por onde passa, é visto como um líder.',
    color: 'bg-sky-400',
    gradient: 'from-sky-900 via-slate-900 to-sky-800',
    bgm: 'https://media.vocaroo.com/mp3/1eunxbeW4byN',
    bgmAuthor: 'Goodness Of God - Bethel Music (Sudirman Worship Instrumental Cover)'
  },
  {
    id: 'matheus',
    name: 'Matheus',
    ability: 'Stop Motion',
    description: 'Ele tem o tempo em suas mãos.',
    color: 'bg-green-800',
    gradient: 'from-green-950 via-slate-900 to-green-900',
    bgm: 'https://media.vocaroo.com/mp3/12DDQ7G2N8D9',
    bgmAuthor: 'Tempo Perdido (instrumental Legião Urbana)'
  },
  {
    id: 'salvador',
    name: 'Salvador',
    ability: 'Broken Space',
    description: 'Tão sábio que aprendeu a dar os primeiros passos.',
    color: 'bg-yellow-600',
    gradient: 'from-amber-950 via-slate-900 to-yellow-900',
    bgm: 'https://media.vocaroo.com/mp3/1fWy7mIPN784',
    bgmAuthor: 'OCEANS - Hillsong (Fingerstyle Cover) by Andre Cavalcante'
  },
  {
    id: 'maria',
    name: 'Maria',
    ability: 'Servos Leais',
    description: 'Tem o poder de controlar a mente de quem a toca.',
    color: 'bg-red-800',
    gradient: 'from-red-950 via-slate-900 to-red-900',
    bgm: 'https://media.vocaroo.com/mp3/1fskPEvwuVIu',
    bgmAuthor: 'Wintergatan - Marble Machine (music instrument using 2000 marbles)'
  },
  {
    id: 'rambo',
    name: 'Rambo',
    ability: 'Arsenal / Furtivo',
    description: "O guerreiro definitivo. 'F' para disparar, 'C' para furtividade.",
    color: 'bg-slate-700',
    gradient: 'from-slate-900 via-slate-950 to-indigo-950',
    bgm: 'https://media.vocaroo.com/mp3/1i9mjgH0Mre5',
    bgmAuthor: "ROCK INSTRUMENTAL KHA' ZIKA",
    isEasterEgg: true
  }
];
