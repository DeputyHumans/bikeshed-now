// SPDX-License-Identifier: Apache-2.0
// Each agent app's own mark, in its maker's colours, beside the words that name it, and the robot where there is none (SPEC §26, ADR 0050).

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
 * ADR 0050 quotes each maker's rule and NOTICE names each mark:
 * - VS Code (code.visualstudio.com/brand): "OK: Using the icon to link".
 * - GitHub (brand.github.com/foundations/logo): "Use a permitted GitHub logo to link to GitHub". The Copilot app's link is a github.com address, and the Invertocat is shown only in black or white.
 * - Grok (spacexsi.com/legal/brand-guidelines): "Use our Marks only to accurately refer to us or our services".
 * - Cursor (cursor.com/brand): "Resources to represent Cursor consistently and accurately". It states no other rule.
 * - Antigravity (antigravity.google/press): its press page offers the symbol, and an "Open in Antigravity" button for other people's sites.
 * - Claude, Codex and Antigravity, by decision, though Anthropic's guidelines ask for its approval beforehand, OpenAI's for its permission, and Google's to ask first about a product's icon: ADR 0050 records it. Each is drawn exactly as its maker provides it, in its own colours.
 *
 * Grok Bot has none: there is no mark of its own on its maker's pages, so it
 * shows the robot.
 *
 * On a button in the accent colour, each mark is its maker's variant for a
 * dark or busy ground: VS Code's white icon, Claude's app icon, the others'
 * white ink.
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
    // Its mask is moved from inside the shadowed group into defs, which draws
    // the same: inline in a page, Chrome dropped most of the icon with the
    // mask where the file has it, though it draws the file right as an image.
    return (
      <svg {...svg(size, "0 0 100 100")}>
        <g clipPath={`url(#${clip})`}>
          <g filter={`url(#${shadowA})`}>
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
          <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style={{ maskType: "alpha" }}>
            <path fillRule="evenodd" clipRule="evenodd" d="M70.9119 99.5723C72.4869 100.189 74.2828 100.15 75.8725 99.3807L96.4604 89.4231C98.624 88.3771 100 86.1762 100 83.7616V16.2392C100 13.8247 98.624 11.6238 96.4604 10.5774L75.8725 0.619067C73.7862 -0.389991 71.3446 -0.142885 69.5135 1.19527C69.252 1.38636 69.0028 1.59985 68.769 1.83502L29.3551 37.9795L12.1872 24.88C10.5891 23.6607 8.35365 23.7606 6.86938 25.1178L1.36302 30.1525C-0.452603 31.8127 -0.454583 34.6837 1.35854 36.3466L16.2471 50.0001L1.35854 63.6536C-0.454583 65.3164 -0.452603 68.1876 1.36302 69.8477L6.86938 74.8824C8.35365 76.2395 10.5891 76.34 12.1872 75.1201L29.3551 62.0207L68.769 98.1651C69.3925 98.7923 70.1246 99.2645 70.9119 99.5723ZM75.0152 27.1813L45.1092 50.0001L75.0152 72.8189V27.1813Z" fill="white" />
          </mask>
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

/**
 * Anthropic's press kit: "Claude Spark - Clay.svg", and on the accent colour,
 * where Clay would not read and no colour of it may change, its own app icon,
 * "Claude icon - rounded.svg", the Spark in Ivory on a Clay tile.
 */
function ClaudeMark({ size, onAccent }: MarkProps) {
  const id = useId().replace(/:/g, "");
  if (onAccent) {
    const [fade, clip] = [`clg${id}`, `clc${id}`];
    return (
      <svg {...svg(size, "0 0 128 128")}>
        <g clipPath={`url(#${clip})`}>
          <rect width="128" height="128" rx="30" fill={`url(#${fade})`} />
          <rect opacity="0.35" width="128" height="128" fill="#D97757" />
          <path d="M35.0157 79.6937L53.4322 69.3667L53.7357 68.4622L53.4322 67.9585H52.5215L49.4352 67.7708L38.9115 67.4891L29.8045 67.1136L20.9504 66.6442L18.7243 66.1748L16.6499 63.4053L16.8523 62.044L18.7243 60.7766L21.4058 61.0113L27.3254 61.4337L36.23 62.044L42.6555 62.4195L52.2179 63.4053H53.7357L53.9381 62.795L53.4322 62.4195L53.0274 62.044L43.8192 55.8008L33.8521 49.2291L28.6408 45.4269L25.8581 43.5024L24.4415 41.7186L23.8343 37.7756L26.3641 34.9591L29.8045 35.1938L30.6646 35.4285L34.1556 38.1042L41.593 43.8779L51.3072 51.0129L52.7239 52.1864L53.2943 51.8014L53.3816 51.5292L52.7239 50.4496L47.462 40.9206L41.846 31.2039L39.3163 27.1669L38.6586 24.773C38.4038 23.7683 38.2538 22.9371 38.2538 21.9096L41.1377 17.9665L42.7567 17.4502L46.6525 17.9665L48.2715 19.3748L50.7001 24.9138L54.5958 33.5978L60.6672 45.4269L62.438 48.9475L63.3993 52.1864L63.7535 53.1722H64.3606V52.6089L64.8666 45.9433L65.7773 37.7756L66.688 27.2608L66.9915 24.3036L68.4588 20.7361L71.3933 18.8115L73.67 19.8911L75.542 22.5667L75.289 24.3036L74.176 31.5324L72.0004 42.8452L70.5837 50.4496H71.3933L72.3546 49.4638L76.1997 44.3942L82.6252 36.3204L85.4585 33.1284L88.7978 29.6079L90.9228 27.918H94.9703L97.9048 32.3304L96.5894 36.8837L92.4406 42.1411L89.0002 46.6004L84.0672 53.2095L81.0062 58.5234L81.2807 58.9618L82.0181 58.8989L93.1489 56.505L99.1697 55.4253L106.354 54.2049L109.592 55.707L109.946 57.256L108.681 60.401L100.991 62.2787L91.9853 64.1094L78.5744 67.2664L78.4259 67.3858L78.6012 67.6458L84.649 68.1932L87.2294 68.334H93.5537L105.342 69.2259L108.428 71.2444L110.25 73.7322L109.946 75.6568L105.19 78.0508L98.8155 76.5487L83.8901 72.9812L78.7801 71.7138H78.0717V72.1362L82.3217 76.314L90.1639 83.3551L99.9286 92.4616L100.435 94.7148L99.1697 96.4985L97.8542 96.3108L89.2532 89.8329L85.9139 86.9226L78.4259 80.5856H77.92V81.2428L79.6402 83.7776L88.7978 97.5312L89.2532 101.756L88.5954 103.117L86.2175 103.962L83.6371 103.493L78.2235 95.9352L72.7087 87.4859L68.2564 79.8815L67.7187 80.221L65.0689 108.515L63.8547 109.971L61.0214 111.05L58.6434 109.266L57.3786 106.356L58.6434 100.582L60.1613 93.0719L61.3755 87.1104L62.4886 79.6937L63.1684 77.2161L63.1083 77.0503L62.5653 77.1416L56.9738 84.8103L48.4739 96.3108L41.7448 103.493L40.1258 104.15L37.3431 102.695L37.5961 100.113L39.1645 97.8129L48.4739 85.9838L54.0899 78.6141L57.7094 74.3837L57.6742 73.7718L57.4744 73.7548L32.739 89.8799L28.3373 90.4432L26.4147 88.6594L26.6676 85.7491L27.5783 84.8103L35.0157 79.6937Z" fill="#FAF9F5" />
        </g>
        <defs>
          <linearGradient id={fade} x1="52.5" y1="128" x2="52.5" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#DC6038" />
            <stop offset="1" stopColor="#D97757" />
          </linearGradient>
          <clipPath id={clip}>
            <rect width="128" height="128" rx="30" fill="white" />
          </clipPath>
        </defs>
      </svg>
    );
  }
  return (
    <svg {...svg(size, "0 0 94 94")}>
      <path d="M18.7657 62.4437L37.1822 52.1167L37.4857 51.2122L37.1822 50.7085H36.2715L33.1852 50.5208L22.6615 50.2391L13.5545 49.8636L4.70044 49.3942L2.47428 48.9248L0.399902 46.1553L0.602281 44.794L2.47428 43.5266L5.15579 43.7613L11.0754 44.1837L19.98 44.794L26.4055 45.1695L35.9679 46.1553H37.4857L37.6881 45.545L37.1822 45.1695L36.7774 44.794L27.5692 38.5508L17.6021 31.9791L12.3908 28.1769L9.60812 26.2524L8.19147 24.4686L7.58433 20.5256L10.1141 17.7091L13.5545 17.9438L14.4146 18.1785L17.9056 20.8542L25.343 26.6279L35.0572 33.7629L36.4739 34.9364L37.0443 34.5514L37.1316 34.2792L36.4739 33.1996L31.212 23.6706L25.596 13.9539L23.0663 9.91695L22.4086 7.52296C22.1538 6.51831 22.0038 5.68714 22.0038 4.65957L24.8877 0.716544L26.5067 0.200195L30.4025 0.716544L32.0215 2.12477L34.4501 7.66379L38.3458 16.3478L44.4172 28.1769L46.188 31.6975L47.1493 34.9364L47.5035 35.9222H48.1106V35.3589L48.6166 28.6933L49.5273 20.5256L50.438 10.0108L50.7415 7.05356L52.2088 3.48605L55.1433 1.56148L57.42 2.64112L59.292 5.31674L59.039 7.05356L57.926 14.2824L55.7504 25.5952L54.3337 33.1996H55.1433L56.1046 32.2138L59.9497 27.1442L66.3752 19.0704L69.2085 15.8784L72.5478 12.3579L74.6728 10.668H78.7203L81.6548 15.0804L80.3394 19.6337L76.1906 24.8911L72.7502 29.3504L67.8172 35.9595L64.7562 41.2734L65.0307 41.7118L65.7681 41.6489L76.8989 39.255L82.9197 38.1753L90.1041 36.9549L93.3422 38.457L93.6963 40.006L92.4315 43.151L84.7411 45.0287L75.7353 46.8594L62.3244 50.0164L62.1759 50.1358L62.3512 50.3958L68.399 50.9432L70.9794 51.084H77.3037L89.0922 51.9759L92.1785 53.9944L93.9999 56.4822L93.6963 58.4068L88.9404 60.8008L82.5655 59.2987L67.6401 55.7312L62.5301 54.4638H61.8217V54.8862L66.0717 59.064L73.9139 66.1051L83.6786 75.2116L84.1845 77.4648L82.9197 79.2485L81.6042 79.0608L73.0032 72.5829L69.6639 69.6726L62.1759 63.3356H61.67V63.9928L63.3902 66.5276L72.5478 80.2812L73.0032 84.5059L72.3454 85.8672L69.9675 86.7121L67.3871 86.2427L61.9735 78.6852L56.4587 70.2359L52.0064 62.6315L51.4687 62.971L48.8189 91.2654L47.6047 92.7206L44.7714 93.8002L42.3934 92.0164L41.1286 89.1061L42.3934 83.3324L43.9113 75.8219L45.1255 69.8604L46.2386 62.4437L46.9184 59.9661L46.8583 59.8003L46.3153 59.8916L40.7238 67.5603L32.2239 79.0608L25.4948 86.2427L23.8758 86.8999L21.0931 85.4447L21.3461 82.863L22.9145 80.5629L32.2239 68.7338L37.8399 61.3641L41.4594 57.1337L41.4242 56.5218L41.2244 56.5048L16.489 72.6299L12.0873 73.1932L10.1647 71.4094L10.4176 68.4991L11.3283 67.5603L18.7657 62.4437Z" fill="#D97757" />
    </svg>
  );
}

/**
 * openai-logos.zip, "OAI_OpenAI-Blossom_Black.svg" and "_White.svg": one shape,
 * black or white, never another colour. Drawn to the Blossom's own bounds
 * (183–533 of its 716): the file's clear space would leave it seven pixels wide
 * at 15.
 */
function OpenAIMark({ size, onAccent }: MarkProps) {
  return (
    <svg {...svg(size, "183 183 350 350")}>
      <path d="M508.749 317.399C516.777 287.314 508.991 253.884 485.389 230.282C461.788 206.681 428.36 198.895 398.273 206.923C376.231 184.928 343.39 174.956 311.148 183.596C278.906 192.234 255.45 217.292 247.36 247.361C217.291 255.451 192.233 278.91 183.595 311.149C174.957 343.391 184.927 376.232 206.924 398.274C198.896 428.359 206.683 461.789 230.284 485.391C253.885 508.992 287.313 516.779 317.401 508.75C339.442 530.745 372.286 540.717 404.525 532.079C436.767 523.441 460.223 498.384 468.313 468.315C498.383 460.224 523.44 436.766 532.078 404.526C540.716 372.285 530.747 339.443 508.749 317.402V317.399ZM470.899 244.776C486.892 260.77 493.488 282.601 490.687 303.412L415.577 260.046C412.411 258.218 408.509 258.218 405.345 260.046L317.401 310.82V277.526C317.401 275.191 318.652 273.005 320.676 271.837L387.644 233.174C414.178 218.353 448.346 222.223 470.901 244.776H470.899ZM357.837 311.144L398.275 334.491V381.185L357.837 404.532L317.398 381.185V334.491L357.837 311.144ZM264.776 269.693C265.207 239.305 285.644 211.649 316.453 203.393C338.3 197.54 360.505 202.744 377.127 215.573L302.014 258.937C298.848 260.764 296.898 264.144 296.898 267.798V369.346L268.065 352.699C266.043 351.531 264.776 349.353 264.776 347.017V269.691V269.693ZM203.391 316.454C209.244 294.608 224.854 277.978 244.276 269.999V356.73C244.276 360.384 246.226 363.763 249.392 365.591L337.337 416.365L308.503 433.013C306.481 434.181 303.961 434.188 301.939 433.02L234.971 394.357C208.868 378.789 195.138 347.261 203.391 316.454ZM244.775 470.9C228.781 454.906 222.186 433.075 224.986 412.264L300.096 455.63C303.263 457.457 307.164 457.457 310.328 455.63L398.273 404.856V438.149C398.273 440.485 397.022 442.671 394.997 443.839L328.029 482.502C301.495 497.322 267.327 493.452 244.772 470.9H244.775ZM450.897 445.982C450.466 476.371 430.029 504.027 399.22 512.283C377.373 518.136 355.168 512.932 338.547 500.102L413.659 456.738C416.826 454.911 418.775 451.532 418.775 447.877V346.329L447.609 362.977C449.631 364.145 450.897 366.323 450.897 368.659V445.985V445.982ZM512.282 399.221C506.429 421.068 490.819 437.697 471.397 445.676V358.946C471.397 355.292 469.448 351.912 466.281 350.085L378.336 299.311L407.17 282.663C409.192 281.495 411.712 281.487 413.734 282.655L480.702 321.318C506.805 336.887 520.536 368.415 512.282 399.221Z" fill={onAccent ? "white" : "black"} />
    </svg>
  );
}

const ANTIGRAVITY_SYMBOL =
  "M175.277 181.636C185.19 189.071 200.06 184.115 186.429 170.484C145.536 130.83 154.211 21.7824 103.404 21.7824C52.598 21.7824 61.2723 130.83 20.3794 170.484C5.50927 185.354 21.6186 189.071 31.532 181.636C69.9465 155.614 67.4682 109.764 103.404 109.764C139.341 109.764 136.862 155.614 175.277 181.636Z";

/** The colours inside the symbol: each a shape, the box its blur is worked out in (x, y, width, height), and how far it blurs. */
const ANTIGRAVITY_COLOURS: { fill: string; d?: string; ellipse?: [cx: number, cy: number, rx: number, ry: number, transform: string]; box: [number, number, number, number]; blur: number }[] = [
  { fill: "#FFE432", ellipse: [48.4073, 56.9522, 48.4073, 56.9522, "matrix(-0.112784 0.99362 -0.99362 -0.112781 125.451 -50.4012)"], box: [-9.66333, -73.4677, 146.133, 129.483], blur: 8.10535 },
  { fill: "#FC413D", ellipse: [189.699, 57.2113, 62.6685, 64.0462, "rotate(76.9243 189.699 57.2113)"], box: [47.3387, -83.9129, 284.721, 282.248], blur: 39.1851 },
  { fill: "#00B95C", ellipse: [3.91232, 71.109, 65.4966, 84.8483, "rotate(74.1257 3.91232 71.109)"], box: [-146.284, -62.6694, 300.391, 267.557], blur: 33.3112 },
  { fill: "#00B95C", ellipse: [3.91232, 71.109, 65.4966, 84.8483, "rotate(74.1257 3.91232 71.109)"], box: [-146.284, -62.6694, 300.391, 267.557], blur: 33.3112 },
  { fill: "#00B95C", ellipse: [8.56518, 73.714, 64.1966, 70.6746, "rotate(45.6065 8.56518 73.714)"], box: [-125.64, -60.3535, 268.41, 268.135], blur: 33.3112 },
  { fill: "#3186FF", ellipse: [145.653, 205.274, 61.6425, 59.3594, "rotate(76.9243 145.653 205.274)"], box: [22.8499, 80.4218, 245.606, 249.703], blur: 31.6554 },
  { fill: "#FBBC04", ellipse: [71.3047, 75.2095, 71.3047, 75.2095, "matrix(-0.409539 0.912293 -0.912294 -0.409537 199.817 -49.6213)"], box: [-29.9644, -144.74, 263.932, 258.738], blur: 28.6888 },
  {
    fill: "#3186FF",
    d: "M-9.81393 300.598C-48.8579 285.271 17.8672 159.164 34.4594 116.899C51.0516 74.6342 96.1536 52.7971 135.198 68.1246C174.242 83.4522 220.519 167.874 203.927 210.139C187.335 252.404 29.23 315.926 -9.81393 300.598Z",
    box: [-73.1258, 11.985, 331.76, 342.19],
    blur: 25.6203,
  },
  {
    fill: "#749BFF",
    d: "M226.758 143.638C216.305 155.838 189.027 149.617 165.831 129.743C142.634 109.868 132.304 83.867 142.757 71.667C153.209 59.4669 180.487 65.6881 203.684 85.5624C226.88 105.437 237.211 131.438 226.758 143.638Z",
    box: [92.8269, 19.5709, 183.861, 176.163],
    blur: 22.9254,
  },
  { fill: "#FC413D", ellipse: [181.461, 33.1492, 93.9817, 58.4218, "rotate(34.0763 181.461 33.1492)"], box: [58.2661, -77.0932, 246.39, 220.485], blur: 19.3633 },
  { fill: "#FFEE48", ellipse: [34.6362, 45.4552, 50.3612, 29.2875, "rotate(112.516 34.6362 45.4552)"], box: [-46.5224, -50.3416, 162.317, 191.594], blur: 23.9654 },
];

/** antigravity.google/press, antigravity-symbol-full-color.svg, and on the accent colour antigravity-symbol-one-color-reverse.svg. */
function AntigravityMark({ size, onAccent }: MarkProps) {
  const id = useId().replace(/:/g, "");
  if (onAccent) {
    return (
      <svg {...svg(size, "0 0 207 207")}>
        <path d={ANTIGRAVITY_SYMBOL} fill="white" />
      </svg>
    );
  }
  return (
    <svg {...svg(size, "0 0 207 207")}>
      <mask id={`agm${id}`} style={{ maskType: "alpha" }} maskUnits="userSpaceOnUse" x="14" y="21" width="178" height="165">
        <path d={ANTIGRAVITY_SYMBOL} fill="white" />
      </mask>
      <g mask={`url(#agm${id})`}>
        {ANTIGRAVITY_COLOURS.map(({ fill, d, ellipse }, i) => (
          <g key={i} filter={`url(#agf${i}${id})`}>
            {ellipse ? <ellipse cx={ellipse[0]} cy={ellipse[1]} rx={ellipse[2]} ry={ellipse[3]} transform={ellipse[4]} fill={fill} /> : <path d={d} fill={fill} />}
          </g>
        ))}
      </g>
      <defs>
        {ANTIGRAVITY_COLOURS.map(({ box: [x, y, width, height], blur }, i) => (
          <filter key={i} id={`agf${i}${id}`} x={x} y={y} width={width} height={height} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feFlood floodOpacity="0" result="BackgroundImageFix" />
            <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
            <feGaussianBlur stdDeviation={blur} result="effect1_foregroundBlur" />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

const MARKS: Partial<Record<AgentAppId, ComponentType<MarkProps>>> = {
  claude: ClaudeMark,
  cowork: ClaudeMark,
  "claude-code-app": ClaudeMark,
  "claude-code-cli": ClaudeMark,
  "claude-code-vscode": ClaudeMark,
  "claude-code-web": ClaudeMark,
  codex: OpenAIMark,
  antigravity: AntigravityMark,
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
