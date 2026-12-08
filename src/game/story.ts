export interface StoryScene {
  id: string;
  chapter: string;
  title: string;
  speaker: string;
  narration: string;
  image: string;
}

export interface RivalNarrative {
  rivalKey: string;
  subtitle: string;
  backstory: string;
  fatherNote: string;
  preFightQuote: string;
  fatherAdvice: string;
  postWinLine: string;
  lossReflection: string;
}

export const PROLOGUE_SCENES: StoryScene[] = [
  {
    id: 'toy_stall',
    chapter: 'Babak 1 · Lapak Mainan',
    title: 'Anak Penjual Mainan',
    speaker: 'Kaito',
    narration:
      'Setiap senja aku membantu Ayah menjaga lapak mainan kayu dan robot kaleng di sudut kota. Di dinding kayu belakang lapak, selalu tergantung poster kejuaraan tinju tahun 1978 yang sudah memudar.',
    image: '/src/assets/images/story_toy_stall_1796694981940.jpg',
  },
  {
    id: 'father_dream',
    chapter: 'Babak 2 · Mimpi yang Terhenti',
    title: 'Sarung Tinju di Balik Rak',
    speaker: 'Ayah',
    narration:
      'Dahulu Ayah hampir meraih sabuk juara nasional, sebelum cedera bahu dan kekalahan pahit di ruang ganti memaksanya gantung sarung tinju. Ia mengubur mimpinya demi membesarkanku lewat jualan mainan.',
    image: '/src/assets/images/story_father_dream_1796694984524.jpg',
  },
  {
    id: 'ring_debut',
    chapter: 'Babak 3 · Langkah ke Ring',
    title: 'Janji Juara Tak Terkalahkan',
    speaker: 'Kaito',
    narration:
      'Saat turnamen kota dibuka, aku mengenakan sarung kulit tua warisan Ayah dan mengikat ikat kepala merah. Bukan untuk main-main—aku naik ke ring untuk menuntaskan mimpi Ayah menjadi juara tak terkalahkan!',
    image: '/src/assets/images/story_ring_debut_1796694983590.jpg',
  },
];

