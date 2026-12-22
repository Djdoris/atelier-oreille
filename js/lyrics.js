/* =========================================================================
   MODULE PAROLES POÉTIQUES FRANÇAISES (1 SYLLABE PAR NOTE, TIRAGE SANS REMISE)
   ========================================================================= */
const RAW_LYRIC_PHRASES = [
  "Sous le ciel clair d'au-tom-ne le vent dou-ce-ment s'é-veil-le sur les toits do-rés et ber-ce les jar-dins en-dor-mis",
  "Au bord de la ri-viè-re l'eau chan-te sous les sau-les verts tan-dis que l'au-be po-se un voi-le d'ar-gent sur les prés",
  "Les nu-a-ges blancs glis-sent len-te-ment vers l'ho-ri-zon bleu où bril-le dé-jà la pre-miè-re é-toi-le du soir cal-me",
  "Dans le si-len-ce frais du ma-tin les oi-seaux s'ap-pel-lent de bran-che en bran-che au cœur de la fo-rêt pro-fon-de",
  "U-ne lu-miè-re dou-ce tra-ver-se les vi-traux an-ciens et vient dan-ser sur les pier-res tiè-des de la gran-de nef",
  "Sur la pla-ge dé-ser-te la mer rou-le ses va-gues len-tes et dé-po-se l'é-cu-me blan-che au pied des fa-lai-ses gri-ses",
  "Quand le so-leil s'in-cli-ne der-riè-re les col-li-nes mau-ves les om-bres s'al-lon-gent le long des sen-tiers de cam-pa-gne",
  "La plui-e fi-ne tam-bou-ri-ne con-tre les vi-tres clai-res pen-dant que le feu cra-que dou-ce-ment dans la che-mi-né-e",
  "Un pa-pil-lon do-ré vo-lè-te au-des-sus des la-van-des et s'ar-rê-te un ins-tant sur u-ne ro-se ou-ver-te au jour",
  "Les clo-ches du vil-la-ge son-nent l'heu-re de la veil-lé-e et leurs é-chos s'en-vo-lent loin dans la val-lé-e pai-si-ble",
  "La lu-ne plei-ne éclai-re les toits d'ar-doi-se bril-lan-te et tra-ce un che-min d'or trem-blant sur le lac si-len-cieux",
  "Sous les ar-ca-des som-bres un pas ré-son-ne et s'é-loi-gne vers la pla-ce où chan-te en-co-re la fon-tai-ne de pier-re",
  "Le prin-temps fait é-clo-re mil-le fleurs dans les ver-gers blancs et par-fu-me l'air tiè-de d'un souf-fle lé-ger et su-cré",
  "Les voi-les gon-flé-es par la bri-se quit-tent le vieux port et glis-sent vers le lar-ge sous un ciel d'a-zur lim-pi-de",
  "Dans le gre-nier tran-quil-le dor-ment de vieux li-vres jau-nis qui gar-dent les se-crets des vo-ya-ges et des temps pas-sés",
  "La nei-ge tom-be sans bruit sur les sa-pins de la mon-ta-gne et re-cou-vre les che-mins d'un man-teau pur et lu-mi-neux",
  "Un vio-lon-cel-le gra-ve fait vi-brer la sal-le som-bre et ré-veil-le au fond des cœurs u-ne ten-dre mé-lan-co-lie",
  "Sur le pont de bois rou-ge les en-fants re-gar-dent pas-ser les feui-lles d'o-cre qui tour-noient dans le cou-rant ra-pi-de",
  "L'é-té po-se sa cha-leur sur les champs de blé qui on-du-lent com-me u-ne mer do-ré-e sous le souf-fle du ven-t du sud",
  "Le phar-e tour-ne sans ces-se dans la nuit noi-re et sa-lé-e pour gui-der les ba-teaux qui re-vien-nent vers la cô-te sû-re",
  "Les hi-ron-del-les tra-cent de grands cer-cles dans le ciel ro-se a-vant de dis-pa-raî-tre au-de-là des mon-ta-gnes bleu-es",
  "Un par-fum de pain chaud s'é-chap-pe de la bou-lan-ge-rie et ré-chauffe les ru-el-les en-co-re cou-ver-tes de gi-vre blanc",
  "Dans le jar-din se-cret les li-las pen-chent leurs grap-pes lour-des au-des-sus du vieux banc de pier-re cou-vert de mous-se ver-te",
  "Le train fil-e à tra-vers les plai-nes en-dor-mies de la nuit et ses fe-nê-tres éclai-ré-es sem-blent des é-toi-les fil-an-tes",
  "Les mon-ta-gnes loin-tai-nes s'ha-bil-lent de bru-me vio-let-te tan-dis que le tor-rent bon-dit sur les ga-lets po-lis par l'eau",
  "U-ne har-pe cris-tal-li-ne é-grè-ne ses no-tes lé-gè-res com-me des gout-tes de ro-sé-e qui tom-bent sur l'her-be fraîche",
  "Le vent d'hi-ver souf-fle fort dans les bran-ches nu-es des chê-nes mais les ra-ci-nes pro-fon-des dor-ment sous la ter-re froi-de",
  "Sur la ter-ras-se clai-re les ver-res tin-tent dou-ce-ment pen-dant que les ri-res s'é-lè-vent dans la dou-ceur du cré-pus-cu-le",
  "Les é-toi-les scin-til-lent au-des-sus du dé-sert im-men-se où le sa-ble gar-de en-co-re la tié-deur du so-leil cou-ché",
  "Un chan-teur so-li-tai-re ac-cor-de sa gui-ta-re de bois et lais-se sa voix mon-ter dans l'air tran-quil-le de la pla-ce",
  "Les cy-gnes blancs glis-sent a-vec grâ-ce sur l'é-tang mi-roi-tant sans trou-bler le re-flet des ar-bres pen-chés sur la ri-ve",
  "Au som-met du sen-tier le re-gard em-bras-se la val-lé-e où ser-pen-te un ru-ban d'ar-gent en-tre les vil-la-ges blancs",
  "Les lan-ter-nes s'al-lu-ment u-ne à u-ne le long du quai et font dan-ser des re-flets d'or sur l'eau som-bre du ca-nal",
  "U-ne brise ma-ri-ne ap-por-te l'o-deur des pins chau-ds et fait chan-ter les ci-ga-les tout au long de l'a-près-mi-di",
  "Le pia-no ou-vert at-tend dans la cham-bre bai-gné-e de jour que des doigts lé-gers vien-nent ré-veil-ler ses cor-des en-dor-mies",
  "Les gout-tes d'o-ra-ge fra-ppent les feui-lles lar-ges des pla-ta-nes puis le ciel s'ou-vre en-fin sur un arc-en-ciel lu-mi-neux",
  "Dans le mar-ché co-lo-ré les pa-niers dé-bor-dent de fruits mûrs tan-dis que les voix joy-eu-ses se mê-lent dans la lu-miè-re",
  "La brume ma-ti-na-le s'ef-fi-lo-che au-des-sus des é-tangs et dé-voi-le peu à peu les ro-seaux do-rés par le so-leil",
  "Un che-val blanc ga-lo-pe li-bre-ment dans la prai-rie vas-te et sa cri-niè-re flot-te au ven-t com-me un é-ten-dard de soie",
  "Les pa-ges du ca-hier se tour-nent sous le souf-fle du vent et les no-tes de mu-si-que sem-blent prê-tes à s'en-vo-ler",
  "Sous la voû-te des hê-tres la lu-miè-re fil-tre en ray-ons fins qui des-si-nent des é-toi-les d'or sur le ta-pis de feui-lles",
  "Le soir de la Saint-Jean des feu-x s'al-lu-ment sur les col-li-nes et les chants an-ciens ré-son-nent jus-qu'au cœur de la nuit clai-re",
  "U-ne bar-que de bois dor-t at-ta-ché-e au vieux pon-ton gris et se ba-lan-ce au ryth-me doux des pe-ti-tes va-gues bleu-es",
  "Les moi-neaux sau-til-lent sur les pa-vés hu-mi-des de plui-e en cher-chant quel-ques miet-tes sous les ta-bles de la ter-ras-se",
  "Le sa-blier s'é-cou-le grain par grain dans la piè-ce cal-me où l'hor-lo-ge bat dou-ce-ment la me-su-re du temps qui pas-se",
  "Des cerfs-vo-lants mul-ti-co-lo-res dan-sent haut dans le vent vif au-des-sus des du-nes blon-des qui bor-dent l'o-cé-an gris",
  "La flû-te tra-ver-siè-re lan-ce un chant clair et lé-ger qui s'é-lè-ve dans le jar-din com-me un oi-seau de lu-miè-re",
  "Les ven-dan-ges s'a-chè-vent sur les co-teaux rou-ges d'au-tom-ne où le so-leil tar-dif ré-chauffe en-co-re les grappes su-cré-es",
  "Un pont de pier-re blan-che en-jam-be le fleu-ve tran-quil-le où se re-flè-tent les mai-sons an-cien-nes aux vo-lets bleus",
  "Dans la nuit d'é-té les lu-cio-les éclai-rent les buis-sons et tra-cent de pe-tits che-mins d'or dans l'her-be tiè-de et haut-e",
  "Le ma-tin se lè-ve dou-ce-ment sur les toits de Pa-ris où les che-mi-né-es ro-ses s'é-veil-lent dans u-ne bru-me d'or",
  "Les ac-cords de l'or-gue em-plis-sent la voû-te de pier-re et font trem-bler dou-ce-ment l'air frais du grand sanc-tuai-re an-cien"
];

const LYRIC_PHRASES = RAW_LYRIC_PHRASES.map(line =>
  line.replace(/-/g, "- ").trim().split(/\s+/).filter(Boolean)
);

let lyricBag = [];
let lastLyricIndex = -1;

function drawNextLyricPhrase(count) {
  if (!lyricBag.length) {
    lyricBag = LYRIC_PHRASES.map((_, i) => i);
    for (let i = lyricBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lyricBag[i], lyricBag[j]] = [lyricBag[j], lyricBag[i]];
    }
    if (lyricBag.length > 1 && lyricBag[lyricBag.length - 1] === lastLyricIndex) {
      const tmp = lyricBag[0];
      lyricBag[0] = lyricBag[lyricBag.length - 1];
      lyricBag[lyricBag.length - 1] = tmp;
    }
  }
  const chosenIdx = lyricBag.pop();
  lastLyricIndex = chosenIdx;
  const base = LYRIC_PHRASES[chosenIdx] || ["La"];
  const out = [];
  for (let i = 0; i < count; i++) out.push(base[i % base.length]);
  if (out.length > 0) out[out.length - 1] = out[out.length - 1].replace(/-$/, "");
  return out;
}