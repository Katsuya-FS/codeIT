import { ChevronDown, Layers } from "lucide-react";
import { tracks } from "../learningPath";

export function LanguageSelect({ value, onChange, filter = false, general = false }: {
  value: string; onChange: (language: string) => void; filter?: boolean; general?: boolean;
}) {
  const track = tracks.find(item => item.slug === value);
  return <label className="language-select">
    {track ? <img src={track.logo} alt="" width={22} height={22} /> : <Layers size={19} aria-hidden="true" />}
    <select aria-label="Programming language" value={value} onChange={event => onChange(event.target.value)}>
      {filter && <option value="all">All languages</option>}
      {tracks.map(item => <option key={item.slug} value={item.slug} style={{ backgroundImage: `url("${item.logo}")` }}>
        {item.name}
      </option>)}
      {general && <option value="general">General</option>}
    </select>
    <ChevronDown size={16} aria-hidden="true" />
  </label>;
}
