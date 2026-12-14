import { titleById } from "../levelTitles";

export function TitleBadge({ id }: { id: string }) {
  const title = titleById(id);
  return <span className="title-badge" data-title={title.id}>
    <title.icon aria-hidden="true" size={16} />{title.name}
  </span>;
}

export function ProfileAvatar({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/);
  const initials = [parts[0], ...(parts.length > 1 ? [parts[parts.length - 1]] : [])]
    .map(word => Array.from(word)[0]).join("").toUpperCase();
  return <span className="identity-avatar" aria-hidden="true">{initials}</span>;
}

export function LevelMeter({ level, exp }: { level: number; exp: number }) {
  return <div className="identity-meter">
    <span>Level {level}</span><small>{exp} / 100 EXP</small>
    <progress value={exp} max={100} aria-label={`Progress to level ${level + 1}`} />
  </div>;
}
