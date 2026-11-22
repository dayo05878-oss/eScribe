#!/usr/bin/env python3
"""Localize the SALIHUB landing + per-game instruction pages.

Writes the full set of `salihub.*` and `salihubGame.*` i18n keys
across all 8 locale catalogs. Idempotent — safe to re-run.

Notes:
  • The letter mnemonic (Space/Air/Land/Innards/High Seas/Underwater
    /Baby-Bash-a-Germ) stays in English so the `SALIHUB` acronym
    reads intact across locales. Only taglines + hero prose are
    translated per game.
  • Tier names (Blueprint, Author, Studio, Carpet) remain as
    proper-noun English labels — matches the Versions screen.
"""
import json
from pathlib import Path

ROOT = Path("/app/frontend/src/i18n/locales")

GAME_SLUGS = ["space", "air", "land", "innards", "high-seas", "underwater", "bonus"]

# -------- English baseline (also preserves current catalog keys) --------
EN = {
    "salihub": {
        "heroEyebrow": "DOWNTIME · DOODLES",
        "heroTitle": "Seven games, one per letter",
        "heroSubtitle": "A pocket of low-stakes play for the gaps between paragraphs. Pick the doodles that speak to you — browse the summaries or let the wheel decide.",
        "rulesHeader": "How picks work",
        "ruleV1": "at V.1 Blueprint",
        "ruleAuthor": "at Author",
        "ruleStudio": "at Studio",
        "ruleCarpet": "at Carpet",
        "rulesFootPermanent": "Every pick is permanent — you can\u2019t swap a doodle out once a slot is filled.",
        "rulesFootTwoWays": "Two ways to pick: tap a slice to read its summary, or spin the wheel to let fate pick for you.",
        "debriefOpen": "Open SALIHUB Debrief",
        "a11ySpin": "Spin the wheel to pick a random game",
        "a11ySpinAgain": "Spin the wheel again",
        "a11yCloseNoPick": "Close without picking",
        "a11yDismissResult": "Dismiss result",
        "a11yCloseDescriptor": "Close descriptor",
    },
    "salihubGame": {
        "unknownTitle": "Unknown slot",
        "unknownCopy": "That letter isn\u2019t on the SALIHUB roster yet.",
        "backToHub": "Back to SALIHUB",
        "howItPlays": "HOW IT PLAYS",
        "highScores": "HIGH SCORES",
        "bestLevel": "BEST \u00b7 L{{level}}",
        "noRunsYet": "No runs yet \u2014 your first launch will claim the board.",
        "forgivenessFor": "Forgiveness for {{title}}",
        "play": "Play",
        "comingSoon": "Coming soon",
        "lockedForNow": "Locked for now",
        "unlockedNotShipped": "The hub is ready; this doodle itself is still on the designer\u2019s workbench. We\u2019ll flip the switch in a future update.",
        "lockedUpgradeLine": "You\u2019ll find this one when you upgrade to {{tier}}.",
        "previewMgc": "Preview the Multi-Game Console",
        "seeTierUnlocks": "See what {{tier}} unlocks",
    },
    "saliGame": {
        "space": {
            "tagline": "Zero-gravity doodle",
            "hero": "A game of zero gravity survival through asteroid belts, event horizons, and other hazards.",
        },
        "air": {
            "tagline": "Single-seat jet, nine levels",
            "hero": "A game of survival through daring acrobatics, airborne threats, and technical issues.",
        },
        "land": {
            "tagline": "Pen-sketch landspeed F1",
            "hero": "A racing game with treacherous tracks and even more treacherous competitors.",
        },
        "innards": {
            "tagline": "Pill-cam expedition",
            "hero": "An exploratory pill-cam tiny tour down the bio corridor, with surprises galore in store.",
        },
        "high-seas": {
            "tagline": "Watercolour speedboat",
            "hero": "A game of surf war as turf war, where survival alone is worth the high score.",
        },
        "underwater": {
            "tagline": "Mini-sub descent",
            "hero": "A game of survival amongst ocean predators and successive deep-sea dangers.",
        },
        "bonus": {
            "tagline": "Future hygiene officer at work",
            "hero": "BabyBashaGerm, a future hygiene officer with diaper and pacifier battles household germs.",
        },
    },
}

