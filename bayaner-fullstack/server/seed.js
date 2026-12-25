// Sample content used the first time the server starts (only when tables are empty).
// Replace with your own content through the database or by adding admin routes later.
const db = require('./db');

const articles = [
  {
    slug: 'science-of-hadith', title: 'Understanding the Science of Hadith', category: 'Hadith', author: 'Bayaner Editorial', read_minutes: 4,
    summary: 'How scholars examine chains of narration and texts to decide which reports can be relied on.',
    body: `A hadith report has two parts: the isnad, the chain of narrators who passed it on, and the matn, the text of what was said or done. The science of hadith (ilm al-hadith) studies both parts so that the Prophet's teachings could be preserved with care.

Scholars asked about each narrator: Was he known to be honest? Did he have a reliable memory? Did he really meet the person he narrates from? A chain with narrators who are upright and accurate, with no breaks and no hidden defects, is classed as sahih (sound). A slightly lower level of precision gives hasan (good), and reports with a weakness in the chain or narrators are called da'if (weak).

The text is checked too. A report is compared with the Qur'an and with other well-established reports, and scholars look for contradictions or hidden flaws that are not obvious at first reading.

The best-known written collections are Sahih al-Bukhari and Sahih Muslim, followed by the Sunan of Abu Dawud, al-Tirmidhi, al-Nasa'i and Ibn Majah. Together these six books are often called the Kutub al-Sitta. Students are advised to begin with a short, trusted collection and to study with a teacher who can explain terms and context.`
  },
  {
    slug: 'islamic-contributions-mathematics', title: 'Islamic Contributions to Mathematics', category: 'Science', author: 'Bayaner Editorial', read_minutes: 4,
    summary: 'Algebra, numerals and algorithms: how scholars of the Muslim world shaped modern mathematics.',
    body: `From the ninth century, scholars working in Baghdad and other centres of learning translated Greek, Indian and Persian works into Arabic and then extended them. Mathematics was one of the fields where this work had a lasting effect.

Muhammad ibn Musa al-Khwarizmi wrote a book on solving equations whose title contains the word al-jabr. That word became "algebra". The word "algorithm" also comes from the Latin form of his name. His writings on Indian numerals helped spread the decimal place-value system that we use today.

Later mathematicians developed the subject further. Omar Khayyam classified cubic equations and described geometric methods for solving them. Jamshid al-Kashi, working in Samarkand in the early fifteenth century, calculated the value of pi to about sixteen decimal places and described methods for working with decimal fractions.

These advances were practical as well as theoretical. They supported inheritance calculations, trade, astronomy, surveying and the determination of prayer times and the direction of the qibla.`
  },
  {
    slug: 'tajweed-basics', title: 'Tajweed Basics: Reciting the Qur\'an Correctly', category: 'Tajweed', author: 'Bayaner Editorial', read_minutes: 3,
    summary: 'An introduction to the main areas of tajweed and how to begin learning them.',
    body: `Tajweed means giving every letter of the Qur'an its right: its correct point of articulation and its proper characteristics. Reciting with tajweed protects the meaning of the words and preserves the way the Qur'an has been recited from teacher to student.

Beginners usually start with the makharij, the places in the mouth and throat where letters are produced. Then they learn the sifat, the qualities of the letters such as heaviness or lightness, and the rules that apply when letters meet.

Some of the first rules students meet are: the rules of noon sakinah and tanween (idhhar, idgham, iqlab and ikhfa); madd, the lengthening of certain vowels; and qalqalah, the slight echo on the letters qaf, ta, ba, jim and dal when they carry sukun.

Tajweed is learned best by listening and repeating with a qualified teacher. Recordings of respected reciters help with practice, but a teacher can correct small mistakes that you may not hear yourself.`
  },
  {
    slug: 'quranic-arabic-getting-started', title: 'Getting Started with Qur\'anic Arabic', category: 'Arabic', author: 'Bayaner Editorial', read_minutes: 3,
    summary: 'The root system, common particles and a study routine that works for new learners.',
    body: `Arabic words are built mostly from roots of three letters. A root carries a core meaning, and patterns added around it give related words. For example, the letters k-t-b relate to writing: kitab (book), katib (writer), maktab (office) and maktaba (library).

Once you know that system, vocabulary becomes easier to remember. Instead of memorising each word separately, you learn roots and the common patterns that attach to them.

A good first step is to learn the most frequent words and particles in the Qur'an, such as the words for God, Lord, believe, say, earth and heavens, and the small words that connect sentences. A short list studied a little each day works better than a long list studied once.

Read a short surah with its translation, find the words you recognise, and write down the roots of new ones. Over a few months this routine builds a steady understanding of the language of the Qur'an.`
  },
  {
    slug: 'fiqh-introduction', title: 'An Introduction to Fiqh', category: 'Fiqh', author: 'Bayaner Editorial', read_minutes: 4,
    summary: 'What Islamic jurisprudence is, where rulings come from and how the schools of law relate.',
    body: `Fiqh is the understanding of practical rulings in Islam, such as how to pray, fast, give zakat and conduct transactions. It is derived from the sources of Islamic law by scholars who are trained in the relevant sciences.

The primary sources are the Qur'an and the Sunnah. Scholars also refer to ijma, the consensus of qualified scholars on a matter, and qiyas, reasoning by analogy from a clear case to a new one. Other principles are used by different schools.

Actions are commonly placed in five categories: wajib (obligatory), mandub (recommended), mubah (permitted), makruh (disliked) and haram (forbidden).

Four Sunni schools of law have been followed for centuries: the Hanafi, Maliki, Shafi'i and Hanbali. They share the same foundations and agree on most matters, while differing on some details because of different readings of evidence. Students are encouraged to learn from qualified teachers and to ask scholars about situations that affect them personally.`
  },
  {
    slug: 'seerah-overview', title: 'The Life of the Prophet: A Short Overview', category: 'Seerah', author: 'Bayaner Editorial', read_minutes: 4,
    summary: 'The major stages in the life of Prophet Muhammad, peace be upon him.',
    body: `The Prophet Muhammad, peace be upon him, was born in Makkah around the year 570 CE, and was raised as an orphan. He became known among his people for honesty and trustworthiness.

At the age of forty he received the first revelation in the cave of Hira. For about thirteen years he called people to worship God alone in Makkah, facing hardship and opposition together with his early followers.

In 622 CE he migrated to Madinah, an event known as the Hijra, which marks the start of the Islamic calendar. There he built a community, established the mosque and made agreements between different groups in the city.

The years that followed included the battles of Badr and Uhud, the Treaty of Hudaybiyyah, and the peaceful entry into Makkah in 8 AH. In 10 AH he performed the Farewell Pilgrimage, and he passed away in Madinah in 11 AH (632 CE). The study of his life is called seerah, and it is drawn from the Qur'an, authentic hadith and early biographical works.`
  },
  {
    slug: 'tawheed-foundations', title: 'Tawheed: The Foundation of Islamic Belief', category: 'Tawheed', author: 'Bayaner Editorial', read_minutes: 3,
    summary: 'The oneness of God and how scholars organise its study.',
    body: `Tawheed is the belief that God is One, without partner, in His lordship, His right to be worshipped, and His names and attributes. It is the central message of all the prophets and the core of the declaration of faith.

Many scholars explain it in three parts for the sake of study. Tawheed al-Rububiyyah is the belief that God alone creates, sustains and controls everything. Tawheed al-Uluhiyyah is that all worship, such as prayer, supplication and reliance, is directed to God alone. Tawheed al-Asma wa al-Sifat is affirming the names and attributes that God and His Messenger have affirmed for Him, without distortion and without likening Him to creation.

Surah al-Ikhlas summarises the concept in four short verses. Studying tawheed begins with learning the meaning of the testimony of faith and reading short, reliable texts with a teacher.`
  },
  {
    slug: 'quran-memorization-guide', title: 'A Practical Path for Memorising the Qur\'an', category: 'Quran', author: 'Bayaner Editorial', read_minutes: 3,
    summary: 'Habits that help students memorise steadily and keep what they have learned.',
    body: `Memorising the Qur'an (hifz) is a long journey, and steady habits matter more than speed. Most students choose a fixed time each day, ideally after fajr when the mind is fresh, and a small portion they can master.

A common method is to listen to the portion several times, read it with the correct pronunciation, then repeat it until it can be recited without looking. Learning with a teacher helps ensure that the recitation is accurate from the beginning.

Revision is as important as new memorisation. Many students divide the Qur'an into its thirty juz, set aside a daily portion for recent revision and a rotating portion for older revision, and recite in prayer to keep the verses alive.

Using one printed copy of the mushaf throughout builds visual memory of the page, and understanding the meaning of the verses makes them easier to remember.`
  },
  {
    slug: 'hadith-collections-guide', title: 'A Reader\'s Guide to the Major Hadith Collections', category: 'Hadith', author: 'Bayaner Editorial', read_minutes: 3,
    summary: 'The six well-known collections and suitable books for beginners.',
    body: `The six books most often cited in hadith studies are Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami al-Tirmidhi, Sunan al-Nasa'i and Sunan Ibn Majah. Al-Bukhari and Muslim limited their books to reports that met their strict conditions for authenticity.

Beginners often start with shorter works that gather essential teachings, such as the Forty Hadith of Imam al-Nawawi and Riyad al-Salihin, then move on to the larger collections.

When reading, pay attention to the chapter headings, which reflect how the compiler understood the report. Use a commentary (sharh) to understand the vocabulary, the context and the rulings that scholars derive from each report.`
  },
  {
    slug: 'tafsir-introduction', title: 'Understanding Tafsir', category: 'Quran', author: 'Bayaner Editorial', read_minutes: 3,
    summary: 'What tafsir is and how to choose a reliable commentary.',
    body: `Tafsir is the explanation of the meanings of the Qur'an. Classical scholars interpreted verses first by the Qur'an itself, then by the Sunnah, then by the statements of the Companions and the following generation, and by the rules of the Arabic language.

Some well-known commentaries are the works of al-Tabari, Ibn Kathir, al-Qurtubi and al-Sa'di. Each has its own method and level of detail. Al-Sa'di's is brief and accessible; others are very long and include discussions of language, law and narrations.

A translation is not the same as tafsir. A translation gives a reader the closest meaning in another language, while tafsir explains background, wording and guidance. Use both together, and prefer commentaries that are written by recognised scholars.`
  }
];

