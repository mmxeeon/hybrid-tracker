export const FUNDAMENTALS = [
  { id: 'squat', label: 'Back Squat', short: 'Squat', incrementKg: 5, maxReps: 6, minReps: 4 },
  { id: 'bench', label: 'Panca Piana', short: 'Panca', incrementKg: 2.5, maxReps: 6, minReps: 4 },
  { id: 'deadlift', label: 'Stacco da Terra', short: 'Stacco', incrementKg: 5, maxReps: 5, minReps: 4 },
  { id: 'ohp', label: 'Military Press', short: 'Military', incrementKg: 2.5, maxReps: 6, minReps: 4 },
  { id: 'pullup', label: 'Trazioni / Rematore', short: 'Tirata', incrementKg: 2.5, maxReps: 8, minReps: 6 }
];

export const DEFAULT_DAYS = [
  {
    id: 'lower_a',
    shortLabel: 'Lun · Lower A',
    dayName: 'Lunedì',
    title: 'Lower A — Focus Squat',
    subtitle: 'Squat pesante, catena posteriore e scudo polpacci',
    duration: '65–70 min',
    recoveryNote: 'Gambe al 100% fresche dopo il riposo domenicale',
    mobilityKey: 'pre_lower',
    postMobilityKey: 'post_lower',
    runKey: null,
    exercises: [
      {
        id: 'ex_squat',
        name: 'Back Squat (High Bar)',
        fundamental: 'squat',
        sets: 4,
        targetReps: '4–6 (Top) / 6 (-10%)',
        rpe: '8',
        restSeconds: 180,
        topBackoff: true,
        note: 'High Bar per zero stress sul gomito destro; se usi Low Bar allarga leggermente la presa.'
      },
      {
        id: 'ex_rdl',
        name: 'Stacco Rumeno (RDL)',
        fundamental: null,
        sets: 3,
        targetReps: '8–10',
        rpe: '8',
        restSeconds: 150,
        topBackoff: false,
        note: 'Bilanciere o manubri. Discesa controllata (3") e massimo allungamento femorali.'
      },
      {
        id: 'ex_bulgarian',
        name: 'Bulgarian Split Squat',
        fundamental: null,
        sets: 3,
        targetReps: '8–10 / gamba',
        rpe: '8',
        restSeconds: 90,
        topBackoff: false,
        note: 'Manubri. Fondamentale per stabilità anca e ginocchio nella corsa.'
      },
      {
        id: 'ex_leg_ext',
        name: 'Leg Extension',
        fundamental: null,
        sets: 3,
        targetReps: '12–15',
        rpe: '9',
        restSeconds: 75,
        topBackoff: false,
        note: 'Lavoro metabolico quadricipiti senza carico spinale.'
      },
      {
        id: 'ex_calf_stand',
        name: 'Calf Raise in piedi',
        fundamental: null,
        sets: 3,
        targetReps: '10–12',
        rpe: '8–9',
        restSeconds: 60,
        topBackoff: false,
        note: 'Macchina o Smith. Pausa 1–2" in basso in allungamento (scudo anti-infortuni corsa).'
      },
      {
        id: 'ex_abwheel',
        name: 'Ab Wheel / Plank RKC',
        fundamental: null,
        sets: 3,
        targetReps: '10–12 (o 35–45")',
        rpe: '8',
        restSeconds: 60,
        topBackoff: false,
        note: 'Core anti-estensione controllato.'
      }
    ]
  },
  {
    id: 'upper_a',
    shortLabel: 'Mar · Upper A + Corsa',
    dayName: 'Martedì',
    title: 'Upper A + Corsa 1',
    subtitle: 'Panca, Rematore + Corsa facile/tecnica in Zona 2',
    duration: '75–85 min',
    recoveryNote: 'Corsa breve Z2 = scarico attivo a 24h dallo Squat',
    mobilityKey: 'pre_upper',
    postMobilityKey: 'post_upper',
    runKey: 'run1',
    exercises: [
      {
        id: 'ex_bench',
        name: 'Panca Piana con Bilanciere',
        fundamental: 'bench',
        sets: 4,
        targetReps: '4–6 (Top) / 6 (-10%)',
        rpe: '8',
        restSeconds: 180,
        topBackoff: true,
        note: 'Fermo controllato al petto, gomiti a ~45°–60°.'
      },
      {
        id: 'ex_row',
        name: 'Rematore con Bilanciere',
        fundamental: 'pullup',
        sets: 4,
        targetReps: '6–8',
        rpe: '8',
        restSeconds: 150,
        topBackoff: false,
        note: 'Schiena compatta (~45°), tirata pulita verso l’ombelico.'
      },
      {
        id: 'ex_incline_db',
        name: 'Spinte Manubri Inclinata (30°)',
        fundamental: null,
        sets: 3,
        targetReps: '8–10',
        rpe: '8–9',
        restSeconds: 120,
        topBackoff: false,
        note: 'Presa semi-neutra (45°) per proteggere spalla e gomito destro.'
      },
      {
        id: 'ex_facepull',
        name: 'Face Pull ai cavi',
        fundamental: null,
        sets: 3,
        targetReps: '15',
        rpe: '8',
        restSeconds: 60,
        topBackoff: false,
        note: 'Con corda: extrarotazione finale per postura e salute spalle.'
      },
      {
        id: 'ex_pushdown',
        name: 'Pushdown Tricipiti con corda',
        fundamental: null,
        sets: 3,
        targetReps: '10–12',
        rpe: '9',
        restSeconds: 60,
        topBackoff: false,
        note: 'Elbow-friendly: evita French Press o bilanciere dritto.'
      },
      {
        id: 'ex_hammer',
        name: 'Hammer Curl con manubri',
        fundamental: null,
        sets: 3,
        targetReps: '10–12',
        rpe: '8–9',
        restSeconds: 60,
        topBackoff: false,
        note: 'Rinforza brachioradiale e tendini del gomito destro.'
      }
    ]
  },
  {
    id: 'lower_b',
    shortLabel: 'Gio · Lower B',
    dayName: 'Giovedì',
    title: 'Lower B — Focus Stacco',
    subtitle: 'Stacco da terra, pressa e soleo per resistenza corsa',
    duration: '65–70 min',
    recoveryNote: '48h dopo Corsa 1 e 48h prima della Corsa Lunga',
    mobilityKey: 'pre_lower',
    postMobilityKey: 'post_lower',
    runKey: null,
    exercises: [
      {
        id: 'ex_deadlift',
        name: 'Stacco da Terra',
        fundamental: 'deadlift',
        sets: 4,
        targetReps: '4–5 (Top) / 5 (-10%)',
        rpe: '7.5–8',
        restSeconds: 210,
        topBackoff: true,
        note: 'Usa doppia presa prona + fascette (straps) sulle serie pesanti: evita la presa mista per salvare il gomito destro.'
      },
      {
        id: 'ex_hack',
        name: 'Hack Squat o Leg Press 45°',
        fundamental: null,
        sets: 4,
        targetReps: '8–10',
        rpe: '8–9',
        restSeconds: 150,
        topBackoff: false,
        note: 'Volume pesante sui quadricipiti senza fatica lombare né stress ai gomiti.'
      },
      {
        id: 'ex_leg_curl',
        name: 'Leg Curl (sdraiato o seduto)',
        fundamental: null,
        sets: 3,
        targetReps: '10–12',
        rpe: '8–9',
        restSeconds: 90,
        topBackoff: false,
        note: 'Prevenzione stiramenti femorali nella corsa.'
      },
      {
        id: 'ex_hip_thrust',
        name: 'Hip Thrust o Affondi camminati',
        fundamental: null,
        sets: 3,
        targetReps: '10–12',
        rpe: '8',
        restSeconds: 90,
        topBackoff: false,
        note: 'Spinta glutei e stabilità del bacino.'
      },
      {
        id: 'ex_calf_seated',
        name: 'Calf Raise da seduto',
        fundamental: null,
        sets: 3,
        targetReps: '12–15',
        rpe: '8–9',
        restSeconds: 60,
        topBackoff: false,
        note: 'Focus soleo: il muscolo più sollecitato nella corsa di resistenza.'
      },
      {
        id: 'ex_pallof',
        name: 'Pallof Press / Dead Bug',
        fundamental: null,
        sets: 3,
        targetReps: '12 / lato',
        rpe: '8',
        restSeconds: 60,
        topBackoff: false,
        note: 'Core anti-rotazione per mantenere l’assetto di corsa.'
      }
    ]
  },
  {
    id: 'upper_b',
    shortLabel: 'Sab · Upper B + Corsa',
    dayName: 'Sabato',
    title: 'Upper B + Corsa 2 (Lungo)',
    subtitle: 'Military, Trazioni neutre + Lungo progressivo',
    duration: '80–95 min',
    recoveryNote: '48h dopo Stacco e 48h prima dello Squat del Lunedì',
    mobilityKey: 'pre_upper',
    postMobilityKey: 'post_upper',
    runKey: 'run2',
    exercises: [
      {
        id: 'ex_ohp',
        name: 'Military Press con Bilanciere',
        fundamental: 'ohp',
        sets: 4,
        targetReps: '4–6 (Top) / 6 (-10%)',
        rpe: '8',
        restSeconds: 180,
        topBackoff: true,
        note: 'In piedi: glutei e addome contratti, polso dritto sopra il gomito.'
      },
      {
        id: 'ex_pullup',
        name: 'Trazioni a Presa Neutra',
        fundamental: 'pullup',
        sets: 4,
        targetReps: '6–8',
        rpe: '8',
        restSeconds: 150,
        topBackoff: false,
        note: 'Presa parallela obbligatoria per il gomito destro; aggiungi zavorra quando superi 4×8 pulite.'
      },
      {
        id: 'ex_db_bench',
        name: 'Panca Piana Manubri / Chest Press',
        fundamental: null,
        sets: 3,
        targetReps: '8–10',
        rpe: '8–9',
        restSeconds: 120,
        topBackoff: false,
        note: 'Traiettoria libera e sicura per il gomito.'
      },
      {
        id: 'ex_pulley',
        name: 'Pulley Basso presa neutra',
        fundamental: null,
        sets: 3,
        targetReps: '10–12',
        rpe: '8–9',
        restSeconds: 90,
        topBackoff: false,
        note: 'Controllo scapolare pieno (o Rematore manubrio).'
      },
      {
        id: 'ex_lat_raise',
        name: 'Alzate Laterali (manubri / cavo)',
        fundamental: null,
        sets: 3,
        targetReps: '12–15',
        rpe: '9',
        restSeconds: 60,
        topBackoff: false,
        note: 'Focus deltoide laterale senza slanci.'
      },
      {
        id: 'ex_inc_curl',
        name: 'Curl su Panca Inclinata',
        fundamental: null,
        sets: 2,
        targetReps: '10–12',
        rpe: '8–9',
        restSeconds: 60,
        topBackoff: false,
        note: 'Volume compatto per tenere la seduta snella prima della Corsa 2.'
      }
    ]
  }
];