# -------- 7 non-English catalogs --------
L = {}

L["fr"] = {
    "salihub": {
        "heroEyebrow": "D\u00c9TENTE \u00b7 GRIBOUILLIS",
        "heroTitle": "Sept jeux, un par lettre",
        "heroSubtitle": "Une bulle de jeu l\u00e9ger pour les respirations entre deux paragraphes. Choisissez les gribouillis qui vous parlent — parcourez les r\u00e9sum\u00e9s ou laissez la roue d\u00e9cider.",
        "rulesHeader": "Comment choisir",
        "ruleV1": "au niveau V.1 Blueprint",
        "ruleAuthor": "au niveau Author",
        "ruleStudio": "au niveau Studio",
        "ruleCarpet": "au niveau Carpet",
        "rulesFootPermanent": "Chaque choix est d\u00e9finitif — impossible d\u2019\u00e9changer un gribouillis une fois la case remplie.",
        "rulesFootTwoWays": "Deux fa\u00e7ons de choisir\u00a0: touchez une tranche pour lire son r\u00e9sum\u00e9, ou lancez la roue pour laisser le hasard d\u00e9cider.",
        "debriefOpen": "Ouvrir le d\u00e9brief SALIHUB",
        "a11ySpin": "Lancer la roue pour choisir un jeu au hasard",
        "a11ySpinAgain": "Relancer la roue",
        "a11yCloseNoPick": "Fermer sans choisir",
        "a11yDismissResult": "Fermer le r\u00e9sultat",
        "a11yCloseDescriptor": "Fermer le descriptif",
    },
    "salihubGame": {
        "unknownTitle": "Case inconnue",
        "unknownCopy": "Cette lettre n\u2019est pas encore inscrite au tableau de SALIHUB.",
        "backToHub": "Retour \u00e0 SALIHUB",
        "howItPlays": "COMMENT JOUER",
        "highScores": "MEILLEURS SCORES",
        "bestLevel": "MEILLEUR \u00b7 N{{level}}",
        "noRunsYet": "Aucune partie pour l\u2019instant \u2014 votre premier essai prendra le haut du tableau.",
        "forgivenessFor": "Indulgence pour {{title}}",
        "play": "Jouer",
        "comingSoon": "Bient\u00f4t disponible",
        "lockedForNow": "Verrouill\u00e9 pour l\u2019instant",
        "unlockedNotShipped": "Le hub est pr\u00eat\u00a0; ce gribouillis est encore sur l\u2019\u00e9tabli du designer. On activera l\u2019interrupteur dans une prochaine mise \u00e0 jour.",
        "lockedUpgradeLine": "Vous trouverez celui-ci en passant \u00e0 {{tier}}.",
        "previewMgc": "Aper\u00e7u de la Multi-Game Console",
        "seeTierUnlocks": "Voir ce que {{tier}} d\u00e9bloque",
    },
    "saliGame": {
        "space": {"tagline": "Gribouillis en apesanteur", "hero": "Un jeu de survie en apesanteur \u00e0 travers ceintures d\u2019ast\u00e9ro\u00efdes, horizons des \u00e9v\u00e9nements et autres dangers."},
        "air": {"tagline": "Chasseur monoplace, neuf niveaux", "hero": "Un jeu de survie entre acrobaties audacieuses, menaces a\u00e9riennes et pannes techniques."},
        "land": {"tagline": "F1 de vitesse en crayonn\u00e9", "hero": "Un jeu de course sur circuits trompeurs, avec des concurrents encore plus trompeurs."},
        "innards": {"tagline": "Expedition en pilule-cam\u00e9ra", "hero": "Une mini-exploration en pilule-cam\u00e9ra au fond du corridor biologique, avec son lot de surprises."},
        "high-seas": {"tagline": "Hors-bord \u00e0 l\u2019aquarelle", "hero": "Un jeu de guerre du surf en guerre des eaux, o\u00f9 survivre vaut d\u00e9j\u00e0 un bon score."},
        "underwater": {"tagline": "Descente en mini-sous-marin", "hero": "Un jeu de survie parmi les pr\u00e9dateurs marins et les dangers successifs des grands fonds."},
        "bonus": {"tagline": "Futur agent d\u2019hygi\u00e8ne \u00e0 l\u2019\u0153uvre", "hero": "BabyBashaGerm, un futur agent d\u2019hygi\u00e8ne en couche et t\u00e9tine, combat les germes de la maison."},
    },
}

