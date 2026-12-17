// Avatar / Badge 小组件：文字头像（姓名首字）+ 在线状态点 + 未读角标
// 说明：不依赖 emoji 字体，任何浏览器都能清晰渲染；有真实图片地址时优先显示图片。
import { cn } from "@/lib/utils";
import { presenceColor, type User } from "@/lib/chat-store";

interface AvatarProps {
  user?: User | null;
  /** 无 user 时的兜底展示文字（如会话名首字） */
  text?: string;
  color?: string;
  size?: number;
  ring?: boolean;
  showPresence?: boolean;
  className?: string;
}

export function Avatar({ user, text, color, size = 40, ring = false, showPresence = false, className }: AvatarProps) {
  const label = (user?.name ?? text ?? "聊").trim().slice(0, 1);
  const bg = user?.color ?? color ?? "#475569";
  const src = user?.avatarImage;
  const presence = user?.presence;

  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      {src ? (
        <img
          src={src}
          alt={user?.name ?? ""}
          className={cn(
            "h-full w-full rounded-2xl object-cover",
            ring && "ring-2 ring-emerald-400/60 ring-offset-2 ring-offset-[var(--ec-ring-offset)]"
          )}
        />
      ) : (
        <div
          className={cn(
            "flex h-full w-full select-none items-center justify-center rounded-2xl font-bold text-white",
            ring && "ring-2 ring-emerald-400/60 ring-offset-2 ring-offset-[var(--ec-ring-offset)]"
          )}
          style={{
            background: `linear-gradient(135deg, ${bg}, ${bg}b3)`,
            fontSize: Math.max(12, size * 0.42),
          }}
        >
          {label}
        </div>
      )}
      {showPresence && presence && (
        <span
          className="absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-[var(--ec-surface)]"
          style={{
            width: Math.max(9, size * 0.28),
            height: Math.max(9, size * 0.28),
            backgroundColor: presenceColor[presence],
            boxShadow: presence === "online" ? `0 0 6px ${presenceColor.online}` : undefined,
          }}
          title={presence}
        />
      )}
    </div>
  );
}

interface BadgeProps {
  count?: number;
  dot?: boolean;
  max?: number;
  className?: string;
}

export function Badge({ count = 0, dot = false, max = 99, className }: BadgeProps) {
  if (dot) {
    return <span className={cn("inline-block size-2 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.8)]", className)} />;
  }
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold leading-[18px] text-white shadow-[0_2px_8px_-2px_rgba(239,68,68,0.9)]",
        className
      )}
    >
      {count > max ? `${max}+` : count}
    </span>
  );
}
