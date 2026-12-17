// 设置面板：个人资料编辑、外观主题切换、数据管理（清空/重置）
import { useRef, useState } from "react";
import { Camera, Check, ImageOff, LogOut, Moon, Palette, RotateCcw, Sun, Trash2, UserRound } from "lucide-react";
import { actions, presenceLabel, useChat, type Presence } from "@/lib/chat-store";
import { toast } from "sonner";
import { Avatar } from "./Avatar";
import { cn } from "@/lib/utils";

const AVATARS = ["我", "A", "K", "M", "L", "X", "Y", "Z", "陈", "林"];
const COLORS = ["#10b981", "#0ea5e9", "#f97316", "#a855f7", "#ef4444", "#22c55e", "#eab308", "#64748b"];
const PRESENCES: Presence[] = ["online", "busy", "away", "offline"];

export function SettingsPanel() {
  const state = useChat();
  const [name, setName] = useState(state.me.name);
  const [signature, setSignature] = useState(state.me.signature);
  const [saved, setSaved] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // 本地选图 → 压缩为 dataURL 存库（模拟阶段；接真实后端后改为上传 R2/OSS）
  function pickAvatarImage(file?: File) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return toast.error("请选择图片文件");
    if (file.size > 5 * 1024 * 1024) return toast.error("图片请控制在 5MB 以内");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) return URL.revokeObjectURL(url);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
      URL.revokeObjectURL(url);
      actions.updateMe({ avatarImage: canvas.toDataURL("image/jpeg", 0.85) });
      toast.success("头像已更新");
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast.error("图片读取失败"); };
    img.src = url;
  }

  function saveProfile() {
    actions.updateMe({ name: name.trim() || state.me.name, signature: signature.trim() });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto px-5 py-5 pb-20 md:pb-5">
      {/* 个人资料 */}
      <section>
        <SectionTitle Icon={UserRound} text="个人资料" />
        <div className="rounded-2xl border border-ec-line bg-[var(--ec-raised)] p-4">
          <div className="flex items-center gap-3">
            <Avatar user={{ ...state.me, name }} size={52} ring />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-ec-text">{name || state.me.name}</p>
              <p className="mt-0.5 truncate text-xs text-ec-text-2">{presenceLabel(state.me.presence)} · {signature || "还没有签名"}</p>
            </div>
          </div>

          <label className="mt-4 block text-xs text-ec-text-2">昵称</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={12}
            className="mt-1.5 w-full rounded-xl border border-ec-line bg-ec-fill px-3 py-2 text-sm text-ec-text outline-none transition-colors placeholder:text-ec-text-3 focus:border-emerald-500/60"
            placeholder="输入昵称"
          />

          <label className="mt-3.5 block text-xs text-ec-text-2">个性签名</label>
          <input
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
            maxLength={24}
            className="mt-1.5 w-full rounded-xl border border-ec-line bg-ec-fill px-3 py-2 text-sm text-ec-text outline-none transition-colors placeholder:text-ec-text-3 focus:border-emerald-500/60"
            placeholder="说点什么吧"
          />

          <label className="mt-3.5 block text-xs text-ec-text-2">头像</label>
          <div className="mt-2 flex items-center gap-2">
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-500 transition-all hover:bg-emerald-500/20 active:scale-95"
            >
              <Camera size={14} /> 上传图片
            </button>
            {state.me.avatarImage && (
              <button
                onClick={() => actions.updateMe({ avatarImage: undefined })}
                className="flex items-center gap-1 rounded-xl border border-ec-line px-3 py-2 text-xs text-ec-text-2 transition-colors hover:text-red-400 active:scale-95"
              >
                <ImageOff size={13} /> 移除图片
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                pickAvatarImage(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {AVATARS.map((a) => (
              <button
                key={a}
                onClick={() => actions.updateMe({ avatar: a })}
                className={cn(
                  "flex size-9 items-center justify-center rounded-xl border text-sm font-bold transition-all duration-150 active:scale-90",
                  state.me.avatar === a
                    ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-500"
                    : "border-ec-line bg-ec-fill text-ec-text hover:border-white/20"
                )}
              >
                {a}
              </button>
            ))}
          </div>

          <label className="mt-3.5 block text-xs text-ec-text-2">头像底色（未传图片时生效）</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => actions.updateMe({ color: c })}
                style={{ backgroundColor: c }}
                className={cn(
                  "flex size-7 items-center justify-center rounded-full transition-transform duration-150 hover:scale-110 active:scale-95",
                  state.me.color === c && "ring-2 ring-white/70 ring-offset-2 ring-offset-[var(--ec-raised)]"
                )}
              >
                {state.me.color === c && <Check size={13} className="text-white" strokeWidth={3} />}
              </button>
            ))}
          </div>

          <label className="mt-3.5 block text-xs text-ec-text-2">在线状态</label>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {PRESENCES.map((p) => (
              <button
                key={p}
                onClick={() => actions.updateMe({ presence: p })}
                className={cn(
                  "rounded-xl border py-1.5 text-xs transition-colors duration-150",
                  state.me.presence === p
                    ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-500"
                    : "border-ec-line bg-ec-fill text-ec-text-2 hover:border-white/20"
                )}
              >
                {presenceLabel(p)}
              </button>
            ))}
          </div>

          <button
            onClick={saveProfile}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(16,185,129,0.6)] transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
          >
            {saved ? <><Check size={15} /> 已保存</> : "保存资料"}
          </button>
        </div>
      </section>

      {/* 外观 */}
      <section>
        <SectionTitle Icon={Palette} text="外观" />
        <div className="flex gap-2 rounded-2xl border border-ec-line bg-[var(--ec-raised)] p-3">
          {(
            [
              { key: "light", label: "浅色", Icon: Sun },
              { key: "dark", label: "深色", Icon: Moon },
            ] as const
          ).map(({ key, label, Icon }) => (
            <button
              key={key}
              onClick={() => actions.setTheme(key)}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-sm transition-all duration-200",
                state.theme === key
                  ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-500"
                  : "border-ec-line bg-ec-fill text-ec-text-2 hover:border-white/20"
              )}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
      </section>

      {/* 数据管理 */}
      <section>
        <SectionTitle Icon={Trash2} text="数据管理" />
        <div className="space-y-2 rounded-2xl border border-ec-line bg-[var(--ec-raised)] p-3">
          <div className="flex items-center justify-between px-1 py-1 text-xs text-ec-text-2">
            <span>本地会话 {state.conversations.length} · 消息 {state.messages.length} · 动态 {state.moments.length}</span>
            <span className="flex items-center gap-1"><LogOut size={12} /> localStorage</span>
          </div>
          {confirmClear ? (
            <div className="flex gap-2">
              <button
                onClick={() => {
                  actions.resetAll();
                  setConfirmClear(false);
                }}
                className="flex-1 rounded-xl bg-red-500/90 py-2 text-sm font-semibold text-white transition-all hover:bg-red-500 active:scale-[0.98]"
              >
                确认清空并重置
              </button>
              <button
                onClick={() => setConfirmClear(false)}
                className="rounded-xl border border-ec-line px-4 py-2 text-sm text-ec-text-2 transition-colors hover:text-ec-text"
              >
                取消
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmClear(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 py-2 text-sm text-red-400 transition-all duration-200 hover:bg-red-500/20 active:scale-[0.98]"
            >
              <RotateCcw size={14} /> 清空数据，恢复初始示例
            </button>
          )}
        </div>
      </section>

      <p className="mt-auto pt-2 text-center text-[11px] text-ec-text-3">E聊 3.0 · 纯前端演示版 · 数据仅存于本机浏览器</p>
    </div>
  );
}

function SectionTitle({ Icon, text }: { Icon: typeof UserRound; text: string }) {
  return (
    <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold tracking-wide text-ec-text-2">
      <Icon size={14} className="text-emerald-400" /> {text}
    </h3>
  );
}