L["es"] = {
    "salihub": {
        "heroEyebrow": "DESCANSO \u00b7 GARABATOS",
        "heroTitle": "Siete juegos, uno por letra",
        "heroSubtitle": "Un rinc\u00f3n de juego liviano para los huecos entre p\u00e1rrafos. Elige los garabatos que te hablen — mira los res\u00famenes o deja que la rueda decida.",
        "rulesHeader": "C\u00f3mo se elige",
        "ruleV1": "en V.1 Blueprint",
        "ruleAuthor": "en Author",
        "ruleStudio": "en Studio",
        "ruleCarpet": "en Carpet",
        "rulesFootPermanent": "Cada elecci\u00f3n es permanente: no puedes cambiar un garabato una vez ocupada la casilla.",
        "rulesFootTwoWays": "Dos formas de elegir: toca una porci\u00f3n para leer su resumen o haz girar la rueda y deja que la suerte elija por ti.",
        "debriefOpen": "Abrir el informe de SALIHUB",
        "a11ySpin": "Girar la rueda para elegir un juego al azar",
        "a11ySpinAgain": "Girar de nuevo",
        "a11yCloseNoPick": "Cerrar sin elegir",
        "a11yDismissResult": "Cerrar el resultado",
        "a11yCloseDescriptor": "Cerrar el descriptor",
    },
    "salihubGame": {
        "unknownTitle": "Casilla desconocida",
        "unknownCopy": "Esa letra a\u00fan no est\u00e1 en el equipo de SALIHUB.",
        "backToHub": "Volver a SALIHUB",
        "howItPlays": "C\u00d3MO SE JUEGA",
        "highScores": "PUNTUACIONES",
        "bestLevel": "MEJOR \u00b7 N{{level}}",
        "noRunsYet": "A\u00fan no hay partidas \u2014 tu primer intento se quedar\u00e1 con la tabla.",
        "forgivenessFor": "Indulgencia para {{title}}",
        "play": "Jugar",
        "comingSoon": "Pronto disponible",
        "lockedForNow": "Bloqueado por ahora",
        "unlockedNotShipped": "El hub est\u00e1 listo; este garabato sigue en el banco del dise\u00f1ador. Activaremos el interruptor en una pr\u00f3xima actualizaci\u00f3n.",
        "lockedUpgradeLine": "Encontrar\u00e1s este al pasar a {{tier}}.",
        "previewMgc": "Vista previa de la Multi-Game Console",
        "seeTierUnlocks": "Ver qu\u00e9 desbloquea {{tier}}",
    },
    "saliGame": {
        "space": {"tagline": "Garabato en gravedad cero", "hero": "Un juego de supervivencia a gravedad cero por cinturones de asteroides, horizontes de sucesos y otros peligros."},
        "air": {"tagline": "Reactor monoplaza, nueve niveles", "hero": "Un juego de supervivencia entre acrobacias atrevidas, amenazas a\u00e9reas y fallos t\u00e9cnicos."},
        "land": {"tagline": "F1 a l\u00e1piz de alta velocidad", "hero": "Un juego de carreras con pistas traicioneras y rivales a\u00fan m\u00e1s traicioneros."},
        "innards": {"tagline": "Expedici\u00f3n en p\u00edldora-c\u00e1mara", "hero": "Un peque\u00f1o recorrido explorador en p\u00edldora-c\u00e1mara por el corredor biol\u00f3gico, con sorpresas a raudales."},
        "high-seas": {"tagline": "Lancha de carreras en acuarela", "hero": "Un juego de guerra del surf vuelta guerra de aguas, donde sobrevivir ya vale una buena marca."},
        "underwater": {"tagline": "Descenso en minisubmarino", "hero": "Un juego de supervivencia entre depredadores marinos y peligros sucesivos de las profundidades."},
        "bonus": {"tagline": "Futuro agente de higiene en acci\u00f3n", "hero": "BabyBashaGerm, un futuro agente de higiene con pa\u00f1al y chupete, combate los g\u00e9rmenes del hogar."},
    },
}

