"use client";

import { Suspense, useState, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import toast from "react-hot-toast";
import { Camera, CheckCircle, XCircle, Loader2 } from "lucide-react";

function ProfileSetupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";

  const [nickname, setNickname] = useState("");
  const [nicknameStatus, setNicknameStatus] = useState<"idle" | "checking" | "ok" | "taken" | "short">("idle");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleNicknameChange = useCallback((value: string) => {
    setNickname(value);
    if (checkTimer.current) clearTimeout(checkTimer.current);

    if (value.trim().length < 2) {
      setNicknameStatus(value.trim().length === 0 ? "idle" : "short");
      return;
    }

    setNicknameStatus("checking");
    checkTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/profile/setup?nickname=${encodeURIComponent(value.trim())}`);
        const data = await res.json();
        setNicknameStatus(data.available ? "ok" : "taken");
      } catch {
        setNicknameStatus("idle");
      }
    }, 500);
  }, []);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("5MB 이하의 이미지만 업로드 가능합니다.");
      return;
    }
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

      if (!res.ok) {
        toast.error(data.error || "저장에 실패했습니다.");
        if (data.error?.includes("닉네임")) setNicknameStatus("taken");
        return;
      }

      toast.success("프로필이 설정되었습니다!");
      router.push(redirect);
    } catch {
      toast.error("오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const canSubmit = nicknameStatus === "ok" && !saving;

  return (
    <div className="min-h-screen y2k-bg flex items-center justify-center px-4 relative overflow-hidden">

      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-pink-500/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-violet-500/10 blur-[120px] pointer-events-none" />

      <div className="w-full max-w-sm relative z-10">
        <div className="text-center mb-8">
          <h1 className="text-[32px] font-black y2k-gradient-text leading-none tracking-tighter">
            프로필 설정
          </h1>
          <p className="text-gray-400 text-[13px] mt-2">닉네임과 프로필 사진을 설정해주세요.</p>
        </div>

        <div className="y2k-gradient-border-2xl y2k-glow">
          <div className="bg-white rounded-[calc(1.25rem-1px)] p-6">
            <form onSubmit={handleSubmit} className="space-y-5">

              {/* 프로필 사진 */}
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="relative group w-20 h-20 rounded-full overflow-hidden border-2 border-gray-200 hover:border-pink-500/50 transition-all"
                >
                  {avatarPreview ? (
                    <Image src={avatarPreview} alt="프로필 미리보기" fill className="object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gray-100 flex items-center justify-center">
                      <Camera className="w-7 h-7 text-gray-300 group-hover:text-gray-400 transition-colors" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Camera className="w-5 h-5 text-gray-900" />
                  </div>
                </button>
                <p className="text-[11px] text-gray-400">사진 선택 (선택사항)</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>

              {/* 닉네임 */}
              <div>
                <label className="block text-[12px] font-semibold text-gray-400 mb-1.5">
                  닉네임 <span className="text-pink-400">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="2자 이상 입력"
                    value={nickname}
                    onChange={(e) => handleNicknameChange(e.target.value)}
                    maxLength={16}
                    className={`w-full bg-gray-100 border rounded-xl px-4 py-2.5 pr-10 text-[14px] text-gray-900 placeholder:text-gray-400 focus:outline-none transition-all ${
                      nicknameStatus === "ok"
                        ? "border-green-500/50 focus:border-green-500"
                        : nicknameStatus === "taken" || nicknameStatus === "short"
                        ? "border-red-500/50 focus:border-red-500"
                        : "border-gray-200 focus:border-pink-500/50"
                    }`}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {nicknameStatus === "checking" && (
                      <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
                    )}
                    {nicknameStatus === "ok" && (
                      <CheckCircle className="w-4 h-4 text-green-400" />
                    )}
                    {(nicknameStatus === "taken" || nicknameStatus === "short") && (
                      <XCircle className="w-4 h-4 text-red-400" />
                    )}
                  </div>
                </div>
                <p className={`text-[11px] mt-1 transition-all ${
                  nicknameStatus === "ok" ? "text-green-400" :
                  nicknameStatus === "taken" ? "text-red-400" :
                  nicknameStatus === "short" ? "text-red-400" :
                  "text-gray-300"
                }`}>
                  {nicknameStatus === "ok" && "사용 가능한 닉네임입니다."}
                  {nicknameStatus === "taken" && "이미 사용 중인 닉네임입니다."}
                  {nicknameStatus === "short" && "2자 이상 입력해주세요."}
                  {(nicknameStatus === "idle" || nicknameStatus === "checking") && "최대 16자, 중복 불가"}
                </p>
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full y2k-btn py-3 text-[14px] disabled:opacity-40 disabled:cursor-not-allowed mt-2"
              >
                {saving ? "저장 중..." : "시작하기"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProfileSetupPage() {
  return (
    <Suspense fallback={null}>
      <ProfileSetupForm />
    </Suspense>
  );
}
