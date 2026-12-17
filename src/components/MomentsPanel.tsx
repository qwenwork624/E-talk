// 朋友圈动态流：发布（支持本地上传图片缩略图）、点赞、评论（数据来自 chat-store，无数据库）
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Heart, ImagePlus, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { useChat, actions, participantOf, compressImageDataURL, formatTime, type Moment } from "@/lib/chat-store";
import { Avatar } from "./Avatar";
import { cn } from "@/lib/utils";

export function MomentsPanel() {
  const state = useChat();
  const [draft, setDraft] = useState("");
  // picked 存压缩后的 dataURL 缩略图（真实图片落地，模拟阶段随消息存 localStorage）
  const [picked, setPicked] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const sorted = useMemo(() => [...state.moments].sort((a, b) => b.createdAt - a.createdAt), [state.moments]);

  async function pickImages(files?: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 9 - picked.length);
    for (const f of list) {
      if (!/^image\//.test(f.type)) {
        toast.error(`${f.name} 不是图片文件`);
        continue;
      }
      if (f.size > 8 * 1024 * 1024) {
        toast.error(`${f.name} 超过 8MB，请换小图`);
        continue;
      }
      try {
        const url = await compressImageDataURL(f);
        console.log("[moments] image compressed:", f.name, "->", Math.round(url.length / 1024), "KB");
        setPicked((p) => (p.length >= 9 ? p : [...p, url]));
      } catch {
        toast.error(`${f.name} 读取失败`);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  function publish() {
    if (!draft.trim() && picked.length === 0) return;
    actions.postMoment(draft.trim(), picked);
    setDraft("");
    setPicked([]);
  }

  return (
    <div className="flex h-full flex-col bg-[var(--ec-bg)]">
      {/* 发布区 */}
      <div className="border-b border-ec-line p-4">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={2}
          placeholder="分享此刻的心情…"
          className="w-full resize-none rounded-xl border border-ec-line bg-ec-fill px-3 py-2.5 text-sm text-ec-text placeholder:text-ec-text-2 outline-none transition-colors focus:border-emerald-500/60"
        />
        {picked.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {picked.map((src, i) => (
              <div key={i} className="group relative">
                <img src={src} alt="" className="size-16 rounded-xl object-cover ring-1 ring-ec-line" />
                <button
                  onClick={() => setPicked(picked.filter((_, x) => x !== i))}
                  title="移除"
                  className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-red-500 text-white opacity-0 shadow transition-opacity group-hover:opacity-100"
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 flex items-center justify-between">
          <button
            onClick={() => fileRef.current?.click()}
            disabled={picked.length >= 9}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-ec-text-2 transition-colors hover:bg-ec-fill hover:text-ec-text disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ImagePlus size={14} /> 配图{picked.length > 0 && `（${picked.length}/9）`}
          </button>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void pickImages(e.target.files)} />
          <button
            onClick={publish}
            disabled={!draft.trim() && picked.length === 0}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-1.5 text-xs font-semibold text-white shadow-[0_6px_18px_-6px_rgba(16,185,129,0.6)] transition-all hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:shadow-none"
          >
            <Send size={13} /> 发布
          </button>
        </div>
      </div>

      {/* 动态流 */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-ec-text-2">
            <Sparkles size={28} className="text-ec-text-3" />
            <p className="text-sm">还没有动态，发第一条吧</p>
          </div>
        ) : (
          <ul className="space-y-4 pb-4">
            {sorted.map((m) => (
              <MomentCard key={m.id} moment={m} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function MomentCard({ moment }: { moment: Moment }) {
  const state = useChat();
  const author = participantOf(state, moment.authorId);
  const liked = moment.likes.includes("me");
  const [comment, setComment] = useState("");
  const [showInput, setShowInput] = useState(false);
  const images = moment.images ?? [];

  return (
    <li className="rounded-2xl border border-ec-line bg-ec-fill p-4 transition-colors duration-200 hover:border-ec-line">
      <div className="flex items-center gap-3">
        <Avatar user={author} size={38} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ec-text">{author.name}</p>
          <p className="text-[11px] text-ec-text-2">{formatTime(moment.createdAt)}</p>
        </div>
      </div>
      {moment.content && <p className="mt-3 whitespace-pre-wrap text-[13.5px] leading-relaxed text-ec-text">{moment.content}</p>}
      {images.length > 0 && (
        <div className="mt-3 grid max-w-md grid-cols-3 gap-1.5">
          {images.map((img, i) => (
            <img
              key={i}
              src={img}
              alt=""
              loading="lazy"
              className="aspect-square w-full cursor-zoom-in rounded-xl object-cover ring-1 ring-ec-line transition-transform duration-200 hover:scale-[1.02]"
              onClick={() => window.open(img, "_blank", "noopener")}
            />
          ))}
        </div>
      )}
      {/* 操作栏 */}
      <div className="mt-3 flex items-center gap-4 border-t border-ec-line pt-2.5 text-xs">
        <button
          onClick={() => actions.toggleLike(moment.id)}
          className={cn(
            "flex items-center gap-1 rounded-lg px-2 py-1 transition-all active:scale-95",
            liked ? "text-rose-500" : "text-ec-text-2 hover:bg-ec-fill hover:text-rose-500"
          )}
        >
          <Heart size={14} fill={liked ? "currentColor" : "none"} />
          {moment.likes.length > 0 ? moment.likes.length : "赞"}
        </button>
        <button
          onClick={() => setShowInput(!showInput)}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-ec-text-2 transition-colors hover:bg-ec-fill hover:text-sky-500"
        >
          <MessageCircle size={14} />
          {moment.comments.length > 0 ? moment.comments.length : "评论"}
        </button>
      </div>
      {/* 点赞名单 */}
      {moment.likes.length > 0 && (
        <p className="mt-1.5 line-clamp-1 text-[11px] text-ec-text-2">
          {moment.likes.map((id) => participantOf(state, id).name).join("、")} 觉得很赞
        </p>
      )}
      {/* 评论区 */}
      {(moment.comments.length > 0 || showInput) && (
        <div className="mt-2 space-y-1.5 rounded-xl bg-ec-fill p-2.5">
          {moment.comments.map((c) => (
            <p key={c.id} className="text-xs leading-relaxed text-ec-text">
              <span className="font-semibold text-emerald-500">{participantOf(state, c.authorId).name}</span>
              <span className="text-ec-text-2">：</span>
              {c.text}
            </p>
          ))}
          {showInput && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!comment.trim()) return;
                actions.commentMoment(moment.id, comment.trim());
                setComment("");
              }}
              className="flex items-center gap-1.5 pt-1"
            >
              <input
                autoFocus
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="写评论…"
                className="min-w-0 flex-1 rounded-lg border border-ec-line bg-[var(--ec-surface)] px-2.5 py-1.5 text-xs text-ec-text placeholder:text-ec-text-2 outline-none focus:border-emerald-500/60"
              />
              <button type="submit" className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-500 transition-all hover:bg-emerald-500/30 active:scale-90">
                <Send size={13} />
              </button>
            </form>
          )}
        </div>
      )}
    </li>
  );
}