L["pt"] = {
    "salihub": {
        "heroEyebrow": "DESCANSO \u00b7 RABISCOS",
        "heroTitle": "Sete jogos, um por letra",
        "heroSubtitle": "Um cantinho de jogo leve para os intervalos entre par\u00e1grafos. Escolha os rabiscos que te falam — leia os resumos ou deixe a roda decidir.",
        "rulesHeader": "Como se escolhe",
        "ruleV1": "na V.1 Blueprint",
        "ruleAuthor": "na Author",
        "ruleStudio": "no Studio",
        "ruleCarpet": "no Carpet",
        "rulesFootPermanent": "Cada escolha \u00e9 permanente \u2014 n\u00e3o d\u00e1 para trocar um rabisco depois que a vaga est\u00e1 preenchida.",
        "rulesFootTwoWays": "Duas formas de escolher: toque numa fatia para ler o resumo, ou gire a roda e deixe o acaso decidir por voc\u00ea.",
        "debriefOpen": "Abrir o balan\u00e7o do SALIHUB",
        "a11ySpin": "Girar a roda para escolher um jogo ao acaso",
        "a11ySpinAgain": "Girar de novo",
        "a11yCloseNoPick": "Fechar sem escolher",
        "a11yDismissResult": "Fechar o resultado",
        "a11yCloseDescriptor": "Fechar o descritor",
    },
    "salihubGame": {
        "unknownTitle": "Vaga desconhecida",
        "unknownCopy": "Essa letra ainda n\u00e3o est\u00e1 no elenco do SALIHUB.",
        "backToHub": "Voltar ao SALIHUB",
        "howItPlays": "COMO SE JOGA",
        "highScores": "PONTUA\u00c7\u00d5ES",
        "bestLevel": "MELHOR \u00b7 N{{level}}",
        "noRunsYet": "Ainda n\u00e3o h\u00e1 partidas \u2014 seu primeiro lance assume a tabela.",
        "forgivenessFor": "Toler\u00e2ncia para {{title}}",
        "play": "Jogar",
        "comingSoon": "Em breve",
        "lockedForNow": "Bloqueado por enquanto",
        "unlockedNotShipped": "O hub est\u00e1 pronto; este rabisco ainda est\u00e1 na bancada do designer. Vamos ligar o interruptor numa atualiza\u00e7\u00e3o futura.",
        "lockedUpgradeLine": "Voc\u00ea encontra esse quando passar para {{tier}}.",
        "previewMgc": "Pr\u00e9via da Multi-Game Console",
        "seeTierUnlocks": "Ver o que {{tier}} desbloqueia",
    },
    "saliGame": {
        "space": {"tagline": "Rabisco em gravidade zero", "hero": "Um jogo de sobreviv\u00eancia em gravidade zero por cintur\u00f5es de asteroides, horizontes de eventos e outros perigos."},
        "air": {"tagline": "Jato de assento \u00fanico, nove n\u00edveis", "hero": "Um jogo de sobreviv\u00eancia com acrobacias ousadas, amea\u00e7as a\u00e9reas e falhas t\u00e9cnicas."},
        "land": {"tagline": "F1 de velocidade a l\u00e1pis", "hero": "Um jogo de corrida com pistas traicioeiras e rivais ainda mais traicioeiros."},
        "innards": {"tagline": "Expedi\u00e7\u00e3o em p\u00edlula-c\u00e2mera", "hero": "Um passeio explorador em p\u00edlula-c\u00e2mera pelo corredor biol\u00f3gico, com surpresas aos montes."},
        "high-seas": {"tagline": "Lancha r\u00e1pida em aquarela", "hero": "Um jogo de guerra do surfe virando guerra de \u00e1guas, em que sobreviver j\u00e1 vale a pontua\u00e7\u00e3o."},
        "underwater": {"tagline": "Descida em mini-submarino", "hero": "Um jogo de sobreviv\u00eancia entre predadores oce\u00e2nicos e perigos sucessivos das profundezas."},
        "bonus": {"tagline": "Futuro agente de higiene em a\u00e7\u00e3o", "hero": "BabyBashaGerm, um futuro agente de higiene com fralda e chupeta, combate os germes de casa."},
    },
}

