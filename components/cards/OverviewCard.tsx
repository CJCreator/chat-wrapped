import type { CardProps, ChatPersonality } from '@/lib/types';
import { fitSize, nf } from '@/lib/format';
import { CardShell, Empty, Pill } from './CardShell';

const PERSONALITY: Record<ChatPersonality, string> = {
  'night-owls': 'Night owls 🦉',
  'early-birds': 'Early birds 🐦',
  'media-lovers': 'Meme machine 📸',
  revivers: 'Comeback kings 🔁',
  'all-rounders': 'All-rounders ✨',
};

const headlineFor = (total: number) => (total < 300 ? 'Short and sweet.' : total < 2000 ? 'We kept it going.' : 'We talked... a lot.');

export function OverviewCard({ stats: s, format, cover }: CardProps) {
  const total = nf(s.totalMessages);
  const title = cover?.title.trim() || s.groupTitle;
  const photo = cover?.photo ?? null;
  const story = format === 'story';
  const label = s.totalMessages > 0
    ? `Overview card for ${title}: ${total} ${s.totalMessages === 1 ? 'message' : 'messages'}, ${nf(s.activeDays)} active ${s.activeDays === 1 ? 'day' : 'days'}, ${nf(s.memberCount)} ${s.memberCount === 1 ? 'member' : 'members'}${photo ? ', with your group photo' : ''}.`
    : 'Overview card: not enough data yet.';
  const photoImg = photo && (
    // eslint-disable-next-line @next/next/no-img-element -- data: URL, captured by html-to-image as is
    <img
      data-cover-photo
      src={photo}
      alt=""
      className={`shrink-0 rounded-full object-cover ${story ? 'size-24' : 'mr-1.5 inline-block size-7 align-middle'}`}
    />
  );
  return (
    <CardShell id="card-1" eyebrow="01 · The Overview" accent="a1" headline={headlineFor(s.totalMessages)} format={format} label={label}>
      {s.totalMessages > 0 ? (
        <div data-kinetic className="flex flex-col gap-3.5">
          <div className={`flex justify-center py-1.5 ${story && photo ? 'flex-col items-center gap-3' : ''}`}>
            {story && photoImg}
            <span
              dir="auto"
              className="block max-w-[92%] -rotate-2 truncate rounded-[10px] bg-[var(--c-a1)] px-3.5 py-[7px] text-[13px] font-bold text-[color:var(--c-on-a1)]"
            >{story ? '💬 ' : photoImg || '💬 '}{title}</span>
          </div>
          <div className="whitespace-nowrap font-display leading-none tracking-[-0.04em] text-[color:var(--c-a1-ink)]" style={{ fontSize: fitSize(total, 344, 88, 40) }}>{total}</div>
          <div className="flex flex-col gap-1 leading-none">
            <span className="font-display text-[28px] tracking-[-0.01em]">messages</span>
            <span className="font-display text-lg text-[color:var(--c-mut)]">sent</span>
          </div>
        </div>
      ) : (
        <div data-kinetic><Empty>No messages in this range yet. Try All time.</Empty></div>
      )}
      <div className="flex flex-wrap gap-2">
        <Pill tone="yellow">📅 {nf(s.activeDays)} active {s.activeDays === 1 ? 'day' : 'days'}</Pill>
        <Pill>{nf(s.memberCount)} {s.memberCount === 1 ? 'member' : 'members'}</Pill>
        {s.personality && <Pill tone="green">{PERSONALITY[s.personality]}</Pill>}
      </div>
    </CardShell>
  );
}
