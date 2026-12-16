"use client";

import { useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import toast from "react-hot-toast";
import { Camera, CheckCircle, XCircle, Loader2, Pencil, X } from "lucide-react";

type Props = {
  currentNickname: string | null;
  currentAvatarUrl: string | null;
};

export function ProfileEdit({ currentNickname, currentAvatarUrl }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [nickname, setNickname] = useState(currentNickname || "");
  const [nicknameStatus, setNicknameStatus] = useState<"idle" | "checking" | "ok" | "taken" | "short">("idle");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(currentAvatarUrl);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleOpen = () => {
    setNickname(currentNickname || "");
    setNicknameStatus(currentNickname && currentNickname.length >= 2 ? "ok" : "idle");
    setAvatarPreview(currentAvatarUrl);
    setAvatarFile(null);
    setOpen(true);
  };

  const handleNicknameChange = useCallback((value: string) => {
    setNickname(value);
    if (checkTimer.current) clearTimeout(checkTimer.current);
    if (value.trim() === currentNickname) { setNicknameStatus("ok"); return; }
    if (value.trim().length < 2) { setNicknameStatus(value.trim().length === 0 ? "idle" : "short"); return; }
    setNicknameStatus("checking");
    checkTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/profile/setup?nickname=${encodeURIComponent(value.trim())}`);
        const data = await res.json();
        setNicknameStatus(data.available ? "ok" : "taken");
      } catch { setNicknameStatus("idle"); }
    }, 500);
  }, [currentNickname]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("5MB 이하 이미지만 가능합니다."); return; }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nicknameStatus !== "ok") return;
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("nickname", nickname.trim());
      if (avatarFile) formData.append("avatar", avatarFile);

      const res = await fetch("/api/profile/setup", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || "저장 실패"); if (data.error?.includes("닉네임")) setNicknameStatus("taken"); return; }
      toast.success("프로필이 수정되었습니다!");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        onClick={handleOpen}
        className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-gray-400 hover:text-gray-600 border border-gray-200 hover:border-gray-300 px-3 py-1.5 rounded-full transition-all"
      >
        <Pencil className="w-3 h-3" /> 프로필 수정
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-sm z-10">
            <div className="y2k-gradient-border-2xl">
              <div className="bg-white rounded-[calc(1.25rem-1px)] p-6">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-[16px] font-black text-gray-900">프로필 수정</h2>
                  <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-500 transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* 프로필 사진 */}
                  <div className="flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="relative group w-20 h-20 rounded-full overflow-hidden border-2 border-gray-200 hover:border-pink-500/50 transition-all"
                    >
                      {avatarPreview ? (
                        <Image src={avatarPreview} alt="프로필" fill className="object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gray-100 flex items-center justify-center">
                          <Camera className="w-7 h-7 text-gray-300 group-hover:text-gray-400 transition-colors" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="w-5 h-5 text-gray-900" />
                      </div>
                    </button>
                    <p className="text-[11px] text-gray-400">사진 변경 (선택)</p>
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
                  </div>

                  {/* 닉네임 */}
                  <div>
                    <label className="block text-[12px] font-semibold text-gray-400 mb-1.5">
                      닉네임 <span className="text-pink-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={nickname}
                        onChange={(e) => handleNicknameChange(e.target.value)}
                        maxLength={16}
                        className={`w-full bg-gray-100 border rounded-xl px-4 py-2.5 pr-10 text-[14px] text-gray-900 placeholder:text-gray-400 focus:outline-none transition-all ${
                          nicknameStatus === "ok" ? "border-green-500/50" :
                          nicknameStatus === "taken" || nicknameStatus === "short" ? "border-red-500/50" :
                          "border-gray-200 focus:border-pink-500/50"
                        }`}
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {nicknameStatus === "checking" && <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />}
                        {nicknameStatus === "ok" && <CheckCircle className="w-4 h-4 text-green-400" />}
                        {(nicknameStatus === "taken" || nicknameStatus === "short") && <XCircle className="w-4 h-4 text-red-400" />}
                      </div>
                    </div>
                    <p className={`text-[11px] mt-1 ${
                      nicknameStatus === "ok" ? "text-green-400" :
                      nicknameStatus === "taken" ? "text-red-400" :
                      nicknameStatus === "short" ? "text-red-400" : "text-gray-300"
                    }`}>
                      {nicknameStatus === "ok" && "사용 가능합니다."}
                      {nicknameStatus === "taken" && "이미 사용 중인 닉네임입니다."}
                      {nicknameStatus === "short" && "2자 이상 입력해주세요."}
                      {(nicknameStatus === "idle" || nicknameStatus === "checking") && "최대 16자, 중복 불가"}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={nicknameStatus !== "ok" || saving}
                    className="w-full y2k-btn py-3 text-[14px] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {saving ? "저장 중..." : "저장"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