L["de"] = {
    "salihub": {
        "heroEyebrow": "AUSZEIT \u00b7 KRITZELEIEN",
        "heroTitle": "Sieben Spiele, eins pro Buchstabe",
        "heroSubtitle": "Eine Tasche leichter Spielmomente f\u00fcr die L\u00fccken zwischen Abs\u00e4tzen. W\u00e4hlen Sie die Kritzeleien, die Sie ansprechen — bl\u00e4ttern Sie die Kurzbeschreibungen oder lassen Sie das Rad entscheiden.",
        "rulesHeader": "So funktioniert die Auswahl",
        "ruleV1": "bei V.1 Blueprint",
        "ruleAuthor": "bei Author",
        "ruleStudio": "bei Studio",
        "ruleCarpet": "bei Carpet",
        "rulesFootPermanent": "Jede Wahl ist endg\u00fcltig — eine Kritzelei l\u00e4sst sich nach dem Belegen des Platzes nicht tauschen.",
        "rulesFootTwoWays": "Zwei Wege zur Auswahl: Tippen Sie eine Scheibe f\u00fcr die Kurzbeschreibung, oder lassen Sie das Rad f\u00fcr Sie entscheiden.",
        "debriefOpen": "SALIHUB-Debrief \u00f6ffnen",
        "a11ySpin": "Rad drehen, um ein zuf\u00e4lliges Spiel zu w\u00e4hlen",
        "a11ySpinAgain": "Rad erneut drehen",
        "a11yCloseNoPick": "Schlie\u00dfen ohne Auswahl",
        "a11yDismissResult": "Ergebnis schlie\u00dfen",
        "a11yCloseDescriptor": "Beschreibung schlie\u00dfen",
    },
    "salihubGame": {
        "unknownTitle": "Unbekannter Platz",
        "unknownCopy": "Dieser Buchstabe steht noch nicht auf der SALIHUB-Liste.",
        "backToHub": "Zur\u00fcck zu SALIHUB",
        "howItPlays": "SO SPIELT ES SICH",
        "highScores": "BESTENLISTE",
        "bestLevel": "BESTE \u00b7 L{{level}}",
        "noRunsYet": "Noch keine L\u00e4ufe — Ihr erster Start holt sich die Tafel.",
        "forgivenessFor": "Nachsicht f\u00fcr {{title}}",
        "play": "Spielen",
        "comingSoon": "Demn\u00e4chst",
        "lockedForNow": "Vorerst gesperrt",
        "unlockedNotShipped": "Der Hub ist bereit; diese Kritzelei liegt noch auf dem Werkstattpult. Wir legen den Schalter in einem k\u00fcnftigen Update um.",
        "lockedUpgradeLine": "Diese finden Sie, wenn Sie auf {{tier}} umsteigen.",
        "previewMgc": "Multi-Game Console als Vorschau \u00f6ffnen",
        "seeTierUnlocks": "Sehen, was {{tier}} freischaltet",
    },
    "saliGame": {
        "space": {"tagline": "Kritzelei in Schwerelosigkeit", "hero": "Ein \u00dcberlebensspiel in Schwerelosigkeit durch Asteroideng\u00fcrtel, Ereignishorizonte und weitere Gefahren."},
        "air": {"tagline": "Einsitziger Jet, neun Stufen", "hero": "Ein \u00dcberlebensspiel durch k\u00fchne Akrobatik, Bedrohungen aus der Luft und technische Pannen."},
        "land": {"tagline": "Hochgeschwindigkeits-F1 im Stift-Stil", "hero": "Ein Rennspiel mit t\u00fcckischen Strecken und noch t\u00fcckischeren Konkurrenten."},
        "innards": {"tagline": "Pillenkamera-Expedition", "hero": "Eine erkundende Mini-Tour per Pillenkamera durch den Bio-Korridor, mit \u00dcberraschungen in H\u00fclle und F\u00fclle."},
        "high-seas": {"tagline": "Aquarell-Rennboot", "hero": "Ein Spiel, in dem Surfkrieg zum Revierkrieg wird — \u00dcberleben allein ist schon ein hoher Score."},
        "underwater": {"tagline": "Mini-U-Boot-Abstieg", "hero": "Ein \u00dcberlebensspiel unter Meeresj\u00e4gern und den aufeinanderfolgenden Gefahren der Tiefsee."},
        "bonus": {"tagline": "K\u00fcnftiger Hygienebeamter im Einsatz", "hero": "BabyBashaGerm, ein k\u00fcnftiger Hygienebeamter mit Windel und Schnuller, k\u00e4mpft gegen die Keime im Haushalt."},
    },
}

