// SPDX-License-Identifier: Apache-2.0
// Each agent app's own mark, in its maker's colours, beside the words that name it, and the robot where its maker's rules allow none (SPEC §26, ADR 0050).

import { useId, type ComponentType } from "react";
import { Icon } from "../components/Icon";
import type { AgentApp, AgentAppId } from "./targets";

/**
 * A mark only says where a link goes. It sits beside the app's name, which
 * says the same in words, so it is hidden from assistive technology. Each one
 * is drawn here from its maker's own file, as provided, so nothing is fetched
 * from its maker; ids are made unique per drawing, because a page draws one on
 * every card.
 *
 * Only where its maker's guidelines allow it. ADR 0050 quotes each rule and
 * NOTICE names each mark:
 * - VS Code (code.visualstudio.com/brand): "OK: Using the icon to link".
 * - GitHub (brand.github.com/foundations/logo): "Use a permitted GitHub logo to link to GitHub". The Copilot app's link is a github.com address, and the Invertocat is shown only in black or white.
 * - Grok (spacexsi.com/legal/brand-guidelines): "Use our Marks only to accurately refer to us or our services".
 * - Cursor (cursor.com/brand): "Resources to represent Cursor consistently and accurately". It states no other rule.
 *
 * Claude's, Codex's and Grok Bot's have none: Anthropic and OpenAI ask that
 * their marks be used only with their permission, and Grok Bot has no mark
 * of its own on its maker's pages. They show the robot.
 *
 * On a button in the accent colour, each mark is its maker's variant for a
 * dark or busy ground: VS Code's white icon, the others' white ink.
 */
interface MarkProps {
  size: number;
  /** On the accent colour, where the light variant reads and the usual one does not. */
  onAccent: boolean;
}

const svg = (size: number, viewBox: string) => ({
  width: size,
  height: size,
  viewBox,
  fill: "none",
  "aria-hidden": true as const,
  focusable: "false" as const,
  className: "agent-mark",
});

