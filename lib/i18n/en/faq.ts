export const faq = {
  title: 'Questions',
  q1: 'Is it safe?',
  a1: "Yes. Your chat is read by your own browser, on your device. This site is a plain static page with no server that receives files, no account and no analytics. The page is only allowed to talk to its own address. Your chat is never saved: close or reload the page and it's gone. This browser remembers only your display settings (theme, format, name hiding, card order, hidden cards and language).",
  q2: 'What does it read?',
  a2: 'Only the one file you pick. From it we read names, times and message text, because that\'s what the cards count: who sends the most, busy hours, top emojis and words, reply speed, and the longest message (which appears on the Hall of fame card). Photos and videos aren\'t in a Without media export, and from a .zip we open only the chat text inside. Turn on Hide names to show first names, initials or "Member 1" instead of names before you share.',
  q3: 'Does it work offline?',
  a3: 'Yes, after your first visit. The app keeps its own files (never your chat) in your browser, so it opens and works without internet. On Android, use Install app to put it on your home screen. On iPhone, tap Share, then Add to Home Screen.',
  q4: 'Which export option do I pick?',
  a4: 'Without media. It makes a small .txt file (or a .zip with the .txt inside) that has everything the cards need. Include media adds every photo and video, makes the file huge, and only adds a photos-versus-stickers breakdown to one card.',
  q5: 'Why does it say {max} messages max?',
  a5: "Phones have limited memory, and a browser closes a tab that uses too much. {max} messages keeps things fast on a mid-range phone. If your chat is longer, we use the latest {max} and say so on the results screen. WhatsApp's own export usually stops near 40,000 messages without media, so most chats fit easily.",
} as const;