export const RIVAL_STORIES: RivalNarrative[] = [
  {
    rivalKey: 'Miyata Jr.',
    subtitle: 'Si Kilat Jolt Counter',
    backstory:
      'Pewaris sasana elit yang selalu memandang remeh petinju amatir dari jalanan. Ia menguasai gerak kaki cepat dan counter tepat di dagu.',
    fatherNote:
      'Dulu Ayah sering kewalahan menghadapi petinju out-boxer cepat seperti ayah Miyata. Kecepatannya adalah ujian pertama bagimu.',
    preFightQuote:
      '"Anak penjual mainan? Jangan harap pukulan sembarangan bisa menyentuhku di atas ring 3D ini!"',
    fatherAdvice:
      'Pesan Ayah: "Miyata lihai mundur menghindar dan melepaskan Jolt Counter. Variasikan Jab lalu Hook untuk bonus kombo 1.2x!"',
    postWinLine:
      'Miyata mengakui ketajaman kombomu. Kabar tentang "Bocah Lapak Mainan" mulai menggema di sasana.',
    lossReflection:
      'Counter kilat Miyata menjatuhkan ritmemu. Latih gerak kaki dan jangan mengulang pola pukulan yang sama.',
  },
  {
    rivalKey: 'Mashiba Style',
    subtitle: 'Jangkauan Flicker Whip',
    backstory:
      'Petarung dingin dari distrik pelabuhan yang menggunakan kuda-kuda Hitman untuk mengintimidasi lawan sebelum jarak dekat tercipta.',
    fatherNote:
      'Lengan kirinya bagai cambuk dari sudut buta. Ayah berpesan agar kau tidak terburu-buru masuk tanpa pertahanan.',
    preFightQuote:
      '"Kau berani masuk ke wilayahku? Flicker Whip-ku akan merobek pertahananmu dari jauh."',
    fatherAdvice:
      'Pesan Ayah: "Lengan kirinya sangat panjang. Tahan Block (L) tepat saat tangannya menyala merah untuk memicu Parry!"',
    postWinLine:
      'Sarung Crimson Pro kini layak di tanganmu. Nama Ayahmu mulai kembali disebut para penonton.',
    lossReflection:
      'Jangkauan Flicker Whip menembus celahmu. Gunakan Dash masuk tepat setelah memblokir cambukannya.',
  },
  {
    rivalKey: 'Sendo Tiger',
    subtitle: 'Macan Smash Uppercut',
    backstory:
      'Petarung buas asal Osaka yang bertarung demi menguji kekuatan sejati. Setiap ayunan Smash-nya mampu mematahkan guard lawan.',
    fatherNote:
      'Ayah ingat betul bagaimana petinju berinsting buas seperti Sendo memaksa lawan bertarung sampai titik darah penghabisan.',
    preFightQuote:
      '"Tunjukkan nyalimu, bocah! Mari kita lihat apakah rahangmu tahan menahan Smash Uppercut-ku!"',
    fatherAdvice:
      'Pesan Ayah: "Awas saat sarungnya menyala emas—Smash Uppercut bisa menembus block biasa. Langkah mundur (A) atau Parry sempurna!"',
    postWinLine:
      'Sendo tersenyum di kanvas. Semangat juangmu membuktikan kau bukan sekadar bayangan masa lalu Ayahmu.',
    lossReflection:
      'Smash Uppercut Sendo menghancurkan pertahananmu. Tingkatkan ketahanan tubuh di Latihan Mandiri dan incar Parry.',
  },
  {
    rivalKey: 'Volg Wolf',
    subtitle: 'Serigala Putih White Fang',
    backstory:
      'Mantan juara amatir dari utara yang datang merantau demi ibunya. Teknik kombinasi White Fang miliknya nyaris tanpa celah.',
    fatherNote:
      'Seperti dirimu yang bertarung demi Ayah, Volg membawa beban keluarganya di atas ring. Hormati dia dengan seluruh kemampuanmu.',
    preFightQuote:
      '"Aku bertarung demi keluarga, sama sepertimu. Tapi taring White Fang tidak mengenal ampun."',
    fatherAdvice:
      'Pesan Ayah: "Volg pintar membaca pukulan berulang. Jangan tekan tombol yang sama terus-menerus—rangkai kombo berbeda!"',
    postWinLine:
      'Selangkah lagi menuju puncak dunia. Di pinggir ring, Ayahmu menatapmu dengan mata berkaca-kaca.',
    lossReflection:
      'Kombinasi ganda White Fang mematahkan napasmu. Jaga stamina dan balas dengan Dempsey Smash saat ia terbuka.',
  },
  {
    rivalKey: 'Ricardo Champ',
    subtitle: 'Juara Dunia Tak Terkalahkan',
    backstory:
      'Penguasa ring dunia selama satu dekade tanpa satu pun kekalahan. Ia adalah tembok tertinggi yang pernah menghentikan impian generasi Ayah.',
    fatherNote:
      'Inilah puncak yang dulu tak pernah sanggup Ayah sentuh. Apa pun hasilnya nanti, bertarunglah tanpa penyesalan, Kaito.',
    preFightQuote:
      '"Membawa mimpi seorang ayah yang gagal? Buktikan di hadapanku bahwa tinjumu pantas menyandang mahkota."',
    fatherAdvice:
      'Pesan Ayah: "Ini panggung yang tak pernah bisa Ayah capai. Waspadai El Diablo Barrage dan rebut sabuk juara untuk kita berdua!"',
    postWinLine:
      'Sabuk juara tak terkalahkan akhirnya jatuh ke tanganmu! Dari lapak mainan ke puncak dunia, mimpi Ayah terbalas lunas.',
    lossReflection:
      'Sang juara dunia menunjukkan mengapa ia tak terkalahkan. Asah lagi tubuh dan instingmu, lalu tantang mahkota itu kembali.',
  },
];

export function getRivalStory(level: number): RivalNarrative {
  return RIVAL_STORIES[(level - 1) % RIVAL_STORIES.length];
}

export function getRivalStoryByKey(rivalKey: string): RivalNarrative {
  return (
    RIVAL_STORIES.find((r) => r.rivalKey === rivalKey) ?? RIVAL_STORIES[0]
  );
}