function VsCodeMark({ size, onAccent }: MarkProps) {
  const id = useId().replace(/:/g, "");
  const [mask, shadowA, shadowB, shadowC, sheen, clip] = ["m", "a", "b", "c", "g", "k"].map((p) => `vsc${p}${id}`);
  const shadow = (sid: string, x: number, y: number, w: number, h: number, dy: number, sd: number, alpha: number, mode: "overlay" | "normal") => (
    <filter id={sid} x={x} y={y} width={w} height={h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
      <feFlood floodOpacity="0" result="BackgroundImageFix" />
      <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" />
      <feOffset dy={dy} />
      <feGaussianBlur stdDeviation={sd} />
      <feColorMatrix type="matrix" values={`0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${alpha} 0`} />
      <feBlend mode={mode} in2="BackgroundImageFix" result="effect1_dropShadow" />
      <feBlend mode="normal" in="SourceGraphic" in2="effect1_dropShadow" result="shape" />
    </filter>
  );
  if (onAccent) {
    // visual-studio-code-icons.zip, vscode-alt.svg: "only when there isn't enough contrast otherwise".
    return (
      <svg {...svg(size, "0 0 100 100")}>
        <g clipPath={`url(#${clip})`}>
          <g filter={`url(#${shadowA})`}>
            <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style={{ maskType: "alpha" }}>
              <path fillRule="evenodd" clipRule="evenodd" d="M70.9119 99.5723C72.4869 100.189 74.2828 100.15 75.8725 99.3807L96.4604 89.4231C98.624 88.3771 100 86.1762 100 83.7616V16.2392C100 13.8247 98.624 11.6238 96.4604 10.5774L75.8725 0.619067C73.7862 -0.389991 71.3446 -0.142885 69.5135 1.19527C69.252 1.38636 69.0028 1.59985 68.769 1.83502L29.3551 37.9795L12.1872 24.88C10.5891 23.6607 8.35365 23.7606 6.86938 25.1178L1.36302 30.1525C-0.452603 31.8127 -0.454583 34.6837 1.35854 36.3466L16.2471 50.0001L1.35854 63.6536C-0.454583 65.3164 -0.452603 68.1876 1.36302 69.8477L6.86938 74.8824C8.35365 76.2395 10.5891 76.34 12.1872 75.1201L29.3551 62.0207L68.769 98.1651C69.3925 98.7923 70.1246 99.2645 70.9119 99.5723ZM75.0152 27.1813L45.1092 50.0001L75.0152 72.8189V27.1813Z" fill="white" />
            </mask>
            <g mask={`url(#${mask})`}>
              <path d="M96.4614 10.593L75.8567 0.62085C73.4717 -0.533437 70.6215 -0.0465506 68.7498 1.83492L1.29834 63.6535C-0.515935 65.3164 -0.513852 68.1875 1.30281 69.8476L6.8125 74.8823C8.29771 76.2395 10.5345 76.339 12.1335 75.1201L93.3604 13.18C96.0854 11.102 100 13.0557 100 16.4939V16.2535C100 13.84 98.6239 11.64 96.4614 10.593Z" fill="#D9D9D9" />
              <g filter={`url(#${shadowB})`}>
                <path d="M96.4614 89.4074L75.8567 99.3797C73.4717 100.534 70.6215 100.047 68.7498 98.1651L1.29834 36.3464C-0.515935 34.6837 -0.513852 31.8125 1.30281 30.1524L6.8125 25.1177C8.29771 23.7605 10.5345 23.6606 12.1335 24.88L93.3604 86.8201C96.0854 88.8985 100 86.9447 100 83.5061V83.747C100 86.1604 98.6239 88.3603 96.4614 89.4074Z" fill="#E6E6E6" />
              </g>
              <g filter={`url(#${shadowC})`}>
                <path d="M75.8578 99.3807C73.4721 100.535 70.6219 100.047 68.75 98.1651C71.0564 100.483 75 98.8415 75 95.5631V4.43709C75 1.15852 71.0565 -0.483493 68.75 1.83492C70.6219 -0.0467614 73.4721 -0.534276 75.8578 0.618963L96.4583 10.5773C98.6229 11.6237 100 13.8246 100 16.2391V83.7616C100 86.1762 98.6229 88.3761 96.4583 89.4231L75.8578 99.3807Z" fill="white" />
              </g>
              <g style={{ mixBlendMode: "overlay" }} opacity="0.25">
                <path style={{ mixBlendMode: "overlay" }} opacity="0.25" fillRule="evenodd" clipRule="evenodd" d="M70.8508 99.5723C72.4258 100.189 74.2218 100.15 75.8115 99.3807L96.4 89.4231C98.5635 88.3771 99.9386 86.1762 99.9386 83.7616V16.2391C99.9386 13.8247 98.5635 11.6239 96.4 10.5774L75.8115 0.618974C73.7252 -0.390085 71.2835 -0.142871 69.4525 1.19518C69.1909 1.38637 68.9418 1.59976 68.7079 1.83493L29.2941 37.9795L12.1261 24.88C10.528 23.6606 8.2926 23.7605 6.80833 25.1177L1.30198 30.1524C-0.51354 31.8126 -0.515625 34.6837 1.2975 36.3465L16.186 50L1.2975 63.6536C-0.515625 65.3164 -0.51354 68.1875 1.30198 69.8476L6.80833 74.8824C8.2926 76.2395 10.528 76.339 12.1261 75.1201L29.2941 62.0207L68.7079 98.1651C69.3315 98.7923 70.0635 99.2645 70.8508 99.5723ZM74.9542 27.1812L45.0481 50L74.9542 72.8188V27.1812Z" fill={`url(#${sheen})`} />
              </g>
            </g>
          </g>
        </g>
        <defs>
          {shadow(shadowA, -6.25, -4.16667, 112.5, 112.5, 2.08333, 3.125, 0.15, "normal")}
          {shadow(shadowB, -8.39436, 15.6951, 116.728, 92.6376, 0, 4.16667, 0.25, "overlay")}
          {shadow(shadowC, 60.4167, -8.33346, 47.9167, 116.667, 0, 4.16667, 0.25, "overlay")}
          <linearGradient id={sheen} x1="49.939" y1="-5.19792e-05" x2="49.939" y2="100.001" gradientUnits="userSpaceOnUse">
            <stop stopColor="white" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <clipPath id={clip}>
            <rect width="100" height="100" fill="white" />
          </clipPath>
        </defs>
      </svg>
    );
  }
  // visual-studio-code-icons.zip, vscode.svg.
  return (
    <svg {...svg(size, "0 0 100 100")}>
      <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style={{ maskType: "alpha" }}>
        <path fillRule="evenodd" clipRule="evenodd" d="M70.9119 99.3171C72.4869 99.9307 74.2828 99.8914 75.8725 99.1264L96.4608 89.2197C98.6242 88.1787 100 85.9892 100 83.5872V16.4133C100 14.0113 98.6243 11.8218 96.4609 10.7808L75.8725 0.873756C73.7862 -0.130129 71.3446 0.11576 69.5135 1.44695C69.252 1.63711 69.0028 1.84943 68.769 2.08341L29.3551 38.0415L12.1872 25.0096C10.589 23.7965 8.35363 23.8959 6.86933 25.2461L1.36303 30.2549C-0.452552 31.9064 -0.454633 34.7627 1.35853 36.417L16.2471 50.0001L1.35853 63.5832C-0.454633 65.2374 -0.452552 68.0938 1.36303 69.7453L6.86933 74.7541C8.35363 76.1043 10.589 76.2037 12.1872 74.9905L29.3551 61.9587L68.769 97.9167C69.3925 98.5406 70.1246 99.0104 70.9119 99.3171ZM75.0152 27.2989L45.1091 50.0001L75.0152 72.7012V27.2989Z" fill="white" />
      </mask>
      <g mask={`url(#${mask})`}>
        <path d="M96.4614 10.7962L75.8569 0.875542C73.4719 -0.272773 70.6217 0.211611 68.75 2.08333L1.29858 63.5832C-0.515693 65.2373 -0.513607 68.0937 1.30308 69.7452L6.81272 74.754C8.29793 76.1042 10.5347 76.2036 12.1338 74.9905L93.3609 13.3699C96.086 11.3026 100 13.2462 100 16.6667V16.4275C100 14.0265 98.6246 11.8378 96.4614 10.7962Z" fill="#0065A9" />
        <g filter={`url(#${shadowA})`}>
          <path d="M96.4614 89.2038L75.8569 99.1245C73.4719 100.273 70.6217 99.7884 68.75 97.9167L1.29858 36.4169C-0.515693 34.7627 -0.513607 31.9063 1.30308 30.2548L6.81272 25.246C8.29793 23.8958 10.5347 23.7964 12.1338 25.0095L93.3609 86.6301C96.086 88.6974 100 86.7538 100 83.3334V83.5726C100 85.9735 98.6246 88.1622 96.4614 89.2038Z" fill="#007ACC" />
        </g>
        <g filter={`url(#${shadowB})`}>
          <path d="M75.8578 99.1263C73.4721 100.274 70.6219 99.7885 68.75 97.9166C71.0564 100.223 75 98.5895 75 95.3278V4.67213C75 1.41039 71.0564 -0.223106 68.75 2.08329C70.6219 0.211402 73.4721 -0.273666 75.8578 0.873633L96.4587 10.7807C98.6234 11.8217 100 14.0112 100 16.4132V83.5871C100 85.9891 98.6234 88.1786 96.4586 89.2196L75.8578 99.1263Z" fill="#1F9CF0" />
        </g>
        <g style={{ mixBlendMode: "overlay" }} opacity="0.25">
          <path fillRule="evenodd" clipRule="evenodd" d="M70.8511 99.3171C72.4261 99.9306 74.2221 99.8913 75.8117 99.1264L96.4 89.2197C98.5634 88.1787 99.9392 85.9892 99.9392 83.5871V16.4133C99.9392 14.0112 98.5635 11.8217 96.4001 10.7807L75.8117 0.873695C73.7255 -0.13019 71.2838 0.115699 69.4527 1.44688C69.1912 1.63705 68.942 1.84937 68.7082 2.08335L29.2943 38.0414L12.1264 25.0096C10.5283 23.7964 8.29285 23.8959 6.80855 25.246L1.30225 30.2548C-0.513334 31.9064 -0.515415 34.7627 1.29775 36.4169L16.1863 50L1.29775 63.5832C-0.515415 65.2374 -0.513334 68.0937 1.30225 69.7452L6.80855 74.754C8.29285 76.1042 10.5283 76.2036 12.1264 74.9905L29.2943 61.9586L68.7082 97.9167C69.3317 98.5405 70.0638 99.0104 70.8511 99.3171ZM74.9544 27.2989L45.0483 50L74.9544 72.7012V27.2989Z" fill={`url(#${sheen})`} />
        </g>
      </g>
      <defs>
        {shadow(shadowA, -8.39411, 15.8291, 116.727, 92.2456, 0, 4.16667, 0.25, "overlay")}
        {shadow(shadowB, 60.4167, -8.07558, 47.9167, 116.151, 0, 4.16667, 0.25, "overlay")}
        <linearGradient id={sheen} x1="49.9392" y1="0.257812" x2="49.9392" y2="99.7423" gradientUnits="userSpaceOnUse">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** GitHub_Logos.zip, GitHub_Invertocat_Black.svg and _White.svg: one path, black or white. */
function GitHubMark({ size, onAccent }: MarkProps) {
  const clip = `ghc${useId().replace(/:/g, "")}`;
  return (
    <svg {...svg(size, "0 0 98 96")}>
      <g clipPath={`url(#${clip})`}>
        <path
          d="M41.4395 69.3848C28.8066 67.8535 19.9062 58.7617 19.9062 46.9902C19.9062 42.2051 21.6289 37.0371 24.5 33.5918C23.2559 30.4336 23.4473 23.7344 24.8828 20.959C28.7109 20.4805 33.8789 22.4902 36.9414 25.2656C40.5781 24.1172 44.4062 23.543 49.0957 23.543C53.7852 23.543 57.6133 24.1172 61.0586 25.1699C64.0254 22.4902 69.2891 20.4805 73.1172 20.959C74.457 23.543 74.6484 30.2422 73.4043 33.4961C76.4668 37.1328 78.0937 42.0137 78.0937 46.9902C78.0937 58.7617 69.1934 67.6621 56.3691 69.2891C59.623 71.3945 61.8242 75.9883 61.8242 81.252L61.8242 91.2051C61.8242 94.0762 64.2168 95.7031 67.0879 94.5547C84.4102 87.9512 98 70.6289 98 49.1914C98 22.1074 75.9883 6.69539e-07 48.9043 4.309e-07C21.8203 1.92261e-07 -1.9479e-07 22.1074 -4.3343e-07 49.1914C-6.20631e-07 70.4375 13.4941 88.0469 31.6777 94.6504C34.2617 95.6074 36.75 93.8848 36.75 91.3008L36.75 83.6445C35.4102 84.2188 33.6875 84.6016 32.1562 84.6016C25.8398 84.6016 22.1074 81.1563 19.4277 74.7441C18.375 72.1602 17.2266 70.6289 15.0254 70.3418C13.877 70.2461 13.4941 69.7676 13.4941 69.1934C13.4941 68.0449 15.4082 67.1836 17.3223 67.1836C20.0977 67.1836 22.4902 68.9063 24.9785 72.4473C26.8926 75.2227 28.9023 76.4668 31.2949 76.4668C33.6875 76.4668 35.2187 75.6055 37.4199 73.4043C39.0469 71.7773 40.291 70.3418 41.4395 69.3848Z"
          fill={onAccent ? "white" : "black"}
        />
      </g>
      <defs>
        <clipPath id={clip}>
          <rect width="98" height="96" fill="white" />
        </clipPath>
      </defs>
    </svg>
  );
}

/** SpaceXAI_Grok_Assets.zip, Grok_Logomark_Dark.svg (dark ink, for a light ground) and _Light.svg (white). */
function GrokMark({ size, onAccent }: MarkProps) {
  const ink = onAccent ? "white" : "#0A0A0A";
  return (
    <svg {...svg(size, "0 0 1024 1024")}>
      <path d="M395.479 633.828L735.91 381.105C752.599 368.715 776.454 373.548 784.406 392.792C826.26 494.285 807.561 616.253 724.288 699.996C641.016 783.739 525.151 802.104 419.247 760.277L303.556 814.143C469.49 928.202 670.987 899.995 796.901 773.282C896.776 672.843 927.708 535.937 898.785 412.476L899.047 412.739C857.105 231.37 909.358 158.874 1016.4 10.6326C1018.93 7.11771 1021.47 3.60279 1024 0L883.144 141.651V141.212L395.392 633.916" fill={ink} />
      <path d="M325.226 695.251C206.128 580.84 226.662 403.776 328.285 301.668C403.431 226.097 526.549 195.254 634.026 240.596L749.454 186.994C728.657 171.88 702.007 155.623 671.424 144.2C533.19 86.9942 367.693 115.465 255.323 228.382C147.234 337.081 113.244 504.215 171.613 646.833C215.216 753.423 143.739 828.818 71.7385 904.916C46.2237 931.893 20.6216 958.87 0 987.429L325.139 695.339" fill={ink} />
    </svg>
  );
}

/** cursor-brand-assets.zip, CUBE_2D_LIGHT.svg (for a light ground) and CUBE_2D_DARK.svg (for a dark one). */
function CursorMark({ size, onAccent }: MarkProps) {
  return (
    <svg {...svg(size, "0 0 466.73 532.09")}>
      <path
        d="M457.43,125.94L244.42,2.96c-6.84-3.95-15.28-3.95-22.12,0L9.3,125.94c-5.75,3.32-9.3,9.46-9.3,16.11v247.99c0,6.65,3.55,12.79,9.3,16.11l213.01,122.98c6.84,3.95,15.28,3.95,22.12,0l213.01-122.98c5.75-3.32,9.3-9.46,9.3-16.11v-247.99c0-6.65-3.55-12.79-9.3-16.11h-.01ZM444.05,151.99l-205.63,356.16c-1.39,2.4-5.06,1.42-5.06-1.36v-233.21c0-4.66-2.49-8.97-6.53-11.31L24.87,145.67c-2.4-1.39-1.42-5.06,1.36-5.06h411.26c5.84,0,9.49,6.33,6.57,11.39h-.01Z"
        fill={onAccent ? "#edecec" : "#26251e"}
      />
    </svg>
  );
}

const MARKS: Partial<Record<AgentAppId, ComponentType<MarkProps>>> = {
  cursor: CursorMark,
  vscode: VsCodeMark,
  "copilot-app": GitHubMark,
  grok: GrokMark,
};

/** Whether `id` has a mark of its own. */
export const hasMark = (id: AgentAppId): boolean => MARKS[id] !== undefined;

/** What a hand-off shows for `app`: its mark where it has one, else the robot. */
export function AgentGlyph({ app, size = 15, onAccent = false }: { app: AgentApp | null; size?: number; onAccent?: boolean }) {
  const Mark = app ? MARKS[app.id] : undefined;
  return Mark ? <Mark size={size} onAccent={onAccent} /> : <Icon name="agent" size={size} />;
}
