import {DrillExample} from "./exercise-diagram";
import { CoachExample } from "./coach-map";
import { AcademyExample } from "./academy-journey";
import { HomePlay } from "./home-play";
import {
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  CircleUserRound,
  ClipboardList,
  Dumbbell,
  FileText,
  Flag,
  Heart,
  Images,
  Link2,
  LockKeyhole,
  Mail,
  Megaphone,
  MessageCircle,
  Pause,
  Play,
  ShieldCheck,
  Star,
  Target,
  Trophy,
  Users,
  Volleyball,
} from "lucide-react";
import "./guide-scene.css";
import { captions, examples, exampleSrc } from "@/lib/next-touch/examples";
import type { GuideId } from "@/lib/next-touch/guide-model";
import { scenes, type SceneId } from "@/lib/next-touch/guide-scenes";
import type { Locale } from "@/lib/next-touch/locales";

const lime = "#e2ff55",
  blue = "#66ceff",
  white = "#f7faff";
const routes = {
  attackSide: "M75 80 L75 19 M75 80 L226 17",
  openCourt: "M245 80 L104 23",
  receiveCourt: "M245 8 L83 101 L185 75",
  roleTrack: "M92 104 L198 74",
  rallyLab: "M144 110 L190 73 L75 79 L224 15",
  courtIQ: "M80 73 L243 28",
  dailyRound: "M87 77 H230 V105 H87 V77",
  academyPractice: "",
};
function Court({ id }: { id: keyof typeof routes }) {
  const positions = id === "academyPractice" || id === "dailyRound";
  const target = {
    attackSide: [226, 17],
    openCourt: [104, 23],
    receiveCourt: [185, 75],
    roleTrack: [198, 74],
    rallyLab: [224, 15],
    courtIQ: [243, 28],
    dailyRound: [230, 105],
    academyPractice: [87, 77],
  }[id];
  return (
    <g>
      <rect
        x="50"
        y="5"
        width="220"
        height="116"
        rx="4"
        fill="#1474ab"
        stroke="#99dbff"
        strokeWidth="1.5"
      />
      <path d="M51 43H269V83H51Z" fill="#75c5ff" opacity=".22" />
      <path d="M50 43H270M50 83H270" stroke="#fff9" />
      <path d="M43 63H277" stroke={white} strokeWidth="3" />
      {!positions &&
        [
          [81, 27],
          [153, 19],
          [178, 44],
          [219, 44],
          [142, 92],
          [236, 102],
        ].map(([x = 0, y = 0]) => (
          <circle
            key={x}
            cx={x}
            cy={y}
            r="5"
            stroke="white"
            fill={y < 63 ? "#ff775a" : "#132d7d"}
          />
        ))}
      <path d={routes[id]} fill="none" stroke={lime} strokeWidth="2.6" strokeDasharray="6 4" />
      <circle cx={target[0]} cy={target[1]} r="12" stroke={lime} fill="#dfff5744" />
      {positions ? (
        [4, 3, 2, 5, 6, 1].map((n, i) => (
          <g
            key={n}
            transform={"translate(" + (87 + 71.5 * (i % 3)) + " " + (i < 3 ? 77 : 105) + ")"}
          >
            <circle r="10" fill={n === 1 ? lime : white} />
            <text y="4" fontSize="12" fontWeight="800" fill="#082553">
              {n}
            </text>
          </g>
        ))
      ) : (
        <circle cx={target[0]} cy={target[1]} r="5" fill={lime} />
      )}
    </g>
  );
}

