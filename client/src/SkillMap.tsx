import { Braces, Code2, Star, Trophy } from "lucide-react";

function Trail({ side }: { side: "left" | "right" }) {
  return (
    <svg className={`map-trail map-${side}`} viewBox="0 0 230 820" fill="none">
      <path
        d="M-8 10 C-8 92 124 82 124 164 S38 248 38 322 S152 410 152 496 S60 580 60 666 S180 744 180 830"
        stroke="currentColor" strokeWidth="2" strokeDasharray="4 8" strokeLinecap="round"
      />
      <g className="map-checkpoint" transform="translate(124 164)">
        <circle r="24" />
        <Braces x="-12" y="-12" />
      </g>
      <circle cx="38" cy="322" r="6" fill="currentColor" />
      <g className="map-checkpoint" transform="translate(152 496)">
        <circle r="24" />
        <Trophy x="-12" y="-12" />
      </g>
      <circle cx="60" cy="666" r="6" fill="currentColor" />
      <Star className="map-star" x="65" y="68" size={18} />
      <Star className="map-star" x="84" y="543" size={15} />
      <Code2 x="99" y="709" size={24} />
    </svg>
  );
}

export default function SkillMap() {
  return (
    <div aria-hidden="true" className="skill-map">
      <Trail side="left" />
      <Trail side="right" />
    </div>
  );
}
