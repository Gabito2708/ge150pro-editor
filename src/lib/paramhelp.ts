// Short explanations, in Spanish, of what each parameter does. The names stay as the pedal's screen shows them.

const BY_NAME: Record<string, string> = {
  GAIN: 'Ganancia: cuánta saturación o distorsión. Más alto = más sucio y con más sustain.',
  VOLUME: 'Volumen de salida del pedal de drive. Súbelo para empujar el amp o para nivelar con el efecto apagado.',
  TONE: 'Tono: oscuro hacia la izquierda, brillante hacia la derecha.',
  BASS: 'Graves del amplificador: cuerpo y golpe. Mucho suena embarrado en conjunto.',
  MID: 'Medios: lo que hace que la guitarra se oiga dentro de la banda. Bajos = sonido "scoop" de metal.',
  TREBLE: 'Agudos: brillo y ataque de la púa.',
  PRES: 'Presence: brillo extra en lo más agudo, como el control del amp de válvulas. Ajusta el "aire" del sonido.',
  MST: 'Master: volumen final del amp. Úsalo para igualar el volumen entre presets.',
  TUBE: 'Válvulas de potencia del gabinete simulado (EL34, 6L6, 6V6, EL84): cambian el carácter del sonido.',
  MIC: 'Micrófono con el que se "graba" el gabinete: dinámico (SM57) más medios, condensador más brillo.',
  CENTER: 'Posición del micrófono: hacia el centro del cono = más brillante; hacia el borde = más oscuro.',
  DISTANCE: 'Distancia del micrófono al parlante: cerca = más graves y directo; lejos = más ambiente.',
  THRES: 'Umbral: a partir de qué nivel actúa el efecto. En la puerta de ruido, más alto corta más ruido (y más notas suaves).',
  ATTACK: 'Ataque: qué tan rápido actúa el efecto cuando tocas.',
  RELEASE: 'Liberación: qué tan rápido deja de actuar (en la puerta: cuánto dura la cola de las notas).',
  SENS: 'Sensibilidad: cuánto reacciona el efecto a la fuerza con que tocas.',
  RATIO: 'Compresión: cuánto aplasta los picos. Alto = sonido parejo, tipo country o funk.',
  LEVEL: 'Nivel: volumen del efecto (en delay y reverb, cuánto se oyen las repeticiones o la sala).',
  MIX: 'Mezcla entre el sonido directo y el del efecto.',
  DRY: 'Nivel del sonido directo, sin el efecto.',
  RATE: 'Velocidad del movimiento del efecto (chorus, phaser, tremolo…).',
  SPEED: 'Velocidad del movimiento del efecto.',
  DEPTH: 'Profundidad: qué tan marcado es el movimiento del efecto.',
  INTENSITY: 'Intensidad del efecto.',
  'F.BACK': 'Feedback: cuántas repeticiones. Muy alto = repeticiones infinitas.',
  FEEDBACK: 'Feedback: cuánto se realimenta el efecto (más metálico o más repeticiones).',
  TIME: 'Tiempo entre repeticiones, en milisegundos. Ajústalo al tempo de la canción.',
  'TIME A': 'Tiempo de la línea de delay A.',
  'TIME B': 'Tiempo de la línea de delay B.',
  'SUB-D': 'Subdivisión del tempo: 1/4 = negra, 1/8 = corchea, 1/8D = corchea con puntillo (el delay típico de worship).',
  'SUB A': 'Subdivisión del tempo para la línea A.',
  'SUB B': 'Subdivisión del tempo para la línea B.',
  DECAY: 'Duración de la reverb: corta = cuarto pequeño; larga = iglesia o salón.',
  'P.DELAY': 'Pre-delay: espera antes de que empiece la reverb. Un poco separa las notas de la sala y suena más claro.',
  SHIMMER: 'Cantidad de brillo "angelical" (octavas arriba) en la reverb.',
  PITCH: 'Afinación en semitonos: 12 = una octava arriba, -12 = una octava abajo.',
  POSITION: 'Posición del wah, de talón (oscuro) a punta (brillante). Normalmente la mueve el pedal de expresión.',
  Q: 'Resonancia: qué tan marcado y "vocal" suena el pico del filtro.',
  PEAK: 'Intensidad del pico del filtro.',
  RANGE: 'Rango de frecuencias que recorre el filtro.',
  DELAY: 'Retardo interno del efecto de modulación.',
  BIT: 'Resolución en bits: más bajo = más sonido de videojuego.',
  SAMPLE: 'Frecuencia de muestreo: más bajo = más sucio y digital.',
  SUB: 'Nivel de la voz una octava abajo.',
  'SUB TONE': 'Tono de la voz grave.',
  UPPER: 'Nivel de la voz una octava arriba.',
  'UPPER TONE': 'Tono de la voz aguda.',
  RISE: 'Qué tan rápido sube el efecto al tocar.',
  FREQ1: 'Frecuencia de la banda 1 del ecualizador.',
  FREQ2: 'Frecuencia de la banda 2 del ecualizador.',
  FREQ3: 'Frecuencia de la banda 3 del ecualizador.',
  GAIN1: 'Subir o bajar la banda 1 del ecualizador.',
  GAIN2: 'Subir o bajar la banda 2 del ecualizador.',
  GAIN3: 'Subir o bajar la banda 3 del ecualizador.',
};

/** Explanation of an equalizer band from its frequency in the name ("800Hz", "2.2KHz"). */
function bandHelp(name: string): string | null {
  const m = /^([\d.]+)(K?)Hz$/i.exec(name);
  if (!m) return null;
  const hz = Number(m[1]) * (m[2] ? 1000 : 1);
  const what =
    hz <= 120 ? 'graves profundos (golpe, retumbe)' :
    hz <= 300 ? 'cuerpo; mucho suena embarrado' :
    hz <= 900 ? 'medios: presencia dentro de la banda' :
    hz <= 2500 ? 'medios altos: ataque y definición' :
    hz <= 4500 ? 'agudos: brillo; mucho suena chillón' :
    'aire y chispa; mucho suena a "abeja"';
  return `Banda de ${name}: ${what}. Sube o baja esa zona.`;
}

export function paramHelp(name: string): string {
  return BY_NAME[name] ?? bandHelp(name) ?? '';
}