const news = [
  { title: 'Islam Set to Become Largest Religion by Birthrate; Christianity Booms in Africa but Shrinks in U.S.', category: 'Community', source: 'CBN News', video_id: 'KMlWDtlXmRI', published_at: '2026-11-23' },
  { title: 'Islam in London Unstoppable! London Becomes the Most Religious City, Many Churches Are Empty', category: 'Culture', source: 'Islamic Circles', video_id: '2hfKqfPJM24', published_at: '2025-04-22' },
  { title: 'Iran Responds to Trump\u2019s Warning: \u2018We Will Absolutely NOT Tolerate Any Aggression\u2019', category: 'Events', source: 'Fox News', video_id: 'grpHjx8fVJQ', published_at: '2026-11-23' }
];

const research = [
  { type: 'video', title: 'The First Islamic Medical International Conference (1985)', author: 'YouTube', duration: 'Video', youtube_id: 'qAsbBEi116E', poster: 'k.jpg', sort_order: 1 },
  { type: 'article', title: 'Understanding the Science of Hadith', author: 'Prof. Amina Ramadhan', duration: '4 min read', article_slug: 'science-of-hadith', sort_order: 2 },
  { type: 'video', title: 'A history of Islam and science with Timothy Winter', author: 'Dr. Omary Farouk', duration: '24:10', video_src: 'A history of Islam and science - with Timothy Winter.mp4', poster: 'b.jpg', sort_order: 3 },
  { type: 'article', title: 'Islamic Contributions to Mathematics', author: 'Dr. Layla Hassan', duration: '4 min read', article_slug: 'islamic-contributions-mathematics', sort_order: 4 },
  { type: 'video', title: 'Allah and the Cosmos: Creation in Six Days', author: 'Dr. Yusuf Al-Hassan', duration: '18:24', video_src: 'Allah_and_the_Cosmos_-_CREATION_IN_SIX_DAYS__[Part_1](1080p).mp4', poster: 'k.jpg', sort_order: 5 }
];

function seed() {
  const count = t => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
  db.transaction(() => {
    if (count('articles') === 0) {
      const ins = db.prepare('INSERT INTO articles(slug,title,category,author,summary,body,read_minutes) VALUES(@slug,@title,@category,@author,@summary,@body,@read_minutes)');
      articles.forEach(a => ins.run(a));
    }
    if (count('news') === 0) {
      const ins = db.prepare('INSERT INTO news(title,category,source,video_id,published_at) VALUES(@title,@category,@source,@video_id,@published_at)');
      news.forEach(n => ins.run(n));
    }
    if (count('research') === 0) {
      const ins = db.prepare('INSERT INTO research(type,title,author,duration,youtube_id,video_src,poster,article_slug,sort_order) VALUES(@type,@title,@author,@duration,@youtube_id,@video_src,@poster,@article_slug,@sort_order)');
      research.forEach(r => ins.run({ youtube_id: null, video_src: null, poster: null, article_slug: null, ...r }));
    }
  })();
}

module.exports = seed;