export const RUNNING_WEEKS = [
  {
    week: 1,
    phase: 1,
    phaseName: 'Fase 1 · Adattamento Tendineo',
    deload: false,
    run1: '6 × (2\' corsa Z2 + 2\' cammino)',
    run1Min: 24,
    run1Zone: 'Z2',
    run2: '7 × (2\' corsa Z2 + 2\' cammino)',
    run2Min: 28,
    run2Zone: 'Z2',
    goal: 'Primo adattamento all’impatto'
  },
  {
    week: 2,
    phase: 1,
    phaseName: 'Fase 1 · Adattamento Tendineo',
    deload: false,
    run1: '6 × (3\' corsa Z2 + 1\'30" cammino)',
    run1Min: 27,
    run1Zone: 'Z2',
    run2: '6 × (4\' corsa Z2 + 1\'30" cammino)',
    run2Min: 33,
    run2Zone: 'Z2',
    goal: 'Aumentare il tempo continuo di corsa'
  },
  {
    week: 3,
    phase: 1,
    phaseName: 'Fase 1 · Adattamento Tendineo',
    deload: false,
    run1: '5 × (5\' corsa Z2 + 1\'30" cammino)',
    run1Min: 32,
    run1Zone: 'Z2',
    run2: '4 × (7\' corsa Z2 + 1\'30" cammino)',
    run2Min: 34,
    run2Zone: 'Z2',
    goal: 'Gestire frazioni lunghe in Z2'
  },
  {
    week: 4,
    phase: 1,
    phaseName: 'Fase 1 · Scarico',
    deload: true,
    run1: '3 × (8\' corsa Z2 + 1\'30" cammino)',
    run1Min: 28,
    run1Zone: 'Z2',
    run2: '2 × (12\' corsa Z2 + 2\' cammino)',
    run2Min: 28,
    run2Zone: 'Z2',
    goal: 'Consolidare tendini + Deload pesi'
  },
  {
    week: 5,
    phase: 2,
    phaseName: 'Fase 2 · Corsa Continua verso i 5 km',
    deload: false,
    run1: '20\' continui Z2',
    run1Min: 20,
    run1Zone: 'Z2',
    run2: '25\' continui Z2',
    run2Min: 25,
    run2Zone: 'Z2',
    goal: 'Passaggio alla corsa continua'
  },
  {
    week: 6,
    phase: 2,
    phaseName: 'Fase 2 · Corsa Continua verso i 5 km',
    deload: false,
    run1: '25\' continui Z2',
    run1Min: 25,
    run1Zone: 'Z2',
    run2: '30\' continui Z2',
    run2Min: 30,
    run2Zone: 'Z2',
    goal: 'Avvicinamento ai 5 km'
  },
  {
    week: 7,
    phase: 2,
    phaseName: 'Fase 2 · Corsa Continua verso i 5 km',
    deload: false,
    run1: '25\' Z2 + 4 × 15" allunghi (rec. 45" cammino)',
    run1Min: 29,
    run1Zone: 'Z2 + Allunghi',
    run2: '35\' continui Z2',
    run2Min: 35,
    run2Zone: 'Z2',
    goal: 'Traguardo 5 km continui!'
  },
  {
    week: 8,
    phase: 2,
    phaseName: 'Fase 2 · Scarico',
    deload: true,
    run1: '20\' continui Z2',
    run1Min: 20,
    run1Zone: 'Z2',
    run2: '25\' continui Z2',
    run2Min: 25,
    run2Zone: 'Z2',
    goal: 'Recupero + Deload pesi'
  },
  {
    week: 9,
    phase: 3,
    phaseName: 'Fase 3 · Costruzione 5 → 8 km',
    deload: false,
    run1: '30\' Z2 + 4 × 15" allunghi (rec. 45" cammino)',
    run1Min: 34,
    run1Zone: 'Z2 + Allunghi',
    run2: '40\' continui Z2',
    run2Min: 40,
    run2Zone: 'Z2',
    goal: 'Estensione base aerobica'
  },
  {
    week: 10,
    phase: 3,
    phaseName: 'Fase 3 · Costruzione 5 → 8 km',
    deload: false,
    run1: '30\' totali con 3 × 3\' in Z3 (rec. 2\' Z2)',
    run1Min: 30,
    run1Zone: 'Z2 / Z3',
    run2: '45\' continui Z2',
    run2Min: 45,
    run2Zone: 'Z2',
    goal: 'Primo stimolo di ritmo scorrevole'
  },
  {
    week: 11,
    phase: 3,
    phaseName: 'Fase 3 · Costruzione 5 → 8 km',
    deload: false,
    run1: '32\' Z2 + 4 × 20" allunghi (rec. 45" cammino)',
    run1Min: 36,
    run1Zone: 'Z2 + Allunghi',
    run2: '50\' continui Z2 (~7,5–8 km)',
    run2Min: 50,
    run2Zone: 'Z2',
    goal: 'Resistenza muscolare arti inferiori'
  },
  {
    week: 12,
    phase: 3,
    phaseName: 'Fase 3 · Scarico',
    deload: true,
    run1: '25\' continui Z2',
    run1Min: 25,
    run1Zone: 'Z2',
    run2: '35\' continui Z2',
    run2Min: 35,
    run2Zone: 'Z2',
    goal: 'Recupero + Deload pesi'
  },
  {
    week: 13,
    phase: 4,
    phaseName: 'Fase 4 · Obiettivo 10 km Fluidi',
    deload: false,
    run1: '35\' totali con 2 × 6\' in Z3 (rec. 2\' Z2)',
    run1Min: 35,
    run1Zone: 'Z2 / Z3',
    run2: '55\' continui Z2 (~8,5–9 km)',
    run2Min: 55,
    run2Zone: 'Z2',
    goal: 'Tenuta del passo senza affanno'
  },
  {
    week: 14,
    phase: 4,
    phaseName: 'Fase 4 · Obiettivo 10 km Fluidi',
    deload: false,
    run1: '35\' Z2 + 4 × 20" allunghi (rec. 45" cammino)',
    run1Min: 39,
    run1Zone: 'Z2 + Allunghi',
    run2: '60\' continui Z2 (~9–9,5 km)',
    run2Min: 60,
    run2Zone: 'Z2',
    goal: 'Picco aerobico pre-10 km'
  },
  {
    week: 15,
    phase: 4,
    phaseName: 'Fase 4 · Obiettivo 10 km Fluidi',
    deload: false,
    run1: '30\' con 3 × 5\' ritmo 10k comodo (rec. 2\' Z2)',
    run1Min: 30,
    run1Zone: 'Z2 / Z3',
    run2: '45\' continui Z2',
    run2Min: 45,
    run2Zone: 'Z2',
    goal: 'Mini-scarico pre-test brillante'
  },
  {
    week: 16,
    phase: 4,
    phaseName: 'Fase 4 · Test Finale 10 km',
    deload: false,
    run1: '25\' Z2 facilissimi + 3 × 15" allunghi',
    run1Min: 27,
    run1Zone: 'Z2',
    run2: 'TEST 10 KM CONTINUI',
    run2Min: 62,
    run2Zone: 'Z2 → Z3',
    goal: 'Primi 3 km Z2 calma, poi passo fluido fino al 10° km!'
  }
];

