"use strict";
(() => {
  // src/names.ts
  var byName = (s) => s.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  var initials = ["bv", "nv", "cv", "vof", "ua", "ag", "sa", "se", "llc", "llp", "plc"];
  var designator = [
    ...initials.map((s) => s.split("").join("\\.? ?")),
    "besloten vennootschap",
    "naamloze vennootschap",
    "vennootschap onder firma",
    "commanditaire vennootschap",
    "stichting",
    "vereniging",
    "maatschap",
    "gmbh",
    "ltd",
    "limited",
    "inc",
    "incorporated"
  ].join("|");
  var marker = "(?:(" + designator + ")\\.?|\\((" + designator + ")\\.?\\))";
  var separator = "(?: ?, ?| )";
  var leadingForm = new RegExp("^" + marker + separator);
  var trailingForm = new RegExp(separator + marker + "$");
  var aliases = /* @__PURE__ */ new Map([
    ["beslotenvennootschap", "bv"],
    ["naamlozevennootschap", "nv"],
    ["vennootschaponderfirma", "vof"],
    ["commanditairevennootschap", "cv"],
    ["limited", "ltd"],
    ["incorporated", "inc"]
  ]);
  function splitLegalForm(key, leadingOnly = false) {
    const edge = (leadingOnly ? null : trailingForm.exec(key)) ?? leadingForm.exec(key);
    if (!edge) return { core: key, form: "" };
    const token = (edge[1] || edge[2]).replace(/[. ]/g, "");
    const form = aliases.get(token) ?? token;
    let core = edge.index ? key.slice(0, edge.index) : key.slice(edge[0].length);
    if (form === "ua") core = core.replace(/^co[oö]peratie /, "");
    return /[\p{L}\p{N}]/u.test(core) ? { core, form } : { core: key, form: "" };
  }
  function companyKey(name) {
    const { core, form } = splitLegalForm(byName(name));
    const brand = core.replace(/[‐‑‒–—]/g, "-").replace(/\s*-\s*/g, "-");
    return "company:" + form + ":" + brand;
  }

  // src/common.ts
  var SOURCE = "https://ind.nl/en/public-register-recognised-sponsors/public-register-work";
  var kinds = ["listed", "related", "possible", "none"];
  function settings(raw) {
    return {
      enabled: raw?.enabled !== false,
      show: { listed: true, related: true, possible: true, none: true, ...raw?.show || {} }
    };
  }
  function displayDate(iso) {
    return (/* @__PURE__ */ new Date(iso + "T12:00:00Z")).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    });
  }

  // src/places-nl.json
  var places_nl_default = {
    source: "CBS, Woonplaatsen in Nederland 2026 (86312NED)",
    url: "https://www.cbs.nl/nl-nl/cijfers/detail/86312NED",
    names: [
      "'s Gravenmoer",
      "'s-Graveland",
      "'s-Gravendeel",
      "'s-Gravenhage",
      "'s-Gravenpolder",
      "'s-Gravenzande",
      "'s-Heer Abtskerke",
      "'s-Heer Arendskerke",
      "'s-Heer Hendrikskinderen",
      "'s-Heerenberg",
      "'s-Heerenbroek",
      "'s-Heerenhoek",
      "'s-Hertogenbosch",
      "'t Goy",
      "'t Haantje",
      "'t Harde",
      "'t Loo Oldebroek",
      "'t Veld",
      "'t Waar",
      "'t Zand",
      "'t Zandt",
      "1e Exlo\xEBrmond",
      "2e Exlo\xEBrmond",
      "2e Valthermond",
      "Aa en Hunze",
      "Aadorp",
      "Aagtekerke",
      "Aalden",
      "Aalsmeer",
      "Aalsmeerderbrug",
      "Aalst",
      "Aalsum",
      "Aalten",
      "Aardenburg",
      "Aarlanderveen",
      "Aarle-Rixtel",
      "Aartswoud",
      "Abbega",
      "Abbekerk",
      "Abbenbroek",
      "Abbenes",
      "Abcoude",
      "Achlum",
      "Achterveld",
      "Achthuizen",
      "Achtkarspelen",
      "Achtmaal",
      "Acquoy",
      "Adorp",
      "Aduard",
      "Aerdenhout",
      "Aerdt",
      "Afferden",
      "Afferden L",
      "Agelo",
      "Akersloot",
      "Akkrum",
      "Akmarijp",
      "Albergen",
      "Alblasserdam",
      "Albrandswaard",
      "Alde Leie",
      "Aldeboarn",
      "Aldtsjerk",
      "Aldw\xE2ld",
      "Alem",
      "Alkmaar",
      "Allingawier",
      "Almelo",
      "Almen",
      "Almere",
      "Almkerk",
      "Alphen",
      "Alphen aan den Rijn",
      "Alphen-Chaam",
      "Altena",
      "Alteveer",
      "Alteveer gem Hoogeveen",
      "Altforst",
      "Ambt Delden",
      "Ameide",
      "Ameland",
      "Amen",
      "America",
      "Amerongen",
      "Amersfoort",
      "Ammerstol",
      "Ammerzoden",
      "Amstelhoek",
      "Amstelveen",
      "Amstenrade",
      "Amsterdam",
      "Amsterdam-Duivendrecht",
      "Andel",
      "Andelst",
      "Anderen",
      "Andijk",
      "Ane",
      "Anerveen",
      "Anevelde",
      "Angeren",
      "Angerlo",
      "Ankeveen",
      "Anloo",
      "Anna Paulowna",
      "Annen",
      "Annerveenschekanaal",
      "Ansen",
      "Apeldoorn",
      "Appelscha",
      "Appeltern",
      "Appingedam",
      "Arcen",
      "Arkel",
      "Arnemuiden",
      "Arnhem",
      "Arri\xEBn",
      "Arum",
      "Asch",
      "Asperen",
      "Assen",
      "Assendelft",
      "Asten",
      "Augsbuert-Lytsew\xE2ld",
      "Augustinusga",
      "Austerlitz",
      "Avenhorn",
      "Axel",
      "Azewijn",
      "Baaiduinen",
      "Baaium",
      "Baak",
      "Baambrugge",
      "Baard",
      "Baarland",
      "Baarle-Nassau",
      "Baarlo",
      "Baarn",
      "Baars",
      "Babberich",
      "Babyloni\xEBnbroek",
      "Bad Nieuweschans",
      "Badhoevedorp",
      "Baexem",
      "Baflo",
      "Bakel",
      "Bakhuizen",
      "Bakkeveen",
      "Balgoij",
      "Balinge",
      "Balk",
      "Balkbrug",
      "Balloo",
      "Ballo\xEBrveld",
      "Ballum",
      "Baneheide",
      "Banholt",
      "Bant",
      "Bantega",
      "Barchem",
      "Barendrecht",
      "Barger-Compascuum",
      "Barneveld",
      "Barsingerhorn",
      "Basse",
      "Batenburg",
      "Bathmen",
      "Bavel",
      "Bavel AC",
      "Bears",
      "Bedum",
      "Beegden",
      "Beek",
      "Beek (L.)",
      "Beek en Donk",
      "Beekbergen",
      "Beekdaelen",
      "Beemte Broekland",
      "Beers NB",
      "Beerta",
      "Beerze",
      "Beerzerveld",
      "Beesd",
      "Beesel",
      "Beets",
      "Beetsterzwaag",
      "Beilen",
      "Beinsdorp",
      "Belfeld",
      "Bellingwolde",
      "Belt-Schutsloot",
      "Beltrum",
      "Bemelen",
      "Bemmel",
      "Beneden-Leeuwen",
      "Bennebroek",
      "Bennekom",
      "Benneveld",
      "Benningbroek",
      "Benschop",
      "Bentelo",
      "Benthuizen",
      "Bentveld",
      "Berg en Dal",
      "Berg en Terblijt",
      "Bergambacht",
      "Bergeijk",
      "Bergen (L.)",
      "Bergen (NH)",
      "Bergen (NH.)",
      "Bergen L",
      "Bergen aan Zee",
      "Bergen op Zoom",
      "Bergentheim",
      "Bergharen",
      "Berghem",
      "Bergschenhoek",
      "Beringe",
      "Berkel en Rodenrijs",
      "Berkel-Enschot",
      "Berkelland",
      "Berkenwoude",
      "Berkhout",
      "Berlicum",
      "Berltsum",
      "Bern",
      "Bernheze",
      "Best",
      "Beugen",
      "Beuningen",
      "Beuningen Gld",
      "Beusichem",
      "Beutenaken",
      "Beverwijk",
      "Biddinghuizen",
      "Bierum",
      "Biervliet",
      "Biest-Houtakker",
      "Biezenmortel",
      "Biggekerke",
      "Bilthoven",
      "Bingelrade",
      "Bitgum",
      "Bitgummole",
      "Bladel",
      "Blankenham",
      "Blaricum",
      "Blauwestad",
      "Blauwhuis",
      "Bleiswijk",
      "Blesdijke",
      "Bleskensgraaf ca",
      "Blessum",
      "Blije",
      "Blijham",
      "Blitterswijck",
      "Bloemendaal",
      "Blokker",
      "Blokzijl",
      "Boarnwert",
      "Boazum",
      "Bocholtz",
      "Bodegraven",
      "Bodegraven-Reeuwijk",
      "Boekel",
      "Boelenslaan",
      "Boer",
      "Boerakker",
      "Boesingheliede",
      "Boijl",
      "Boksum",
      "Bolsward",
      "Bontebok",
      "Boornbergum",
      "Boornzwaag",
      "Borculo",
      "Borger",
      "Borger-Odoorn",
      "Borgercompagnie",
      "Borgsweer",
      "Born",
      "Borne",
      "Bornerbroek",
      "Borsele",
      "Borssele",
      "Bosch en Duin",
      "Boschoord",
      "Boskoop",
      "Bosschenhoofd",
      "Botlek Rotterdam",
      "Bourtange",
      "Boven-Leeuwen",
      "Bovenkarspel",
      "Bovensmilde",
      "Boxmeer",
      "Boxtel",
      "Braamt",
      "Brakel",
      "Brandwijk",
      "Brantgum",
      "Breda",
      "Bredevoort",
      "Breedenbroek",
      "Breezand",
      "Breezanddijk",
      "Breskens",
      "Breukelen",
      "Breukeleveen",
      "Brielle",
      "Briltil",
      "Britsum",
      "Britswert",
      "Broek",
      "Broek in Waterland",
      "Broek op Langedijk",
      "Broekhuizen",
      "Broekhuizenvorst",
      "Broekland",
      "Broeksterw\xE2ld",
      "Bronckhorst",
      "Bronkhorst",
      "Bronneger",
      "Bronnegerveen",
      "Brouwershaven",
      "Bruchem",
      "Brucht",
      "Bruchterveld",
      "Bruinehaar",
      "Bruinisse",
      "Brummen",
      "Brunssum",
      "Bruntinge",
      "Buchten",
      "Budel",
      "Budel-Dorplein",
      "Budel-Schoot",
      "Buggenum",
      "Buinen",
      "Buinerveen",
      "Buitenkaag",
      "Buitenpost",
      "Bunde",
      "Bunne",
      "Bunnik",
      "Bunschoten",
      "Bunschoten-Spakenburg",
      "Burdaard",
      "Buren",
      "Burgerbrug",
      "Burgerveen",
      "Burgh-Haamstede",
      "Burgum",
      "Burgwerd",
      "Burum",
      "Bussum",
      "Buurmalsen",
      "Cadier en Keer",
      "Cadzand",
      "Callantsoog",
      "Capelle aan den IJssel",
      "Castelre",
      "Castenray",
      "Casteren",
      "Castricum",
      "Chaam",
      "Clinge",
      "Coevorden",
      "Colijnsplaat",
      "Collendoorn",
      "Colmschate",
      "Cornwerd",
      "Cortelande",
      "Cothen",
      "Cranendonck",
      "Creil",
      "Cromvoirt",
      "Cruquius",
      "Cuijk",
      "Culemborg",
      "Daarle",
      "Daarlerveen",
      "Dalem",
      "Dalen",
      "Dalerpeel",
      "Dalerveen",
      "Dalfsen",
      "Dalmsholte",
      "Damw\xE2ld",
      "Dantumadiel",
      "Darp",
      "De Bilt",
      "De Blesse",
      "De Bult",
      "De Cocksdorp",
      "De Falom",
      "De Fryske Marren",
      "De Glind",
      "De Goorn",
      "De Groeve",
      "De Heen",
      "De Heurne",
      "De Hoeve",
      "De Kiel",
      "De Klomp",
      "De Knipe",
      "De Koog",
      "De Krim",
      "De Kwakel",
      "De Lier",
      "De Meern",
      "De Moer",
      "De Mortel",
      "De Pol",
      "De Punt",
      "De Rijp",
      "De Rips",
      "De Ronde Venen",
      "De Schiphorst",
      "De Steeg",
      "De Tike",
      "De Trieme",
      "De Veenhoop",
      "De Waal",
      "De Weere",
      "De Westereen",
      "De Wilgen",
      "De Wilp",
      "De Wolden",
      "De Zilk",
      "Dearsum",
      "Dedemsvaart",
      "Dedgum",
      "Deelen",
      "Deest",
      "Deil",
      "Deinum",
      "Delden",
      "Delfgauw",
      "Delfstrahuizen",
      "Delft",
      "Delfzijl",
      "Delwijnen",
      "Demen",
      "Den Andel",
      "Den Bommel",
      "Den Burg",
      "Den Dolder",
      "Den Dungen",
      "Den Ham",
      "Den Helder",
      "Den Hoorn",
      "Den Horn",
      "Den Hout",
      "Den Ilp",
      "Den Oever",
      "Den Velde",
      "Denekamp",
      "Deurne",
      "Deurningen",
      "Deursen-Dennenburg",
      "Deurze",
      "Deventer",
      "Didam",
      "Dieden",
      "Diemen",
      "Diepenheim",
      "Diepenveen",
      "Dieren",
      "Diessen",
      "Diever",
      "Dieverbrug",
      "Diffelen",
      "Dijk en Waard",
      "Dijken",
      "Dinkelland",
      "Dinteloord",
      "Dinxperlo",
      "Diphoorn",
      "Dirkshorn",
      "Dirksland",
      "Dodewaard",
      "Doenrade",
      "Doesburg",
      "Doetinchem",
      "Doeveren",
      "Doezum",
      "Dokkum",
      "Doldersum",
      "Domburg",
      "Donderen",
      "Dongen",
      "Dongjum",
      "Doniaga",
      "Donkerbroek",
      "Doorn",
      "Doornenburg",
      "Doornspijk",
      "Doorwerth",
      "Dordrecht",
      "Dorst",
      "Drachten",
      "Drachten-Azeven",
      "Drachtstercompagnie",
      "Drechterland",
      "Dreischor",
      "Drempt",
      "Drenthe",
      "Dreumel",
      "Driebergen-Rijsenburg",
      "Drieborg",
      "Driebruggen",
      "Driehuis NH",
      "Driehuizen",
      "Driel",
      "Driewegen",
      "Driezum",
      "Drijber",
      "Drimmelen",
      "Drogeham",
      "Drogteropslagen",
      "Drongelen",
      "Dronryp",
      "Dronten",
      "Drouwen",
      "Drouwenermond",
      "Drouwenerveen",
      "Drunen",
      "Druten",
      "Duiven",
      "Duivendrecht",
      "Duizel",
      "Dussen",
      "Dwingeloo",
      "Eagum",
      "Eanjum",
      "Earnew\xE2ld",
      "Easterein",
      "Easterlittens",
      "Eastermar",
      "Easternijtsjerk",
      "Easterwierrum",
      "Eastrum",
      "Echt",
      "Echt-Susteren",
      "Echteld",
      "Echten",
      "Echtenerbrug",
      "Eck en Wiel",
      "Eckelrade",
      "Edam",
      "Edam-Volendam",
      "Ede",
      "Ederveen",
      "Eede",
      "Eefde",
      "Eelde",
      "Eelderwolde",
      "Eemdijk",
      "Eemnes",
      "Eemsdelta",
      "Eemshaven",
      "Een",
      "Een-West",
      "Eenrum",
      "Eenum",
      "Eerbeek",
      "Eersel",
      "Ees",
      "Eesergroen",
      "Eeserveen",
      "Eesterga",
      "Eesveen",
      "Eethen",
      "Eext",
      "Eexterveen",
      "Eexterveenschekanaal",
      "Eexterzandvoort",
      "Egchel",
      "Egmond aan Zee",
      "Egmond aan den Hoef",
      "Egmond-Binnen",
      "Eibergen",
      "Eijsden",
      "Eijsden-Margraten",
      "Eindhoven",
      "Einighausen",
      "Ekehaar",
      "Elahuizen",
      "Elburg",
      "Eldersloo",
      "Eleveld",
      "Elim",
      "Elkenrade",
      "Ell",
      "Ellecom",
      "Ellemeet",
      "Ellertshaar",
      "Ellewoutsdijk",
      "Elp",
      "Elsendorp",
      "Elshout",
      "Elsloo",
      "Elspeet",
      "Elst",
      "Elst Ut",
      "Emmeloord",
      "Emmen",
      "Emmer-Compascuum",
      "Empe",
      "Emst",
      "Enkhuizen",
      "Ens",
      "Enschede",
      "Enspijk",
      "Enter",
      "Enumatil",
      "Epe",
      "Epen",
      "Eppenhuizen",
      "Epse",
      "Erica",
      "Erichem",
      "Erlecom",
      "Erm",
      "Ermelo",
      "Erp",
      "Esbeek",
      "Esch",
      "Escharen",
      "Espel",
      "Est",
      "Etten",
      "Etten-Leur",
      "Europoort Rotterdam",
      "Eursinge",
      "Everdingen",
      "Evertsoord",
      "Ewijk",
      "Exloo",
      "Exlo\xEBrveen",
      "Exmorra",
      "Eygelshoven",
      "Eys",
      "Ezinge",
      "Farmsum",
      "Feankleaster",
      "Feanw\xE2lden",
      "Feerwerd",
      "Feinsum",
      "Ferwert",
      "Ferwoude",
      "Fijnaart",
      "Finsterwolde",
      "Firdgum",
      "Fleringen",
      "Flevoland",
      "Fluitenberg",
      "Fochteloo",
      "Follega",
      "Folsgare",
      "Formerum",
      "Foudgum",
      "Foxhol",
      "Foxwolde",
      "Franeker",
      "Frederiksoord",
      "Friens",
      "Frieschepalen",
      "Froombosch",
      "Frysl\xE2n",
      "Gaanderen",
      "Gaast",
      "Gaastmeer",
      "Galder",
      "Gameren",
      "Gapinge",
      "Garderen",
      "Garmerwolde",
      "Garminge",
      "Garnwerd",
      "Garrelsweer",
      "Garsthuizen",
      "Garyp",
      "Gassel",
      "Gasselte",
      "Gasselternijveen",
      "Gasselternijveenschemond",
      "Gastel",
      "Gasteren",
      "Gauw",
      "Geelbroek",
      "Geerdijk",
      "Geersdijk",
      "Geertruidenberg",
      "Geervliet",
      "Gees",
      "Geesbrug",
      "Geesteren",
      "Geeuwenbrug",
      "Geffen",
      "Geijsteren",
      "Gelderland",
      "Geldermalsen",
      "Gelderswoude",
      "Geldrop",
      "Geldrop-Mierlo",
      "Geleen",
      "Gellicum",
      "Gelselaar",
      "Gemert",
      "Gemert-Bakel",
      "Gemonde",
      "Genderen",
      "Gendringen",
      "Gendt",
      "Genemuiden",
      "Gennep",
      "Gerkesklooster",
      "Gersloot",
      "Geulle",
      "Giesbeek",
      "Giessen",
      "Giessenburg",
      "Gieten",
      "Gieterveen",
      "Giethmen",
      "Giethoorn",
      "Gilze",
      "Gilze en Rijen",
      "Ginnum",
      "Glane",
      "Glimmen",
      "Godlinze",
      "Goedereede",
      "Goeree-Overflakkee",
      "Goes",
      "Goingarijp",
      "Goirle",
      "Gooise Meren",
      "Goor",
      "Gorinchem",
      "Gorredijk",
      "Gorssel",
      "Gouda",
      "Gouderak",
      "Goudriaan",
      "Goudswaard",
      "Goutum",
      "Go\xEBnga",
      "Go\xEBngahuizen",
      "Graauw",
      "Grafhorst",
      "Graft",
      "Gramsbergen",
      "Grashoek",
      "Grathem",
      "Grave",
      "Greonterp",
      "Grevenbicht",
      "Griendtsveen",
      "Grijpskerk",
      "Grijpskerke",
      "Groede",
      "Groenekan",
      "Groeningen",
      "Groenlo",
      "Groesbeek",
      "Groessen",
      "Groet",
      "Grolloo",
      "Groningen",
      "Gronsveld",
      "Groot-Ammers",
      "Grootebroek",
      "Grootegast",
      "Grootschermer",
      "Grou",
      "Grubbenvorst",
      "Gulpen",
      "Gulpen-Wittem",
      "Guttecoven",
      "Gytsjerk",
      "Haaften",
      "Haaksbergen",
      "Haalderen",
      "Haaren",
      "Haarle",
      "Haarlem",
      "Haarlemmerliede",
      "Haarlemmermeer",
      "Haarlo",
      "Haarsteeg",
      "Haarzuilens",
      "Haastrecht",
      "Haelen",
      "Hagestein",
      "Haghorst",
      "Halderberge",
      "Haler",
      "Halfweg",
      "Hall",
      "Halle",
      "Hallum",
      "Halsteren",
      "Handel",
      "Hank",
      "Hansweert",
      "Hantum",
      "Hantumer\xFAtbuorren",
      "Hantumhuzen",
      "Hapert",
      "Haps",
      "Harbrinkhoek",
      "Hardenberg",
      "Harderwijk",
      "Hardinxveld-Giessendam",
      "Haren",
      "Haren Gn",
      "Harfsen",
      "Harich",
      "Haringhuizen",
      "Harkema",
      "Harkstede",
      "Harkstede GN",
      "Harlingen",
      "Harmelen",
      "Harreveld",
      "Harskamp",
      "Hartwerd",
      "Haskerdijken",
      "Haskerhorne",
      "Hasselt",
      "Hattem",
      "Hattemerbroek",
      "Haule",
      "Haulerwijk",
      "Hauwert",
      "Havelte",
      "Havelterberg",
      "Hazerswoude-Dorp",
      "Hazerswoude-Rijndijk",
      "Hedel",
      "Hedikhuizen",
      "Hee",
      "Heeg",
      "Heel",
      "Heelsum",
      "Heelweg",
      "Heemserveen",
      "Heemskerk",
      "Heemstede",
      "Heenvliet",
      "Heerde",
      "Heerenveen",
      "Heerewaarden",
      "Heerhugowaard",
      "Heerjansdam",
      "Heerle",
      "Heerlen",
      "Heesbeen",
      "Heesch",
      "Heesselt",
      "Heeswijk-Dinther",
      "Heeten",
      "Heeze",
      "Heeze-Leende",
      "Hegebeintum",
      "Hegelsom",
      "Hei- en Boeicop",
      "Heibloem",
      "Heide",
      "Heijen",
      "Heijenrath",
      "Heijningen",
      "Heikant",
      "Heilig Landstichting",
      "Heiligerlee",
      "Heiloo",
      "Heinenoord",
      "Heinkenszand",
      "Heino",
      "Hekelingen",
      "Hekendorp",
      "Helden",
      "Helenaveen",
      "Hellendoorn",
      "Hellevoetsluis",
      "Hellouw",
      "Hellum",
      "Helmond",
      "Helvoirt",
      "Hem",
      "Hemelum",
      "Hemmen",
      "Hempens",
      "Hemrik",
      "Hendrik-Ido-Ambacht",
      "Hengelo",
      "Hengelo (Gld)",
      "Hengelo (O.)",
      "Hengevelde",
      "Hengstdijk",
      "Hensbroek",
      "Herbaijum",
      "Herkenbosch",
      "Herkingen",
      "Hernen",
      "Herpen",
      "Herpt",
      "Herten",
      "Hertme",
      "Herveld",
      "Herwen",
      "Herwijnen",
      "Het Hogeland",
      "Heteren",
      "Heukelom",
      "Heukelum",
      "Heumen",
      "Heusden",
      "Heveadorp",
      "Heythuysen",
      "Hezingen",
      "Hiaure",
      "Hichtum",
      "Hidaard",
      "Hierden",
      "Hieslum",
      "Hijken",
      "Hijum",
      "Hilaard",
      "Hillegom",
      "Hilvarenbeek",
      "Hilversum",
      "Hindeloopen",
      "Hinnaard",
      "Hippolytushoef",
      "Hitzum",
      "Hobrede",
      "Hoedekenskerke",
      "Hoef en Haag",
      "Hoek",
      "Hoek van Holland",
      "Hoeksche Waard",
      "Hoenderloo",
      "Hoensbroek",
      "Hoenzadriel",
      "Hoevelaken",
      "Hoeven",
      "Hof van Twente",
      "Hoge Hexel",
      "Hollands Kroon",
      "Hollandsche Rading",
      "Hollandscheveld",
      "Hollum",
      "Holsloot",
      "Holten",
      "Holthees",
      "Holtheme",
      "Holthone",
      "Holtum",
      "Holwert",
      "Holwierde",
      "Hommerts",
      "Homoet",
      "Honselersdijk",
      "Hoofddorp",
      "Hoofdplaat",
      "Hoog Soeren",
      "Hoog-Keppel",
      "Hoogblokland",
      "Hooge Mierde",
      "Hooge Zwaluwe",
      "Hoogeloon",
      "Hoogenweg",
      "Hoogerheide",
      "Hoogersmilde",
      "Hoogeveen",
      "Hoogezand",
      "Hooghalen",
      "Hoogkarspel",
      "Hoogland",
      "Hooglanderveen",
      "Hoogmade",
      "Hoogvliet Rotterdam",
      "Hoogwoud",
      "Hoorn",
      "Hoornaar",
      "Hoornsterzwaag",
      "Horn",
      "Hornhuizen",
      "Horssen",
      "Horst",
      "Horst aan de Maas",
      "Houten",
      "Houtigehage",
      "Houwerzijl",
      "Huijbergen",
      "Huis ter Heide",
      "Huisduinen",
      "Huisseling",
      "Huissen",
      "Huizen",
      "Huizinge",
      "Hulsberg",
      "Hulsel",
      "Hulshorst",
      "Hulst",
      "Hulten",
      "Hummelo",
      "Hunsel",
      "Hurdegaryp",
      "Hurwenen",
      "H\xFAns",
      "IJhorst",
      "IJlst",
      "IJmuiden",
      "IJsselham",
      "IJsselmuiden",
      "IJsselstein",
      "IJzendijke",
      "IJzendoorn",
      "Idaerd",
      "Idsegahuizum",
      "Idskenhuizen",
      "Idzega",
      "Ie",
      "Iens",
      "Ilpendam",
      "Indijk",
      "Ingber",
      "Ingelum",
      "Ingen",
      "Ingwierrum",
      "It Heidenskip",
      "Itens",
      "Ittervoort",
      "Jaarsveld",
      "Jabeek",
      "Jannum",
      "Jellum",
      "Jelsum",
      "Jirnsum",
      "Jislum",
      "Jisp",
      "Jistrum",
      "Jonkersl\xE2n",
      "Jonkersvaart",
      "Joppe",
      "Jorwert",
      "Joure",
      "Jouswier",
      "Jubbega",
      "Julianadorp",
      "Jutrijp",
      "Kaag",
      "Kaag en Braassem",
      "Kaard",
      "Kaatsheuvel",
      "Kalenberg",
      "Kallenkote",
      "Kamerik",
      "Kampen",
      "Kamperland",
      "Kamperveen",
      "Kantens",
      "Kapel Avezaath",
      "Kapel-Avezaath",
      "Kapelle",
      "Kapellebrug",
      "Katlijk",
      "Kats",
      "Kattendijke",
      "Katwijk",
      "Katwijk NB",
      "Katwoude",
      "Kedichem",
      "Keent",
      "Keijenborg",
      "Kekerdom",
      "Kelpen-Oler",
      "Kerk Avezaath",
      "Kerk-Avezaath",
      "Kerkdriel",
      "Kerkenveld",
      "Kerkrade",
      "Kerkwerve",
      "Kerkwijk",
      "Kessel",
      "Kesteren",
      "Kiel-Windeweer",
      "Kilder",
      "Kimswerd",
      "Kinderdijk",
      "Kinnum",
      "Klaaswaal",
      "Klarenbeek",
      "Klazienaveen",
      "Klazienaveen-Noord",
      "Klein Zundert",
      "Klijndijk",
      "Klimmen",
      "Kloetinge",
      "Klooster Lidlum",
      "Kloosterburen",
      "Kloosterhaar",
      "Kloosterzande",
      "Klundert",
      "Knegsel",
      "Koarnjum",
      "Kockengen",
      "Koedijk",
      "Koekange",
      "Koewacht",
      "Koggenland",
      "Kolderwolde",
      "Kolham",
      "Kolhorn",
      "Kollum",
      "Kollumerpomp",
      "Kollumersweach",
      "Kommerzijl",
      "Koningsbosch",
      "Koningslust",
      "Koog aan de Zaan",
      "Kootstertille",
      "Kootwijk",
      "Kootwijkerbroek",
      "Kornhorn",
      "Kornwerderzand",
      "Kortehemmen",
      "Kortenhoef",
      "Kortgene",
      "Koudekerk aan den Rijn",
      "Koudekerke",
      "Koudum",
      "Koufurderrige",
      "Krabbendijke",
      "Kraggenburg",
      "Kreileroord",
      "Krewerd",
      "Krimpen aan de Lek",
      "Krimpen aan den IJssel",
      "Krimpenerwaard",
      "Kring van Dorth",
      "Krommenie",
      "Kronenberg",
      "Kropswolde",
      "Kruiningen",
      "Kruisland",
      "Kudelstaart",
      "Kuinre",
      "Kuitaart",
      "Kwadendamme",
      "Kwadijk",
      "Kwintsheul",
      "K\xFBbaard",
      "Laag Zuthem",
      "Laag-Keppel",
      "Laag-Soeren",
      "Laarbeek",
      "Lage Mierde",
      "Lage Vuursche",
      "Lage Zwaluwe",
      "Lageland",
      "Lageland GN",
      "Lambertschaag",
      "Lamswaarde",
      "Land van Cuijk",
      "Landerum",
      "Landgraaf",
      "Landhorst",
      "Landsmeer",
      "Langbroek",
      "Langedijke",
      "Langelille",
      "Langelo",
      "Langenboom",
      "Langerak",
      "Langeveen",
      "Langeweg",
      "Langezwaag",
      "Langweer",
      "Lansingerland",
      "Laren",
      "Laren (NH.)",
      "Lathum",
      "Lattrop-Breklenkamp",
      "Lauwersoog",
      "Lauwerzijl",
      "Ledeacker",
      "Leek",
      "Leende",
      "Leens",
      "Leerbroek",
      "Leerdam",
      "Leermens",
      "Leersum",
      "Leeuwarden",
      "Legemeer",
      "Leiden",
      "Leiderdorp",
      "Leidschendam",
      "Leidschendam-Voorburg",
      "Leimuiden",
      "Leimuiderbrug",
      "Lekkerkerk",
      "Lekkum",
      "Lellens",
      "Lelystad",
      "Lemele",
      "Lemelerveld",
      "Lemiers",
      "Lemmer",
      "Lengel",
      "Lent",
      "Leons",
      "Lepelstraat",
      "Lettelbert",
      "Lettele",
      "Leudal",
      "Leunen",
      "Leur",
      "Leusden",
      "Leuth",
      "Leutingewolde",
      "Leuvenheim",
      "Leveroy",
      "Lewedorp",
      "Lexmond",
      "Lichtaard",
      "Lichtenvoorde",
      "Liempde",
      "Lienden",
      "Lierderholthuis",
      "Lieren",
      "Lierop",
      "Lies",
      "Lieshout",
      "Liessel",
      "Lievelde",
      "Lieveren",
      "Lijnden",
      "Limbricht",
      "Limburg",
      "Limmen",
      "Linde",
      "Linden",
      "Lingewaard",
      "Linne",
      "Linschoten",
      "Lippenhuizen",
      "Lisse",
      "Lisserbroek",
      "Lith",
      "Lithoijen",
      "Ljussens",
      "Lobith",
      "Lochem",
      "Loenen",
      "Loenen aan de Vecht",
      "Loenersloot",
      "Loerbeek",
      "Lollum",
      "Lomm",
      "Longerhouw",
      "Loo Gld",
      "Loon",
      "Loon op Zand",
      "Loosbroek",
      "Loosdrecht",
      "Loozen",
      "Lopik",
      "Lopikerkapel",
      "Loppersum",
      "Losdorp",
      "Losser",
      "Lottum",
      "Lo\xEBnga",
      "Lucaswolde",
      "Luddeweer",
      "Luinjeberd",
      "Lunteren",
      "Lutjebroek",
      "Lutjegast",
      "Lutjewinkel",
      "Luttelgeest",
      "Lutten",
      "Luttenberg",
      "Luxwoude",
      "Luyksgestel",
      "Lytsewierrum",
      "Maarheeze",
      "Maarn",
      "Maarsbergen",
      "Maarssen",
      "Maartensdijk",
      "Maasbommel",
      "Maasbracht",
      "Maasbree",
      "Maasdam",
      "Maasdijk",
      "Maasdriel",
      "Maasgouw",
      "Maashees",
      "Maashorst",
      "Maasland",
      "Maassluis",
      "Maastricht",
      "Maastricht-Airport",
      "Maasvlakte Rotterdam",
      "Macharen",
      "Made",
      "Makkinga",
      "Makkum",
      "Malden",
      "Mander",
      "Manderveen",
      "Mantgum",
      "Mantinge",
      "Maren-Kessel",
      "Margraten",
      "Maria Hoop",
      "Mariahout",
      "Mariaparochie",
      "Marijenkampen",
      "Mari\xEBnberg",
      "Mari\xEBnheem",
      "Mari\xEBnvelde",
      "Markelo",
      "Marken",
      "Markenbinnen",
      "Marknesse",
      "Marle",
      "Marrum",
      "Marsum",
      "Marum",
      "Marwijksoord",
      "Mastenbroek",
      "Matsloot",
      "Maurik",
      "Mechelen",
      "Medemblik",
      "Meeden",
      "Meedhuizen",
      "Meerkerk",
      "Meerlo",
      "Meerssen",
      "Meerstad",
      "Meeuwen",
      "Megchelen",
      "Megen",
      "Meierijstad",
      "Meijel",
      "Melderslo",
      "Melick",
      "Meliskerke",
      "Melissant",
      "Menaam",
      "Mensingeweer",
      "Meppel",
      "Meppen",
      "Merkelbeek",
      "Merselo",
      "Meteren",
      "Meterik",
      "Mheer",
      "Middelaar",
      "Middelburg",
      "Middelburg (Z.)",
      "Middelharnis",
      "Middelie",
      "Middelstum",
      "Midden-Delfland",
      "Midden-Drenthe",
      "Midden-Groningen",
      "Middenbeemster",
      "Middenmeer",
      "Midlaren",
      "Midlum",
      "Midsland",
      "Midwolda",
      "Midwolde",
      "Midwoud",
      "Miedum",
      "Mierlo",
      "Mijdrecht",
      "Mijnsheerenland",
      "Mildam",
      "Milheeze",
      "Mill",
      "Millingen aan de Rijn",
      "Milsbeek",
      "Minnertsga",
      "Mirns",
      "Mitselwier",
      "Moarre",
      "Moddergat",
      "Moerdijk",
      "Moergestel",
      "Moerkapelle",
      "Moerstraten",
      "Molenaarsgraaf",
      "Molenhoek",
      "Molenlanden",
      "Molenschot",
      "Molkwerum",
      "Monnickendam",
      "Monster",
      "Montferland",
      "Montfoort",
      "Montfort",
      "Mook",
      "Mook en Middelaar",
      "Mookhoek",
      "Moordrecht",
      "Moorveld",
      "Muiden",
      "Muiderberg",
      "Munnekeburen",
      "Munnekezijl",
      "Munstergeleen",
      "Muntendam",
      "Mussel",
      "Musselkanaal",
      "M\xFBnein",
      "Naaldwijk",
      "Naarden",
      "Nagele",
      "Neder-Betuwe",
      "Nederasselt",
      "Nederhemert",
      "Nederhorst den Berg",
      "Nederland",
      "Nederweert",
      "Nederweert-Eind",
      "Neede",
      "Neer",
      "Neerijnen",
      "Neeritter",
      "Neerkant",
      "Neerlangel",
      "Neerloon",
      "Nes",
      "Netersel",
      "Netterden",
      "Nibbixwoud",
      "Niebert",
      "Niehove",
      "Niekerk",
      "Nietap",
      "Nieuw Annerveen",
      "Nieuw Beerta",
      "Nieuw Heeten",
      "Nieuw Namen",
      "Nieuw Scheemda",
      "Nieuw- en Sint Joosland",
      "Nieuw-Amsterdam",
      "Nieuw-Balinge",
      "Nieuw-Beijerland",
      "Nieuw-Buinen",
      "Nieuw-Dordrecht",
      "Nieuw-Lekkerland",
      "Nieuw-Roden",
      "Nieuw-Schoonebeek",
      "Nieuw-Vennep",
      "Nieuw-Vossemeer",
      "Nieuw-Weerdinge",
      "Nieuwaal",
      "Nieuwdorp",
      "Nieuwe Niedorp",
      "Nieuwe Pekela",
      "Nieuwe Wetering",
      "Nieuwe-Tonge",
      "Nieuwebrug",
      "Nieuwediep",
      "Nieuwegein",
      "Nieuwehorne",
      "Nieuwendijk",
      "Nieuwer Ter Aa",
      "Nieuwerbrug aan den Rijn",
      "Nieuwerkerk",
      "Nieuwerkerk aan den IJssel",
      "Nieuweroord",
      "Nieuwersluis",
      "Nieuweschoot",
      "Nieuwkoop",
      "Nieuwkuijk",
      "Nieuwland",
      "Nieuwlande",
      "Nieuwlande Coevorden",
      "Nieuwleusen",
      "Nieuwolda",
      "Nieuwpoort",
      "Nieuwstadt",
      "Nieuwveen",
      "Nieuwvliet",
      "Niezijl",
      "Niftrik",
      "Nigtevecht",
      "Nij Altoenae",
      "Nij Beets",
      "Nijbroek",
      "Nijeberkoop",
      "Nijega",
      "Nijehaske",
      "Nijeholtpade",
      "Nijeholtwolde",
      "Nijelamer",
      "Nijemirdum",
      "Nijensleek",
      "Nijetrijne",
      "Nijeveen",
      "Nijewier",
      "Nijhuizum",
      "Nijkerk",
      "Nijkerkerveen",
      "Nijland",
      "Nijlande",
      "Nijmegen",
      "Nijverdal",
      "Nispen",
      "Nisse",
      "Nissewaard",
      "Nistelrode",
      "Noardburgum",
      "Noardeast-Frysl\xE2n",
      "Nooitgedacht",
      "Noorbeek",
      "Noord-Beveland",
      "Noord-Brabant",
      "Noord-Holland",
      "Noord-Scharwoude",
      "Noord-Sleen",
      "Noordbeemster",
      "Noordbroek",
      "Noordeinde",
      "Noordeinde Gld",
      "Noordeloos",
      "Noorden",
      "Noordenveld",
      "Noordgouwe",
      "Noordhoek",
      "Noordhorn",
      "Noordlaren",
      "Noordoostpolder",
      "Noordscheschut",
      "Noordwelle",
      "Noordwijk",
      "Noordwijkerhout",
      "Noordwolde",
      "Nootdorp",
      "Norg",
      "Notter",
      "Nuenen",
      "Nuenen, Gerwen en Nederwetten",
      "Nuis",
      "Nuland",
      "Numansdorp",
      "Nunhem",
      "Nunspeet",
      "Nuth",
      "Nutter",
      "Obbicht",
      "Obdam",
      "Ochten",
      "Odijk",
      "Odiliapeel",
      "Odoorn",
      "Odoornerveen",
      "Oeffelt",
      "Oegstgeest",
      "Oene",
      "Oentsjerk",
      "Offingawier",
      "Oh\xE9 en Laak",
      "Oijen",
      "Oirlo",
      "Oirsbeek",
      "Oirschot",
      "Oisterwijk",
      "Okkenbroek",
      "Olburgen",
      "Oldambt",
      "Oldeberkoop",
      "Oldebroek",
      "Oldeholtpade",
      "Oldeholtwolde",
      "Oldehove",
      "Oldekerk",
      "Oldelamer",
      "Oldemarkt",
      "Oldenzaal",
      "Oldenzijl",
      "Oldeouwer",
      "Oldetrijne",
      "Olst",
      "Olst-Wijhe",
      "Olterterp",
      "Ommel",
      "Ommen",
      "Ommeren",
      "Onderdendam",
      "Onna",
      "Onnen",
      "Onstwedde",
      "Ooij",
      "Ooltgensplaat",
      "Oost Gelre",
      "Oost West en Middelbeers",
      "Oost-Graftdijk",
      "Oost-Souburg",
      "Oostburg",
      "Oostdijk",
      "Oosteind",
      "Oosterbeek",
      "Oosterbierum",
      "Oosterblokker",
      "Oosterend",
      "Oosterhesselen",
      "Oosterhout",
      "Oosterland",
      "Oosterleek",
      "Oosternieland",
      "Oosterstreek",
      "Oosterwijk",
      "Oosterwijtwerd",
      "Oosterwolde",
      "Oosterwolde Gld",
      "Oosterzee",
      "Oosthem",
      "Oosthuizen",
      "Oostkapelle",
      "Oostknollendam",
      "Oostrum",
      "Ooststellingwerf",
      "Oostvoorne",
      "Oostwold",
      "Oostwoud",
      "Oostzaan",
      "Ootmarsum",
      "Opeinde",
      "Opende",
      "Ophemert",
      "Opheusden",
      "Opijnen",
      "Oploo",
      "Opmeer",
      "Oppenhuizen",
      "Opperdoes",
      "Opsterland",
      "Oranje",
      "Oranjewoud",
      "Orvelte",
      "Ospel",
      "Oss",
      "Ossendrecht",
      "Ossenisse",
      "Ossenwaard",
      "Ossenzijl",
      "Oterleek",
      "Otterlo",
      "Ottersum",
      "Ottoland",
      "Oud Ade",
      "Oud Annerveen",
      "Oud Gastel",
      "Oud Ootmarsum",
      "Oud Zuilen",
      "Oud-Alblas",
      "Oud-Beijerland",
      "Oud-Vossemeer",
      "Ouddorp",
      "Oude IJsselstreek",
      "Oude Meer",
      "Oude Niedorp",
      "Oude Pekela",
      "Oude Wetering",
      "Oude Willem",
      "Oude-Tonge",
      "Oudebildtzijl",
      "Oudega",
      "Oudehaske",
      "Oudehorne",
      "Oudelande",
      "Oudemirdum",
      "Oudemolen",
      "Oudenbosch",
      "Oudendijk",
      "Oudenhoorn",
      "Ouder-Amstel",
      "Ouderkerk aan de Amstel",
      "Ouderkerk aan den IJssel",
      "Oudeschans",
      "Oudeschild",
      "Oudeschip",
      "Oudeschoot",
      "Oudesluis",
      "Oudewater",
      "Oudezijl",
      "Oudheusden",
      "Oudkarspel",
      "Oudorp",
      "Ouwerkerk",
      "Ouwster-Nijega",
      "Ouwsterhaule",
      "Overasselt",
      "Overberg",
      "Overbetuwe",
      "Overdinkel",
      "Overijssel",
      "Overlangel",
      "Overloon",
      "Overschild",
      "Overslag",
      "Overveen",
      "Ovezande",
      "Paasloo",
      "Pannerden",
      "Panningen",
      "Papekop",
      "Papendrecht",
      "Papenhoven",
      "Papenvoort",
      "Parrega",
      "Paterswolde",
      "Peazens",
      "Peel en Maas",
      "Peest",
      "Peins",
      "Peize",
      "Pekela",
      "Peperga",
      "Pernis Rotterdam",
      "Persingen",
      "Pesse",
      "Petten",
      "Philippine",
      "Piaam",
      "Piershil",
      "Pieterburen",
      "Pietersbierum",
      "Pieterzijl",
      "Pijnacker",
      "Pijnacker-Nootdorp",
      "Pingjum",
      "Plasmolen",
      "Poederoijen",
      "Poeldijk",
      "Polsbroek",
      "Poortugaal",
      "Poortvliet",
      "Poppenwier",
      "Posterholt",
      "Prinsenbeek",
      "Puiflijk",
      "Punthorst",
      "Purmer",
      "Purmerend",
      "Purmerland",
      "Puth",
      "Putte",
      "Putten",
      "Puttershoek",
      "Raalte",
      "Raamsdonk",
      "Raamsdonksveer",
      "Raard",
      "Radewijk",
      "Radio Kootwijk",
      "Raerd",
      "Randwijk",
      "Ransdaal",
      "Rasquert",
      "Ravenstein",
      "Ravenswaaij",
      "Ravenswoud",
      "Readtsjerk",
      "Reah\xFBs",
      "Reduzum",
      "Reek",
      "Reeuwijk",
      "Reeve",
      "Reijmerstok",
      "Reimerswaal",
      "Reitsum",
      "Rekken",
      "Renesse",
      "Renkum",
      "Renswoude",
      "Ressen",
      "Retranchement",
      "Reusel",
      "Reusel-De Mierden",
      "Reutum",
      "Reuver",
      "Rha",
      "Rheden",
      "Rhee",
      "Rheeze",
      "Rheezerveen",
      "Rhenen",
      "Rhenoy",
      "Rhoon",
      "Ridderkerk",
      "Ried",
      "Riel",
      "Rien",
      "Riethoven",
      "Rietmolen",
      "Rijen",
      "Rijkevoort",
      "Rijkevoort-De Walsert",
      "Rijnsaterwoude",
      "Rijnsburg",
      "Rijpwetering",
      "Rijs",
      "Rijsbergen",
      "Rijsenhout",
      "Rijssen",
      "Rijssen-Holten",
      "Rijswijk",
      "Rijswijk (GLD)",
      "Rijswijk (NB)",
      "Rijswijk (ZH.)",
      "Rilland",
      "Rinsumageast",
      "Ritthem",
      "Rockanje",
      "Roden",
      "Roderesch",
      "Roderwolde",
      "Roelofarendsveen",
      "Roerdalen",
      "Roermond",
      "Rogat",
      "Roggel",
      "Rohel",
      "Rolde",
      "Roodeschool",
      "Roosendaal",
      "Roosteren",
      "Rosmalen",
      "Rossum",
      "Roswinkel",
      "Rotstergaast",
      "Rotsterhaule",
      "Rotterdam",
      "Rotterdam-Albrandswaard",
      "Rottevalle",
      "Rottum",
      "Rouveen",
      "Rozenburg",
      "Rozendaal",
      "Rucphen",
      "Ruigahuizen",
      "Ruinen",
      "Ruinerwold",
      "Rumpt",
      "Rutten",
      "Ruurlo",
      "Ryptsjerk",
      "Saaksum",
      "Saasveld",
      "Saaxumhuizen",
      "Sambeek",
      "Sandfirden",
      "Santpoort-Noord",
      "Santpoort-Zuid",
      "Sappemeer",
      "Sas van Gent",
      "Sassenheim",
      "Sauwerd",
      "Schagen",
      "Schagerbrug",
      "Schaijk",
      "Schalkhaar",
      "Schalkwijk",
      "Schalsum",
      "Schardam",
      "Scharendijke",
      "Scharmer",
      "Scharnegoutum",
      "Scharsterbrug",
      "Scharwoude",
      "Scheemda",
      "Scheerwolde",
      "Schellinkhout",
      "Schelluinen",
      "Schermerhorn",
      "Scherpenisse",
      "Scherpenzeel",
      "Schettens",
      "Scheulder",
      "Schiedam",
      "Schiermonnikoog",
      "Schijf",
      "Schijndel",
      "Schildwolde",
      "Schimmert",
      "Schin op Geul",
      "Schinnen",
      "Schinveld",
      "Schipborg",
      "Schiphol",
      "Schiphol-Rijk",
      "Schipluiden",
      "Schokland",
      "Schoondijke",
      "Schoonebeek",
      "Schoonhoven",
      "Schoonloo",
      "Schoonoord",
      "Schoonrewoerd",
      "Schoorl",
      "Schore",
      "Schouwen-Duiveland",
      "Schouwerzijl",
      "Schraard",
      "Schuinesloot",
      "Sebaldeburen",
      "Sellingen",
      "Serooskerke",
      "Sevenum",
      "Sexbierum",
      "Sibculo",
      "Sibrandabuorren",
      "Sibrandah\xFBs",
      "Siddeburen",
      "Siebengewald",
      "Siegerswoude",
      "Sijbekarspel",
      "Silvolde",
      "Simonshaven",
      "Simpelveld",
      "Sinderen",
      "Sint Agatha",
      "Sint Annen",
      "Sint Anthonis",
      "Sint Geertruid",
      "Sint Hubert",
      "Sint Jansklooster",
      "Sint Jansteen",
      "Sint Joost",
      "Sint Kruis",
      "Sint Maarten",
      "Sint Maartensbrug",
      "Sint Maartensvlotbrug",
      "Sint Nicolaasga",
      "Sint Odili\xEBnberg",
      "Sint Pancras",
      "Sint Philipsland",
      "Sint-Annaland",
      "Sint-Maartensdijk",
      "Sint-Michielsgestel",
      "Sint-Oedenrode",
      "Sintjohannesga",
      "Sirjansland",
      "Sittard",
      "Sittard-Geleen",
      "Skingen",
      "Slagharen",
      "Slappeterp",
      "Sleen",
      "Sleeuwijk",
      "Slenaken",
      "Sliedrecht",
      "Slijk-Ewijk",
      "Slijkenburg",
      "Slochteren",
      "Slootdorp",
      "Sloten",
      "Sluis",
      "Sluiskil",
      "Smakt",
      "Smalle Ee",
      "Smallebrugge",
      "Smallingerland",
      "Smilde",
      "Snakkerburen",
      "Sneek",
      "Snelrewaard",
      "Snikzwaag",
      "Soerendonk",
      "Soest",
      "Soesterberg",
      "Someren",
      "Sommelsdijk",
      "Son en Breugel",
      "Sondel",
      "Sonnega",
      "Spaarndam",
      "Spaarndam gem. Haarlem",
      "Spanbroek",
      "Spanga",
      "Spankeren",
      "Spannum",
      "Spaubeek",
      "Spier",
      "Spierdijk",
      "Spijk",
      "Spijkenisse",
      "Spijkerboor",
      "Sprang-Capelle",
      "Sprundel",
      "Spui",
      "St. Willebrord",
      "St.-Annaparochie",
      "St.-Jacobiparochie",
      "Stad aan 't Haringvliet",
      "Stadskanaal",
      "Stampersgat",
      "Standdaarbuiten",
      "Staphorst",
      "Starnmeer",
      "Startenhuizen",
      "Stavenisse",
      "Stavoren",
      "Stede Broec",
      "Stedum",
      "Steenbergen",
      "Steendam",
      "Steenderen",
      "Steenenkamer",
      "Steensel",
      "Steenwijk",
      "Steenwijkerland",
      "Steenwijkerwold",
      "Stegeren",
      "Steggerda",
      "Stein",
      "Stein (L.)",
      "Stellendam",
      "Sterksel",
      "Stevensbeek",
      "Stevensweert",
      "Steyl",
      "Stichtse Vecht",
      "Stieltjeskanaal",
      "Stiens",
      "Stitswerd",
      "Stokkum",
      "Stolwijk",
      "Stompetoren",
      "Stoutenburg",
      "Stoutenburg Noord",
      "Stramproy",
      "Streefkerk",
      "Striep",
      "Strijbeek",
      "Strijen",
      "Strijensas",
      "Stroe",
      "Stroobos",
      "Stuifzand",
      "Sumar",
      "Surhuisterveen",
      "Surhuizum",
      "Susteren",
      "Suw\xE2ld",
      "Swalmen",
      "Sweagerbosk",
      "Sweikhuizen",
      "Swichum",
      "Swifterbant",
      "Swolgen",
      "S\xFAdwest-Frysl\xE2n",
      "Taarlo",
      "Teeffelen",
      "Teerns",
      "Tegelen",
      "Ten Boer",
      "Ten Post",
      "Ter Aar",
      "Ter Aard",
      "Ter Apel",
      "Ter Apelkanaal",
      "Ter Heijde",
      "Ter Idzard",
      "Terband",
      "Terborg",
      "Terheijden",
      "Terherne",
      "Terhole",
      "Terkaple",
      "Termunten",
      "Termunterzijl",
      "Ternaard",
      "Terneuzen",
      "Teroele",
      "Terschelling",
      "Terschuur",
      "Tersoal",
      "Terwispel",
      "Terwolde",
      "Teteringen",
      "Teuge",
      "Texel",
      "Teylingen",
      "Thesinge",
      "Tholen",
      "Thorn",
      "Tiel",
      "Tiendeveen",
      "Tienhoven",
      "Tienhoven aan de Lek",
      "Tienray",
      "Tijnje",
      "Tilburg",
      "Tilligte",
      "Tinallinge",
      "Tinte",
      "Tirns",
      "Tjalhuizum",
      "Tjalleberd",
      "Tjerkgaast",
      "Tjerkwerd",
      "Tjuchem",
      "Tolbert",
      "Toldijk",
      "Tolkamer",
      "Tollebeek",
      "Tonden",
      "Toornwerd",
      "Tricht",
      "Tripscompagnie",
      "Tubbergen",
      "Tuil",
      "Tuitjenhorn",
      "Tuk",
      "Tull en 't Waal",
      "Twello",
      "Twenterand",
      "Twijzel",
      "Twijzelerheide",
      "Twisk",
      "Tynaarlo",
      "Tytsjerk",
      "Tytsjerksteradiel",
      "Tzum",
      "Tzummarum",
      "Ubbena",
      "Ubbergen",
      "Uddel",
      "Uden",
      "Udenhout",
      "Uffelte",
      "Ugchelen",
      "Uitdam",
      "Uitgeest",
      "Uithoorn",
      "Uithuizen",
      "Uithuizermeeden",
      "Uitwellingerga",
      "Uitwijk",
      "Ulestraten",
      "Ulft",
      "Ulicoten",
      "Ulrum",
      "Ulvenhout",
      "Ulvenhout AC",
      "Ureterp",
      "Urk",
      "Urmond",
      "Ursem",
      "Usquert",
      "Utrecht",
      "Utrechtse Heuvelrug",
      "Vaals",
      "Vaassen",
      "Valburg",
      "Valkenburg",
      "Valkenburg aan de Geul",
      "Valkenswaard",
      "Valthe",
      "Valthermond",
      "Varik",
      "Varsselder",
      "Varsseveld",
      "Vasse",
      "Veelerveen",
      "Veen",
      "Veendam",
      "Veenendaal",
      "Veenhuizen",
      "Veeningen",
      "Veenoord",
      "Veere",
      "Veessen",
      "Vegelinsoord",
      "Veghel",
      "Velddriel",
      "Velden",
      "Veldhoven",
      "Velp",
      "Velsen",
      "Velsen-Noord",
      "Velsen-Zuid",
      "Velserbroek",
      "Ven-Zelderheide",
      "Venebrugge",
      "Venhorst",
      "Venhuizen",
      "Venlo",
      "Venray",
      "Vessem",
      "Vethuizen",
      "Veulen",
      "Vianen",
      "Vianen NB",
      "Vierakker",
      "Vierhouten",
      "Vierhuizen",
      "Vierlingsbeek",
      "Vierpolders",
      "Vijfheerenlanden",
      "Vijfhuizen",
      "Vijlen",
      "Vilsteren",
      "Vinkega",
      "Vinkel",
      "Vinkenbuurt",
      "Vinkeveen",
      "Visvliet",
      "Vlaardingen",
      "Vlagtwedde",
      "Vledder",
      "Vledderveen",
      "Vleuten",
      "Vlieland",
      "Vlierden",
      "Vlijmen",
      "Vlissingen",
      "Vlist",
      "Vlodrop",
      "Voerendaal",
      "Vogelenzang",
      "Vogelwaarde",
      "Volendam",
      "Volkel",
      "Vollenhove",
      "Vondelingenplaat Rotterdam",
      "Voorburg",
      "Voorhout",
      "Voorne aan Zee",
      "Voorschoten",
      "Voorst",
      "Voorthuizen",
      "Vorchten",
      "Vorden",
      "Vorstenbosch",
      "Vortum-Mullem",
      "Vragender",
      "Vredenheim",
      "Vredepeel",
      "Vreeland",
      "Vries",
      "Vriescheloo",
      "Vriezenveen",
      "Vroomshoop",
      "Vrouwenakker",
      "Vrouwenparochie",
      "Vrouwenpolder",
      "Vught",
      "Vuren",
      "Waadhoeke",
      "Waaksens",
      "Waal",
      "Waalre",
      "Waalwijk",
      "Waarde",
      "Waardenburg",
      "Waarder",
      "Waardhuizen",
      "Waarland",
      "Waaxens",
      "Wachtum",
      "Waddinxveen",
      "Wadenoijen",
      "Wagenberg",
      "Wagenborgen",
      "Wageningen",
      "Walem",
      "Walsoorden",
      "Wamel",
      "Wanneperveen",
      "Wanroij",
      "Wanssum",
      "Wapenveld",
      "Wapse",
      "Wapserveen",
      "Warder",
      "Warffum",
      "Warfhuizen",
      "Warfstermolen",
      "Warmenhuizen",
      "Warmond",
      "Warns",
      "Warnsveld",
      "Warstiens",
      "Warten",
      "Waskemeer",
      "Waspik",
      "Wassenaar",
      "Wateren",
      "Watergang",
      "Waterhuizen",
      "Wateringen",
      "Waterland",
      "Waterlandkerkje",
      "Waverveen",
      "Wedde",
      "Weerselo",
      "Weert",
      "Weesp",
      "Wehe-den Hoorn",
      "Wehl",
      "Weidum",
      "Weiteveen",
      "Wekerom",
      "Well",
      "Well L",
      "Wellerlooi",
      "Welsum",
      "Wemeldinge",
      "Wenum Wiesel",
      "Wergea",
      "Werkendam",
      "Werkhoven",
      "Wernhout",
      "Wervershoof",
      "Wesepe",
      "Wessem",
      "West Betuwe",
      "West Maas en Waal",
      "West-Graftdijk",
      "West-Terschelling",
      "Westbeemster",
      "Westbroek",
      "Westdorp",
      "Westdorpe",
      "Westendorp",
      "Westerbeek",
      "Westerbork",
      "Westerbroek",
      "Westeremden",
      "Westergeast",
      "Westerhaar-Vriezenveensewijk",
      "Westerhoven",
      "Westerkwartier",
      "Westerland",
      "Westerlee",
      "Westernieland",
      "Westerveld",
      "Westervelde",
      "Westervoort",
      "Westerwijtwerd",
      "Westerwolde",
      "Westhem",
      "Westhoek",
      "Westkapelle",
      "Westknollendam",
      "Westland",
      "Westmaas",
      "Weststellingwerf",
      "Westwoud",
      "Westzaan",
      "Wetering",
      "Weteringbrug",
      "Wetsens",
      "Wetsinge",
      "Weurt",
      "Wezep",
      "Wezup",
      "Wezuperbrug",
      "Wichmond",
      "Wier",
      "Wierden",
      "Wieringerwaard",
      "Wieringerwerf",
      "Wierum",
      "Wijchen",
      "Wijckel",
      "Wijdemeren",
      "Wijdenes",
      "Wijdewormer",
      "Wijhe",
      "Wijk aan Zee",
      "Wijk bij Duurstede",
      "Wijk en Aalburg",
      "Wijlre",
      "Wijnaldum",
      "Wijnandsrade",
      "Wijnbergen",
      "Wijngaarden",
      "Wijnjewoude",
      "Wijster",
      "Wilbertoord",
      "Wildervank",
      "Wilhelminadorp",
      "Wilhelminaoord",
      "Willemsoord",
      "Willemstad",
      "Wilnis",
      "Wilp",
      "Wilsum",
      "Winde",
      "Windraak",
      "Winkel",
      "Winneweer",
      "Winschoten",
      "Winssen",
      "Winsum",
      "Wintelre",
      "Winterswijk",
      "Winterswijk Brinkheurne",
      "Winterswijk Corle",
      "Winterswijk Henxel",
      "Winterswijk Huppel",
      "Winterswijk Kotten",
      "Winterswijk Meddo",
      "Winterswijk Miste",
      "Winterswijk Ratum",
      "Winterswijk Woold",
      "Wirdum",
      "Wissenkerke",
      "Witharen",
      "Witmarsum",
      "Witte Paarden",
      "Wittelte",
      "Wittem",
      "Witteveen",
      "Wiuwert",
      "Wjelsryp",
      "Woensdrecht",
      "Woerden",
      "Woerdense Verlaat",
      "Wognum",
      "Woldendorp",
      "Wolfheze",
      "Wolphaartsdijk",
      "Wolsum",
      "Woltersum",
      "Wolvega",
      "Wommels",
      "Wons",
      "Workum",
      "Wormer",
      "Wormerland",
      "Wormerveer",
      "Woubrugge",
      "Woudbloem",
      "Woudenberg",
      "Woudrichem",
      "Woudsend",
      "Wouw",
      "Wouwse Plantage",
      "Wyns",
      "Wytgaard",
      "W\xE2ltersw\xE2ld",
      "W\xE2nswert",
      "Yde",
      "Yerseke",
      "Ypecolsga",
      "Ysbrechtum",
      "Ysselsteyn",
      "Zaamslag",
      "Zaandam",
      "Zaandijk",
      "Zaanstad",
      "Zalk",
      "Zaltbommel",
      "Zandberg",
      "Zandeweer",
      "Zandhuizen",
      "Zandpol",
      "Zandvoort",
      "Zeddam",
      "Zeegse",
      "Zeeland",
      "Zeerijp",
      "Zeewolde",
      "Zegge",
      "Zegveld",
      "Zeijen",
      "Zeijerveen",
      "Zeijerveld",
      "Zeist",
      "Zelhem",
      "Zenderen",
      "Zennewijnen",
      "Zetten",
      "Zevenaar",
      "Zevenbergen",
      "Zevenbergschen Hoek",
      "Zevenhoven",
      "Zevenhuizen",
      "Zierikzee",
      "Zieuwent",
      "Zijderveld",
      "Zijdewind",
      "Zijldijk",
      "Zoelen",
      "Zoelmond",
      "Zoetermeer",
      "Zoeterwoude",
      "Zonnemaire",
      "Zorgvlied",
      "Zoutelande",
      "Zoutkamp",
      "Zuid-Beijerland",
      "Zuid-Holland",
      "Zuid-Scharwoude",
      "Zuidbroek",
      "Zuiddorpe",
      "Zuidermeer",
      "Zuiderwoude",
      "Zuidhorn",
      "Zuidlaarderveen",
      "Zuidland",
      "Zuidlaren",
      "Zuidoostbeemster",
      "Zuidplas",
      "Zuidschermer",
      "Zuidveen",
      "Zuidveld",
      "Zuidvelde",
      "Zuidwolde",
      "Zuidzande",
      "Zuilichem",
      "Zuna",
      "Zundert",
      "Zurich",
      "Zutphen",
      "Zuurdijk",
      "Zwaag",
      "Zwaagdijk-Oost",
      "Zwaagdijk-West",
      "Zwaanshoek",
      "Zwammerdam",
      "Zwanenburg",
      "Zwartebroek",
      "Zwartemeer",
      "Zwartewaal",
      "Zwartewaterland",
      "Zwartsluis",
      "Zweeloo",
      "Zweins",
      "Zwiggelte",
      "Zwijndrecht",
      "Zwinderen",
      "Zwolle",
      "de Hoef",
      "de Lutte",
      "de Wijk",
      "de Woude"
    ]
  };

  // src/locations.ts
  var normalize = (s) => s.normalize("NFKD").replace(new RegExp("\\p{M}", "gu"), "").replace(/[’‘]/g, "'").replace(/[‐‑–—]/g, "-").toLowerCase().trim().replace(/\s+/g, " ");
  var countries = /* @__PURE__ */ new Set([
    "netherlands",
    "the netherlands",
    "nederland",
    "nl",
    "nld",
    "niederlande",
    "die niederlande",
    "pays-bas",
    "paises bajos",
    "paesi bassi",
    "nederland (nl)"
  ]);
  var provinces = new Set(
    [
      "Groningen",
      "Friesland",
      "Frysl\xE2n",
      "Drenthe",
      "Overijssel",
      "Flevoland",
      "Gelderland",
      "Utrecht",
      "Noord-Holland",
      "Zuid-Holland",
      "Zeeland",
      "Noord-Brabant",
      "Limburg",
      "North Holland",
      "South Holland",
      "North Brabant",
      "North-Holland",
      "South-Holland",
      "North-Brabant",
      "Noord Holland",
      "Zuid Holland",
      "Noord Brabant"
    ].map(normalize)
  );
  var towns = new Set(
    [
      ...places_nl_default.names,
      "The Hague",
      "Den Haag",
      "Den Bosch",
      "s-Hertogenbosch",
      "s-Gravenhage",
      "Haarlemmermeer",
      "Amsterdam Zuidoost",
      "Amsterdam-Zuidoost",
      "Amsterdam Zuid",
      "Rotterdam Botlek",
      "Rotterdam Europoort",
      "Rotterdam Maasvlakte",
      "Utrecht Area",
      "Schiphol Airport",
      "Eindhoven Airport",
      "Amsterdam Airport Schiphol",
      "Randstad",
      "Randstad Region",
      "Randstad Area",
      "Brainport Eindhoven",
      "Greater Rotterdam The Hague Area",
      "Rotterdam The Hague Metropolitan Area",
      "Amsterdam Metropolitan Area",
      "Metropoolregio Amsterdam",
      "Twente",
      "Regio Twente"
    ].map(normalize)
  );
  var shared = new Set(
    [
      "Aalst",
      "Beek",
      "Brakel",
      "Deurne",
      "Elst",
      "Halle",
      "Haren",
      "Hasselt",
      "Herten",
      "Heusden",
      "Kessel",
      "Limburg",
      "Linden",
      "Mechelen",
      "Meeuwen",
      "Middelburg",
      "Nieuwpoort",
      "Putte",
      "Rutten",
      "Schore",
      "Veulen",
      "Walem",
      "Weert",
      "Westkapelle",
      "Zwijndrecht"
    ].map(normalize)
  );
  for (const ambiguous of ["america", "europe", "eur", "remote", "hybrid", "on-site"])
    towns.delete(ambiguous);
  var arrangement = /(?:\s*\((?:hybrid|hybride|remote|on[ -]?site|op locatie|op afstand|thuiswerk|fully remote)\)|\s+-\s+(?:remote|hybrid|on[ -]?site))$/;
  function inNetherlands(raw) {
    const value = raw.replace(arrangement, "").trim().replace(/^(?:remote|hybrid|on[ -]?site|op afstand|hybride)\s*(?:in |[:,-]\s*|\((.+)\)$)/, "$1").replace(/\s+\((?:netherlands|nederland|nl)\)$/, ", netherlands");
    const parts = value.split(/\s*,\s*/);
    const last = parts[parts.length - 1];
    if (countries.has(last)) return true;
    if (parts.length > 1)
      return parts.length === 2 && provinces.has(last) && towns.has(parts[0]) && !(shared.has(last) && shared.has(parts[0]));
    if (shared.has(value)) return false;
    if (provinces.has(value) || towns.has(value)) return true;
    const metro = value.match(/^(?:greater )?(.+?) (?:metropolitan area|area|region)$/) ?? value.match(/^(?:regio |omgeving |groot-|metropoolregio )(.+)$/);
    return !!metro && towns.has(metro[1]) && !shared.has(metro[1]);
  }
  function dutchLocation(s) {
    const value = normalize(s).split(/\s*[·•|]\s*/)[0];
    if (!value || value.length > 180) return false;
    return value.split(/\s*(?:;|\/)\s*|\s+(?:or|of)\s+/).some(inNetherlands);
  }

  // src/cards.ts
  var COMPONENT = [
    '[data-view-name="job-card"]',
    '[data-view-name="jobs-search-job-card"]',
    '[data-view-name="job-search-job-card"]',
    '[componentkey^="job-card-component-ref-"]',
    '[data-component-key^="job-card-component-ref-"]',
    '[data-testid="job-card"]',
    '[data-testid="job-list-item"]'
  ].join(",");
  var CARD = [
    COMPONENT,
    "[data-occludable-job-id]",
    "li.scaffold-layout__list-item[data-job-id]",
    ".job-card-container",
    ".job-card-job-posting-card-wrapper",
    ".job-card-list",
    ".jobs-search-results-list__list-item",
    ".jobs-search-results__list-item",
    ".base-card.job-search-card",
    '.base-search-card[data-entity-urn*="jobPosting"]',
    ".job-search-card",
    ".job-search-card--active",
    ".jobs-search__results-list > li",
    '.reusable-search__result-container:has(a[href*="/jobs/view/"])'
  ].join(",");
  var COMPANY = [
    ".job-card-container__primary-description",
    ".job-card-container__company-name",
    ".job-card-list__company-name",
    ".job-card-search__company-name",
    ".job-card__company-name",
    ".base-search-card__subtitle",
    ".artdeco-entity-lockup__subtitle",
    ".entity-result__primary-subtitle",
    "[data-test-job-card-company-name]",
    '[data-testid="job-card-company-name"]',
    '[data-testid="company-name"]',
    '[data-view-name="job-card-company-name"]',
    ".job-card-container__company-link",
    'a[href*="/company/"]'
  ].join(",");
  var SINGLE = [
    ".job-details-jobs-unified-top-card__company-name",
    ".jobs-unified-top-card__company-name",
    ".topcard__org-name-link",
    ".jobs-details-top-card__company-url",
    '[data-view-name="job-details-company-name"]',
    '[data-testid="job-details-company-name"]'
  ].join(",");
  function clean(text) {
    return (text || "").replace(/[\u200b-\u200f\ufeff]/g, "").trim().replace(/\s+/g, " ");
  }
  function textOf(el) {
    if (!el.childElementCount) return clean(el.textContent);
    const copy = el.cloneNode(true);
    copy.querySelectorAll(".visually-hidden,.sr-only,[hidden],svg,button,[data-ind-job-badge]").forEach((n) => n.remove());
    return clean(copy.textContent);
  }
  function valid(s) {
    return !!s && s.length <= 240 && !/^(?:promoted|viewed|saved|easy apply|reposted|sponsored|hybrid|on-site|remote|solliciteer|actively recruiting|jobs?|full-time|part-time|\d+ (?:hours?|days?|weeks?|months?|minutes?) ago)$/i.test(
      s
    );
  }
  var isLocation = (s) => /(?:,\s*(?:Netherlands|Nederland|North Holland|South Holland|Noord-Holland|Zuid-Holland)|\((?:Hybrid|Remote|On[- ]site|Hybride|Op locatie|Op afstand)\)|^(?:Netherlands|Nederland|Amsterdam|Rotterdam|Eindhoven|Utrecht|The Hague|Den Haag)$)/i.test(
    s
  );
  function employer(s) {
    const parts = s.split(/\s+[·•]\s+/);
    return parts.length > 1 && parts.slice(1).some((p) => isLocation(p) || dutchLocation(p)) ? parts[0].trim() : s;
  }
  function company(root) {
    const explicit = Array.from(root.querySelectorAll(COMPANY));
    for (const node of explicit.sort((a, b) => Number(a.matches("a")) - Number(b.matches("a")))) {
      const child = node.querySelector('a[href*="/company/"],[dir="ltr"],[dir="auto"]');
      const name = employer(child && textOf(child) || textOf(node));
      if (valid(name)) return [node, name];
    }
    const lines = Array.from(root.querySelectorAll('p,[dir="ltr"],[dir="auto"],span')).filter(
      (el) => !el.closest("button,svg,[hidden],.visually-hidden") && !el.matches("[data-ind-job-badge]")
    );
    const logos = root.querySelectorAll('img[alt],figure[aria-label],[role="img"][aria-label]');
    for (const img of logos) {
      const alt = clean(img.getAttribute("alt") || img.getAttribute("aria-label"));
      const logo = alt.replace(/^(?:(?:company )?logo (?:of|for|van)(?:,)?\s*|(?:bedrijfs)?logo[: ]+)/i, "").replace(/(?:['’]s)? (?:company )?logo\.?$/i, "").replace(/\.$/, "");
      if (!valid(logo)) continue;
      const line = lines.find(
        (el) => employer(clean(el.textContent)).replace(/\.$/, "").toLowerCase() === logo.toLowerCase()
      );
      if (line) return [line, employer(clean(line.textContent))];
    }
    if (root.matches(COMPONENT) || root.querySelector(COMPONENT)) {
      const ps = lines.filter((el) => el.matches("p") && textOf(el));
      const title = root.querySelector('a[href*="/jobs/view/"],[role=heading],h2,h3,strong');
      const first = ps[0];
      if (!first) return;
      const separate = title && !first.contains(title) && !title.contains(first) && !!(title.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING);
      const i = separate ? 0 : 1;
      const candidate = ps[i], location2 = ps[i + 1];
      if (!candidate) return;
      const line = textOf(candidate), name = employer(line);
      const hasHeading = title && (first.contains(title) || title.contains(first) || textOf(first) === textOf(title) || separate);
      const hasLocation = location2 && isLocation(textOf(location2));
      const dismissal = clean(
        root.querySelector('button[aria-label^="Dismiss "]')?.getAttribute("aria-label")
      );
      const expected = dismissal.match(/^Dismiss (.+) job$/i)?.[1].toLowerCase();
      const matchesTitle = (node) => textOf(node).replace(/\s*\(Verified job\)$/i, "").trim().toLowerCase() === expected;
      const hasTitleLabel = i === 1 && location2 && valid(textOf(location2)) && expected && (matchesTitle(first) || Array.from(first.children).some(matchesTitle));
      if ((hasLocation || hasTitleLabel || name !== line || hasHeading && location2) && valid(name) && !/[·]|\b(?:geleden|ago)\b|,\s*(Netherlands|Nederland)$/i.test(name))
        return [candidate, name];
    }
  }
  var LOCATION = [
    "[data-job-location]",
    '[data-testid="job-location"]',
    "[data-test-job-location]",
    '[data-view-name="job-location"]',
    '[itemprop="jobLocation"]',
    ".job-card-container__location",
    ".job-card-list__location",
    ".job-search-card__location",
    ".job-card__location",
    ".job-card-container__metadata-item",
    ".artdeco-entity-lockup__caption",
    ".job-card-container__metadata-wrapper",
    ".entity-result__secondary-subtitle",
    ".job-details-jobs-unified-top-card__primary-description-container",
    ".jobs-unified-top-card__primary-description",
    ".jobs-unified-top-card__bullet",
    ".topcard__flavor--bullet"
  ].join(",");
  var TOP = '.job-details-jobs-unified-top-card__container--two-pane,.job-details-jobs-unified-top-card,.jobs-unified-top-card,.top-card-layout,.job-details-jobs-unified-top-card__container,[data-view-name="job-details"],[data-testid="job-details"]';
  function here(root, anchor, detail = false) {
    const field = root.querySelector(LOCATION);
    const code = root.getAttribute("data-country-code") || field?.getAttribute("data-country-code") || field?.querySelector('[itemprop="addressCountry"]')?.getAttribute("content");
    if (code) return dutchLocation(code);
    const explicit = root.getAttribute("data-job-location") || field?.getAttribute("data-job-location") || field && textOf(field);
    if (explicit) return dutchLocation(explicit);
    const inline = textOf(anchor).split(/\s+[·•]\s+/)[1];
    if (inline) return dutchLocation(inline);
    if (detail) return false;
    for (const el of root.querySelectorAll('p,small,span,li,[dir="ltr"],[dir="auto"]')) {
      if (anchor.contains(el) || el.contains(anchor) || !(anchor.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) || el.closest("button,svg,[hidden],.visually-hidden,.sr-only,[data-ind-job-badge]"))
        continue;
      const line = textOf(el);
      if (line) return dutchLocation(line);
    }
    return false;
  }
  function findCards() {
    const found = [];
    let skipped2 = 0;
    const covered = /* @__PURE__ */ new Set();
    for (const el of document.querySelectorAll(CARD)) {
      let ancestor = el.parentElement;
      while (ancestor && !covered.has(ancestor)) ancestor = ancestor.parentElement;
      if (ancestor) continue;
      const foundName = company(el);
      if (!foundName) continue;
      let [anchor, name] = foundName;
      const kvk = el.getAttribute("data-kvk-number") || el.querySelector("[data-kvk-number]")?.getAttribute("data-kvk-number") || "";
      const query = /^\d{8}$/.test(kvk) ? { name, kvk } : { name };
      if (anchor.matches("a") && anchor.parentElement?.matches("h4,span,.artdeco-entity-lockup__subtitle"))
        anchor = anchor.parentElement;
      const root = el.closest("li") || el;
      const cardRoot = root !== el && root.querySelectorAll('[data-occludable-job-id], [componentkey^="job-card-component-ref-"]').length > 1 ? el : root;
      if (covered.has(cardRoot)) continue;
      covered.add(cardRoot);
      if (!here(cardRoot, anchor)) {
        skipped2++;
        continue;
      }
      found.push({
        root: cardRoot,
        anchor,
        query,
        key: JSON.stringify([name.toLowerCase(), kvk]),
        detail: false
      });
    }
    for (const anchor of document.querySelectorAll(SINGLE)) {
      if (anchor.closest(CARD) || anchor.parentElement?.closest(SINGLE)) continue;
      const name = textOf(anchor);
      const top = anchor.closest(TOP) || anchor.parentElement;
      if (valid(name) && top && !top.querySelector(CARD) && here(top, anchor, true))
        found.push({
          root: anchor,
          anchor,
          query: { name },
          key: JSON.stringify([name.toLowerCase(), ""]),
          detail: true
        });
    }
    return { cards: found, skipped: skipped2 };
  }

  // src/language.ts
  var labels = {
    required: [
      "Dutch required",
      "The posting asks for Dutch proficiency. Check the quoted wording for the level."
    ],
    english: [
      "English OK",
      "The posting accepts English alone or describes Dutch as optional alongside English. Check for other qualifications."
    ],
    optional: [
      "Dutch optional",
      "Dutch looks optional. The posting does not clearly confirm that English alone is enough."
    ],
    mentioned: [
      "English mentioned",
      "The posting mentions English but does not establish whether Dutch is required."
    ],
    review: [
      "Check wording",
      "The language conditions are ambiguous, conditional or conflicting. Review the wording before deciding."
    ],
    silent: [
      "Not stated",
      "No clear language requirement was found in the loaded description. Check the full posting."
    ],
    unchecked: [
      "Not checked",
      "Select this job on LinkedIn to load its description. Expand the text if needed."
    ]
  };
  var unchecked = { kind: "unchecked", evidence: [] };
  var dutch = /\b(?:dutch|nederlands(?:e|talig[e]?)?)\b/;
  var english = /\b(?:english|engels[e]?)\b/;
  var optional = /\b(?:optional|preferred|preferably|desirable|nice to have|would be nice|advantage(?:ous)?|bonus|asset|plus|helpful|beneficial|appreciated|ideally|prefer|a preference|not (?:strictly |a |an |necessarily )?(?:needed|necessary|required|essential|mandatory|must|requirement|prerequisite|obligatory)|no (?:hard )?requirement|without (?:speaking )?dutch|no (?:prior |knowledge of |need (?:to speak |for ))?dutch|(?:don't|do not|doesn't|does not|won't|will not) (?:need|have|require)|niet (?:strikt )?(?:nodig|vereist|verplicht|noodzakelijk)|geen (?:harde )?(?:eis|vereiste|must|kennis van)|hoeft geen|pre|meerwaarde|pluspunt|voorkeur|wenselijk|mooi meegenomen|optioneel)\b/;
  var required = /\b(?:mandatory|must|need(?:ed)?|necessary|require(?:d|ment|s)?|essential|obligatory|prerequisite|non negotiable|fluen(?:cy|t|tly)|native|proficien(?:t|cy)|command of|basic understanding of|knowledge of|excellent|good|strong|speak(?:ing)?|conversational|communicate in|verplicht|vereist[e]?|noodzakelijk|eis|moet|nodig|beheers(?:ing|t)|spreekt|spreken|communiceren in het|communiceert in het|vloeiend|uitstekend[e]?|moedertaal|nederlandstalig[e]?|[abc][12])\b/;
  var englishAlone = /\b(?:english (?:alone |only )?(?:(?:is|will be) )?(?:enough|sufficient|suffices|is all you need)|english only (?:speakers |candidates |applicants )?(?:are )?(?:welcome|accepted|ok|fine|role|position)|english (?:alone )?will do|only english (?:is )?(?:needed|required)|(?:only need to|only have to) speak english|engels (?:alleen )?(?:is voldoende|volstaat)|alleen engels (?:is )?(?:nodig|vereist))\b/;
  var englishRole = /\b(?:working language|company language|business language|office language|voertaal|werktaal|communicatietaal|communicat(?:e|ion)|communiceert|communiceren|written and spoken|communicator|working in english|work in english|english speaking)\b/;
  var alternative = /\b(?:english or dutch|dutch or english|engels of nederlands|nederlands of engels)\b/;
  var uncertain = /\b(?:willing(?:ness)? to learn|learn dutch|bereid .{0,30}leren|leren van|if|unless|except|depending|tenzij|mits|afhankelijk|not enough|not sufficient|onvoldoende|and\/or|en\/of)\b/;
  var otherLanguage = /\b(?:german|french|spanish|italian|portuguese|mandarin|polish|arabic|duits|frans|spaans|italiaans)\b/;
  function quote(text) {
    if (text.length <= 240) return text;
    const start = Math.max(0, text.search(/\b(?:dutch|english|nederlands\w*|engels\w*|nl)\b/i) - 90);
    return (start ? "\u2026" : "") + text.slice(start, start + 240) + (start + 240 < text.length ? "\u2026" : "");
  }
  function assess(text, full = true) {
    const hits = /* @__PURE__ */ new Map();
    for (const raw of text.slice(0, 9e4).split(/[\n;•]+|(?<=[.!?])\s+/)) {
      const line = raw.trim().replace(/\s+/g, " ");
      if (!line) continue;
      const normalized = line.toLowerCase().normalize("NFD").replace(new RegExp("\\p{M}", "gu"), "").replace(/[’‘]/g, "'").replace(/[-–—]/g, " ").replace(/\bnl(?=\s+(?:is (?:een|a)|vereist|verplicht|required|mandatory|[abc][12])\b)/g, "dutch").replace(/\s+/g, " ");
      if (otherLanguage.test(normalized) && required.test(normalized) && !optional.test(normalized)) {
        hits.set("other", quote(line));
      }
      if (!dutch.test(normalized) && !english.test(normalized)) continue;
      const note = (key) => {
        if (!hits.has(key)) hits.set(key, quote(line));
      };
      for (const part of normalized.split(
        /(?:,\s*|\s+(?:but|maar|while|whereas)\s+|\s*\(\s*|\s+(?:and|en)\s+(?=(?:dutch|nederlands)\s+(?:is|would|preferred|optional|a |een )))(?=(?:the |speaking |knowledge of )?(?:dutch|english|nederlands|engels)\b)/
      )) {
        const en = english.test(part);
        const nl = dutch.test(part) && !/\bdutch (?:market|office|company|companies|team|law|contract|culture|residen\w*|citizen\w*|nationality|passport|work permit|customers|clients|employer|bank|railways|startup|start up|courses|lessons|classes|headquarters|industry)\b|\bnederlandse (?:markt|bedrijf|nationaliteit|klanten|wet|organisatie)\b/.test(
          part
        );
        if (!en && !nl) continue;
        if (/\b(?:not optional|not negotiable|niet optioneel)\b/.test(part) && nl) {
          note("required");
          continue;
        }
        if (/\b(?:not just|not only|not a plus|not preferred|no english|geen engels|english (?:is )?not|english only (?:candidates |speakers )?(?:are )?not|do not (?:accept|apply)|cannot|can't|zonder (?:kennis van )?nederlands)\b/.test(
          part
        ) || /\b(?:cv|resume|cover letter|application)\b.{0,40}\b(?:english or dutch|dutch or english)\b/.test(
          part
        ) || uncertain.test(part) || nl && /\b(?:or|of)\s+(?:german|french|duits|frans)\b/.test(part)) {
          note("caution");
          continue;
        }
        if (en && (englishAlone.test(part) || alternative.test(part) && !otherLanguage.test(part))) {
          note("alone");
          if (!nl || alternative.test(part)) continue;
        }
        if (en && !/\b(?:cv|resume|cover letter|application|apply|motivation letter)\b/.test(part) && (required.test(part) || englishRole.test(part)) && !optional.test(part) && !/\b(?:not|niet|no)\b/.test(part))
          note("working");
        else if (en) note("mention");
        if (!nl) continue;
        if (/\b(?:not required|optional|nice to have|plus)\b.+\b(?:but|however|maar)\b.+\b(?:must|mandatory|required|vereist|verplicht)\b/.test(
          part
        )) {
          note("caution");
          continue;
        }
        if (optional.test(part) || hits.has("working") && /^dutch is not[.!]?$/.test(part))
          note("optional");
        else if (/\b(?:not|no|geen|niet|unlikely|may|sometimes|possibly|might)\b/.test(part) || /\bdutch\s*\/\s*english|\benglish\s*\/\s*dutch/.test(part))
          note("caution");
        else if (required.test(part) || /^(?:languages?|taal|talen)\s*:\s*(?:dutch|nederlands)\b/.test(part))
          note("required");
        else note("vague");
      }
    }
    const has = (key) => hits.has(key);
    let kind;
    if (has("required")) kind = has("optional") || has("alone") ? "review" : "required";
    else if (has("caution") || has("other") && (has("alone") || has("working") || has("optional")))
      kind = "review";
    else if (has("alone") || has("working") && has("optional")) kind = "english";
    else if (has("optional")) kind = "optional";
    else if (has("vague")) kind = "review";
    else if (has("mention") || has("working")) kind = "mentioned";
    else if (!full) return unchecked;
    else kind = "silent";
    const keys = ["required", "alone", "optional", "caution", "working", "other", "vague", "mention"];
    if (kind !== "review") hits.delete("other");
    const evidence = [...new Set(keys.flatMap((k) => hits.has(k) ? [hits.get(k)] : []))].slice(0, 3);
    return { kind, evidence, partial: !full };
  }

  // src/description.ts
  var descriptionFields = [
    "#job-details",
    ".jobs-description__content",
    ".jobs-description-content__text",
    ".show-more-less-html__markup",
    ".description__text",
    ".jobs-box__html-content",
    '[data-testid="job-description"]',
    '[data-view-name="job-description"]',
    "[data-job-description]"
  ].join(",");
  var cardFields = [
    descriptionFields,
    ".job-card-container__description",
    ".job-card-list__description",
    ".job-search-card__snippet",
    '[data-testid="job-snippet"]',
    "[data-job-snippet]",
    ".job-card-container__snippet",
    '[data-testid="job-card-description"]'
  ].join(",");
  var titleFields = 'a[href*="/jobs/view/"],h3,.job-card-list__title,.job-card-container__link,[data-testid="job-title"]';
  var ids = '[data-job-id],[data-occludable-job-id],[componentkey^="job-card-component-ref-"],[data-component-key^="job-card-component-ref-"],[data-entity-urn*="jobPosting"],a[href*="/jobs/view/"]';
  var valid2 = (s) => s?.match(/^\d+$/)?.[0];
  var jobLink = (href) => href?.match(/\/jobs\/view\/(?:[^/?#]*-)?(\d+)(?=[/?#]|$)/)?.[1];
  function idOf(el) {
    return valid2(el.getAttribute("data-job-id")) ?? valid2(el.getAttribute("data-occludable-job-id")) ?? (el.getAttribute("componentkey") || el.getAttribute("data-component-key"))?.match(
      /^job-card-component-ref-(\d+)$/
    )?.[1] ?? el.getAttribute("data-entity-urn")?.match(/jobPosting:(\d+)$/)?.[1] ?? jobLink(el.getAttribute("href"));
  }
  function cardNumber(c) {
    if (c.detail) return detailId(c.anchor);
    const candidates = [c.root, ...c.root.querySelectorAll(ids)].map(idOf).filter(Boolean);
    return new Set(candidates).size === 1 ? candidates[0] : void 0;
  }
  function detailId(section) {
    const url2 = new URL(location.href);
    const current = valid2(url2.searchParams.get("currentJobId")) ?? jobLink(url2.pathname);
    let id;
    for (let parent = section; parent && parent !== document.body; parent = parent.parentElement) {
      id = idOf(parent);
      if (id) break;
      const links = [...parent.querySelectorAll('a[href*="/jobs/view/"]')].filter(
        (a) => !a.closest(CARD) && !a.closest('[hidden],[aria-hidden="true"]')
      );
      const unique = new Set(links.map(idOf).filter(Boolean));
      if (unique.size > 1) return;
      if (unique.size === 1) {
        id = [...unique][0];
        break;
      }
    }
    if (!id && jobLink(url2.pathname)) id = jobLink(url2.pathname);
    return id && (!current || current === id) ? id : void 0;
  }
  function plain(node) {
    const copy = node.cloneNode(true);
    copy.querySelectorAll(
      'script,style,button,svg,[hidden],[aria-hidden="true"],.visually-hidden,.sr-only,[data-ind-job-badge]'
    ).forEach((e) => e.remove());
    copy.querySelectorAll("br,p,li,div,h1,h2,h3,h4,section").forEach((e) => e.after("\n"));
    return (copy.textContent || "").replace(/[\u200b-\u200f\ufeff]/g, "").trim();
  }
  function currentDescription() {
    const headings = [...document.querySelectorAll('h2,h3,[role="heading"]')].filter(
      (h) => /^(?:about (?:the|this) job|over (?:de|deze) (?:vacature|functie)|vacaturetekst|functiebeschrijving|job description)$/i.test(
        h.textContent?.trim() || ""
      )
    );
    const sections = [
      ...document.querySelectorAll(descriptionFields),
      ...headings.map((h) => {
        let p = h.parentElement;
        if (p && p.textContent?.trim() === h.textContent?.trim()) p = p.parentElement;
        return p;
      })
    ];
    for (const el of sections) {
      if (!el || el.closest(CARD + ', [hidden],[aria-hidden="true"],[aria-busy="true"]') || el.querySelector(CARD) || !el.getClientRects().length)
        continue;
      const id = detailId(el);
      if (!id) continue;
      const text = plain(el).replace(
        /^(?:about (?:the|this) job|over (?:de|deze) (?:vacature|functie)|vacaturetekst|functiebeschrijving|job description)\s*/i,
        ""
      ).trim();
      if (text) return { id, text, el };
    }
  }
  function cardSignal(card) {
    if (card.detail) return unchecked;
    const snippets = [...card.root.querySelectorAll(cardFields)].filter(
      (el) => !el.closest('[hidden],[aria-hidden="true"]')
    );
    const title = card.root.querySelector(titleFields) ?? card.root.querySelector("p");
    const lines = snippets.map(plain);
    if (title && !title.contains(card.anchor)) lines.unshift(plain(title));
    return assess(
      lines.join("\n"),
      snippets.some((el) => el.matches(descriptionFields) && !!plain(el))
    );
  }
  var read = /* @__PURE__ */ new Map();
  var prior;
  var scheduled = 0;
  function forgetDescriptions() {
    clearTimeout(scheduled);
    scheduled = 0;
    prior = void 0;
    lastResult = void 0;
    read.clear();
  }
  function languageResults(cards2, queue2) {
    const selected = currentDescription();
    const numbers = cards2.map(cardNumber);
    if (selected && numbers.includes(selected.id)) {
      if (prior?.el === selected.el && prior.text === selected.text && prior.id !== selected.id) {
        clearTimeout(scheduled);
        scheduled = 0;
      } else if (prior?.id !== selected.id || prior.text !== selected.text || prior.el !== selected.el) {
        prior = selected;
        lastResult = void 0;
        clearTimeout(scheduled);
        scheduled = window.setTimeout(() => {
          scheduled = 0;
          queue2();
        }, 240);
      } else if (!scheduled) {
        if (!lastResult) {
          lastResult = assess(selected.text);
          read.set(selected.id, lastResult);
          if (read.size > 350) read.delete(read.keys().next().value);
        }
      }
    }
    return cards2.map((card, i) => {
      const inline = cardSignal(card), id = numbers[i], full = id ? read.get(id) : void 0;
      if (!full || !inline.evidence.length) return full || inline;
      if (inline.kind === "required" && ["english", "optional"].includes(full.kind) || full.kind === "required" && ["english", "optional"].includes(inline.kind)) {
        return { kind: "review", evidence: [...full.evidence, ...inline.evidence].slice(0, 4) };
      }
      if (inline.kind === "required" && full.kind !== "review" && full.kind !== "required" || full.kind === "silent")
        return inline;
      return full;
    });
  }
  var lastResult;

  // src/badge.ts
  var sheet = new CSSStyleSheet();
  sheet.replaceSync(`
:host{all:initial!important;display:inline!important;position:relative!important;vertical-align:middle!important;margin:1px 0 2px 6px!important;z-index:3!important;line-height:normal!important;color-scheme:light dark!important}
*{box-sizing:border-box;letter-spacing:normal;white-space:normal;text-align:left;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}
button{cursor:pointer;border:0}
.badge,.language{display:inline-flex;align-items:center;padding:3px 6px 3px 5px;gap:4px;min-height:20px;border-radius:6px;white-space:nowrap;font-size:11.5px;font-weight:650;line-height:15px;vertical-align:middle;background:var(--bg);color:var(--ink);box-shadow:inset 0 0 0 .7px color-mix(in srgb,var(--ink) 20%,transparent)}
.language:hover,.language[aria-expanded=true],.badge:hover,.badge[aria-expanded=true]{box-shadow:inset 0 0 0 1px currentColor}
button:focus-visible,a:focus-visible{outline:2px solid #187bd1;outline-offset:2px}
.listed{--bg:#10723e;--ink:#ffffff}
.related{--bg:#cdf5ea;--ink:#006052}
.possible{--bg:#fff1d1;--ink:#804b05}
.checking{--bg:#e4effe;--ink:#215793}
.none{--bg:#edf0f3;--ink:#495866}
.symbol{font:700 13px/13px system-ui}
.language{margin-left:4px;gap:4px}
.language svg{width:13px;height:13px;flex:none}
.required{--bg:#ffebe4;--ink:#933319}
@media(prefers-color-scheme:dark){.required{--bg:#5e2c1d;--ink:#ffcfbe}}
.panel,.language-panel{position:fixed;inset:auto;margin:0;width:min(330px,calc(100vw - 20px));max-height:calc(100vh - 20px);padding:16px;border:1px solid #d4dce1;border-radius:14px;background:#fff;color:#182b39;box-shadow:0 8px 40px #132e4f29;font-size:13px;line-height:1.46;overflow-wrap:anywhere}
.head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.title{font-size:16px;font-weight:650;line-height:1.3}
.close{background:transparent;color:inherit;font-size:20px;line-height:24px;border-radius:5px;padding:1px 7px}
.close:hover{background:var(--bg)}
.reason{margin:7px 0 10px}
.row{padding:8px 0;border-top:1px solid #80909f44}
.small{color:#566875;font-size:12px;line-height:1.45}
.tag{font-size:11.5px;font-weight:650;background:var(--bg);color:var(--ink);padding:4px 7px;border-radius:6px}
a{color:#115b9c;text-decoration:underline;text-underline-offset:2px}
.foot{padding-top:11px;border-top:1px solid #80909f44}
@media(prefers-color-scheme:dark){.listed{--bg:#69e49a;--ink:#0b3620}.related{--bg:#114f48;--ink:#a1fcdf}.possible{--bg:#563a14;--ink:#ffdc99}.checking{--bg:#193f63;--ink:#c0dfff}.none{--bg:#3b4651;--ink:#e1e6ea}.panel,.language-panel{background:#1e272f;color:#f1f4f6;border-color:#52616d}.small{color:#bbcad8}a{color:#9aceff}}
`);
  function make(parent, tag, cls, value) {
    const el = document.createElement(tag);
    el.className = cls;
    if (value !== void 0) el.textContent = value;
    parent.appendChild(el);
    return el;
  }
  function mount(anchor, name, m, date) {
    const host = document.createElement("span");
    host.dataset.indJobBadge = m.kind;
    const shadow = host.attachShadow({ mode: "open" });
    shadow.adoptedStyleSheets = [sheet];
    const checking = m.label === "Checking";
    const wrap = make(shadow, "span", checking ? "checking" : m.kind);
    const trigger = make(wrap, "button", "badge");
    trigger.type = "button";
    trigger.setAttribute("aria-label", name + " \xB7 IND " + m.label + ". Show register details");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "ind-evidence");
    make(
      trigger,
      "span",
      "symbol",
      checking ? "\u2026" : { listed: "\u2713", possible: "?", related: "\u21B3", none: "\u2013" }[m.kind]
    ).setAttribute("aria-hidden", "true");
    trigger.append("IND \xB7 " + m.label);
    const box = make(wrap, "section", "panel");
    box.id = "ind-evidence";
    box.popover = "auto";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "IND register details for " + name);
    const head = make(box, "div", "head");
    make(head, "span", "tag", "IND \xB7 " + m.label);
    const close = make(head, "button", "close", "\xD7");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    make(box, "div", "title", name);
    make(box, "div", "reason", m.why);
    for (const [title, kvk] of m.rows) {
      const row = make(box, "div", "row");
      make(row, "strong", "", title);
      make(row, "div", "small", kvk ? "KVK " + kvk : "KVK unavailable");
    }
    if (m.total > m.rows.length)
      make(box, "div", "small row", "+" + (m.total - m.rows.length) + " other possible entries");
    const foot = make(box, "div", "foot small");
    foot.append("Recognition does not guarantee sponsorship for this vacancy.");
    const sourceLine = make(foot, "div", "reason");
    const link = (text, href) => {
      const a = make(sourceLine, "a", "", text);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    };
    link("IND work register", SOURCE);
    sourceLine.append(" \xB7 " + displayDate(date));
    if (m.source) {
      sourceLine.append(document.createElement("br"));
      link(m.research ? "Review source \xB7 " + new URL(m.source).hostname : "Company source", m.source);
    }
    const releaseEmployer = panel(host, trigger, box, close);
    const language = make(shadow, "span", "");
    const button = make(language, "button", "language");
    button.type = "button";
    button.setAttribute("aria-controls", "language-details");
    button.setAttribute("aria-expanded", "false");
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(icon.namespaceURI, "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("d", "M2 5h12M8 2v3M12 5c-1 6-5 10-10 12M5 9c1 2 3 4 6 6m1 6 5-12 5 12m-8-4h6");
    icon.appendChild(path);
    button.append(icon);
    const caption = make(button, "span", "");
    const details = make(language, "section", "language-panel");
    details.id = "language-details";
    details.popover = "auto";
    details.setAttribute("role", "dialog");
    details.setAttribute("aria-label", "Language requirements for " + name);
    const top = make(details, "div", "head");
    const tag = make(top, "span", "tag");
    const dismiss = make(top, "button", "close", "\xD7");
    dismiss.type = "button";
    dismiss.setAttribute("aria-label", "Close");
    make(details, "div", "title", name);
    const body = make(details, "div", "");
    const releaseLanguage = panel(host, button, details, dismiss);
    let last = "";
    function setLanguage(result) {
      const fingerprint = JSON.stringify(result);
      if (last === fingerprint) return;
      last = fingerprint;
      const [label, why] = labels[result.kind];
      language.className = result.kind === "english" ? "related" : result.kind === "required" ? "required" : result.kind === "review" ? "possible" : result.kind === "optional" ? "checking" : "none";
      caption.textContent = tag.textContent = label;
      button.title = why;
      button.setAttribute("aria-label", name + " \xB7 Language: " + label + ". Show language details");
      body.replaceChildren();
      make(body, "div", "reason", why);
      for (const quote2 of result.evidence) make(body, "div", "row", "\u201C" + quote2 + "\u201D");
      if (result.kind !== "unchecked")
        make(
          body,
          "div",
          "foot small",
          result.partial ? "Based on the job title or snippet. Select the posting to check the description." : "Checked locally against the loaded job text. Expand the description to include any missing details."
        );
    }
    for (const event of [
      "click",
      "pointerdown",
      "pointerup",
      "mousedown",
      "mouseup",
      "keydown",
      "keyup",
      "touchstart",
      "touchend"
    ]) {
      host.addEventListener(event, (e) => e.stopPropagation());
    }
    if (anchor.matches("a,button")) anchor.after(host);
    else anchor.append(host);
    anchor.setAttribute("data-ind-employer", "");
    return {
      host,
      setLanguage,
      remove() {
        releaseEmployer();
        releaseLanguage();
        host.remove();
        anchor.removeAttribute("data-ind-employer");
      }
    };
  }
  function panel(host, trigger, box, close) {
    const hide = () => {
      if (box.matches(":popover-open")) box.hidePopover();
    };
    function position() {
      const rect = trigger.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
      if (rect.bottom < 0 || rect.top > innerHeight || !rect.width) return hide();
      box.style.left = Math.max(10, Math.min(innerWidth - w - 10, rect.left)) + "px";
      const below = rect.bottom + 7;
      box.style.top = Math.max(
        10,
        Math.min(innerHeight - h - 10, below + h < innerHeight - 10 ? below : rect.top - h - 7)
      ) + "px";
    }
    trigger.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (box.matches(":popover-open")) {
        hide();
        return;
      }
      box.showPopover();
      position();
      trigger.setAttribute("aria-expanded", "true");
      close.focus({ preventScroll: true });
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", position);
    });
    function onScroll(e) {
      if (e.composedPath().includes(box) || e.target === host) return;
      if (e.target === document || e.target instanceof Element && e.target.contains(host)) hide();
    }
    function detach() {
      trigger.setAttribute("aria-expanded", "false");
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", position);
    }
    box.addEventListener("beforetoggle", (e) => {
      if (e.newState === "closed") detach();
    });
    close.addEventListener("click", (e) => {
      e.preventDefault();
      hide();
      trigger.focus({ preventScroll: true });
    });
    box.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        hide();
        trigger.focus({ preventScroll: true });
      }
    });
    return () => {
      hide();
      detach();
    };
  }

  // src/content.ts
  var cards = /* @__PURE__ */ new Map();
  var answers = /* @__PURE__ */ new Map();
  var pending = /* @__PURE__ */ new Set();
  var companies = /* @__PURE__ */ new Map();
  var stale = /* @__PURE__ */ new Set();
  var localOnly = /* @__PURE__ */ new Set();
  var config = settings();
  var publication = "";
  var generation = 0;
  var timer = 0;
  var skipped = 0;
  var running = false;
  var failure = false;
  var url = location.href;
  var sheet2 = new CSSStyleSheet();
  sheet2.replaceSync(
    "[data-ind-filter-hidden]{display:none!important} [data-ind-employer]:has([data-ind-job-badge]){white-space:normal!important;overflow:visible!important;text-overflow:clip!important;-webkit-line-clamp:unset!important;flex-wrap:wrap!important}"
  );
  var preview = location.protocol === "chrome-extension:" && location.pathname === "/preview.html";
  var previewID;
  if (preview)
    chrome.tabs.getCurrent().then((t) => {
      previewID = t?.id;
    });
  var isJobs = () => preview || /^\/(?:[a-z]{2}\/)?(?:jobs(?:\/|$)|search\/results\/jobs(?:\/|$))/i.test(location.pathname);
  function forget(root) {
    cards.get(root)?.badge.remove();
    root.removeAttribute("data-ind-filter-hidden");
    cards.delete(root);
  }
  function reset() {
    generation++;
    skipped = 0;
    pending.clear();
    companies.clear();
    stale.clear();
    localOnly.clear();
    answers.clear();
    failure = false;
    for (const root of cards.keys()) forget(root);
  }
  function queue() {
    if (!timer && running)
      timer = window.setTimeout(() => {
        timer = 0;
        scan();
      }, 65);
  }
  var retryAt = 0;
  async function lookup(batch, token, allow) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: "lookup",
        visible: allow && document.visibilityState === "visible",
        entries: batch.map(([, q]) => q)
      });
      if (token !== generation) return;
      if (!response?.matches || response.matches.length !== batch.length)
        throw Error("No register response");
      if (publication && publication !== response.date) {
        publication = response.date;
        reset();
        return;
      }
      publication = response.date;
      failure = false;
      batch.forEach(([key], i) => {
        if (!stale.has(key)) {
          answers.set(key, response.matches[i]);
          localOnly.delete(key);
        }
      });
    } catch {
      if (token === generation) {
        failure = true;
        retryAt = Date.now() + 8e3;
        window.setTimeout(queue, 8100);
      }
    } finally {
      if (token === generation)
        batch.forEach(([key]) => {
          pending.delete(key);
          stale.delete(key);
        });
      queue();
    }
  }
  function scan() {
    if (!chrome.runtime?.id) {
      stop();
      return;
    }
    if (!running || !isJobs()) return;
    const { cards: fresh, skipped: excluded } = findCards();
    skipped = excluded;
    const languages = languageResults(fresh, queue);
    const alive = new Set(fresh.map((c) => c.root));
    for (const root of cards.keys()) if (!alive.has(root)) forget(root);
    const todo = /* @__PURE__ */ new Map();
    for (const [i, { root, anchor, key, query, detail }] of fresh.entries()) {
      const answer = answers.get(key);
      let old = cards.get(root);
      if (old && (old.key !== key || answer && old.result !== answer || old.anchor !== anchor || !old.badge.host.isConnected || !(anchor.contains(old.badge.host) || anchor.nextElementSibling === old.badge.host))) {
        forget(root);
        old = void 0;
      }
      if (!answer) {
        if (!pending.has(key)) todo.set(key, query);
        continue;
      }
      if (!old) {
        old = {
          detail,
          anchor,
          key,
          badge: mount(anchor, query.name, answer, publication),
          result: answer
        };
        cards.set(root, old);
      }
      old.badge.setLanguage(languages[i]);
      root.toggleAttribute("data-ind-filter-hidden", !detail && !config.show[old.result.kind]);
    }
    if (Date.now() >= retryAt) {
      for (const allow of [true, false]) {
        const entries = Array.from(todo).filter(([key]) => allow !== localOnly.has(key));
        for (let i = 0; i < entries.length; i += 150) {
          const batch = entries.slice(i, i + 150);
          batch.forEach(([key, q]) => {
            pending.add(key);
            if (!q.kvk) companies.set(key, companyKey(q.name));
          });
          void lookup(batch, generation, allow);
        }
      }
    }
    if (answers.size > 2500) {
      for (const k of answers.keys())
        if (!fresh.some((c) => c.key === k)) {
          answers.delete(k);
          companies.delete(k);
        }
    }
  }
  var observer = new MutationObserver((changes) => {
    if (location.href !== url) {
      route();
      return;
    }
    if (changes.some(
      (r) => r.type !== "childList" || r.removedNodes.length > 0 || Array.from(r.addedNodes).some(
        (n) => !(n instanceof HTMLElement && n.hasAttribute("data-ind-job-badge"))
      )
    ))
      queue();
  });
  function stop() {
    forgetDescriptions();
    running = false;
    observer.disconnect();
    clearTimeout(timer);
    timer = 0;
    reset();
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet2);
  }
  function route() {
    url = location.href;
    if (!chrome.runtime?.id || !config.enabled || !isJobs()) {
      if (running) stop();
      return;
    }
    if (!running) {
      running = true;
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet2];
      observer.observe(document.documentElement, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          "data-occludable-job-id",
          "componentkey",
          "data-job-id",
          "href",
          "data-component-key",
          "data-entity-urn",
          "aria-busy",
          "aria-hidden",
          "aria-expanded",
          "hidden",
          "data-kvk-number",
          "data-country-code",
          "data-job-location",
          "content",
          "data-view-name",
          "alt"
        ]
      });
    }
    queue();
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    const changed = new Set(changes.companyChange?.newValue?.keys || []);
    if (!preview && running && (changed.size || Object.keys(changes).some((k) => k.startsWith("company:") || k === "aiRevision"))) {
      for (const [key, id] of companies) {
        if (!changes[id] && !changed.has(id) && !(changes.aiRevision && (answers.get(key)?.label === "Checking" || pending.has(key))))
          continue;
        answers.delete(key);
        localOnly.add(key);
        if (pending.has(key)) stale.add(key);
        queue();
      }
    }
    if (changes.revision || changes.aiPrefs || changes.libraryCleared) {
      const previous = changes.revision ? [...answers.keys(), ...pending] : [];
      reset();
      for (const key of previous) localOnly.add(key);
      retryAt = 0;
      publication = "";
    }
    if (changes.settings) config = settings(changes.settings.newValue);
    if (changes.aiPrefs) configResearch = changes.aiPrefs.newValue?.enabled === true;
    if (changes.settings || changes.revision || changes.aiPrefs || changes.libraryCleared) route();
  });
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type !== "stats" && !(preview && msg.type === "previewStats" && msg.id === previewID)) return;
    if (running && isJobs()) scan();
    const counts = Object.fromEntries(kinds.map((k) => [k, 0]));
    let hidden = 0, details = 0;
    for (const [root, item] of cards) {
      if (item.detail) {
        details++;
        continue;
      }
      counts[item.result.kind]++;
      if (root.hasAttribute("data-ind-filter-hidden")) hidden++;
    }
    reply({
      onJobs: isJobs(),
      counts,
      total: cards.size - details,
      details,
      hidden,
      skipped,
      pending: pending.size,
      failure
    });
  });
  var configResearch = false;
  chrome.storage.local.get(["settings", "aiPrefs"]).then((s) => {
    configResearch = s.aiPrefs?.enabled === true;
    document.addEventListener("visibilitychange", () => {
      if (chrome.runtime?.id && configResearch && !preview && document.visibilityState === "visible" && isJobs()) {
        reset();
        route();
      }
    });
    config = settings(s.settings);
    route();
    window.addEventListener("pageshow", route);
    window.addEventListener("popstate", route);
    const interval = window.setInterval(() => {
      if (!chrome.runtime?.id) {
        clearInterval(interval);
        stop();
        return;
      }
      if (location.href !== url) route();
    }, 750);
  });
})();
