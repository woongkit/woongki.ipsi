export function DinoLogo({ size = 72 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <style>{`
        @keyframes _dinoBob {
          0%,100% { transform: translateY(0px); }
          50%      { transform: translateY(-2.5px); }
        }
        @keyframes _legF {
          0%,100% { transform: rotate(-22deg); }
          50%      { transform: rotate(22deg); }
        }
        @keyframes _legB {
          0%,100% { transform: rotate(22deg); }
          50%      { transform: rotate(-22deg); }
        }
        ._dinoMain { animation: _dinoBob 0.44s ease-in-out infinite; }
        ._legF { transform-box: fill-box; transform-origin: 50% 0%; animation: _legF 0.44s ease-in-out infinite; }
        ._legB { transform-box: fill-box; transform-origin: 50% 0%; animation: _legB 0.44s ease-in-out infinite; }
      `}</style>

      <g className="_dinoMain">
        {/* 그림자 */}
        <ellipse cx="38" cy="75" rx="17" ry="3" fill="#bbf7d0" opacity="0.6" />

        {/* 꼬리 */}
        <path d="M17 50 C8 46 5 55 9 61 C13 67 21 62 22 55" fill="#34d399" />

        {/* 몸통 */}
        <rect x="18" y="36" width="36" height="24" rx="11" fill="#34d399" />

        {/* 배 (밝은색) */}
        <ellipse cx="33" cy="47" rx="12" ry="9" fill="#a7f3d0" />

        {/* 목 */}
        <path d="M46 36 L46 22 Q46 17 51 17 L57 17 Q62 17 62 22 L62 36 Z" fill="#34d399" />

        {/* 머리 */}
        <rect x="43" y="8" width="27" height="21" rx="9" fill="#34d399" />

        {/* 주둥이 */}
        <rect x="61" y="17" width="15" height="12" rx="5" fill="#34d399" />

        {/* 등 가시 */}
        <polygon points="38,36 35,25 41,36" fill="#10b981" />
        <polygon points="46,36 43,22 49,36" fill="#10b981" />

        {/* 눈 흰자 */}
        <circle cx="55" cy="15" r="5.5" fill="white" />
        {/* 눈동자 */}
        <circle cx="56" cy="16" r="3.2" fill="#111827" />
        {/* 눈 반짝이 */}
        <circle cx="57.5" cy="14.5" r="1.3" fill="white" />

        {/* 콧구멍 */}
        <circle cx="73" cy="23" r="1.5" fill="#059669" />

        {/* 입 (미소) */}
        <path d="M63 26 Q67 29 73 26" stroke="#059669" strokeWidth="1.5" fill="none" strokeLinecap="round" />

        {/* 팔 (T-rex 짧은 팔) */}
        <line x1="53" y1="45" x2="47" y2="52" stroke="#10b981" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="47" y1="52" x2="43" y2="50" stroke="#10b981" strokeWidth="3" strokeLinecap="round" />

        {/* 뒷다리 */}
        <g className="_legB">
          <rect x="24" y="58" width="9" height="13" rx="4" fill="#10b981" />
          <rect x="22" y="68" width="14" height="5" rx="2.5" fill="#059669" />
        </g>

        {/* 앞다리 */}
        <g className="_legF">
          <rect x="38" y="58" width="9" height="13" rx="4" fill="#10b981" />
          <rect x="36" y="68" width="14" height="5" rx="2.5" fill="#059669" />
        </g>
      </g>
    </svg>
  );
}