export const RUNNING_ZONES = [
  {
    zone: 'Z2 — Facile / Base',
    fc: '65–75% FCmax',
    rpe: 'RPE 3–4',
    talkTest: 'Parli per frasi intere senza ansimare. Costruisce cuore, mitocondri e tendini (85–90% del piano).'
  },
  {
    zone: 'Z3 — Medio Controllato',
    fc: '76–82% FCmax',
    rpe: 'RPE 5–6',
    talkTest: 'Solo frasi brevi, respiro ritmato. Introdotta dalla Fase 3 per abituarti a un passo scorrevole.'
  },
  {
    zone: 'Allunghi (Strides)',
    fc: '—',
    rpe: 'RPE 7–8',
    talkTest: '15–20" di corsa brillante e leggera (NON sprint!), recupero 45–60" cammino.'
  }
];

export const MOBILITY_ROUTINES = {
  pre_lower: {
    title: 'Pre-Lower (Lunedì & Giovedì · ~10 min)',
    badge: 'Mobilità Attiva & Riscaldamento',
    items: [
      { id: 'ml1', name: 'Knee-to-Wall (caviglia al muro)', dose: '2 × 10 / lato', cue: 'Dorsiflessione per Squat profondo e prevenzione tibie/Achille', timerSec: 0 },
      { id: 'ml2', name: 'World’s Greatest Stretch', dose: '5 / lato (tieni 2")', cue: 'Affondo + rotazione toracica: apre flessori anca e femorali', timerSec: 0 },
      { id: 'ml3', name: '90/90 Hip Switches', dose: '10 transizioni lente', cue: 'Rotazione interna ed esterna delle anche', timerSec: 0 },
      { id: 'ml4', name: 'Deep Squat Prying', dose: '45" dinamici', cue: 'Accosciata profonda + spinta gomiti sulle ginocchia', timerSec: 45 },
      { id: 'ml5', name: 'Ponte Glutei monopodalico + Slanci gamba', dose: '8/lato + 10/lato', cue: 'Attivazione glutei e femorali prima dei carichi', timerSec: 0 },
      { id: 'ml6', name: 'Serie di avvicinamento al fondamentale', dose: '3–4 serie', cue: 'Bilanciere vuoto → 50% → 70% → 85% senza accumulare fatica', timerSec: 0 }
    ]
  },
  pre_upper: {
    title: 'Pre-Upper & Protezione Gomito (Mar & Sab · ~9 min)',
    badge: 'Spalle, Scapole & Gomito Destro',
    items: [
      { id: 'mu1', name: 'Cat-Cow + Open Book', dose: '8 rip + 6 / lato', cue: 'Estensione e rotazione toracica per Military Press pulito', timerSec: 0 },
      { id: 'mu2', name: 'Band Pull-Aparts + Dislocazioni elastico', dose: '2 × 12', cue: 'Attivazione scapole e mobilità spalle', timerSec: 0 },
      { id: 'mu3', name: 'Scapular Wall Slides', dose: '10 rip lente', cue: 'Schiena al muro, scivolamento braccia controllato', timerSec: 0 },
      { id: 'mu4', name: 'Mobilità polsi + Pump leggero gomiti', dose: '30" polsi + 1 × 15–20 curl/pushdown', cue: 'Irriga i tendini del gomito destro prima dei pesi', timerSec: 30 },
      { id: 'mu5', name: 'Serie di avvicinamento al fondamentale', dose: '3–4 serie', cue: 'Bilanciere vuoto → 50% → 70% → 85%', timerSec: 0 }
    ]
  },
  post_lower: {
    title: 'Defaticamento Statico Lower / Corsa (~5 min)',
    badge: 'Flessibilità Reale Post-Seduta',
    items: [
      { id: 'pl1', name: 'Flessori dell’anca (affondo / Couch stretch)', dose: '40" / lato', cue: 'Controbilancia il lavoro sedentario', timerSec: 40 },
      { id: 'pl2', name: 'Polpaccio a ginocchio teso (gastrocnemio)', dose: '40" / lato', cue: 'Allungamento dolce senza rimbalzi', timerSec: 40 },
      { id: 'pl3', name: 'Polpaccio a ginocchio piegato (soleo)', dose: '40" / lato', cue: 'Essenziale per proteggere il tendine d’Achille', timerSec: 40 },
      { id: 'pl4', name: 'Glutei (posizione del piccione / 4 da supino)', dose: '40" / lato', cue: 'Decompressione bacino e piriforme', timerSec: 40 }
    ]
  },
  post_upper: {
    title: 'Defaticamento Statico Upper (~4 min)',
    badge: 'Postura & Gomito Destro',
    items: [
      { id: 'pu1', name: 'Pettorali al rack / stipite', dose: '30" / lato', cue: 'Apre il torace dopo Panca e spinte', timerSec: 30 },
      { id: 'pu2', name: 'Dorsali in allungamento al rack', dose: '30" / lato', cue: 'Decompressione dopo Trazioni e Rematore', timerSec: 30 },
      { id: 'pu3', name: 'Stretching leggero avambracci', dose: '30" / lato', cue: 'Solo tensione dolce, mai dolore sul gomito destro', timerSec: 30 }
    ]
  }
};

export const HYBRID_RULES = [
  {
    title: 'Scarpe da corsa dedicate',
    body: 'Usa sempre un paio di scarpe ammortizzate (daily trainer neutre). Mai correre con le scarpe piatte da Squat/Stacco.'
  },
  {
    title: 'Idratazione e carboidrati nei giorni combinati',
    body: 'Martedì e Sabato bevi 300–400 ml d’acqua tra pesi e corsa. Quando la Corsa 2 supera i 40\', aggiungi una banana o datteri/gel.'
  },
  {
    title: 'Regola Semaforo per il Gomito Destro',
    body: '0–2/10 che sparisce scaldandosi = procedi. ≥ 4/10 o in peggioramento il giorno dopo = passa temporaneamente a prese neutre e dimezza l’isolamento braccia per 1 settimana.'
  },
  {
    title: 'Progressione Fondamentali & Scarico',
    body: 'Aggiungi +1 rip al Top Set ogni settimana fino al tetto (6 rip; 5 nello Stacco), poi aumenta +5 kg (Squat/Stacco) o +2,5 kg (Panca/Military). Nelle settimane 4, 8 e 12 applica il Deload.'
  }
];
