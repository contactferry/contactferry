import type { TagRule } from './tags';

export const TAG_IDS = ['work', 'doctor', 'delivery', 'family'] as const;
export type TagId = (typeof TAG_IDS)[number];

type Keywords = Record<TagId, readonly string[]>;

// Bare "ام", "ابو", "عم" and "خال" are left out on purpose: Gulf nicknames such as
// "أبو فهد" say nothing about kinship. "اهلي" is left out because of "البنك الأهلي".
const BASE: Keywords = {
  work: [
    'work', 'office', 'job', 'company', 'colleague', 'coworker', 'boss', 'manager', 'hr',
    'عمل', 'شغل', 'دوام', 'مكتب', 'شركة', 'وزارة', 'مدير', 'مديرة', 'زميل', 'زميلة', 'موظف', 'موظفة',
  ],
  doctor: [
    'dr', 'doctor', 'clinic', 'hospital', 'dentist', 'pharmacy', 'physio',
    'د.', 'دكتور', 'دكتورة', 'دختور', 'دختر', 'طبيب', 'طبيبة', 'عيادة', 'مستشفى', 'مستوصف', 'صيدلية',
  ],
  delivery: [
    'delivery', 'driver', 'courier', 'talabat', 'deliveroo', 'jahez', 'aramex', 'dhl',
    'توصيل', 'مندوب', 'سائق', 'سايق', 'دريول', 'درايفر', 'دليفري', 'ديلفري', 'طلبات', 'ارامكس',
  ],
  family: [
    'family', 'mom', 'mum', 'mother', 'dad', 'father', 'brother', 'sister', 'uncle', 'aunt',
    'cousin', 'wife', 'husband', 'son', 'daughter', 'grandma', 'grandpa', 'عائلة', 'عايلة',
  ],
};

// "My uncle" takes no article: with one, "الخالي" and "العمي" are surnames.
const EXACT: Partial<Keywords> = {
  family: [
    'أمي', 'يمه', 'يمى', 'ماما', 'أبوي', 'يبه', 'بابا', 'زوجي', 'زوجتي', 'أخي', 'أخوي', 'أختي',
    'خالي', 'خالتي', 'عمي', 'عمتي', 'ولدي', 'بنتي', 'جدي', 'جدتي', 'يدي', 'يدتي',
  ],
};

const words = (list: string): string[] => list.split(' ');

/**
 * Used only while the interface is in that language, since words mean other things elsewhere.
 * Accents may be missing from a name: matching ignores them.
 */
