type Platform = 'ios' | 'android';
type Step = 1 | 2 | 3;

const HIGHLIGHT = 'fill-accent/20 stroke-accent stroke-[1.5]';
const LINE = 'fill-muted/50';

function Phone({ children }: { children: React.ReactNode }) {
  return (
    <>
      <rect x="4" y="2" width="88" height="116" rx="11" className="fill-raised stroke-line stroke-[2]" />
      <rect x="9" y="7" width="78" height="106" rx="7" className="fill-surface" />
      <rect x="36" y="9" width="24" height="3" rx="1.5" className="fill-line" />
      <circle cx="16" cy="10.5" r="1.5" className="fill-muted" />
      <circle cx="80" cy="10.5" r="1.5" className="fill-muted" />
      {children}
    </>
  );
}

function Bubbles({ y }: { y: number }) {
  return (
    <>
      <rect x="14" y={y} width="40" height="9" rx="4.5" className="fill-line" />
      <rect x="42" y={y + 13} width="38" height="9" rx="4.5" className="fill-accent/40" />
      <rect x="14" y={y + 26} width="30" height="9" rx="4.5" className="fill-line" />
    </>
  );
}

function IosOne() {
  return (
    <>
      <path d="M17 24l-4 4 4 4" className="fill-none stroke-muted stroke-[2]" />
      <circle cx="30" cy="28" r="6" className="fill-line" />
      <rect x="22" y="21" width="52" height="16" rx="8" className={HIGHLIGHT} />
      <rect x="38" y="25" width="30" height="3.5" rx="1.75" className="fill-ink" />
      <rect x="38" y="31" width="20" height="3" rx="1.5" className={LINE} />
      <Bubbles y={50} />
    </>
  );
}

function IosTwo() {
  return (
    <>
      <circle cx="48" cy="26" r="9" className="fill-line" />
      <rect x="32" y="40" width="32" height="4" rx="2" className="fill-ink" />
      <rect x="13" y="54" width="70" height="12" rx="4" className="fill-raised" />
      <rect x="19" y="58.5" width="30" height="3" rx="1.5" className={LINE} />
      <rect x="13" y="69" width="70" height="14" rx="4" className={HIGHLIGHT} />
      <rect x="19" y="74.5" width="34" height="3.5" rx="1.75" className="fill-ink" />
      <path d="M75 73l3 3-3 3" className="fill-none stroke-accent stroke-[1.5]" />
      <rect x="13" y="86" width="70" height="12" rx="4" className="fill-raised" />
      <rect x="19" y="90.5" width="26" height="3" rx="1.5" className={LINE} />
    </>
  );
}

function IosThree() {
  return (
    <>
      <Bubbles y={22} />
      <rect x="9" y="7" width="78" height="106" rx="7" className="fill-canvas/60" />
      <rect x="12" y="62" width="72" height="30" rx="8" className="fill-raised stroke-line" />
      <rect x="14" y="65" width="68" height="13" rx="5" className={HIGHLIGHT} />
      <rect x="22" y="70" width="40" height="3.5" rx="1.75" className="fill-ink" />
      <path d="M72 71.5l2.5 2.5 5-5" className="fill-none stroke-accent stroke-[2]" />
      <rect x="22" y="83" width="34" height="3" rx="1.5" className={LINE} />
      <rect x="12" y="95" width="72" height="13" rx="7" className="fill-raised stroke-line" />
      <rect x="36" y="100" width="24" height="3" rx="1.5" className="fill-muted" />
    </>
  );
}

function AndroidOne() {
  return (
    <>
      <rect x="9" y="17" width="78" height="22" className="fill-raised" />
      <path d="M17 28l-4 4 4 4" className="fill-none stroke-muted stroke-[2]" transform="translate(0 -4)" />
      <circle cx="29" cy="28" r="6" className="fill-line" />
      <rect x="38" y="24" width="24" height="3.5" rx="1.75" className="fill-ink" />
      <rect x="38" y="30" width="16" height="3" rx="1.5" className={LINE} />
      <circle cx="77" cy="28" r="8" className={HIGHLIGHT} />
      <circle cx="77" cy="23.5" r="1.6" className="fill-ink" />
      <circle cx="77" cy="28" r="1.6" className="fill-ink" />
      <circle cx="77" cy="32.5" r="1.6" className="fill-ink" />
      <Bubbles y={50} />
    </>
  );
}

function AndroidTwo() {
  return (
    <>
      <rect x="9" y="17" width="78" height="22" className="fill-raised" />
      <circle cx="29" cy="28" r="6" className="fill-line" />
      <rect x="38" y="26" width="24" height="3.5" rx="1.75" className="fill-ink" />
      <rect x="30" y="34" width="56" height="62" rx="6" className="fill-surface stroke-line stroke-[1.5]" />
      <rect x="36" y="40" width="30" height="3" rx="1.5" className={LINE} />
      <rect x="36" y="49" width="24" height="3" rx="1.5" className={LINE} />
      <rect x="33" y="57" width="50" height="13" rx="4" className={HIGHLIGHT} />
      <rect x="38" y="62" width="32" height="3.5" rx="1.75" className="fill-ink" />
      <path d="M74 60.5l3 3-3 3" className="fill-none stroke-accent stroke-[1.5]" />
      <rect x="36" y="78" width="28" height="3" rx="1.5" className={LINE} />
      <rect x="36" y="87" width="22" height="3" rx="1.5" className={LINE} />
    </>
  );
}

function AndroidThree() {
  return (
    <>
      <Bubbles y={22} />
      <rect x="9" y="7" width="78" height="106" rx="7" className="fill-canvas/60" />
      <rect x="14" y="30" width="68" height="66" rx="8" className="fill-raised stroke-line stroke-[1.5]" />
      <rect x="21" y="37" width="34" height="4" rx="2" className="fill-ink" />
      <rect x="18" y="47" width="60" height="14" rx="5" className={HIGHLIGHT} />
      <circle cx="26" cy="54" r="3.5" className="fill-accent" />
      <rect x="34" y="52" width="36" height="3.5" rx="1.75" className="fill-ink" />
      <rect x="18" y="64" width="60" height="12" rx="5" className="fill-surface" />
      <circle cx="26" cy="70" r="3.5" className="fill-none stroke-muted stroke-[1.5]" />
      <rect x="34" y="68.5" width="32" height="3" rx="1.5" className={LINE} />
      <rect x="52" y="83" width="12" height="4" rx="2" className="fill-muted" />
      <rect x="68" y="83" width="10" height="4" rx="2" className="fill-accent" />
    </>
  );
}

const ART: Record<Platform, Record<Step, () => React.JSX.Element>> = {
  ios: { 1: IosOne, 2: IosTwo, 3: IosThree },
  android: { 1: AndroidOne, 2: AndroidTwo, 3: AndroidThree },
};

export function GuideArt({ platform, step }: { platform: Platform; step: Step }) {
  const Art = ART[platform][step];
  return (
    <svg viewBox="0 0 96 120" aria-hidden="true" className="block h-full w-full">
      <Phone>
        <Art />
      </Phone>
    </svg>
  );
}
