#!/usr/bin/env python3
"""Apply the About-page re-translation and the German start.start tweak.

Idempotent: every write is keyed, so running this script twice produces
the same JSON. Run from anywhere:
    python3 /app/scripts/retranslate_about.py
"""
import json
from pathlib import Path

ROOT = Path("/app/frontend/src/i18n/locales")

# Native "profile" phrasing etc. come from the picker; here we only
# translate the About-page body and fix German start.start -> Starten.
TRANSLATIONS = {
    "fr": {
        "paragraph1": "Les gens voyagent, nous à __GCA__ compris, parfois près et parfois loin, et à cause de la vie et des affaires modernes, nous avons souvent besoin de rester actifs et de continuer à travailler. Parfois nous comptions nous détendre loin du travail et quelque chose est arrivé, et d’autres fois nous comptions pleinement travailler mais avons laissé nos outils derrière nous. Même sans voyager, une connexion Internet aléatoire, des problèmes de Cloud pour ceux qui travaillent via le Cloud, et un travail imprévu nous amènent tous à la même conclusion : il faut une application disponible ou installée.",
        "paragraph2": "Au fil des années, les fonctions de traitement de texte sont passées de préinstallées à la vente de disques séparés pour auto-installation, jusqu’à la disparition des lecteurs eux-mêmes et à la migration continue vers le Cloud propriétaire. En observant cela, nous nous sommes lassés des options disponibles pour celles et ceux qui se méfient de l’enfermement — des variantes de traitement de texte lourdes en publicité et en filigranes, légères en fonctionnalités, pressées de vous pousser au paywall. Alors nous avons bâti notre propre application de traitement de texte et sa suite d’outils associés. Plus récemment, nous voyons des Clouds tomber, se faire pirater et dysfonctionner, ce qui justifie nos inquiétudes et nos doutes de la première heure.",
        "paragraph3": "__BRAND__ tel que nous l’avons bâti est votre application de traitement de texte locale d’abord / mobile d’abord et sans distraction, et bien plus encore. Elle vit entièrement hors ligne et réside sur votre appareil, sans aucune mensualité à un hébergeur fantôme. À travers les 4 paliers ou versions disponibles, nous intégrons des piles sans cesse enrichies de polices open source, de papiers à monogramme, de couvertures personnalisées dans 7 catégories (rapports, livres, journaux, bulletins, pitch-decks, propositions, rapports et thèses), ainsi que plus d’une douzaine de modèles sur mesure, dans les 4 catégories ci-dessous.  Certains sont courts, d’autres longs, mais tous reposent sur une recherche sérieuse — avec citation des publications existantes —, sont bien composés et utiles dans la vie réelle, en accord avec notre conviction : offrir un logiciel __AT__ votre service.",
        "paragraph4": "Sans astuces ni surprises, nous vous disons dès le départ quels modèles vous obtenez pour chaque Version. Vous pourriez même vous surprendre à remiser l’ordinateur de bureau, en constatant que __BRAND__ sur votre tablette ou smartphone fait mieux, et avec bien moins de stress. Mais écrire est une tâche exigeante qui peut vous épuiser, alors pour garder le plaisir intact, nous avons ajouté un carrousel de 7 jeux appelé «\u00a0__SALIHUB__\u00a0», pour Space, Air, Land, Innards, High Seas, Underwater et Baby-Bash-a-Germ. Jouez librement au fil des rebondissements et des surprises à foison — les titres parlent d’eux-mêmes.",
        "paragraph5": "__BRAND__ a été bâti par des travailleurs sérieux pour celles et ceux qui veulent accomplir un travail sérieux, partout ou en tout lieu, sans contrainte, à chaque fois. Alors choisissez la version qui vous convient : tous les outils d’écriture essentiels s’ouvrent — sans filigrane, sans plafond de mots, et sans la moindre publicité tierce agaçante.",
        "categories": {
            "agility": "Agilité et plans",
            "business": "Affaires et bureau",
            "career": "Carrière et ressources humaines",
            "data": "Données et formulaires",
        },
        "templates": {
            "meetingAgenda": "Ordre du jour de réunion",
            "taskPlanner": "Planificateur de tâches quotidien et hebdomadaire",
            "mealPlanner": "Planificateur de repas quotidien et hebdomadaire",
            "crisis": "Liste de contrôle de gestion de crise en entreprise",
            "memo": "Note de service",
            "minutes": "Procès-verbal de réunion",
            "competitive": "Analyse concurrentielle et étude de marché",
            "businessCase": "Analyse de rentabilité avec résumé exécutif",
            "boardRes": "Résolution du conseil d’administration",
            "resume": "CV",
            "coverLetter": "Lettre de motivation",
            "interview": "Questions d’entretien comportemental",
            "onboarding": "Liste de contrôle d’intégration d’un employé",
            "grant": "Demande de subvention ou de financement",
            "risk": "Registre des risques de projet",
            "conduct": "Code de conduite de communauté en ligne",
            "pops": "Liste de contrôle d’organisation, d’approvisionnement et de séquencement de projet",
        },
        "versions": {
            "v1": "anglais uniquement",
            "v2": "ajoute\u00a0: français, portugais, espagnol",
            "v3": "ajoute\u00a0: russe et hindi",
            "v4": "ajoute\u00a0: allemand et mandarin",
        },
        "versionRowFmt": "Version {{num}}",
    },
    "es": {
        "paragraph1": "La gente viaja, incluidos quienes estamos en __GCA__, a veces cerca y a veces lejos, y, gracias a la vida y los negocios modernos, a menudo necesitamos mantenernos activos y seguir trabajando. A veces de verdad planeábamos descansar lejos del trabajo y surgió algo, y otras veces teníamos toda la intención de trabajar pero dejamos las herramientas atrás. Incluso sin viajar, una conexión a Internet poco fiable, los problemas de la nube para quienes trabajan a través de ella y los imprevistos laborales llevan a la misma conclusión: se necesita una aplicación disponible o instalada.",
        "paragraph2": "Con los años, las funciones de procesamiento de textos pasaron de venir preinstaladas, a tener que comprar los discos por separado para instalarlas por cuenta propia, hasta que las propias unidades de disco desaparecieron y la gente migró sostenidamente a la nube propietaria. Mientras observábamos, nos cansamos de las opciones disponibles para quienes recelan del encierro: variantes del mercado cargadas de publicidad y marcas de agua, ligeras en funcionalidad y apuradas por empujarte al muro de pago. Así que creamos nuestra propia aplicación de procesamiento de textos y una suite de herramientas relacionadas. Más recientemente vemos nubes caerse, ser hackeadas y fallar, lo que justifica nuestras primeras preocupaciones y dudas.",
        "paragraph3": "__BRAND__ tal como la construimos es tu aplicación de procesamiento de textos local primero / móvil primero y sin distracciones, con mucho más. Vive totalmente sin conexión y reside en tu dispositivo, sin pagos mensuales a ningún proveedor fantasma. A lo largo de los 4 niveles o versiones disponibles, incluimos pilas crecientes de fuentes de código abierto, papeles con monograma, portadas personalizadas en 7 categorías (informes, libros, diarios, boletines, pitch-decks, propuestas, informes y tesis) y más de una docena de plantillas a medida, en las 4 categorías de abajo.  Algunas son cortas, otras largas, pero todas están respaldadas por investigación sólida —incluyendo fuentes citadas de publicaciones existentes—, bien armadas y útiles en la vida real, honrando nuestra creencia de ofrecer software __AT__ tu servicio.",
        "paragraph4": "Sin trucos ni sorpresas, te decimos de entrada qué plantillas obtienes en cada Versión. De hecho, podrías terminar guardando la computadora de escritorio al descubrir que __BRAND__ en tu tableta o teléfono lo hace mejor, y con mucho menos estrés. Pero escribir es una tarea exigente que puede agotarte, así que para mantenerlo divertido añadimos un carrusel de 7 juegos llamado «__SALIHUB__», siglas de Space, Air, Land, Innards, High Seas, Underwater y Baby-Bash-a-Germ. Juega libremente entre giros y sorpresas a raudales; los títulos hablan por sí solos.",
        "paragraph5": "__BRAND__ fue construido por trabajadores serios para quienes quieren hacer un trabajo serio, en cualquier lugar o en todas partes, sin ataduras, siempre. Así que elige la versión que te encaje: todas las herramientas de escritura esenciales se abren —sin marcas de agua, sin límites de palabras y sin molestos anuncios de terceros.",
        "categories": {
            "agility": "Agilidad y planes",
            "business": "Negocios y oficina",
            "career": "Carrera y recursos humanos",
            "data": "Datos y formularios",
        },
        "templates": {
            "meetingAgenda": "Agenda de reunión",
            "taskPlanner": "Planificador de tareas diario y semanal",
            "mealPlanner": "Planificador de comidas diario y semanal",
            "crisis": "Lista de verificación de gestión de crisis corporativa",
            "memo": "Memorándum",
            "minutes": "Acta de reunión",
            "competitive": "Análisis competitivo e investigación de mercado",
            "businessCase": "Caso de negocio con resumen ejecutivo",
            "boardRes": "Resolución del consejo",
            "resume": "Currículum",
            "coverLetter": "Carta de presentación",
            "interview": "Preguntas de entrevista conductual",
            "onboarding": "Lista de verificación de incorporación de empleados",
            "grant": "Solicitud de subvención o financiamiento",
            "risk": "Registro de riesgos del proyecto",
            "conduct": "Código de conducta de comunidad en línea",
            "pops": "Lista de verificación de organización, aprovisionamiento y secuenciación de proyecto",
        },
        "versions": {
            "v1": "solo inglés",
            "v2": "añade: francés, portugués, español",
            "v3": "añade: ruso e hindi",
            "v4": "añade: alemán y mandarín",
        },
        "versionRowFmt": "Versión {{num}}",
    },
    "pt": {
        "paragraph1": "As pessoas viajam, inclusive nós da __GCA__, às vezes perto e às vezes longe, e, graças à vida e aos negócios modernos, muitas vezes precisamos continuar ativos e trabalhar. Às vezes planejamos mesmo relaxar longe do trabalho e algo aconteceu; outras vezes tínhamos toda a intenção de trabalhar, mas deixamos as ferramentas para trás. Mesmo sem viagem, uma conexão de Internet instável, problemas de Nuvem para quem trabalha pela Nuvem e um trabalho inesperado levam à mesma conclusão: você precisa de um aplicativo disponível ou instalado.",
        "paragraph2": "Ao longo dos anos, as funções de processamento de texto passaram de pré-instaladas, por ter de comprar os discos separadamente para instalação própria, até os próprios drives desaparecerem e as pessoas migrarem continuamente para a Nuvem proprietária. Enquanto observávamos, nos cansamos das opções disponíveis para quem desconfia de aprisionamento — variantes de mercado pesadas em publicidade e marcas d’água, leves em funcionalidade e apressadas em empurrar você para o paywall. Então construímos nosso próprio Aplicativo de processamento de texto e um conjunto de ferramentas relacionadas. Mais recentemente, vemos Nuvens caindo, sendo invadidas e apresentando falhas, o que justifica nossas primeiras preocupações e dúvidas.",
        "paragraph3": "__BRAND__ como o construímos é seu Aplicativo de processamento de texto local primeiro / móvel primeiro e sem distrações, com muito mais. Ele vive totalmente offline e reside no seu dispositivo, sem necessidade de mensalidades a nenhum provedor fantasma. Pelos 4 níveis ou versões disponíveis, incluímos pilhas sempre crescentes de fontes de código aberto, papéis com monograma, capas personalizadas em 7 categorias (relatórios, livros, diários, boletins, pitch-decks, propostas, relatórios e teses) e mais de uma dúzia de modelos sob medida, nas 4 categorias abaixo.  Alguns são curtos, outros longos, mas todos são respaldados por pesquisa sólida — incluindo fontes com reconhecimento de publicações existentes —, bem montados e úteis no mundo real, honrando nossa crença de oferecer software __AT__ seu serviço.",
        "paragraph4": "Sem truques nem surpresas, dizemos de antemão quais modelos você recebe em cada Versão. Você pode até acabar aposentando o computador de mesa, ao descobrir que __BRAND__ no seu tablet ou smartphone faz melhor, e com muito menos estresse. Mas escrever é uma tarefa exigente que pode te esgotar, então, para manter a diversão, incluímos um carrossel de 7 jogos chamado «__SALIHUB__», sigla para Space, Air, Land, Innards, High Seas, Underwater e Baby-Bash-a-Germ. Jogue à vontade entre reviravoltas e surpresas aos montes — os títulos falam por si.",
        "paragraph5": "__BRAND__ foi construído por trabalhadores sérios para quem quer fazer um trabalho sério, em qualquer lugar ou em todos os lugares, sem amarras, sempre. Então escolha a versão que combina: todas as ferramentas essenciais de escrita se abrem — sem marcas d’água, sem limite de palavras e sem anúncios de terceiros irritantes.",
        "categories": {
            "agility": "Agilidade e planos",
            "business": "Negócios e escritório",
            "career": "Carreira e recursos humanos",
            "data": "Dados e formulários",
        },
        "templates": {
            "meetingAgenda": "Pauta de reunião",
            "taskPlanner": "Planejador de tarefas diário e semanal",
            "mealPlanner": "Planejador de refeições diário e semanal",
            "crisis": "Lista de verificação de gestão de crise corporativa",
            "memo": "Memorando",
            "minutes": "Ata de reunião",
            "competitive": "Análise competitiva e pesquisa de mercado",
            "businessCase": "Caso de negócio com resumo executivo",
            "boardRes": "Resolução do conselho",
            "resume": "Currículo",
            "coverLetter": "Carta de apresentação",
            "interview": "Perguntas de entrevista comportamental",
            "onboarding": "Lista de verificação de integração de funcionário",
            "grant": "Solicitação de subsídio ou financiamento",
            "risk": "Registro de riscos do projeto",
            "conduct": "Código de conduta de comunidade online",
            "pops": "Lista de verificação de organização, provisionamento e sequenciamento de projeto",
        },
        "versions": {
            "v1": "apenas inglês",
            "v2": "adiciona: francês, português, espanhol",
            "v3": "adiciona: russo e hindi",
            "v4": "adiciona: alemão e mandarim",
        },
        "versionRowFmt": "Versão {{num}}",
    },
    "de": {
        "paragraph1": "Menschen reisen, auch wir bei __GCA__, mal in der Nähe, mal weit weg, und durch das moderne Leben und Geschäft müssen wir oft aktiv bleiben und weiterarbeiten. Manchmal wollten wir wirklich fern der Arbeit entspannen, und etwas kam dazwischen; andere Male hatten wir voll die Absicht zu arbeiten, haben aber die Werkzeuge zurückgelassen. Auch ohne Reise führen eine wacklige Internetverbindung, Cloud-Probleme für alle, die über die Cloud arbeiten, und unerwartete Aufgaben alle zum selben Schluss: Sie brauchen eine App, die verfügbar oder installiert ist.",
        "paragraph2": "Über die Jahre wanderten Textverarbeitungs-Funktionen von vorinstalliert über separat zu kaufende Disketten zur Selbstinstallation, bis die Laufwerke selbst verschwanden und die Leute stetig in die proprietäre Cloud wechselten. Als wir das beobachteten, wurden wir die verfügbaren Optionen für alle leid, die sich vor Lock-in hüten — Marktvarianten der Textverarbeitung, schwer in Werbung und Wasserzeichen, leicht in Funktionalität und hastig darauf aus, dich durch die Paywall zu treiben. Also haben wir unsere eigene Textverarbeitungs-App und eine Suite verwandter Werkzeuge gebaut. In jüngerer Zeit sehen wir Clouds ausfallen, gehackt werden und streiken, was unsere frühen Bedenken und Zweifel bestätigt.",
        "paragraph3": "__BRAND__ ist, wie wir es gebaut haben, Ihre lokal-zuerst / mobil-zuerst und ablenkungsfreie Textverarbeitungs-App mit viel mehr. Sie lebt vollständig offline und wohnt auf Ihrem Gerät, ohne monatliche Zahlungen an einen Geisterhost. Über die 4 verfügbaren Stufen oder Versionen packen wir stetig wachsende Stapel an Open-Source-Schriften, Papieren mit Monogramm, maßgeschneiderte Titelseiten in 7 Kategorien (Berichte, Bücher, Journale, Newsletter, Pitch-Decks, Angebote, Berichte und Thesen) sowie über ein Dutzend maßgeschneiderter Vorlagen hinein, in den 4 Kategorien unten.  Manche sind kurz, manche lang, doch alle stützen sich auf solide Recherche — mit Quellen und Anerkennung bestehender Publikationen —, sind sauber zusammengestellt und in der Praxis nützlich, im Einklang mit unserer Überzeugung, Software __AT__ Ihrem Dienst anzubieten.",
        "paragraph4": "Ohne Tricks oder Überraschungen sagen wir Ihnen von vornherein, welche Vorlagen Sie in jeder Version erhalten. Sie könnten sich sogar dabei ertappen, den Desktop wegzupacken, wenn Sie feststellen, dass __BRAND__ auf Ihrem Tablet oder Smartphone es besser und mit weit weniger Stress erledigt. Doch Schreiben ist eine fordernde Aufgabe, die zehren kann — damit es Spaß bleibt, haben wir ein 7-Optionen-Spielekarussell namens „__SALIHUB__“ eingebaut, kurz für Space, Air, Land, Innards, High Seas, Underwater und Baby-Bash-a-Germ. Spielen Sie frei durch Wendungen und Überraschungen in Hülle und Fülle — die Titel sprechen für sich.",
        "paragraph5": "__BRAND__ wurde von ernsthaften Menschen für alle gebaut, die ernsthafte Arbeit leisten wollen, überall oder allerorts, ungebunden, jedes Mal. Also wählen Sie eine passende Version: Alle zentralen Schreibwerkzeuge öffnen sich — ohne Wasserzeichen, ohne Wortlimit und ohne nervige Werbung Dritter.",
        "categories": {
            "agility": "Agilität und Pläne",
            "business": "Geschäft und Büro",
            "career": "Karriere und Personalwesen",
            "data": "Daten und Formulare",
        },
        "templates": {
            "meetingAgenda": "Besprechungstagesordnung",
            "taskPlanner": "Tages- und Wochenaufgabenplaner",
            "mealPlanner": "Tages- und Wochenmahlplan",
            "crisis": "Checkliste zum unternehmerischen Krisenmanagement",
            "memo": "Memorandum",
            "minutes": "Sitzungsprotokoll",
            "competitive": "Wettbewerbs- und Marktanalyse",
            "businessCase": "Businesscase mit Managementzusammenfassung",
            "boardRes": "Vorstandsbeschluss",
            "resume": "Lebenslauf",
            "coverLetter": "Anschreiben",
            "interview": "Verhaltensbasierte Interviewfragen",
            "onboarding": "Checkliste zum Mitarbeiter-Onboarding",
            "grant": "Antrag auf Förder- oder Projektmittel",
            "risk": "Projektrisikoregister",
            "conduct": "Verhaltenskodex für Online-Community",
            "pops": "Checkliste zu Projekt­organisation, ‑bereitstellung und ‑sequenzierung",
        },
        "versions": {
            "v1": "nur Englisch",
            "v2": "plus: Französisch, Portugiesisch, Spanisch",
            "v3": "plus: Russisch und Hindi",
            "v4": "plus: Deutsch und Mandarin",
        },
        "versionRowFmt": "Version {{num}}",
    },
    "ru": {
        "paragraph1": "Люди путешествуют — и мы в __GCA__ тоже, иногда рядом, иногда далеко, и из-за современной жизни и дел нам часто нужно оставаться деятельными и продолжать работать. Иногда мы и правда собирались отдохнуть вдали от работы, но что-то произошло; в другой раз мы были настроены работать, но оставили инструменты дома. Даже без поездки ненадёжный интернет, перебои в облаке у тех, кто работает через облако, и неожиданная работа приводят к одному выводу: нужно, чтобы приложение было доступно или установлено.",
        "paragraph2": "Со временем функции текстовой обработки прошли путь от предустановленных к покупке дисков для самостоятельной установки, а затем сами дисководы исчезли, и люди стали неуклонно переходить в проприетарное облако. Наблюдая это, мы устали от доступных вариантов для тех, кто избегает зависимости от вендоров: вариантов текстовых редакторов, перегруженных рекламой и водяными знаками, со скудным функционалом и поспешным продвижением к платному барьеру. Поэтому мы создали собственное приложение для текстовой обработки и набор связанных инструментов. В последнее время мы видим, как облака падают, взламываются и глючат, что оправдывает наши ранние опасения и сомнения.",
        "paragraph3": "__BRAND__ в том виде, как мы его сделали, — это ваше приложение для текстовой обработки «локально в первую очередь / мобильно в первую очередь» и без отвлечений, и гораздо большее. Оно живёт полностью офлайн и находится на вашем устройстве, без ежемесячных платежей какому-либо «призрачному» хостеру. В 4 доступных уровнях или версиях мы собрали постоянно растущие наборы открытых шрифтов, бумаги с монограммой, нестандартные обложки в 7 категориях (отчёты, книги, журналы, бюллетени, питч-деки, предложения, отчёты и диссертации) и более дюжины настраиваемых шаблонов — в 4 категориях ниже.  Какие-то короткие, какие-то длинные, но все подкреплены серьёзными исследованиями — со ссылками на существующие публикации, аккуратно собраны и полезны в реальной работе, в согласии с нашим убеждением: предоставлять программу __AT__ вашим услугам.",
        "paragraph4": "Без трюков и сюрпризов мы заранее говорим, какие шаблоны вы получаете в каждой Версии. Возможно, вы даже уберёте настольный компьютер в шкаф, увидев, что __BRAND__ на планшете или смартфоне справляется лучше — и с куда меньшим стрессом. Но письмо — дело поглощающее и способное изматывать; чтобы оставалось весело, мы встроили карусель из 7 игр под названием «__SALIHUB__» — что расшифровывается как Space, Air, Land, Innards, High Seas, Underwater и Baby-Bash-a-Germ. Играйте свободно сквозь повороты и неожиданности — названия говорят сами за себя.",
        "paragraph5": "__BRAND__ создан серьёзными людьми для тех, кто хочет делать серьёзную работу — где угодно и повсюду, без ограничений, каждый раз. Так что выберите подходящую версию: все основные инструменты письма открываются — без водяных знаков, без лимита слов и без надоедливой сторонней рекламы.",
        "categories": {
            "agility": "Гибкость и планы",
            "business": "Бизнес и офис",
            "career": "Карьера и кадры",
            "data": "Данные и формы",
        },
        "templates": {
            "meetingAgenda": "Повестка совещания",
            "taskPlanner": "Планировщик задач на день и неделю",
            "mealPlanner": "Планировщик питания на день и неделю",
            "crisis": "Чек-лист корпоративного антикризисного управления",
            "memo": "Служебная записка",
            "minutes": "Протокол совещания",
            "competitive": "Конкурентный анализ и исследование рынка",
            "businessCase": "Бизнес-кейс с управленческим резюме",
            "boardRes": "Решение совета",
            "resume": "Резюме",
            "coverLetter": "Сопроводительное письмо",
            "interview": "Вопросы поведенческого интервью",
            "onboarding": "Чек-лист адаптации сотрудника",
            "grant": "Заявка на грант или финансирование",
            "risk": "Реестр рисков проекта",
            "conduct": "Кодекс поведения онлайн-сообщества",
            "pops": "Чек-лист по организации, обеспечению и очерёдности проекта",
        },
        "versions": {
            "v1": "только английский",
            "v2": "добавляет: французский, португальский, испанский",
            "v3": "добавляет: русский и хинди",
            "v4": "добавляет: немецкий и китайский",
        },
        "versionRowFmt": "Версия {{num}}",
    },
    "hi": {
        "paragraph1": "लोग यात्रा करते हैं, और __GCA__ में हम भी, कभी नज़दीक और कभी दूर, और आधुनिक जीवन व कारोबार के कारण हमें अक्सर व्यस्त रहना और काम करते रहना पड़ता है। कभी हमने वाक़ई काम से दूर आराम की योजना बनाई थी और कुछ आ पड़ा, तो कभी हमने पूरी तरह काम करने की सोची पर औज़ार साथ नहीं रखे। बिना यात्रा के भी, डगमगाती इंटरनेट सेवा, क्लाउड से काम करने वालों के लिए क्लाउड की समस्याएँ और अप्रत्याशित काम सब एक ही निष्कर्ष पर पहुँचाते हैं: आपको कोई ऐप उपलब्ध या इंस्टॉल किया हुआ चाहिए।",
        "paragraph2": "सालों में, वर्ड प्रोसेसिंग की सुविधाएँ पहले से इंस्टॉल आने से, अलग डिस्क ख़रीदकर ख़ुद इंस्टॉल करने तक पहुँचीं, और फिर डिस्क ड्राइव ही ग़ायब हो गईं और लोग लगातार प्रोप्राइटरी क्लाउड की ओर बढ़ते गए। यह देखते हुए हम उन उपलब्ध विकल्पों से थक गए जो वेंडर-लॉक से सावधान लोगों के लिए बने थे — विज्ञापनों व वाटरमार्क से भरे, सुविधाओं में कमज़ोर, और पेवॉल तक जल्दी से धकेलने वाले बाज़ार-संस्करण। इसलिए हमने अपना वर्ड प्रोसेसिंग ऐप और उसके संबंधित औज़ारों का सूट ख़ुद बनाया। हाल ही में हम क्लाउड्स को बंद होते, हैक होते और ग़लतियाँ करते देखते हैं, जो हमारी शुरू की चिंताओं व संदेहों को सही ठहराता है।",
        "paragraph3": "__BRAND__ जैसा हमने बनाया है, वह आपका लोकल-फ़र्स्ट / मोबाइल-फ़र्स्ट और बिना ध्यान-भटकाव वाला वर्ड प्रोसेसिंग ऐप है, और बहुत कुछ और भी। यह पूरी तरह ऑफ़लाइन रहता है और आपके डिवाइस पर ही रहता है, किसी भी ग़ायब होने वाले होस्ट को मासिक भुगतान किए बिना। 4 उपलब्ध स्तरों या संस्करणों में हम लगातार बढ़ते ओपन-सोर्स फ़ॉन्ट, मोनोग्राम वाले काग़ज़-शैलियाँ, 7 श्रेणियों (रिपोर्ट, किताबें, जर्नल, न्यूज़लेटर, पिच-डेक, प्रस्ताव, रिपोर्ट और शोध-ग्रंथ) में अनुकूलित कवर-पेज, और एक दर्जन से अधिक कस्टम टेम्पलेट पैक करते हैं — नीचे दी गई 4 श्रेणियों में।  कुछ छोटे, कुछ लंबे, लेकिन सभी ठोस शोध पर आधारित हैं — मौजूदा प्रकाशनों से स्रोत व श्रेय सहित —, अच्छी तरह से संयोजित और वास्तविक दुनिया में उपयोगी, हमारी इस मान्यता के अनुरूप कि सॉफ़्टवेयर आपकी सेवा __AT__ है।",
        "paragraph4": "बिना किसी चाल या आश्चर्य के, हम आपको पहले ही बता देते हैं कि हर संस्करण में कौन-से टेम्पलेट मिलते हैं। हो सकता है आप डेस्कटॉप को बक्से में बंद करते हुए पाएँ, क्योंकि आप देखेंगे कि __BRAND__ आपके टैबलेट या स्मार्टफ़ोन पर बेहतर और कहीं कम तनाव के साथ काम करता है। लेकिन लिखना बहुत थकाऊ काम हो सकता है; इसे मज़ेदार रखने के लिए हमने «__SALIHUB__» नाम का 7-विकल्पों वाला गेम्स कैरोसेल जोड़ा, जिसका अर्थ है Space, Air, Land, Innards, High Seas, Underwater और Baby-Bash-a-Germ। मोड़ों और भरपूर आश्चर्यों के बीच स्वतंत्र रूप से खेलें — शीर्षक ख़ुद सब कुछ कह देते हैं।",
        "paragraph5": "__BRAND__ उन गंभीर कामगारों के लिए गंभीर कामगारों द्वारा बनाया गया है जो हर जगह या हर कहीं, बेरोकटोक, हर बार गंभीर काम करना चाहते हैं। तो आप पर फ़िट बैठने वाला संस्करण चुनें — सभी मुख्य लेखन उपकरण खुल जाते हैं: बिना वाटरमार्क, बिना शब्द-सीमा और बिना परेशान करने वाले तीसरे-पक्ष के विज्ञापन।",
        "categories": {
            "agility": "चुस्ती व योजनाएँ",
            "business": "व्यवसाय व कार्यालय",
            "career": "करियर व मानव-संसाधन",
            "data": "डेटा व प्रपत्र",
        },
        "templates": {
            "meetingAgenda": "मीटिंग एजेंडा",
            "taskPlanner": "दैनिक व साप्ताहिक कार्य योजना",
            "mealPlanner": "दैनिक व साप्ताहिक भोजन योजना",
            "crisis": "कॉर्पोरेट संकट-प्रबंधन चेकलिस्ट",
            "memo": "कार्यालय-ज्ञापन",
            "minutes": "मीटिंग का कार्यवृत्त",
            "competitive": "प्रतिस्पर्धात्मक विश्लेषण व बाज़ार अनुसंधान",
            "businessCase": "कार्यकारी सारांश सहित व्यावसायिक-तर्क दस्तावेज़",
            "boardRes": "बोर्ड-प्रस्ताव",
            "resume": "रिज़्यूमे",
            "coverLetter": "कवर-लेटर",
            "interview": "व्यवहार-आधारित साक्षात्कार प्रश्न",
            "onboarding": "कर्मचारी ऑनबोर्डिंग चेकलिस्ट",
            "grant": "अनुदान या वित्तपोषण-आवेदन",
            "risk": "परियोजना जोखिम-रजिस्टर",
            "conduct": "ऑनलाइन समुदाय आचार-संहिता",
            "pops": "परियोजना संगठन, प्रावधान व क्रम-निर्धारण चेकलिस्ट",
        },
        "versions": {
            "v1": "केवल अंग्रेज़ी",
            "v2": "जोड़े: फ़्रेंच, पुर्तगाली, स्पैनिश",
            "v3": "जोड़े: रूसी और हिन्दी",
            "v4": "जोड़े: जर्मन और मैंडरिन",
        },
        "versionRowFmt": "संस्करण {{num}}",
    },
    "zh": {
        "paragraph1": "人们会出行,包括我们 __GCA__ 的同事,有时在附近,有时远行;由于现代生活和业务的节奏,我们常常需要保持忙碌、继续工作。有时我们本想远离工作放松一下,却遇到事情;有时则全心打算工作,却把工具落在家里。即便不出行,摇摇欲坠的网络、通过云工作者遇到的云故障,以及突发任务,也都导向同一个结论:你需要一款随时可用或已安装的应用。",
        "paragraph2": "多年来,文字处理功能从预装,到需要单独购买光盘自行安装,再到光驱本身消失、人们不断转向专有云端。我们一路观察,也对面向警惕锁定用户的可选产品感到疲惫 —— 那些市场上的文字处理替代品,广告和水印厚重,功能却单薄,急着把你推过付费墙。于是我们自己打造了一款文字处理应用,以及与之配套的工具套件。近来我们看到云端宕机、被黑、出错,这也印证了我们早年的担忧与疑虑。",
        "paragraph3": "__BRAND__ 按我们的构建方式,是你本地优先 / 移动优先、无干扰的文字处理应用,还有更多。它完全离线运行、驻留在你的设备上,无需向任何幽灵般的托管方按月付费。在 4 个可用的档位或版本中,我们塞入了持续扩充的开源字体、带花押字的纸张样式、分为 7 类(报告、书籍、日志、简报、路演幻灯、提案、报告和学位论文)的自定义封面,以及十余份定制化模板,分属下列 4 个类别。  有的简短、有的详尽,但无一例外以扎实的研究为后盾 —— 包含来源与对已有出版物的致谢 —— 组装工整、现实可用,恪守我们的信念:提供__AT__你服务的软件。",
        "paragraph4": "不耍花招、没有意外,我们提前告诉你每个版本能拿到哪些模板。你甚至可能把台式机收进箱子,因为你会发现 __BRAND__ 在平板或手机上的表现更好,压力也小得多。可写作是件耗神的事,很容易让人疲惫,所以为了保持乐趣,我们还加入了名为「__SALIHUB__」的 7 项游戏轮播,分别代表 Space、Air、Land、Innards、High Seas、Underwater 和 Baby-Bash-a-Germ。尽情玩,跟着跌宕起伏和层出不穷的惊喜走 —— 名字本身已经说明一切。",
        "paragraph5": "__BRAND__ 由认真的工作者为认真的工作者而建,适用于任何地方或所有地方,不受约束,每一次都是如此。那么挑一个合适的版本吧:所有核心写作工具就此打开 —— 没有水印、没有字数上限、也没有烦人的第三方广告。",
        "categories": {
            "agility": "敏捷与计划",
            "business": "商务与办公",
            "career": "职业与人力资源",
            "data": "数据与表单",
        },
        "templates": {
            "meetingAgenda": "会议议程",
            "taskPlanner": "日/周任务计划表",
            "mealPlanner": "日/周餐食计划表",
            "crisis": "企业危机管理清单",
            "memo": "备忘录",
            "minutes": "会议纪要",
            "competitive": "竞争分析与市场研究",
            "businessCase": "含执行摘要的商业论证",
            "boardRes": "董事会决议",
            "resume": "简历",
            "coverLetter": "求职信",
            "interview": "行为面试问题",
            "onboarding": "员工入职清单",
            "grant": "资助或经费申请",
            "risk": "项目风险登记册",
            "conduct": "在线社区行为准则",
            "pops": "项目组织、资源配给与排序清单",
        },
        "versions": {
            "v1": "仅英语",
            "v2": "新增:法语、葡萄牙语、西班牙语",
            "v3": "新增:俄语和印地语",
            "v4": "新增:德语和普通话",
        },
        "versionRowFmt": "版本 {{num}}",
    },
}


def deep_merge(dst: dict, src: dict) -> None:
    """Apply `src` into `dst` in-place, recursively merging nested dicts."""
    for key, value in src.items():
        if isinstance(value, dict) and isinstance(dst.get(key), dict):
            deep_merge(dst[key], value)
        else:
            dst[key] = value


def apply_locale(code: str, about_patch: dict) -> None:
    path = ROOT / f"{code}.json"
    data = json.load(open(path, encoding="utf-8"))
    data.setdefault("about", {})
    deep_merge(data["about"], about_patch)
    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"  {code}.json  ✓")


def main() -> None:
    # 1) About-page re-translations (7 non-English locales).
    for code, patch in TRANSLATIONS.items():
        apply_locale(code, patch)

    # 2) German start.start loanword -> native verb.
    de_path = ROOT / "de.json"
    de = json.load(open(de_path, encoding="utf-8"))
    de.setdefault("start", {})["start"] = "Starten"
    json.dump(de, open(de_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("  de.json start.start -> Starten  ✓")


if __name__ == "__main__":
    main()