const BY_LANGUAGE: Readonly<Record<string, Keywords>> = {
  es: {
    work: words('trabajo chamba laburo oficina jefe jefa colega cliente clienta proveedor proveedora empresa gerente recepción rrhh'),
    doctor: words('dra doctora médico médica dentista pediatra ginecólogo ginecóloga odontólogo odontóloga dermatólogo dermatóloga farmacia clínica'),
    delivery: words('domicilio domiciliario repartidor repartidora reparto entregas mensajero mensajería encomiendas paquetería rappi'),
    family: words('mamá papá hermano hermana tío tía abuelo abuela primo prima esposa esposo'),
  },
  fr: {
    work: words('travail boulot taf collègue patron patronne bureau rh stagiaire entreprise'),
    doctor: words('docteur médecin dentiste pédiatre gynéco dermato ophtalmo kiné cardiologue toubib orthodontiste pharmacie'),
    delivery: words('livreur livreuse livraison livraisons colis coursier chronopost colissimo ubereats'),
    family: words('maman papa mamie papy frère frérot sœur soeur tonton tata tatie mémé cousine'),
  },
  hi: {
    work: words('ऑफिस ऑफ़िस दफ़्तर daftar कंपनी मैनेजर बॉस कलीग सहकर्मी स्टाफ स्टाफ़ एचआर'),
    doctor: words('डॉ डा. डॉक्टर डाक्टर daktar अस्पताल aspatal हॉस्पिटल क्लिनिक क्लीनिक डेंटिस्ट दवाखाना मेडिकल'),
    delivery: words('डिलीवरी डिलिवरी कूरियर कोरियर ड्राइवर स्विगी swiggy ज़ोमैटो जोमैटो zomato ब्लिंकिट blinkit zepto'),
    family: words('मम्मी mummy पापा papa दीदी didi भाभी bhabhi चाचा मामा मौसी दादी नानी'),
  },
  pt: {
    work: words('trabalho trampo serviço escritório chefe colega cliente fornecedor fornecedora empresa firma gerente rh'),
    doctor: words('dra doutor doutora médico médica dentista pediatra ginecologista dermatologista ortopedista cardiologista psiquiatra farmácia clínica'),
    delivery: words('entrega entregas entregador entregadora motoboy encomenda encomendas ifood correios'),
    family: words('mãe pai irmão tio tia vovó vovô primo prima esposa marido filha'),
  },
  ru: {
    work: words('работа работы коллега начальник начальница шеф босс офис директор бухгалтер отдел кадры сотрудник сотрудница'),
    doctor: words('доктор врач стоматолог педиатр гинеколог терапевт хирург дерматолог кардиолог окулист невролог ортодонт лор поликлиника'),
    delivery: words('доставка доставки курьер доставщик посылка посылки сдэк cdek боксберри boxberry'),
    family: words('мама мамочка папа бабушка дедушка брат сестра сестрёнка тётя дядя муж жена дочка'),
  },
  zh: {
    work: words('公司 同事 经理 老板 主管 总监 办公室 人事 财务 客户'),
    doctor: words('医生 大夫 医师 医院 诊所 牙医 护士 药店 药房 门诊 体检'),
    delivery: words('快递 外卖 配送 跑腿 顺丰 申通 菜鸟 驿站 美团 饿了么 送水 司机'),
    family: words('妈妈 爸爸 老妈 老爸 老公 老婆 哥哥 姐姐 弟弟 妹妹 爷爷 奶奶 外婆 舅舅 姑姑'),
  },
  bn: {
    work: words('অফিস অফিসের ofis কোম্পানি ম্যানেজার বস কলিগ সহকর্মী স্টাফ এইচআর'),
    doctor: words('ডাঃ ডা. ডাক্তার daktar doktor হাসপাতাল ক্লিনিক ফার্মেসি ডেন্টিস্ট ডায়াগনস্টিক diagnostic চেম্বার'),
    delivery: words('ডেলিভারি কুরিয়ার ড্রাইভার রাইডার rider পাঠাও pathao ফুডপান্ডা foodpanda চালডাল chaldal রেডএক্স redx স্টেডফাস্ট steadfast'),
    family: words('আম্মু আম্মা ammu amma আব্বু আব্বা abbu abba বাবা বউ স্বামী স্ত্রী খালা khala খালু khalu ফুপু fupu ফুফু মামি দাদি দাদু নানু nanu দুলাভাই dulabhai শ্বশুর শাশুড়ি'),
  },
  de: {
    work: words('büro buero arbeit firma chef chefin kollege kollegin sekretariat buchhaltung werkstatt handwerker klempner elektriker hausmeister vermieter makler versicherung steuerberater steuerberaterin anwalt anwältin'),
    doctor: words('doktor arzt ärztin aerztin zahnarzt zahnärztin hausarzt kinderarzt frauenarzt hautarzt augenarzt tierarzt praxis apotheke klinik krankenhaus physiotherapie hebamme'),
    delivery: words('lieferung lieferdienst lieferant kurier paketbote paketdienst zusteller postbote dpd gls lieferando wolt ubereats pizzaservice'),
    family: words('mama mami mutti mutter papa papi vati vater eltern familie bruder schwester sohn tochter oma omi opa onkel tante cousin cousine ehemann ehefrau schwager schwägerin schwiegermutter schwiegervater'),
  },
  fa: {
    work: words('دفتر شرکت همکار اداره کارگاه مغازه مدیر مهندس تعمیرکار لوله‌کش برقکار نجار مکانیک حسابدار وکیل'),
    doctor: words('دکتر پزشک دندان‌پزشک مطب کلینیک درمانگاه بیمارستان داروخانه آزمایشگاه پرستار روانپزشک'),
    delivery: words('پیک دلیوری اسنپ اسنپ‌فود تپسی الوپیک تیپاکس پستچی باربری راننده snappfood tapsi alopeyk tipax'),
    family: words('مامان بابا مادر پدر مادرم پدرم داداش آبجی خواهر برادر عمو عمه دایی خاله مادربزرگ پدربزرگ همسرم شوهرم خانمم پسرعمو دخترعمو پسرخاله دخترخاله maman'),
  },
  id: {
    work: words('kantor bos atasan klien vendor supplier tukang bengkel teknisi montir manajer direktur hrd karyawan toko notaris akuntan'),
    doctor: words('dokter drg bidan perawat suster klinik apotek apoteker puskesmas'),
    delivery: words('kurir ojek ojol gojek gofood grabfood shopeefood jne jnt sicepat anteraja lalamove paket'),
    family: words('mama mamah papa papah ayah adik adek kakek nenek eyang suami istri sepupu keponakan mertua ipar menantu paman pakde bude keluarga'),
  },
  it: {
    work: words('ufficio lavoro capo collega ditta azienda officina idraulico elettricista falegname imbianchino giardiniere meccanico carrozziere gommista parrucchiere parrucchiera avvocato avv commercialista notaio geometra ingegnere architetto'),
    doctor: words('dott dottore dottoressa dottssa medico pediatra dentista ginecologo ginecologa dermatologo oculista ortopedico cardiologo veterinario fisioterapista psicologo psicologa farmacia clinica ospedale'),
    delivery: words('consegna consegne corriere fattorino rider spedizioni postino brt sda gls glovo justeat pizzeria asporto'),
    family: words('mamma papà papa babbo madre padre famiglia fratello sorella figlio figlia nonno nonna zio zia cugino cugina nipote marito moglie suocero suocera cognato cognata'),
  },
  tr: {
    work: words('ofis şirket patron müdür müşteri tedarikçi tesisatçı elektrikçi marangoz tamirci servis muhasebe muhasebeci avukat emlak emlakçı mühendis fabrika atölye'),
    doctor: words('doktor dişçi hemşire eczane eczacı klinik hastane poliklinik veteriner psikolog fizyoterapist diyetisyen'),
    delivery: words('kurye kargo yemeksepeti getir trendyol hepsiburada ptt paket sipariş tüpçü sucu'),
    family: words('anne annem baba babam ablam abim ağabey oğlum kızım teyzem halam amcam dayım dedem ninem anneanne babaanne kuzen yeğen kayınvalide kayınpeder kaynana görümce baldız enişte elti bacanak aile'),
  },
  ur: {
    work: words('دفتر آفس کمپنی دکان ورکشاپ باس مینیجر انجینئر ٹھیکیدار پلمبر الیکٹریشن مستری مکینک درزی وکیل daftar dukan thekedar'),
    doctor: words('ڈاکٹر ہسپتال اسپتال کلینک ڈینٹسٹ نرس میڈیکل فارمیسی دواخانہ لیبارٹری'),
    delivery: words('ڈیلیوری رائیڈر کوریئر ڈاکیہ ڈرائیور فوڈپانڈا بائیکیا foodpanda bykea daraz tcs leopards rider'),
    family: words('امی ابا اماں چچا چاچو چچی تایا تائی ماموں ممانی خالہ خالو پھوپھو پھپھو پھوپھا دادی نانی بیوی شوہر بیٹا بیٹی ammi abbu chachu chachi mamu khala phuppo'),
  },
  fil: {
    work: words('opisina trabaho katrabaho officemate workmate kumpanya supplier kliyente mekaniko tubero karpintero electrician foreman'),
    doctor: words('doktor doktora dra dentista klinika ospital pedia pediatrician derma nurse botika komadrona'),
    delivery: words('rider padala lalamove foodpanda grabfood grab angkas joyride shopee lazada lbc jnt ninjavan'),
    family: words('nanay tatay inay itay pamilya asawa misis anak kapatid bunso utol pinsan pamangkin lolo biyenan bayaw hipag inaanak ninong ninang ermat erpat'),
  },
  ms: {
    work: words('pejabat ofis kerja bos majikan syarikat pembekal pelanggan klien kontraktor tukang mekanik bengkel wayarman kilang staf'),
    doctor: words('doktor klinik pergigian farmasi jururawat bidan'),
    delivery: words('penghantaran kurier rider runner despatch poslaju lalamove foodpanda grabfood grab shopee lazada jnt ninjavan gdex citylink'),
    family: words('keluarga mak emak ibu ayah abah papa ummi isteri suami anak sepupu mertua ipar menantu cucu nenek atuk'),
  },
  nl: {
    work: words('werk kantoor collega bedrijf klant leverancier loodgieter elektricien monteur aannemer garage boekhouder makelaar advocaat notaris schoonmaker klusjesman stagiair'),
    doctor: words('dokter arts huisarts huisartsenpost tandarts apotheek kliniek ziekenhuis fysio fysiotherapeut verloskundige dierenarts orthodontist psycholoog'),
    delivery: words('bezorger bezorging koerier pakket pakketdienst postnl bpost dpd gls thuisbezorgd takeaway ubereats'),
    family: words('mama mam papa pap moeder vader broer broertje zus zusje oma opa tante oom neef nicht zoon dochter schoonmoeder schoonvader zwager schoonzus'),
  },
  sw: {
    work: words('kazi kazini ofisi ofisini bosi meneja kampuni duka mteja dalali mhasibu wakili fundi seremala makanika gereji kinyozi saluni'),
    doctor: words('daktari dakta dkt hospitali zahanati kliniki famasia muuguzi nesi'),
    delivery: words('boda bodaboda usafirishaji mzigo mizigo kifurushi glovo jumia'),
    family: words('familia mamangu babangu dadangu kakangu mwanangu mume mke shangazi mjomba binamu shemeji mkwe mjukuu'),
  },
  mr: {
    work: words('ऑफिस ऑफीस कार्यालय कंपनी मॅनेजर बॉस सहकारी स्टाफ एचआर'),
    doctor: words('डॉ डॉक्टर दवाखाना रुग्णालय हॉस्पिटल क्लिनिक क्लिनीक डेंटिस्ट मेडिकल davakhana'),
    delivery: words('डिलिव्हरी डिलीव्हरी कुरिअर कुरियर पार्सल ड्रायव्हर डब्बेवाला स्विगी swiggy झोमॅटो zomato ब्लिंकिट blinkit झेप्टो zepto'),
    family: words('आई aai पप्पा मम्मी आजी आज्जी aaji आजोबा ajoba आत्या बहीण बायको नवरा भाचा भाची पुतण्या पुतणी जावई'),
  },
  te: {
    work: words('ఆఫీస్ ఆఫీసు కార్యాలయం కంపెనీ మేనేజర్ బాస్ స్టాఫ్ కొలీగ్ హెచ్ఆర్'),
    doctor: words('డా. డాక్టర్ డాక్టరు హాస్పిటల్ ఆసుపత్రి ఆస్పత్రి క్లినిక్ డెంటిస్ట్ మెడికల్'),
    delivery: words('డెలివరీ డెలివరి కొరియర్ పార్సెల్ పార్సిల్ డ్రైవర్ స్విగ్గీ swiggy జొమాటో zomato బ్లింకిట్ blinkit జెప్టో zepto'),
    family: words('అమ్మ అమ్మా amma నాన్న నాన్నా nanna మమ్మీ డాడీ అమ్మమ్మ ammamma నానమ్మ nanamma నాయనమ్మ తాతయ్య పెద్దమ్మ పెదనాన్న పిన్ని బాబాయ్ babai అత్తయ్య చెల్లి chelli తమ్ముడు thammudu భార్య భర్త'),
  },
  ta: {
    work: words('அலுவலகம் ஆபீஸ் கம்பெனி வேலை மேனேஜர் முதலாளி கடை என்ஜினியர் வக்கீல் ஆடிட்டர் மேஸ்திரி பிளம்பர் எலக்ட்ரீஷியன் கார்பெண்டர் பெயிண்டர் மெக்கானிக் velai kadai vakkeel mesthiri muthalali'),
    doctor: words('டாக்டர் மருத்துவர் மருத்துவமனை கிளினிக் பார்மசி நர்ஸ் maruthuvar'),
    delivery: words('டெலிவரி கூரியர் பார்சல் டிரைவர் ஸ்விக்கி சொமேட்டோ swiggy zomato zepto blinkit dunzo delhivery dtdc bluedart ekart pickme'),
    family: words('அம்மா அப்பா அம்மாச்சி அப்பத்தா பாட்டி தாத்தா அத்தை சித்தி சித்தப்பா பெரியம்மா பெரியப்பா தங்கை அண்ணி கணவர் மனைவி மகன் மகள் amma appa ammachi paati thatha athai chithi chithappa periyamma periyappa thangachi thangai kanavar manaivi'),
  },
  ml: {
    work: words('ഓഫീസ് കമ്പനി ജോലി മാനേജർ മുതലാളി കട എഞ്ചിനീയർ വക്കീൽ മേസ്തിരി ആശാരി പ്ലംബർ ഇലക്ട്രീഷ്യൻ പെയിന്റർ മെക്കാനിക്ക് vakkeel mesthiri muthalali'),
    doctor: words('ഡോക്ടർ വൈദ്യൻ ആശുപത്രി ക്ലിനിക്ക് ഫാർമസി നഴ്സ് vaidyan ashupathri'),
    delivery: words('ഡെലിവറി കൊറിയർ പാർസൽ ഡ്രൈവർ സ്വിഗ്ഗി സൊമാറ്റോ swiggy zomato zepto blinkit dunzo delhivery dtdc bluedart ekart'),
    family: words('അമ്മ അച്ഛൻ ഉമ്മ ഉപ്പ വാപ്പ അമ്മൂമ്മ അപ്പൂപ്പൻ മുത്തശ്ശി മുത്തച്ഛൻ അമ്മാവൻ അമ്മായി വല്യമ്മ വല്യച്ഛൻ ചെറിയമ്മ ചെറിയച്ഛൻ അനിയത്തി ഭാര്യ ഭർത്താവ് മകൻ മകൾ amma achan umma uppa vappa ammachi ammoomma appoopan muthassi muthachan ammavan ammayi valiyamma cheriyamma aniyathi bharya bharthavu'),
  },
};

/** English and Arabic words always apply, and those of the interface language are added. */
export const defaultTagRules = (language: string): (TagRule & { id: TagId })[] =>
  TAG_IDS.map((id) => ({
    id,
    keywords: BASE[id],
    // Arabic prefixes mean nothing in Persian or Urdu, which share the script.
    exact: [...(EXACT[id] ?? []), ...(BY_LANGUAGE[language]?.[id] ?? [])],
  }));