const symbols = {
  news: Flag,
  feedback: MessageCircle,
  legal: FileText,
  account: CircleUserRound,
  assignments: ClipboardList,
  attendance: Check,
  strength: Dumbbell,
  academyImport: BookOpen,
  roster: Users,
  announcements: Megaphone,
  ownerCenter: ShieldCheck,
  notifications: Bell,
};
function Drawing({ id }: { id: SceneId }) {
  const [kind, , , , value] = scenes[id];
  const SymbolIcon = symbols[id as keyof typeof symbols] ?? Check;
  const card = "#ffffff1a";
  const numeral = (x: number, y: number, v: string, size = 23) => (
    <text x={x} y={y} fontWeight="800" fontSize={size} fill={white}>
      {v}
    </text>
  );
  if (kind === "court") return <Court id={id as keyof typeof routes} />;
  if (kind === "week") {
    const marked = { calendar: [4], week: [0, 2, 5], addSession: [3], habits: [0, 1, 4, 6] }[
      id as "week"
    ];
    return (
      <>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <g key={i} transform={"translate(" + (22 + 40 * i) + " 8)"}>
            <rect width="36" height="61" rx="10" fill={marked.includes(i) ? "#246bf5" : card} />
            {numeral(18, 26, String(i + 12), 16)}
            {marked.includes(i) ? (
              <Check x={8} y={34} width={20} color={lime} />
            ) : (
              <circle cx={18} cy={45} r="2" fill="#fff6" />
            )}
          </g>
        ))}
        {numeral(160, 105, value)}
      </>
    );
  }
  if (kind === "plan")
    return (
      <>
        {[0, 1, 2].map((i) => (
          <g key={i} transform={"translate(30 " + (12 + i * 36) + ")"}>
            {numeral(12, 19, "0" + (i + 1), 14)}
            <rect x="38" y="1" width="220" height="22" rx="7" fill={card} />
            <rect
              x="38"
              y="1"
              width={[145, 195, 90][(i + (id === "coachAi" ? 1 : id === "quickPlan" ? 2 : 0)) % 3]}
              height="22"
              rx="7"
              fill={[blue, lime, "#948bff"][i]}
            />
          </g>
        ))}
      </>
    );
  if (kind === "score")
    return (
      <>
        {[0, 1].map((i) => (
          <g key={i}>
            <rect
              x={40 + i * 128}
              y="9"
              width="112"
              height="86"
              rx="15"
              fill={i ? "#17428f" : "#265eff"}
            />
            {numeral(96 + i * 128, 69, i ? "18" : "21", 48)}
          </g>
        ))}
        {[1, 1, 0, 1, 0, 0, 1, 1, 0, 1].map((n, i) => (
          <circle key={i} cx={52 + i * 24} cy="110" r="6" fill={n ? lime : blue} />
        ))}
      </>
    );
  if (kind === "trend")
    return (
      <>
        <path d="M30 30H290M30 65H290M30 100H290" stroke="#fff3" strokeDasharray="4 4" />
        {(id === "development" ? [32, 40, 60, 44, 76, 65, 92] : [25, 36, 49, 65, 58, 76, 70]).map(
          (h, i) => (
            <rect
              key={i}
              x={39 + i * 36}
              y={110 - h}
              width="22"
              height={h}
              rx="6"
              fill={i === 6 ? lime : blue}
              opacity={0.45 + i * 0.09}
            />
          ),
        )}
      </>
    );
  if (kind === "ring" || kind === "timer") {
    const percent =
      kind === "timer" ? 72 : (100 * Number(value.split("/")[0])) / Number(value.split("/")[1]);
    const Icon =
      kind === "timer" ? Pause : id === "goal" ? LockKeyhole : id === "playerHub" ? Trophy : Target;
    return (
      <>
        <circle cx="160" cy="62" r="50" stroke={card} strokeWidth="11" fill="#091a3d" />
        <circle
          cx="160"
          cy="62"
          r="50"
          strokeWidth="10"
          stroke={lime}
          strokeLinecap="round"
          fill="none"
          pathLength="100"
          strokeDasharray={percent + " 100"}
          transform="rotate(-90 160 62)"
        />
        <Icon x={149} y={34} size={22} color={blue} />
        {numeral(160, 83, value)}
      </>
    );
  }
  if (kind === "media")
    return (
      <>
        <Court id="rallyLab" />
        <circle cx={160} cy={63} r="28" fill="#0c1534dd" />
        <Play x={150} y={51} fill={white} />
        <path d="M56 113H263" stroke="#0c1534" strokeWidth={5} />
        <path d="M56 113H132" stroke={lime} strokeWidth={5} />
      </>
    );
  if (kind === "phone")
    return (
      <>
        <rect
          x="109"
          y="6"
          width="102"
          height="145"
          rx="18"
          stroke={white}
          strokeWidth="3"
          fill="#091531"
        />
        <rect x="140" y="14" width="40" height="5" rx="3" fill={card} />
        {id === "install" ? (
          <Volleyball x={135} y={40} size={50} color={lime} />
        ) : (
          <Mail x={141} y={39} size={38} color={blue} />
        )}
        <rect x={123} y={98} width={74} height={13} rx={6} fill={id === "install" ? card : lime} />
      </>
    );
  if (kind === "palette")
    return (
      <>
        {["#1455ed", "#037964", "#7634e5"].map((c, i) => (
          <g key={c} transform={"translate(" + (34 + i * 87) + " 12)"}>
            <rect
              width="78"
              height="99"
              rx="13"
              fill={c}
              stroke={i === 0 ? lime : card}
              strokeWidth="3"
            />
            <circle cx="39" cy="38" r="18" fill="#fff4" />
            {i === 0 && <Check x="27" y="26" />}
            <rect x={9} y={75} width={60} height={10} rx={4} fill="#fffd" />
          </g>
        ))}
      </>
    );
  if (kind === "steps")
    return (
      <>
        {(id === "tour" ? [Volleyball, Target, BookOpen] : [CircleUserRound, Link2, Users]).map(
          (Icon, i) => (
            <g key={i} transform={"translate(" + (66 + i * 94) + " 64)"}>
              <circle r="32" fill={i === 1 ? "#2d64ef" : card} />
              <Icon x={-16} y={-16} size={32} color={i === 1 ? lime : white} />
              {i !== 2 && <ChevronRight x="35" y="-12" />}
            </g>
          ),
        )}
      </>
    );
  if (kind === "grid") {
    const icons = {
      today: [Users, CircleUserRound, Dumbbell],
      gallery: [Images, Volleyball, Target],
      lessons: [BookOpen, Star, BookOpen],
      library: [Dumbbell, Heart, Volleyball],
    }[id as "today"];
    return (
      <>
        {icons.map((Icon, i) => (
          <g key={i} transform={"translate(" + (32 + i * 89) + " " + (i === 1 ? 7 : 18) + ")"}>
            <rect width={78} height={91} rx="13" fill={i === 1 ? "#2858e7" : card} />
            <Icon x={22} y={18} size={34} color={i === 1 ? lime : white} />
            <path d="M18 69H60" stroke="#fffa" strokeWidth={6} strokeLinecap="round" />
          </g>
        ))}
      </>
    );
  }
  return (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={"translate(38 " + (6 + i * 39) + ")"}>
          <rect width={244} height={34} rx={10} fill={i === 0 ? "#295ae4" : card} />
          <SymbolIcon x={10} y={7} size={20} color={i === 0 ? lime : white} />
          <rect x={43} y={13} width={[121, 87, 99][i]} height="8" rx="4" fill="#fffc" />
          {i === 0 ? numeral(204, 22, value, 13) : <circle cx="205" cy="17" r="5" fill={blue} />}
        </g>
      ))}
    </>
  );
}
export function GuideScene({ id, locale }: { id: GuideId; locale: Locale }) {
  if(id==="library") return <DrillExample locale={locale}/>;
  if (id === "quickPlan") return <CoachExample locale={locale} />;
  if (id === "academyPractice") return <AcademyExample locale={locale} />;
  if (id === "today") return <HomePlay locale={locale} />;
  const shot = examples.find((x) => x === id);
  if (shot)
    return (
      <img
        loading="lazy"
        className="nt-x-image"
        src={exampleSrc(shot, locale)}
        alt={captions[locale][shot][1]}
      />
    );
  const scene = id as SceneId;
  const [layout, he, en, ru, value] = scenes[scene];
  const label = { he, en, ru }[locale];
  return (
    <div className="nt-x-art" data-layout={layout} role="img" aria-label={label + " · " + value}>
      <div>
        <span>{label}</span>
        <bdi dir="ltr">{value}</bdi>
      </div>
      <svg
        viewBox="0 0 320 126"
        textAnchor="middle"
        direction="ltr"
        color={white}
        aria-hidden="true"
      >
        <Drawing id={scene} />
      </svg>
    </div>
  );
}
