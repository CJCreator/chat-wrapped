import type { HiComplete } from './types';

export const deck: HiComplete['deck'] = {
  position: 'कार्ड {pos} / {total}: {title}',
  hiddenLabel: '{title}, छुपा हुआ',
  skippedLabel: '{title}, छोड़ा गया: डेटा काफ़ी नहीं',
  movedUnshown: '{title} खिसकाया गया। यह दिखाया नहीं जा रहा, इसलिए स्टोरी का क्रम वही है।',
  moved: '{title} अब {total} में से {pos} नंबर पर है।',
  hiddenNote: '{title} छुपा है। यह Story और "सभी शेयर करें" में नहीं आएगा।',
  shownNote: '{title} फिर से दिख रहा है।',
};