L["ru"] = {
    "salihub": {
        "heroEyebrow": "ПЕРЕДЫШКА \u00b7 ЗАРИСОВКИ",
        "heroTitle": "Семь игр, по одной на букву",
        "heroSubtitle": "Карман лёгких игр для пауз между абзацами. Выберите зарисовки по душе — почитайте описания или доверьте выбор колесу.",
        "rulesHeader": "Как устроен выбор",
        "ruleV1": "на V.1 Blueprint",
        "ruleAuthor": "на Author",
        "ruleStudio": "на Studio",
        "ruleCarpet": "на Carpet",
        "rulesFootPermanent": "Каждый выбор окончателен — поменять зарисовку в занятом слоте нельзя.",
        "rulesFootTwoWays": "Два способа выбрать: нажмите сектор, чтобы прочесть описание, или крутаните колесо и доверьтесь судьбе.",
        "debriefOpen": "Открыть разбор SALIHUB",
        "a11ySpin": "Крутануть колесо, чтобы выбрать случайную игру",
        "a11ySpinAgain": "Крутануть снова",
        "a11yCloseNoPick": "Закрыть без выбора",
        "a11yDismissResult": "Закрыть результат",
        "a11yCloseDescriptor": "Закрыть описание",
    },
    "salihubGame": {
        "unknownTitle": "Неизвестный слот",
        "unknownCopy": "Этой буквы пока нет в составе SALIHUB.",
        "backToHub": "Вернуться в SALIHUB",
        "howItPlays": "КАК ИГРАТЬ",
        "highScores": "РЕКОРДЫ",
        "bestLevel": "ЛУЧШИЙ \u00b7 У{{level}}",
        "noRunsYet": "Пока нет забегов \u2014 ваш первый запуск возьмёт табло.",
        "forgivenessFor": "Снисхождение для {{title}}",
        "play": "Играть",
        "comingSoon": "Скоро",
        "lockedForNow": "Пока закрыто",
        "unlockedNotShipped": "Хаб готов; сам этот рисунок ещё на верстаке дизайнера. Включим переключатель в будущем обновлении.",
        "lockedUpgradeLine": "Этот откроется, когда перейдёте на {{tier}}.",
        "previewMgc": "Предпросмотр Multi-Game Console",
        "seeTierUnlocks": "Посмотреть, что открывает {{tier}}",
    },
    "saliGame": {
        "space": {"tagline": "Зарисовка в невесомости", "hero": "Игра о выживании в невесомости сквозь пояса астероидов, горизонты событий и другие опасности."},
        "air": {"tagline": "Одноместный реактив, девять уровней", "hero": "Игра о выживании через смелые фигуры, воздушные угрозы и технические неполадки."},
        "land": {"tagline": "Карандашная F1 на скорости", "hero": "Гоночная игра с предательскими трассами и ещё более предательскими соперниками."},
        "innards": {"tagline": "Экспедиция таблетки-камеры", "hero": "Исследовательская мини-прогулка таблетки-камеры по биокоридору — с сюрпризами на каждом шагу."},
        "high-seas": {"tagline": "Акварельный скоростной катер", "hero": "Игра, где серф-война превращается в войну за акваторию — одно уже выживание тянет на рекорд."},
        "underwater": {"tagline": "Спуск мини-подлодки", "hero": "Игра о выживании среди морских хищников и последовательных опасностей глубин."},
        "bonus": {"tagline": "Будущий санитарный инспектор за работой", "hero": "BabyBashaGerm, будущий санитарный инспектор с подгузником и соской, сражается с домашними микробами."},
    },
}

