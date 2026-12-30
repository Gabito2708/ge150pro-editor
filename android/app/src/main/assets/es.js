// Interfaz en español para la app Android: traduce en pantalla los textos del editor (que está en inglés) sin
// tocar su código. Traduce nodos de texto, title, aria-label y placeholder a medida que aparecen, y los mensajes
// de alert/confirm/prompt. Los nombres del pedal (AMP, GAIN, TREBLE, modelos, presets) quedan como en su pantalla.
(function () {
  'use strict';

  // Frases exactas (se comparan sin espacios sobrantes).
  var EXACT = {
    'SYSTEM': 'SISTEMA',
    'DIFFERENCES': 'DIFERENCIAS',
    'INPUT LEVEL': 'NIVEL DE ENTRADA',
    'OTG LEVEL': 'NIVEL USB (OTG)',
    'BRIGHTNESS': 'BRILLO DE PANTALLA',
    'CAB SIM THRU': 'SIMULADOR DE GABINETE POR SALIDA',
    'LEFT OUT CAB': 'GABINETE EN SALIDA IZQ.',
    'RIGHT OUT CAB': 'GABINETE EN SALIDA DER.',
    'GLOBAL EQ': 'ECUALIZADOR GLOBAL',
    'LOW FREQ': 'FRECUENCIA GRAVES',
    'LOW GAIN': 'NIVEL GRAVES',
    'MID FREQ': 'FRECUENCIA MEDIOS',
    'MID GAIN': 'NIVEL MEDIOS',
    'HIGH FREQ': 'FRECUENCIA AGUDOS',
    'HIGH GAIN': 'NIVEL AGUDOS',
    'LOW CUT': 'CORTE DE GRAVES',
    'HIGH CUT': 'CORTE DE AGUDOS',
    'SPILL-OVER': 'COLA AL CAMBIAR DE PRESET',
    'BACKUP': 'RESPALDO',
    'LANGUAGE': 'IDIOMA',
    'ENGLISH': 'INGLÉS',
    'MIN': 'MÍN',
    'MAX': 'MÁX',
    'Global EQ': 'Ecualizador global',
    'Spill-over': 'Cola al cambiar de preset',
    'CAB-L': 'GAB-I',
    'CAB-R': 'GAB-D',
    'VOL': 'VOL',
    'BPM': 'BPM',
    // Pantalla principal
    'GE150 Pro Editor': 'Editor GE150 Pro',
    'Connect device': 'Conectar pedal',
    'Disconnect': 'Desconectar',
    'Demo': 'Demo',
    'Try the demo': 'Probar la demo',
    'Leave': 'Salir',
    'Cancel': 'Cancelar',
    'Close': 'Cerrar',
    'OK': 'Aceptar',
    'Save': 'Guardar',
    'Delete': 'Eliminar',
    'Export': 'Exportar',
    'Show': 'Ver',
    'Undo': 'Deshacer',
    'Rename': 'Renombrar',
    'Rename preset': 'Renombrar preset',
    'Previous preset': 'Preset anterior',
    'Next preset': 'Preset siguiente',
    'Store preset': 'Guardar preset',
    'Store preset to device': 'Guardar el preset en el pedal',
    'System settings': 'Ajustes del sistema',
    'Tools and USB log': 'Herramientas y registro USB',
    'About, factory presets and terms of use': 'Acerca de, presets de fábrica y condiciones de uso',
    'Arrange and back up presets': 'Ordenar y respaldar presets',
    'Signal chain': 'Cadena de señal',
    'Choose preset folder': 'Elegir carpeta de presets',
    'Choose a folder with .mo files': 'Elegir una carpeta con archivos .mo',
    'Folder access needs Chrome or Edge': 'El acceso a carpetas no está disponible aquí',
    'Refresh folder': 'Actualizar carpeta',
    'Click the folder icon to list .mo presets from your computer.': 'Toca el ícono de carpeta para ver presets .mo de tu dispositivo.',
    'Load into the current preset (not stored until you save)': 'Cargar en el preset actual (no se guarda hasta que guardes)',
    'Made-up presets; nothing is sent to a pedal': 'Presets inventados; no se envía nada a ningún pedal',
    'Unsaved changes': 'Cambios sin guardar',
    'Unsaved changes: differs from the preset stored on the pedal': 'Cambios sin guardar: distinto del preset guardado en el pedal',
    'Modified: the original set has this name with another sound': 'Modificado: el set original tiene este nombre con otro sonido',
    'Modified: the original has this name with another sound': 'Modificado: el original tiene este nombre con otro sonido',
    'New: not in the original set': 'Nuevo: no está en el set original',
    'Review differences': 'Ver diferencias',
    'Revert unsaved changes': 'Descartar cambios sin guardar',
    'Export .mo': 'Exportar .mo',
    'Import .mo': 'Importar .mo',
    'Device self-test': 'Autoprueba del pedal',
    'Running…': 'Ejecutando…',
    'Clear USB log': 'Borrar registro USB',
    'Empty the USB message log below': 'Vaciar el registro de mensajes USB de abajo',
    'Set a few silent values, read them back from the pedal, restore them. Nothing is stored.':
      'Pone algunos valores que no suenan, los vuelve a leer del pedal y los restaura. No se guarda nada.',
    'Device: not connected': 'Pedal: no conectado',
    'Select a preset.': 'Elige un preset.',
    'Select a preset first.': 'Primero elige un preset.',
    'Quit the official GE150PRO app, then click Connect device.': 'Cierra la app oficial GE150PRO y luego toca Conectar pedal.',
    'Connect the GE150 Pro over USB and select a preset.': 'Conecta el GE150 Pro por USB y elige un preset.',
    'Changes are live on the device. Use the save button to store them.': 'Los cambios suenan al instante en el pedal. Usa el botón de guardar para conservarlos.',
    'The pedal is not connected.': 'El pedal no está conectado.',
    'The presets shown are from the last connection and may not match the pedal; nothing can be changed until it is connected again.':
      'Los presets que ves son de la última conexión y pueden no coincidir con el pedal; no se puede cambiar nada hasta que se vuelva a conectar.',
    'WebHID needs Chrome or Edge on a computer': 'Esta función necesita la app conectada al pedal por USB',
    'Desktop only': 'Solo en computadora',
    'Show it anyway': 'Mostrar de todas formas',
    'Save and switch': 'Guardar y cambiar',
    'Discard and switch': 'Descartar y cambiar',
    'Discard and reload': 'Descartar y recargar',
    'Drum machine information appears here once the pedal is connected.': 'La información de la caja de ritmos aparece aquí cuando el pedal está conectado.',
    'Expression pedal assignment of this preset, and the pedal\'s mode now (EXP or VOL, set by its toe switch)':
      'Asignación del pedal de expresión en este preset, y el modo actual del pedal (EXP o VOL, según su interruptor de punta)',
    'Mode of the pedal now; the toe switch changes it': 'Modo actual del pedal; lo cambia el interruptor de punta',
    'Cab simulation on the left/right outputs (system setting)': 'Simulación de gabinete en las salidas izquierda/derecha (ajuste del sistema)',
    'source': 'código fuente',
    'Editor development build ·': 'Editor versión de desarrollo ·',
    'Version development build': 'Versión de desarrollo',
    'development build': 'versión de desarrollo',
    'A knob or switch on the pedal was used.': 'Se usó una perilla o un interruptor del pedal.',
    'A setting was changed in the pedal\'s menu.': 'Se cambió un ajuste en el menú del pedal.',
    'The EXP settings were changed in the pedal\'s menu.': 'Se cambiaron los ajustes EXP en el menú del pedal.',
    'The pedal switched presets itself.': 'El pedal cambió de preset por sí mismo.',
    'While the editor is connected, change things in the editor only: the pedal and the editor get out of step, and unsaved changes can be lost. The expression pedal and its toe switch are fine to use.':
      'Mientras el editor esté conectado, haz los cambios solo en el editor: el pedal y el editor se desincronizan y pueden perderse cambios sin guardar. El pedal de expresión y su interruptor de punta sí puedes usarlos.',
    'It is probably in use by the official GE150PRO app or another browser tab; close that and connect again.':
      'Probablemente lo está usando la app oficial GE150PRO u otra app; ciérrala y vuelve a conectar.',

    // Ayuda de la cadena de señal
    'Wah, compressor and other effects that shape the raw guitar signal before any distortion.':
      'Wah, compresor y otros efectos que dan forma a la señal de la guitarra antes de cualquier distorsión.',
    'Overdrive, distortion, fuzz and boost pedals, in front of the amp.': 'Pedales de overdrive, distorsión, fuzz y boost, antes del amplificador.',
    'The amp model: its gain and tone stack. Most of the basic sound comes from here.':
      'El modelo de amplificador: su ganancia y ecualización. De aquí sale la mayor parte del sonido base.',
    'The speaker cabinet the amp plays through: a cabinet model or a user IR.': 'El gabinete por el que suena el amplificador: un modelo de gabinete o una IR propia.',
    'Noise gate: mutes hiss and hum while you are not playing.': 'Puerta de ruido: silencia el soplido y el zumbido mientras no tocas.',
    'Equalizer after the amp: fine-tunes the tone of the whole sound.': 'Ecualizador después del amplificador: afina el tono de todo el sonido.',
    'Modulation: chorus, phaser, flanger, tremolo, vibrato and similar.': 'Modulación: chorus, phaser, flanger, trémolo, vibrato y similares.',
    'Delay: echoes of what you play.': 'Delay: ecos de lo que tocas.',
    'Reverb: the sound of a room, hall or spring, last in the chain.': 'Reverb: el sonido de una sala, un salón o un resorte, al final de la cadena.',

    // Pedal de expresión
    'EXP mode': 'Modo EXP',
    'Volume mode': 'Modo volumen',
    'volume mode': 'modo volumen',
    'Volume mode on': 'Modo volumen activo',
    'Volume mode is off': 'El modo volumen está apagado',
    'Mode now': 'Modo actual',
    'Mode now (toe switch)': 'Modo actual (interruptor de punta)',
    'active now': 'activo ahora',
    'Pedal moves': 'El pedal mueve',
    'Starts in': 'Empieza en',
    'Start in EXP mode': 'Empezar en modo EXP',
    '(otherwise the preset starts in volume mode)': '(si no, el preset empieza en modo volumen)',
    '(off: in volume mode the pedal does nothing)': '(apagado: en modo volumen el pedal no hace nada)',
    'Same as a firm toe press on the pedal; the EXP LED is lit in EXP mode.': 'Igual que pisar con firmeza la punta del pedal; el LED EXP se enciende en modo EXP.',
    'The pedal moves one parameter of the preset.': 'El pedal mueve un parámetro del preset.',
    'The pedal sets the overall volume between MIN and MAX. Its position is not reported over USB.':
      'El pedal ajusta el volumen general entre MIN y MAX. Su posición no se informa por USB.',
    'The settings below are part of the preset: they apply right away; save the preset to keep them. The mode now (toe switch) and the pedal\'s position are playing, not changes. CALIBRATE is only available on the pedal.':
      'Los ajustes de abajo son parte del preset: se aplican al instante; guarda el preset para conservarlos. El modo actual (interruptor de punta) y la posición del pedal son para tocar, no cambios. CALIBRATE solo está en el pedal.',
    'Expression pedal position': 'Posición del pedal de expresión',
    'The EXP LED: lit in EXP mode': 'El LED EXP: encendido en modo EXP',
    'Not reported in volume mode': 'No se informa en modo volumen',
    'The pedal does not report its position in volume mode': 'El pedal no informa su posición en modo volumen',
    'The pedal does nothing in volume mode': 'El pedal no hace nada en modo volumen',
    'VOLUME (off)': 'VOLUME (apagado)',

    // Ajustes del sistema
    'Pedal display': 'Pantalla del pedal',
    'Connect the device to load its system settings.': 'Conecta el pedal para cargar sus ajustes del sistema.',
    'Settings take effect on the pedal immediately. Factory RESET is intentionally not offered here.':
      'Los ajustes se aplican en el pedal de inmediato. El RESET de fábrica no se ofrece aquí a propósito.',
    'Saves all presets and system settings as JSON. Restore is not implemented yet.':
      'Guarda todos los presets y ajustes del sistema como JSON. Restaurar todavía no está disponible.',
    'Left out cab': 'Gabinete en salida izquierda',
    'Right out cab': 'Gabinete en salida derecha',

    // Comparar con el original
    'Compared with the original': 'Comparado con el original',
    'Compared with the original:': 'Comparado con el original:',
    'Module': 'Módulo',
    'Setting': 'Ajuste',
    'Parameter': 'Parámetro',
    'Model': 'Modelo',
    'Switch': 'Interruptor',
    'Now': 'Ahora',
    'Original': 'Original',
    'Saved': 'Guardado',
    'Renamed': 'Renombrado',
    'Restore original': 'Restaurar original',
    'Restore last saved': 'Volver a lo guardado',
    'Save under the current name': 'Guardar con el nombre actual',
    'None: the preset is as last saved.': 'Ninguna: el preset está como se guardó.',
    'Changed and changed back: the sound is as last saved.': 'Cambiado y vuelto a cambiar: el sonido está como se guardó.',
    'The original set has no preset with this name.': 'El set original no tiene un preset con este nombre.',
    'Restore original loads the original\'s settings as unsaved changes: they play right away; Save under the current name stores them in this slot. Restore last saved discards unsaved changes.':
      'Restaurar original carga los ajustes del original como cambios sin guardar: suenan al instante; Guardar con el nombre actual los guarda en este espacio. Volver a lo guardado descarta los cambios sin guardar.',

    // Ordenar y respaldar
    'Backups': 'Respaldos',
    'Back up the pedal now': 'Respaldar el pedal ahora',
    'Save as backup': 'Guardar como respaldo',
    'Import a backup file': 'Importar un archivo de respaldo',
    'No backups yet.': 'Todavía no hay respaldos.',
    'Backups are kept in this browser. Export them to keep a copy elsewhere.': 'Los respaldos se guardan en esta app. Expórtalos para tener una copia en otro lugar.',
    'Show the pedal': 'Ver el pedal',
    'Make empty': 'Vaciar',
    'Duplicate…': 'Duplicar…',
    'Rename…': 'Renombrar…',
    'Replace with a .mo file…': 'Reemplazar con un archivo .mo…',
    'Export .mo files': 'Exportar archivos .mo',
    'Place a folder of .mo files…': 'Colocar una carpeta de archivos .mo…',
    'Read the factory presets from Mooer\'s download': 'Leer los presets de fábrica de la descarga de Mooer',
    'Read the factory presets from Mooer\'s download (.zip, .dmg or .mr)': 'Leer los presets de fábrica de la descarga de Mooer (.zip, .dmg o .mr)',
    'Without a slot:': 'Sin espacio:',
    'Presets without a slot': 'Presets sin espacio',
    'Stop after this preset': 'Detener después de este preset',
    'Keep the pedal connected and this page open until it has finished.': 'Mantén el pedal conectado y la app abierta hasta que termine.',
    'Drag onto another bank to swap the two': 'Arrastra sobre otro banco para intercambiarlos',
    'Click a slot for: make empty, duplicate, rename, replace with a .mo file. Option-drag a preset to copy it; drop a .mo file from the Finder onto a slot to load it there.':
      'Toca un espacio para vaciarlo, duplicarlo, renombrarlo o reemplazarlo con un archivo .mo.',
    'Saving a backup of the pedal…': 'Guardando un respaldo del pedal…',
    'Saved a backup of the pedal.': 'Se guardó un respaldo del pedal.',
    'Reading every preset back to check…': 'Leyendo de nuevo cada preset para comprobar…',
    'Pedal': 'Pedal',
    'Pedal before writing': 'Pedal antes de escribir',
    'Pedal and system settings': 'Pedal y ajustes del sistema',
    'Empty': 'Vacío',
    'factory set, cannot be changed': 'set de fábrica, no se puede cambiar',
    'Factory presets': 'Presets de fábrica',
    '🔒 Factory presets': '🔒 Presets de fábrica',
    'From a file': 'De un archivo',
    'modified (same name, other sound)': 'modificado (mismo nombre, otro sonido)',
    'new (a name the original set does not have, copies included) · empty slots are dimmed':
      'nuevo (un nombre que el set original no tiene, copias incluidas) · los espacios vacíos se ven atenuados',
    'One .mo file per slot, named 01A …, into an empty folder': 'Un archivo .mo por espacio, llamado 01A …, en una carpeta vacía',
    'The factory presets of the GE150 Pro, read from the firmware image. Immutable: keep this set unchanged; restore from it.':
      'Los presets de fábrica del GE150 Pro, leídos de la imagen del firmware. Inmutable: no cambies este set; restaura desde él.',
    'Write … to the pedal': 'Escribir … en el pedal',
    'Name of this backup:': 'Nombre de este respaldo:',
    'My arrangement': 'Mi arreglo',

    // Bienvenida y "Acerca de"
    'An unofficial editor for the': 'Un editor no oficial para el',
    'that runs in this browser tab. It talks to the pedal over USB (Chrome or Edge on a computer), edits presets, effects and settings in real time, arranges the 200 preset slots and keeps backups in this browser. Nothing is sent anywhere else.':
      'que funciona en esta app. Habla con el pedal por USB, edita presets, efectos y ajustes en tiempo real, ordena los 200 espacios de presets y guarda respaldos en la tablet. No se envía nada a ningún otro lugar.',
    'to look around without a pedal.': 'para explorar sin el pedal.',
    'Before you change anything': 'Antes de cambiar nada',
    'Close Mooer\'s editor (only one program can use the pedal at a time). Then open': 'Cierra el editor de Mooer (solo un programa puede usar el pedal a la vez). Luego abre',
    'Arrange and back up presets (the grid icon next to PRESET) and choose': 'Ordenar y respaldar presets (el ícono de cuadrícula junto a PRESET) y elige',
    '(the grid icon next to PRESET) and choose': '(el ícono de cuadrícula junto a PRESET) y elige',
    'The factory presets': 'Los presets de fábrica',
    'The editor can keep Mooer\'s 200 original presets as a locked copy, to compare your presets with and to restore from. They come with Mooer\'s own editor download:':
      'El editor puede guardar los 200 presets originales de Mooer como copia bloqueada, para comparar tus presets y restaurar desde ella. Vienen en la descarga del editor de Mooer:',
    'On': 'En la',
    'Mooer\'s download page': 'página de descargas de Mooer',
    ', download the GE150 Pro package': ', descarga el paquete del GE150 Pro',
    'for Mac': 'para Mac',
    '(a': '(un',
    ', for example': ', por ejemplo',
    '). It works on any computer: nothing gets installed, the editor only reads the file. If that link no longer works, start at':
      '). Sirve en cualquier dispositivo: no se instala nada, el editor solo lee el archivo. Si ese enlace ya no funciona, empieza en',
    'and look for the GE150 Pro downloads.': 'y busca las descargas del GE150 Pro.',
    'Here, click the grid icon next to': 'Aquí, toca el ícono de cuadrícula junto a',
    '(Arrange and back up presets). In the': '(Ordenar y respaldar presets). En la columna',
    'column on the right, click': 'de la derecha, toca',
    'and choose the': 'y elige el',
    'you downloaded.': 'que descargaste.',
    'appears at the top of the backups; click': 'aparece arriba en los respaldos; toca',
    'to see them in the grid. Your presets are now marked M (changed) or N (not in the factory set). To put factory presets back on the pedal, arrange them and use':
      'para verlos en la cuadrícula. Tus presets quedan marcados con M (cambiado) o N (no está en el set de fábrica). Para volver a poner presets de fábrica en el pedal, ordénalos y usa',
    'Already have Mooer\'s editor installed? Its firmware file (': '¿Ya tienes instalado el editor de Mooer? Su archivo de firmware (',
    ') works too.': ') también sirve.',
    'Use at your own risk': 'Úsalo bajo tu propio riesgo',
    'This is not a Mooer product and is not affiliated with or endorsed by Mooer. It was developed and tested with a GE150 Pro on firmware V2.1.2; it may not work with other models or firmware versions. It comes without any warranty or guarantee (':
      'Esto no es un producto de Mooer ni está afiliado a Mooer ni respaldado por Mooer. Se desarrolló y probó con un GE150 Pro con firmware V2.1.2; puede no funcionar con otros modelos o versiones de firmware. Viene sin ninguna garantía (',
    'MIT license': 'licencia MIT',
    '). Writing presets replaces what is stored on the pedal, so keep backups.': '). Escribir presets reemplaza lo que hay guardado en el pedal, así que mantén respaldos.',
    'Using this app means you agree to its': 'Usar esta app significa que aceptas sus',
    'terms of use': 'condiciones de uso',
    ': at your own risk, without warranty, liability or support; your data stays in your browser.':
      ': bajo tu propio riesgo, sin garantía, responsabilidad ni soporte; tus datos se quedan en tu dispositivo.',
    'Source code:': 'Código fuente:',
    'I agree to the terms of use and accept the risk': 'Acepto las condiciones de uso y asumo el riesgo',
    '. If that link no longer works, start at': '. Si ese enlace ya no funciona, empieza en',
    'Get the GE150 Pro package': 'Obtener el paquete del GE150 Pro',
    '(works on any computer) from': '(sirve en cualquier dispositivo) desde',
    '. This editor does not update the pedal\'s firmware: for a firmware update, use Mooer\'s own editor from that package.':
      '. Este editor no actualiza el firmware del pedal: para actualizarlo, usa el editor de Mooer de ese paquete.',

    // Condiciones de uso
    'Terms of use': 'Condiciones de uso',
    'What this is': 'Qué es esto',
    'You use it at your own risk': 'Lo usas bajo tu propio riesgo',
    'No liability': 'Sin responsabilidad',
    'No support': 'Sin soporte',
    'Your data': 'Tus datos',
    'Other people\'s files': 'Archivos de otras personas',
    'The source code': 'El código fuente',
    'Changes': 'Cambios',
    'A free, unofficial, open-source tool, made by a private individual, to edit a Mooer GE150 Pro from a web browser. It is not a Mooer product and is not affiliated with, endorsed by or supported by Mooer. Product and model names belong to their owners and are used only to describe what the app works with.':
      'Una herramienta gratuita, no oficial y de código abierto, hecha por un particular, para editar un Mooer GE150 Pro desde un navegador. No es un producto de Mooer ni está afiliada a Mooer, respaldada ni soportada por Mooer. Los nombres de productos y modelos pertenecen a sus dueños y solo se usan para describir con qué funciona la app.',
    'The app is provided "as is" and "as available", without any warranty of any kind, express or implied, including fitness for a particular purpose, accuracy, availability or freedom from errors. It may not work with your pedal, its firmware or your computer. Writing presets, settings or anything else to the pedal changes what is stored on it; that can lose presets or leave the pedal in a state you need to fix yourself (for example with Mooer\'s own editor or a factory reset). You are responsible for keeping backups of your presets and for everything you do with the app.':
      'La app se ofrece "tal cual" y "según disponibilidad", sin garantía de ningún tipo, expresa ni implícita, incluida la idoneidad para un fin concreto, la exactitud, la disponibilidad o la ausencia de errores. Puede no funcionar con tu pedal, su firmware o tu dispositivo. Escribir presets, ajustes o cualquier otra cosa en el pedal cambia lo que tiene guardado; eso puede hacer perder presets o dejar el pedal en un estado que tengas que arreglar tú (por ejemplo con el editor de Mooer o un reset de fábrica). Eres responsable de mantener respaldos de tus presets y de todo lo que hagas con la app.',
    'To the extent the law allows, the author is not liable for any damage or loss of any kind arising from the use of, or the inability to use, the app or its source code, including damage to equipment, lost presets or data, lost time or any indirect or consequential damage.':
      'En la medida en que la ley lo permita, el autor no responde por ningún daño o pérdida de ningún tipo derivado del uso, o de la imposibilidad de usar, la app o su código fuente, incluidos daños a equipos, pérdida de presets o datos, tiempo perdido o cualquier daño indirecto o consecuente.',
    'There is no support, no service level and no promise of updates or fixes. The app can change or disappear at any time. You may report problems on GitHub; there is no obligation to answer or fix them.':
      'No hay soporte, ni nivel de servicio, ni promesa de actualizaciones o arreglos. La app puede cambiar o desaparecer en cualquier momento. Puedes reportar problemas en GitHub; no hay obligación de responder ni de arreglarlos.',
    'The app runs entirely in your browser. Presets, backups and settings stay on your computer (in this browser\'s storage and in files you choose to save); the app sends them nowhere. Files you open, such as':
      'La app funciona por completo en tu dispositivo. Los presets, respaldos y ajustes se quedan en él (en el almacenamiento de la app y en los archivos que decidas guardar); la app no los envía a ningún lado. Los archivos que abres, como',
    'presets or a firmware file, are read in the browser and not uploaded. The page is hosted on GitHub Pages; GitHub\'s own terms and privacy statement apply to the hosting.':
      'presets o un archivo de firmware, se leen en el dispositivo y no se suben. La versión web está alojada en GitHub Pages; ahí aplican las condiciones y la declaración de privacidad de GitHub.',
    'Use only files you are entitled to use, such as presets you made, presets their authors share, or the firmware file from Mooer\'s download page for your own pedal. The app does not include or distribute Mooer\'s firmware or presets.':
      'Usa solo archivos que tengas derecho a usar, como presets que hiciste, presets que comparten sus autores o el archivo de firmware de la página de descargas de Mooer para tu propio pedal. La app no incluye ni distribuye el firmware ni los presets de Mooer.',
    'The source code is available under the MIT license, which governs its use, copying and modification. These terms cover the use of the app; where they and the license overlap, the license\'s disclaimer applies as well.':
      'El código fuente está disponible bajo la licencia MIT, que rige su uso, copia y modificación. Estas condiciones cubren el uso de la app; donde se superponen con la licencia, también aplica la exención de responsabilidad de la licencia.',
    'These terms can change. The app shows the intro panel again after a change, and continuing to use the app means you agree to the version shown.':
      'Estas condiciones pueden cambiar. La app vuelve a mostrar el panel de inicio después de un cambio, y seguir usándola significa que aceptas la versión mostrada.',
    'and to its source code. By using the app you agree to them. If you do not agree, do not use the app.':
      'y a su código fuente. Al usar la app las aceptas. Si no estás de acuerdo, no uses la app.',

    // Errores y mensajes internos
    'no pedal found': 'no se encontró el pedal',
    'the pedal was disconnected': 'el pedal se desconectó',
    'select a preset first': 'primero elige un preset',
    'the presets have not all loaded yet': 'todavía no se cargaron todos los presets',
    'not a GE150 Pro backup file': 'no es un archivo de respaldo del GE150 Pro',
    'not a GE150 Pro preset set manifest': 'no es un índice de presets del GE150 Pro',
    'not a GE150PRO preset file': 'no es un archivo de preset GE150PRO',
    'unknown version': 'versión desconocida',
    'Rhythm report': 'Informe de ritmo',
    'Effect value (off module)': 'Valor de efecto (módulo apagado)',
    'no switched-off module with a range parameter': 'no hay un módulo apagado con un parámetro de rango',
  };

  // Mensajes con números o nombres. Cada regla: [expresión, función(coincidencia) → texto].
  var RULES = [
    [/^Loading (\d+)\/(\d+)$/, function (m) { return 'Cargando ' + m[1] + '/' + m[2]; }],
    [/^Increase (.+)$/, function (m) { return 'Subir ' + (tr(m[1]) || m[1]); }],
    [/^Decrease (.+)$/, function (m) { return 'Bajar ' + (tr(m[1]) || m[1]); }],
    [/^Device: (.+)$/, function (m) { return 'Pedal: ' + m[1]; }],
    [/^EXP: (.*)$/, function (m) { return 'EXP: ' + m[1]; }],
    [/^Editor (.+) ·$/, function (m) { return 'Editor ' + m[1] + ' ·'; }],
    [/^Version (\d{4}-\d{2}-\d{2})\. These terms apply to the GE150 Pro Editor web app at$/, function (m) {
      return 'Versión ' + m[1] + '. Estas condiciones se aplican al editor GE150 Pro en';
    }],
    [/^Version (.+)$/, function (m) { return 'Versión ' + m[1]; }],
    [/^(\d+) of 9 · (.+?)( \(off\))?: (.*?) ?The guitar signal runs through the chain from left to right; click to edit this step\.$/, function (m) {
      return m[1] + ' de 9 · ' + m[2] + (m[3] ? ' (apagado)' : '') + ': ' + (tr(m[4]) || m[4]) +
        ' La señal de la guitarra recorre la cadena de izquierda a derecha; toca para editar este paso.';
    }],
    [/^Drum machine (playing|stopped): (.+)\. Change it with the RHYTHM button and menu on the pedal; the official editor cannot set it either\.$/, function (m) {
      return 'Caja de ritmos ' + (m[1] === 'playing' ? 'sonando' : 'detenida') + ': ' + m[2].replace(/^mode /, 'modo ') +
        '. Se cambia con el botón RHYTHM y el menú del pedal; el editor oficial tampoco puede.';
    }],
    [/^"(.*)" has unsaved changes\. (Reloading|Switching to) (\S+) discards them, on the pedal too\.$/, function (m) {
      return '"' + m[1] + '" tiene cambios sin guardar. ' + (m[2] === 'Reloading' ? 'Recargar ' : 'Cambiar a ') + m[3] +
        ' los descarta, también en el pedal.';
    }],
    [/^The pedal switched presets itself, so the unsaved changes to "(.*)" are gone\.$/, function (m) {
      return 'El pedal cambió de preset por sí mismo, así que se perdieron los cambios sin guardar de "' + m[1] + '".';
    }],
    [/^Could not open the GE150 Pro \((.*)\)\. (.*)$/, function (m) {
      return 'No se pudo abrir el GE150 Pro (' + (tr(m[1]) || m[1]) + '). ' + (tr(m[2]) || m[2]);
    }],
    [/^The preset was not (stored|renamed): (.*)$/, function (m) {
      return 'El preset no se ' + (m[1] === 'stored' ? 'guardó' : 'renombró') + ': ' + (tr(m[2]) || m[2]);
    }],
    [/^Store to (\S+) on the device\. Preset name$/, function (m) { return 'Guardar en ' + m[1] + ' del pedal. Nombre del preset'; }],
    [/^Store the current values to (.+) on the device\? They replace what is saved there\.$/, function (m) {
      return '¿Guardar los valores actuales en ' + m[1] + ' del pedal? Reemplazan lo que hay guardado ahí.';
    }],
    [/^Saved to (.+)\.$/, function (m) { return 'Guardado en ' + m[1] + '.'; }],
    [/^Same sound as the original (\S+)\.$/, function (m) { return 'Mismo sonido que el original ' + m[1] + '.'; }],
    [/^The original is (\S+) in the original set\.$/, function (m) { return 'El original es ' + m[1] + ' en el set original.'; }],
    [/^Done\. (\d+) presets written and read back\.$/, function (m) { return 'Listo. ' + m[1] + ' presets escritos y comprobados.'; }],
    [/^(\d+) presets written and read back\.$/, function (m) { return m[1] + ' presets escritos y comprobados.'; }],
    [/^Stopped\. Stopped after (\d+) of (\d+); the backup holds the pedal as it was\.$/, function (m) {
      return 'Detenido después de ' + m[1] + ' de ' + m[2] + '; el respaldo guarda el pedal como estaba.';
    }],
    [/^Stopped after (\d+) of (\d+); the backup holds the pedal as it was\.$/, function (m) {
      return 'Detenido después de ' + m[1] + ' de ' + m[2] + '; el respaldo guarda el pedal como estaba.';
    }],
    [/^Reading every preset back to check… (\d+) of (\d+)$/, function (m) { return 'Leyendo de nuevo cada preset para comprobar… ' + m[1] + ' de ' + m[2]; }],
    [/^Writing (\S+): (\d+) of (\d+)$/, function (m) { return 'Escribiendo ' + m[1] + ': ' + m[2] + ' de ' + m[3]; }],
    [/^Write (\d+) changes? to the pedal…$/, function (m) {
      return 'Escribir ' + m[1] + (m[1] === '1' ? ' cambio' : ' cambios') + ' en el pedal…';
    }],
    [/^Write (\d+) presets?( to the pedal\?)?$/, function (m) {
      return (m[2] ? '¿Escribir ' : 'Escribir ') + m[1] + (m[1] === '1' ? ' preset' : ' presets') + (m[2] ? ' en el pedal?' : '');
    }],
    [/^This permanently replaces (slots? )(.+?) on the pedal\. It takes about (\d+) seconds\. A backup of the pedal as it is now is saved first, and every preset is read back afterwards to check it\. Unsaved changes on the pedal are lost\.$/, function (m) {
      return 'Esto reemplaza para siempre ' + (m[1] === 'slot ' ? 'el espacio ' : 'los espacios ') + m[2].replace(/ and (\d+) more$/, ' y $1 más') +
        ' del pedal. Tarda unos ' + m[3] + ' segundos. Antes se guarda un respaldo del pedal tal como está, y después se vuelve a leer cada preset para comprobarlo. Los cambios sin guardar del pedal se pierden.';
    }],
    [/^Showing (.+)\. Drag a preset by its name onto another to swap the two; drag a bank by its title onto another bank to swap whole banks\. Near the top or bottom edge the list scrolls\.$/, function (m) {
      var what = m[1] === 'the pedal' ? 'el pedal' : m[1].replace(/^the backup /, 'el respaldo ');
      return 'Mostrando ' + what + '. Arrastra un preset por su nombre sobre otro para intercambiarlos; arrastra un banco por su título sobre otro banco para intercambiar bancos enteros. Cerca del borde superior o inferior la lista se desplaza.';
    }],
    [/^Click the slot to copy (\S+) "(.*)" into\.$/, function (m) { return 'Toca el espacio donde copiar ' + m[1] + ' "' + m[2] + '".'; }],
    [/^Imported "(.*)"\.$/, function (m) { return 'Se importó "' + m[1] + '".'; }],
    [/^Reading (.+)…$/, function (m) { return 'Leyendo ' + m[1] + '…'; }],
    [/^Bank (\d+)$/, function (m) { return 'Banco ' + m[1]; }],
    [/^(.*) · (file|pedal)$/, function (m) { return m[1] + ' · ' + (m[2] === 'file' ? 'archivo' : 'pedal'); }],
    [/^(.*) · factory set, cannot be changed$/, function (m) { return m[1] + ' · set de fábrica, no se puede cambiar'; }],
    [/^Factory presets \(firmware (.+)\)$/, function (m) { return 'Presets de fábrica (firmware ' + m[1] + ')'; }],
    [/^The factory presets \(firmware (.+)\) are now the locked original at the top of the backups\. Click Show to see them in the grid\.$/, function (m) {
      return 'Los presets de fábrica (firmware ' + m[1] + ') son ahora el original bloqueado, arriba en los respaldos. Toca Ver para verlos en la cuadrícula.';
    }],
    [/^(.+): the factory presets were not found in this file\. Use Mooer's GE150 Pro package for Mac \(\.zip\), its \.dmg, or the firmware file \(\.mr\)\.$/, function (m) {
      return m[1] + ': no se encontraron los presets de fábrica en este archivo. Usa el paquete del GE150 Pro para Mac de Mooer (.zip), su .dmg o el archivo de firmware (.mr).';
    }],
    [/^(.+) is not a \.mo preset file\.$/, function (m) { return m[1] + ' no es un archivo de preset .mo.'; }],
    [/^A backup of GE150 Pro presets \((.+)\), saved (.+)\.$/, function (m) { return 'Un respaldo de presets del GE150 Pro (' + m[1] + '), guardado el ' + m[2] + '.'; }],
    [/^Delete the backup "(.*)"\?$/, function (m) { return '¿Eliminar el respaldo "' + m[1] + '"?'; }],
    [/^The backup was not saved: (.*)$/, function (m) { return 'No se guardó el respaldo: ' + (tr(m[1]) || m[1]); }],
    [/^Backups are not available in this browser: (.*)$/, function (m) { return 'Los respaldos no están disponibles aquí: ' + (tr(m[1]) || m[1]); }],
    [/^Name of the copy of "(.*)" in (\S+)$/, function (m) { return 'Nombre de la copia de "' + m[1] + '" en ' + m[2]; }],
    [/^New name for (\S+)$/, function (m) { return 'Nombre nuevo para ' + m[1]; }],
    [/^(.*) \(max (\d+)\):$/, function (m) { return (tr(m[1]) || m[1]) + ' (máx. ' + m[2] + '):'; }],
    [/^(\S+) is a copy of (\S+), named "(.*)"(.*)$/, function (m) { return m[1] + ' es una copia de ' + m[2] + ', llamada "' + m[3] + '"' + (tr(m[4].trim()) ? ' ' + tr(m[4].trim()) : m[4]); }],
    [/^(\S+) is empty now(.*)$/, function (m) { return m[1] + ' quedó vacío' + (m[2] ? ' ' + (tr(m[2].trim()) || m[2].trim()) : ''); }],
    [/^\(not written yet\)\.$/, function () { return '(todavía no escrito).'; }],
    [/^(.+) \(not written yet\)\.$/, function (m) { return m[1] + ' (todavía no escrito).'; }],
    [/^All (\d+) files placed\.$/, function (m) { return 'Se colocaron los ' + m[1] + ' archivos.'; }],
    [/^Wrote (\d+) \.mo files to (.+)\.$/, function (m) { return 'Se escribieron ' + m[1] + ' archivos .mo en ' + m[2] + '.'; }],
    [/^(\d+) file\(s\) matched no slot: drag them from the tray onto a slot\. Slots no file matched keep their preset\.$/, function (m) {
      return m[1] + ' archivo(s) no coinciden con ningún espacio: arrástralos de la bandeja a un espacio. Los espacios sin archivo conservan su preset.';
    }],
    [/^The folder could not be opened: (.*)$/, function (m) { return 'No se pudo abrir la carpeta: ' + (tr(m[1]) || m[1]); }],
    [/^The current (.+) model \((.+)\) has no (.+); the pedal has no effect\.$/, function (m) {
      return 'El modelo actual de ' + m[1] + ' (' + m[2] + ') no tiene ' + m[3] + '; el pedal no tiene efecto.';
    }],
    [/^(.+) is switched off in this preset: the pedal moves (.+), but you hear no change\.$/, function (m) {
      return m[1] + ' está apagado en este preset: el pedal mueve ' + m[2] + ', pero no se oye ningún cambio.';
    }],
    [/^no (.+) here$/, function (m) { return 'aquí no hay ' + (m[1] === 'parameter' ? 'parámetro' : m[1]); }],
    [/^unknown model (\d+)$/, function (m) { return 'modelo desconocido ' + m[1]; }],
    [/^could not read the presets back: (.*)$/, function (m) { return 'no se pudieron volver a leer los presets: ' + (tr(m[1]) || m[1]); }],
    [/^read back differs in (\d+) slot\(s\): (.*)$/, function (m) { return 'la lectura de comprobación difiere en ' + m[1] + ' espacio(s): ' + m[2]; }],
    [/^not loaded within (.+) s$/, function (m) { return 'no se cargó en ' + m[1] + ' s'; }],
    [/^the pedal did not acknowledge storing slot (\d+)$/, function (m) { return 'el pedal no confirmó el guardado del espacio ' + m[1]; }],
    [/^"(.*)" is locked and cannot be (.+)$/, function (m) { return '"' + m[1] + '" está bloqueado y no se puede modificar'; }],
    [/^restore failed: (.*)$/, function (m) { return 'falló la restauración: ' + m[1]; }],
    [/^sent (.+), pedal reports (.+)$/, function (m) { return 'enviado ' + m[1] + ', el pedal informa ' + m[2]; }],
    [/^Effect value \((.+), off\)$/, function (m) { return 'Valor de efecto (' + m[1] + ', apagado)'; }],
    [/^Failed after (\d+) of (\d+): (.+)$/, function (m) { return 'Falló después de ' + m[1] + ' de ' + m[2] + ': ' + (tr(m[3]) || m[3]); }],
    [/^could not read the presets back: (.+)$/, function (m) { return 'no se pudieron volver a leer los presets: ' + (tr(m[1]) || m[1]); }],
    [/^(\d+) preset\(s\) arrived damaged over USB and could not be read back; the presets were written\. Disconnect and connect the pedal to check them$/, function (m) { return m[1] + ' preset(s) llegaron dañados por USB y no se pudieron comprobar; los presets sí se escribieron. Desconecta y vuelve a conectar el pedal para revisarlos'; }],
    [/^read back differs in (\d+) slot\(s\): (.+)$/, function (m) { return 'al volver a leer, ' + m[1] + ' posición(es) no coinciden: ' + m[2]; }],
    [/^not loaded within (\d+) s$/, function (m) { return 'no terminó de cargar en ' + m[1] + ' s'; }],
    [/^(\d+) presets? written and read back\.$/, function (m) { return m[1] + ' preset(s) escritos y comprobados.'; }],
    [/^Done\. (.+)$/, function (m) { return 'Listo. ' + (tr(m[1]) || m[1]); }],
    [/^no reply (.+)$/, function (m) { return 'el pedal no respondió (' + m[1] + ')'; }],
    [/^the pedal did not acknowledge storing slot (\d+)$/, function (m) { return 'el pedal no confirmó que guardó la posición ' + m[1]; }],
    [/^Stopped\. Stopped after (\d+) of (\d+); the backup holds the pedal as it was\.$/, function (m) { return 'Detenido. Se detuvo después de ' + m[1] + ' de ' + m[2] + '; el respaldo guarda el pedal como estaba.'; }],
    [/^bad CRC for cmd (.+)$/, function (m) { return 'CRC incorrecto en el comando ' + m[1]; }],
    [/^(.+) \(off\)$/, function (m) { return m[1] + ' (apagado)'; }],
    [/^(.+) on$/, function (m) { return m[1] + ' encendido'; }],
    [/^(.+) models$/, function (m) { return 'Modelos de ' + m[1]; }],
  ];

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  function tr(s) {
    var key = norm(s);
    if (!key || !/[a-z]/i.test(key)) return null;
    if (Object.prototype.hasOwnProperty.call(EXACT, key)) return EXACT[key];
    for (var i = 0; i < RULES.length; i++) {
      var m = RULES[i][0].exec(key);
      if (m) return RULES[i][1](m);
    }
    // Varias frases unidas con ". " (avisos que se juntan).
    if (key.indexOf('. ') > 0) {
      var parts = key.split(/(?<=\.) /);
      if (parts.length > 1) {
        var out = [], any = false;
        for (var j = 0; j < parts.length; j++) {
          var t = Object.prototype.hasOwnProperty.call(EXACT, parts[j]) ? EXACT[parts[j]] : null;
          if (!t) for (var k = 0; k < RULES.length && !t; k++) { var mm = RULES[k][0].exec(parts[j]); if (mm) t = RULES[k][1](mm); }
          if (t) any = true;
          out.push(t || parts[j]);
        }
        if (any) return out.join(' ');
      }
    }
    return null;
  }
  window.__es = tr;

  // Lo que nunca se traduce: código, archivos y el registro USB.
  var SKIP = /^(SCRIPT|STYLE|CODE|PRE|TEXTAREA|INPUT)$/;
  function skipped(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) if (SKIP.test(e.tagName)) return true;
    return false;
  }

  function doText(n) {
    var v = n.nodeValue;
    if (!v || !/[A-Za-z]/.test(v) || skipped(n.parentElement)) return;
    var t = tr(v);
    if (t == null || t === norm(v)) return;
    var lead = v.match(/^\s*/)[0], trail = v.match(/\s*$/)[0];
    n.nodeValue = lead + t + trail;
  }
  var ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
  function doEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute(ATTRS[i]);
      if (v) {
        var t = tr(v);
        if (t != null && t !== v) el.setAttribute(ATTRS[i], t);
      }
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    doEl(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (var n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n) : doEl(n);
  }

  // Ventanas emergentes del navegador.
  var _alert = window.alert, _confirm = window.confirm, _prompt = window.prompt;
  window.alert = function (msg) { return _alert.call(window, tr(String(msg)) || msg); };
  window.confirm = function (msg) { return _confirm.call(window, tr(String(msg)) || msg); };
  window.prompt = function (msg, def) {
    var d = def == null ? def : (tr(String(def)) || def);
    return _prompt.call(window, tr(String(msg)) || msg, d);
  };

  function start() {
    document.documentElement.lang = 'es';
    if (document.title) document.title = tr(document.title) || document.title;
    walk(document.body);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doEl(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
