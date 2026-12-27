export const englishStopwords = new Set<string>([
  'a', 'about', 'above', 'after', 'again', 'all', 'also', 'am', 'an', 'and', 'any',
  'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'both', 'but', 'by',
  'can', 'cant', 'could', 'did', 'do', 'does', 'dont', 'down', 'during', 'each', 'few',
  'for', 'from', 'further', 'get', 'got', 'had', 'has', 'have', 'having', 'he', 'her',
  'here', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'i', 'id', 'if', 'ill',
  'im', 'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'know', 'let', 'lets', 'like',
  'me', 'more', 'most', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of', 'off', 'ok',
  'okay', 'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'out', 'over', 'own',
  'same', 'she', 'should', 'so', 'some', 'such', 'than', 'that', 'thats', 'the', 'their',
  'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they', 'this', 'those',
  'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what',
  'when', 'where', 'which', 'while', 'who', 'whom', 'why', 'will', 'with', 'would', 'you',
  'your', 'yours', 'yourself', 'yes', 'yeah', 'hey', 'hi', 'hello', 'bye', 'going',
  'think', 'make', 'want', 'see', 'one', 'may', 'might', 'must', 'shall',
  'really', 'still', 'even', 'much', 'many', 'every', 'something', 'anything', 'nothing',
  'someone', 'everyone', 'way', 'back', 'well', 'good', 'gonna', 'wanna',
  // Negations typed without the apostrophe. words.ts drops the ones typed with it.
  'didnt', 'doesnt', 'isnt', 'wasnt', 'arent', 'werent', 'wont', 'wouldnt', 'couldnt', 'shouldnt', 'hasnt', 'havent', 'hadnt', 'aint',
  'omitted', 'media', 'deleted', 'edited', 'null', 'message',
]);

export const hinglishStopwords = new Set<string>([
  'hai', 'hain', 'ho', 'hoon', 'hun', 'tha', 'thi', 'the', 'nahi', 'nahin', 'kya', 'kyu',
  'kyun', 'ki', 'ke', 'ka', 'ko', 'se', 'mein', 'main', 'mera', 'meri', 'mere', 'tera',
  'teri', 'tu', 'tum', 'aap', 'woh', 'yeh', 'ye', 'wo', 'us', 'bhi', 'abhi', 'kar',
  'karo', 'karna', 'kal', 'aur', 'lekin', 'toh', 'na', 'haan', 'accha', 'achha', 'theek',
  'bas', 'arre', 'kuch', 'koi', 'sab', 'wala', 'wali', 'liye', 'pe',
  'par', 'hi', 'to', 'kaise', 'kab', 'kahan', 'kaha', 'ab', 'jab', 'tab', 'sirf', 'phir',
  'wahan', 'yahan', 'mujhe', 'hum', 'apna', 'apni', 'pehle', 'baad', 'bahut', 'bohot',
  'sach', 'hua', 'hue', 'raha', 'rahi', 'rahe',
  'nhi', 'nai', 'kr', 'krna', 'kro', 'rha', 'rhi', 'rhe', 'gaya', 'gayi', 'gaye', 'gya', 'diya', 'kiya',
  'hoga', 'hogi', 'karke', 'karta', 'karti', 'karte', 'sakta', 'sakte', 'sakti', 'chahiye', 'unka', 'uska',
  'iska', 'apne', 'wale', 'isko', 'usko', 'unko', 'jo', 'jaise', 'waise', 'tujhe', 'hume', 'humein', 'tumhe',
  'acha', 'thik', 'okk', 'hmm', 'soo',
  // Devanagari
  'है', 'हैं', 'तो', 'के', 'का', 'की', 'को', 'से', 'भी', 'नहीं', 'क्या', 'में', 'और', 'था', 'थी', 'थे', 'हो',
  'हूँ', 'ये', 'वो', 'कि', 'पर', 'ही', 'तुम', 'आप', 'मैं', 'हम', 'एक', 'कर', 'रहा', 'रही', 'रहे', 'गया', 'गई',
]);

/** Titles in front of a saved name ("Dr. Ramesh"), without the dot. Short names skip them. */
export const nameTitles = new Set<string>(['dr', 'mr', 'mrs', 'ms', 'miss', 'prof', 'er', 'adv', 'shri', 'sri', 'smt']);

/** Titles and kin words people save in contact names ("Rohan Bhai"). Name hiding never treats them as part of a name. */
export const nameHonorifics = new Set<string>([
  'bhai', 'bhaiya', 'bhaiyya', 'didi', 'sir', 'madam', 'maam', 'uncle', 'aunty', 'anty',
  'bro', 'sis', 'dada', 'chacha', 'mama', 'mami', 'kaka', 'kaki', 'ji',
]);
