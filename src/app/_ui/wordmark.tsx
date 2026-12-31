/**
 * r8t's name, the 8 drawn as an earlier day above today. In the text's own
 * colour; on Night its two days may have their colours, as on the icon.
 */
export function Wordmark({ className = "h-6", tiles }: { className?: string; tiles?: "night" }) {
  return (
    <svg
      role="img"
      aria-label="r8t"
      viewBox="0 0 707 394"
      fill="currentColor"
      className={`w-auto ${className}`}
    >
      <path d="M0 383.9V226.6V83.2H71.4L74.2 193.8H85.4Q87.1 149.2 97.2 123.8Q107.2 98.4 125 87.5Q142.8 76.6 166.3 76.6Q171 76.6 175.9 77.2Q180.8 77.8 186.3 79.5L182.3 179.1Q176.8 176.7 169.8 175.6Q162.7 174.6 157 174.6Q139.5 174.6 124.9 183.7Q110.4 192.9 101.5 212.1Q92.6 231.2 91.8 261.5V383.9Z" />
      <g transform="translate(102.3 -59)">
        <path
          className={tiles && "fill-[#fdcf48]"}
          d="M190 59H322A72 72 0 0 1 394 131V199A72 72 0 0 1 378.34 243.83A80 80 0 0 0 346 237H166A80 80 0 0 0 133.66 243.83A72 72 0 0 1 118 199V131A72 72 0 0 1 190 59zM222 118a22 22 0 0 0 -22 22v16a22 22 0 0 0 22 22h68a22 22 0 0 0 22 -22v-16a22 22 0 0 0 -22 -22z"
        />
        <path
          className={tiles && "fill-[#f28c28]"}
          d="M166 249h180a68 68 0 0 1 68 68v68a68 68 0 0 1 -68 68h-180a68 68 0 0 1 -68 -68v-68a68 68 0 0 1 68 -68zM210 317a22 22 0 0 0 -22 22v24a22 22 0 0 0 22 22h92a22 22 0 0 0 22 -22v-24a22 22 0 0 0 -22 -22z"
        />
      </g>
      <path d="M662.8 390.3Q614.6 390.3 589.3 363.2Q564 336.2 564 278.9V151.9H534.3L534.8 85.6H552Q572.4 85.3 581.5 78.3Q590.7 71.3 593.4 53.8L598.9 21.3H650.5V83.2H704.4V154.2H650.5V265.4Q650.5 286.4 658.9 296.6Q667.2 306.8 681.5 306.8Q688.1 306.8 694.5 305.4Q700.8 303.9 706.8 301.4V383.5Q694.7 386.9 684.2 388.6Q673.7 390.3 662.8 390.3Z" />
    </svg>
  );
}