L["hi"] = {
    "salihub": {
        "heroEyebrow": "डाउनटाइम \u00b7 ख़ुराफ़ात",
        "heroTitle": "सात खेल, हर अक्षर के लिए एक",
        "heroSubtitle": "अनुच्छेदों के बीच की साँसों के लिए हल्के-फुल्के खेल की जेब। उन डूडलों को चुनें जो आपसे बात करें — सारांश पढ़ें या पहिये को निर्णय लेने दें।",
        "rulesHeader": "चयन कैसे होता है",
        "ruleV1": "V.1 Blueprint पर",
        "ruleAuthor": "Author पर",
        "ruleStudio": "Studio पर",
        "ruleCarpet": "Carpet पर",
        "rulesFootPermanent": "हर चयन स्थायी है \u2014 एक बार स्लॉट भरा तो डूडल बदला नहीं जा सकता।",
        "rulesFootTwoWays": "दो तरीक़े: स्लाइस छूकर सारांश पढ़ें, या पहिया घुमाकर क़िस्मत पर छोड़ दें।",
        "debriefOpen": "SALIHUB डीब्रीफ़ खोलें",
        "a11ySpin": "यादृच्छिक खेल चुनने के लिए पहिया घुमाएँ",
        "a11ySpinAgain": "फिर से पहिया घुमाएँ",
        "a11yCloseNoPick": "बिना चुने बंद करें",
        "a11yDismissResult": "परिणाम बंद करें",
        "a11yCloseDescriptor": "विवरण बंद करें",
    },
    "salihubGame": {
        "unknownTitle": "अज्ञात स्लॉट",
        "unknownCopy": "यह अक्षर अभी SALIHUB की सूची में नहीं है।",
        "backToHub": "SALIHUB पर लौटें",
        "howItPlays": "कैसे खेला जाता है",
        "highScores": "उच्च स्कोर",
        "bestLevel": "सर्वोत्तम \u00b7 L{{level}}",
        "noRunsYet": "अभी कोई रन नहीं — आपकी पहली उड़ान बोर्ड पर दावा कर लेगी।",
        "forgivenessFor": "{{title}} के लिए नरमी",
        "play": "खेलें",
        "comingSoon": "जल्द आ रहा",
        "lockedForNow": "फ़िलहाल लॉक",
        "unlockedNotShipped": "हब तैयार है; यह डूडल डिज़ाइनर की वर्कबेंच पर है। आगे के अपडेट में हम स्विच ऑन कर देंगे।",
        "lockedUpgradeLine": "यह आपको {{tier}} पर अपग्रेड करने पर मिलेगा।",
        "previewMgc": "Multi-Game Console का पूर्वावलोकन",
        "seeTierUnlocks": "देखें कि {{tier}} क्या खोलता है",
    },
    "saliGame": {
        "space": {"tagline": "शून्य-गुरुत्व डूडल", "hero": "क्षुद्रग्रह पट्टियों, घटना क्षितिजों और अन्य ख़तरों के बीच शून्य-गुरुत्व में जीवित रहने का खेल।"},
        "air": {"tagline": "एकल-सीट जेट, नौ स्तर", "hero": "साहसी कलाबाज़ी, हवाई ख़तरों और तकनीकी ख़राबियों के बीच जीवित रहने का खेल।"},
        "land": {"tagline": "पेन-स्केच लैंडस्पीड F1", "hero": "धोखेबाज़ ट्रैकों और उनसे भी बड़े धोखेबाज़ प्रतिद्वंद्वियों वाला रेसिंग खेल।"},
        "innards": {"tagline": "पिल-कैमरा अभियान", "hero": "जैविक गलियारे में पिल-कैमरे की नन्ही अन्वेषण यात्रा — हर मोड़ पर आश्चर्य।"},
        "high-seas": {"tagline": "वाटरकलर स्पीडबोट", "hero": "सर्फ़-युद्ध जो क्षेत्र-युद्ध बन जाए — जहाँ जीवित बचना ही उच्च स्कोर है।"},
        "underwater": {"tagline": "मिनी-सब की गहराई में डुबकी", "hero": "समुद्री शिकारियों और गहरे पानी के लगातार ख़तरों के बीच जीवित रहने का खेल।"},
        "bonus": {"tagline": "भावी स्वच्छता अधिकारी काम पर", "hero": "BabyBashaGerm, एक भावी स्वच्छता अधिकारी, डायपर और पैसिफ़ायर के साथ घर के कीटाणुओं से भिड़ता है।"},
    },
}

