import type { HiComplete } from './types';

export const errors: HiComplete['errors'] = {
  howToFix: 'ऐसे ठीक करें:',
  tryAgain: 'फिर कोशिश करें',
  trySample: 'सैंपल आज़माएँ',
  wrongTypeTitle: 'यह चैट export नहीं है।',
  wrongTypeFix: 'WhatsApp की बनाई .txt या .zip फ़ाइल चुनें। फ़ोटो, PDF और वॉइस नोट नहीं चलेंगे।',
  notChatTitle: 'यह फ़ाइल WhatsApp चैट export जैसी नहीं लग रही।',
  notChatFix: 'WhatsApp में चैट खोलें, Export chat पर टैप करें और Without media चुनें। फिर वही फ़ाइल यहाँ चुनें।',
  emptyTitle: 'यह फ़ाइल खाली है।',
  emptyFix: 'WhatsApp में चैट दोबारा export करें और नई फ़ाइल चुनें।',
  tooBigTitle: 'यह चैट इस डिवाइस पर खोलने के लिए बहुत बड़ी है।',
  tooBigFix: 'इसे दोबारा export करें और Without media चुनें। वह फ़ाइल आमतौर पर कुछ MB की होती है, सैकड़ों की नहीं।',
  zipNoTxtTitle: 'इस zip में हमें चैट नहीं मिली।',
  zipNoTxtFix: 'चैट दोबारा export करें और Without media चुनें, या zip खोलकर अंदर की .txt फ़ाइल चुनें।',
  zipDamagedTitle: 'यह zip फ़ाइल खुल नहीं सकती।',
  zipDamagedFix: 'चैट दोबारा export करें, या इसकी जगह .txt फ़ाइल चुनें।',
  readFailedTitle: 'हम यह फ़ाइल पढ़ नहीं पाए।',
  readFailedFix: 'अगर यह Google Drive या iCloud में है, तो पहले इसे फ़ोन में सेव करें, फिर दोबारा चुनें।',
  unknownTitle: 'यह फ़ाइल पढ़ते समय कुछ गड़बड़ हो गई।',
  unknownFix: 'पेज रीलोड करके एक बार फिर कोशिश करें। फिर भी हो तो .zip की जगह .txt आज़माएँ।',
};