L["zh"] = {
    "salihub": {
        "heroEyebrow": "休憩 \u00b7 涂鸦",
        "heroTitle": "七款游戏,每个字母一款",
        "heroSubtitle": "为段落之间的间隙准备的小口袋低负担游戏。挑选触动你的涂鸦 —— 浏览简介,或让转盘决定。",
        "rulesHeader": "挑选规则",
        "ruleV1": "V.1 Blueprint 档",
        "ruleAuthor": "Author 档",
        "ruleStudio": "Studio 档",
        "ruleCarpet": "Carpet 档",
        "rulesFootPermanent": "每次挑选都是永久的 —— 位置一旦填上,涂鸦就无法更换。",
        "rulesFootTwoWays": "两种挑法:点一片扇区读取简介,或旋转转盘让命运替你决定。",
        "debriefOpen": "打开 SALIHUB 复盘",
        "a11ySpin": "旋转转盘以随机挑选一款游戏",
        "a11ySpinAgain": "再转一次",
        "a11yCloseNoPick": "不挑选并关闭",
        "a11yDismissResult": "关闭结果",
        "a11yCloseDescriptor": "关闭简介",
    },
    "salihubGame": {
        "unknownTitle": "未知位置",
        "unknownCopy": "这个字母还不在 SALIHUB 名单里。",
        "backToHub": "返回 SALIHUB",
        "howItPlays": "玩法",
        "highScores": "最高分",
        "bestLevel": "最佳 \u00b7 L{{level}}",
        "noRunsYet": "还没有记录 —— 你的第一次挑战将占据榜单。",
        "forgivenessFor": "{{title}} 的宽容度",
        "play": "开始",
        "comingSoon": "即将推出",
        "lockedForNow": "暂时锁定",
        "unlockedNotShipped": "枢纽已就绪;这款涂鸦本体还在设计师的工作台上。我们将在后续更新中打开开关。",
        "lockedUpgradeLine": "升级到 {{tier}} 后就能找到这款。",
        "previewMgc": "预览 Multi-Game Console",
        "seeTierUnlocks": "看看 {{tier}} 解锁哪些内容",
    },
    "saliGame": {
        "space": {"tagline": "零重力涂鸦", "hero": "在小行星带、事件视界与其他险境中零重力求生的游戏。"},
        "air": {"tagline": "单座喷气,九关", "hero": "在大胆的特技、空中威胁和机械故障中求生的游戏。"},
        "land": {"tagline": "钢笔速写极速 F1", "hero": "赛道凶险、对手更凶险的赛车游戏。"},
        "innards": {"tagline": "胶囊相机探险", "hero": "一次沿生物走廊的胶囊相机微型探访,惊喜不断。"},
        "high-seas": {"tagline": "水彩风快艇", "hero": "一场把冲浪战变成地盘战的游戏 —— 能活下来本身就是高分。"},
        "underwater": {"tagline": "迷你潜艇下潜", "hero": "在海洋掠食者与接踵而至的深海危险中求生的游戏。"},
        "bonus": {"tagline": "未来的卫生专员在值勤", "hero": "BabyBashaGerm,一位带着尿布与奶嘴的未来卫生专员,与家居细菌作战。"},
    },
}


def deep_merge(dst: dict, src: dict) -> None:
    for key, value in src.items():
        if isinstance(value, dict) and isinstance(dst.get(key), dict):
            deep_merge(dst[key], value)
        else:
            dst[key] = value


def apply(code: str, patch: dict) -> None:
    path = ROOT / f"{code}.json"
    data = json.load(open(path, encoding="utf-8"))
    deep_merge(data, patch)
    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"  {code}.json  ✓")


def main() -> None:
    apply("en", EN)
    for code, patch in L.items():
        apply(code, patch)


if __name__ == "__main__":
    main()
