// Interactive Folio × Metro project showcase for portfolio pages (design.html,
// hardware.html). Reads structured JSON from #fm-showcase-data, renders a
// filterable project index into [data-fm-showcase-list], and mounts a
// synchronized interactive stage into the right-hand area on desktop (>=1100px,
// right after <main.home> so .home's turnstile transform never traps fixed
// positioning) or inline into [data-fm-showcase-host] below 1100px.
//
// Each project renders either a real image (when `image` is provided) or an
// interactive architectural SVG blueprint with toggleable layers, clickable
// spec hotspots, and compositor-only pointer parallax + coordinate reticle.
// Clicking "Inspect breakdown" opens a left-area case-study sheet coordinated
// by cards.js (area "left").
(() => {
  const inline = window.matchMedia("(max-width: 1099.98px)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Crisp architectural SVG schematics separated into three compositor layers
  // (grid / mid / fg) for subtle fine-pointer parallax and layer toggling.
  const BLUEPRINTS = {
    tokens: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="Design system blueprint">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M40 36V344M100 36V344M160 36V344M220 36V344M280 36V344M340 36V344M400 36V344M460 36V344M520 36V344M580 36V344" stroke="var(--line)" stroke-width="1" opacity="0.45"/>
          <path d="M24 64H616M24 128H616M24 192H616M24 256H616M24 320H616" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 5" opacity="0.5"/>
          <rect x="24" y="24" width="592" height="332" fill="none" stroke="var(--line)" stroke-width="1"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="52" y="52" width="248" height="128" fill="var(--surface)" stroke="var(--line)" stroke-width="1"/>
          <rect x="52" y="196" width="116" height="132" fill="var(--tile)" stroke="var(--line)" stroke-width="1"/>
          <rect x="184" y="196" width="116" height="132" fill="var(--surface)" stroke="var(--line)" stroke-width="1"/>
          <rect x="324" y="52" width="264" height="276" fill="var(--surface)" stroke="var(--line)" stroke-width="1"/>
          <rect x="344" y="76" width="68" height="44" fill="var(--blue)" opacity="0.85"/>
          <rect x="422" y="76" width="68" height="44" fill="var(--green)" opacity="0.7"/>
          <rect x="500" y="76" width="68" height="44" fill="var(--tile)" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <text x="68" y="114" fill="var(--text)" font-size="40" font-weight="300" letter-spacing="-1.5">Aa 01</text>
          <path d="M68 134H260M68 150H212" stroke="var(--muted)" stroke-width="1.5" opacity="0.65"/>
          <path d="M344 152H568M344 176H520M344 200H556" stroke="var(--line)" stroke-width="1"/>
          <rect x="344" y="224" width="224" height="32" fill="none" stroke="var(--blue)" stroke-width="1.2"/>
          <rect x="344" y="272" width="104" height="32" fill="var(--blue)" opacity="0.18" stroke="var(--blue)"/>
          <rect x="460" y="272" width="108" height="32" fill="none" stroke="var(--line)"/>
          <path d="M68 228H144M68 250H132M68 272H148M68 294H118" stroke="var(--muted)" stroke-width="1.5" opacity="0.6"/>
          <path d="M204 224L276 296M276 224L204 296" stroke="var(--line)" stroke-width="1"/>
          <text x="52" y="44" class="fm-bp-dim">GRID 8PX · RADIUS 0</text>
          <text x="480" y="44" class="fm-bp-dim">LIGHT-DARK()</text>
        </g>
      </svg>
    `,
    interface: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="Product interface wireframe">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M32 32V348M192 32V348M416 32V348M608 32V348" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 5" opacity="0.55"/>
          <rect x="32" y="32" width="576" height="316" fill="none" stroke="var(--line)" stroke-width="1"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="48" y="48" width="352" height="284" fill="var(--surface)" stroke="var(--line)"/>
          <rect x="416" y="48" width="176" height="284" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="64" y="68" width="144" height="56" fill="var(--blue)" opacity="0.88"/>
          <rect x="218" y="68" width="80" height="56" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="308" y="68" width="76" height="56" fill="var(--tile)" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <path d="M64 156H384M64 192H384M64 228H384M64 264H384M64 300H384" stroke="var(--line)" stroke-width="1"/>
          <rect x="64" y="166" width="128" height="12" fill="var(--muted)" opacity="0.35"/>
          <rect x="320" y="166" width="64" height="12" fill="var(--green)" opacity="0.6"/>
          <rect x="64" y="202" width="164" height="12" fill="var(--muted)" opacity="0.35"/>
          <rect x="332" y="202" width="52" height="12" fill="var(--blue)" opacity="0.5"/>
          <rect x="64" y="238" width="112" height="12" fill="var(--muted)" opacity="0.35"/>
          <rect x="316" y="238" width="68" height="12" fill="var(--muted)" opacity="0.45"/>
          <rect x="64" y="274" width="148" height="12" fill="var(--muted)" opacity="0.35"/>
          <rect x="326" y="274" width="58" height="12" fill="var(--green)" opacity="0.6"/>
          <path d="M432 84H568M432 104H532M432 140H576M432 168H548M432 196H560" stroke="var(--muted)" stroke-width="1.5" opacity="0.65"/>
          <rect x="432" y="264" width="144" height="44" fill="var(--surface)" stroke="var(--blue)"/>
          <text x="48" y="42" class="fm-bp-dim">LEDGER VIEW · TABULAR-NUMS</text>
          <text x="416" y="42" class="fm-bp-dim">DETAIL RAIL</text>
        </g>
      </svg>
    `,
    motion: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="Spatial motion blueprint">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M64 40V340M320 40V340M576 40V340M32 190H608" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 5" opacity="0.5"/>
          <rect x="32" y="32" width="576" height="316" fill="none" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <polygon points="108,82 284,104 284,276 108,298" fill="var(--tile)" stroke="var(--line)" stroke-width="1"/>
          <polygon points="148,72 340,94 340,286 148,308" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.4"/>
          <line x1="148" y1="54" x2="148" y2="326" stroke="var(--blue)" stroke-width="1.2" stroke-dasharray="4 4"/>
          <rect x="404" y="88" width="164" height="48" fill="var(--tile)" stroke="var(--line)" opacity="0.45"/>
          <rect x="404" y="152" width="164" height="48" fill="var(--tile)" stroke="var(--line)" opacity="0.65"/>
          <rect x="404" y="216" width="164" height="48" fill="var(--tile)" stroke="var(--line)" opacity="0.85"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <path d="M180 116Q256 116 300 190" fill="none" stroke="var(--green)" stroke-width="1.5"/>
          <circle cx="148" cy="190" r="4" fill="var(--blue)"/>
          <path d="M404 300H568M404 300V288M458 300V292M512 300V292M568 300V288" stroke="var(--muted)" stroke-width="1.2"/>
          <text x="156" y="64" class="fm-bp-dim">HINGE · ROTATEY(-14DEG)</text>
          <text x="404" y="76" class="fm-bp-dim">RECEDE Z -70PX · 60/50/40MS</text>
          <text x="404" y="320" class="fm-bp-dim">420MS --EASE-IN-OUT</text>
        </g>
      </svg>
    `,
    editorial: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="Editorial typography blueprint">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M48 48H592M48 96H592M48 144H592M48 192H592M48 240H592M48 288H592M48 336H592" stroke="var(--line)" stroke-width="1" opacity="0.45"/>
          <path d="M220 24V356M420 24V356" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 5" opacity="0.55"/>
          <rect x="32" y="24" width="576" height="332" fill="none" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="68" y="48" width="212" height="288" fill="var(--surface)" stroke="var(--line)"/>
          <rect x="308" y="48" width="264" height="144" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="308" y="212" width="124" height="124" fill="var(--surface)" stroke="var(--line)"/>
          <rect x="448" y="212" width="124" height="124" fill="var(--surface)" stroke="var(--blue)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <text x="86" y="132" fill="var(--text)" font-size="68" font-weight="300" letter-spacing="-3">Ag</text>
          <path d="M86 164H256M86 184H232M86 204H248M86 248H212M86 268H244M86 288H192" stroke="var(--muted)" stroke-width="1.5" opacity="0.65"/>
          <line x1="308" y1="96" x2="572" y2="96" stroke="var(--blue)" stroke-width="1" stroke-dasharray="4 4"/>
          <text x="324" y="138" fill="var(--text)" font-size="30" font-weight="300" letter-spacing="-1">INTER 300</text>
          <text x="68" y="40" class="fm-bp-dim">RATIO 1:1.414 · A4</text>
          <text x="308" y="40" class="fm-bp-dim">BASELINE 8PX</text>
        </g>
      </svg>
    `,
    pcb: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="PCB hardware schematic">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M40 32V348M80 32V348M120 32V348M160 32V348M200 32V348M240 32V348M280 32V348M320 32V348M360 32V348M400 32V348M440 32V348M480 32V348M520 32V348M560 32V348M600 32V348" stroke="var(--line)" stroke-width="1" opacity="0.35"/>
          <path d="M32 60H608M32 100H608M32 140H608M32 180H608M32 220H608M32 260H608M32 300H608M32 340H608" stroke="var(--line)" stroke-width="1" opacity="0.35"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="64" y="56" width="512" height="268" fill="var(--surface)" stroke="var(--text)" stroke-width="1.2"/>
          <circle cx="84" cy="76" r="8" fill="var(--bg)" stroke="var(--line)"/>
          <circle cx="556" cy="76" r="8" fill="var(--bg)" stroke="var(--line)"/>
          <circle cx="84" cy="304" r="8" fill="var(--bg)" stroke="var(--line)"/>
          <circle cx="556" cy="304" r="8" fill="var(--bg)" stroke="var(--line)"/>
          <rect x="288" y="44" width="64" height="24" fill="var(--tile)" stroke="var(--blue)"/>
          <rect x="116" y="128" width="76" height="76" fill="var(--tile)" stroke="var(--blue)" stroke-width="1.3"/>
          <rect x="248" y="112" width="56" height="56" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="320" y="112" width="56" height="56" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="392" y="112" width="56" height="56" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="248" y="184" width="56" height="56" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="320" y="184" width="56" height="56" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="392" y="184" width="56" height="56" fill="var(--tile)" stroke="var(--line)"/>
          <circle cx="508" cy="176" r="36" fill="var(--tile)" stroke="var(--green)" stroke-width="1.4"/>
          <circle cx="508" cy="176" r="14" fill="var(--surface)" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <path d="M192 148H220L236 132H248M192 164H224L236 176V212H248M192 180H210L230 200V272H472L508 236V212" fill="none" stroke="var(--blue)" stroke-width="1.3"/>
          <path d="M154 128V96L176 74H296V68M320 68V92H492L508 108V140" fill="none" stroke="var(--green)" stroke-width="1.2"/>
          <path d="M128 118V128M144 118V128M160 118V128M176 118V128M128 204V214M144 204V214M160 204V214M176 204V214" stroke="var(--muted)" stroke-width="1.5"/>
          <text x="64" y="42" class="fm-bp-dim">PCB 118 × 62 MM · 2-LAYER</text>
          <text x="466" y="42" class="fm-bp-dim">REV 0.1 DRAFT</text>
        </g>
      </svg>
    `,
    enclosure: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="Enclosure CAD orthographic drawing">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M32 190H608M320 24V356" stroke="var(--line)" stroke-width="1" stroke-dasharray="6 4" opacity="0.5"/>
          <rect x="32" y="24" width="576" height="332" fill="none" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <polygon points="88,72 552,72 568,88 568,212 552,228 88,228 72,212 72,88" fill="var(--surface)" stroke="var(--text)" stroke-width="1.3"/>
          <rect x="92" y="92" width="456" height="116" fill="var(--tile)" stroke="var(--line)" stroke-dasharray="4 4"/>
          <rect x="72" y="264" width="496" height="52" fill="var(--surface)" stroke="var(--text)" stroke-width="1.3"/>
          <rect x="292" y="280" width="56" height="18" fill="var(--bg)" stroke="var(--blue)" stroke-width="1.3"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <circle cx="104" cy="104" r="6" fill="none" stroke="var(--blue)"/>
          <circle cx="536" cy="104" r="6" fill="none" stroke="var(--blue)"/>
          <circle cx="104" cy="196" r="6" fill="none" stroke="var(--blue)"/>
          <circle cx="536" cy="196" r="6" fill="none" stroke="var(--blue)"/>
          <path d="M72 52H568M72 46V58M568 46V58" stroke="var(--green)" stroke-width="1.1"/>
          <path d="M588 264V316M582 264H594M582 316H594" stroke="var(--green)" stroke-width="1.1"/>
          <text x="278" y="46" class="fm-bp-dim">124.0 ± 0.1 MM</text>
          <text x="72" y="256" class="fm-bp-dim">SECTION A-A · WALL 2.4MM</text>
          <text x="488" y="338" class="fm-bp-dim">USB-C FLUSH</text>
        </g>
      </svg>
    `,
    module: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="E-ink telemetry hardware block diagram">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M32 64H608M32 128H608M32 192H608M32 256H608M32 320H608" stroke="var(--line)" stroke-width="1" opacity="0.4"/>
          <rect x="32" y="24" width="576" height="332" fill="none" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="64" y="64" width="284" height="252" fill="var(--surface)" stroke="var(--text)" stroke-width="1.3"/>
          <rect x="84" y="84" width="244" height="212" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="404" y="64" width="172" height="108" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.3"/>
          <rect x="404" y="208" width="172" height="108" fill="var(--surface)" stroke="var(--green)" stroke-width="1.3"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <path d="M348 104H404M348 120H404M348 136H404" stroke="var(--blue)" stroke-width="1.3"/>
          <path d="M490 172V208" stroke="var(--green)" stroke-width="1.4" stroke-dasharray="4 3"/>
          <text x="104" y="156" fill="var(--text)" font-size="36" font-weight="300">296×128</text>
          <path d="M104 184H304M104 208H248M104 232H272" stroke="var(--muted)" stroke-width="1.5" opacity="0.6"/>
          <text x="420" y="96" class="fm-bp-dim">SPI HOST · ESP32/MCU</text>
          <text x="420" y="132" class="fm-bp-dim">DEEP SLEEP ~18µA</text>
          <text x="420" y="240" class="fm-bp-dim">LIPO 1200MAH · LDO</text>
          <text x="420" y="276" class="fm-bp-dim">WAKE INTERVAL 15M</text>
        </g>
      </svg>
    `,
    rig: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="Benchtop sensor test rig blueprint">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M40 32V348M100 32V348M160 32V348M220 32V348M280 32V348M340 32V348M400 32V348M460 32V348M520 32V348M580 32V348" stroke="var(--line)" stroke-width="1" opacity="0.35"/>
          <rect x="32" y="24" width="576" height="332" fill="none" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="56" y="56" width="256" height="112" fill="var(--surface)" stroke="var(--line)"/>
          <rect x="340" y="56" width="244" height="112" fill="var(--surface)" stroke="var(--blue)"/>
          <rect x="56" y="196" width="528" height="132" fill="var(--tile)" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <path d="M76 286H136V234H184V286H244V234H308V286H356V234H428V286H496V234H564" fill="none" stroke="var(--green)" stroke-width="1.6"/>
          <path d="M76 306H564" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 4"/>
          <circle cx="104" cy="112" r="7" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.5"/>
          <circle cx="152" cy="112" r="7" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.5"/>
          <circle cx="200" cy="112" r="7" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.5"/>
          <circle cx="248" cy="112" r="7" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.5"/>
          <path d="M312 96H340M312 128H340" stroke="var(--blue)" stroke-width="1.4"/>
          <text x="72" y="84" class="fm-bp-dim">I2C / UART RAIL · 3V3</text>
          <text x="356" y="84" class="fm-bp-dim">PROBE HEADER · TP1-TP4</text>
          <text x="72" y="218" class="fm-bp-dim">LOGIC TRACE · 400KHZ SCL/SDA</text>
        </g>
      </svg>
    `,
    tray: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="Desktop tray utility architecture">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M32 64H608M32 128H608M32 192H608M32 256H608M32 320H608" stroke="var(--line)" stroke-width="1" opacity="0.35"/>
          <rect x="32" y="24" width="576" height="332" fill="none" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="52" y="44" width="536" height="28" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="52" y="96" width="224" height="236" fill="var(--surface)" stroke="var(--line)"/>
          <rect x="304" y="96" width="284" height="236" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.3"/>
          <rect x="524" y="50" width="48" height="16" fill="var(--blue)" opacity="0.85"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <path d="M548 72V96" stroke="var(--blue)" stroke-width="1.3" stroke-dasharray="3 3"/>
          <rect x="324" y="116" width="244" height="34" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="324" y="162" width="244" height="34" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="324" y="208" width="244" height="34" fill="var(--tile)" stroke="var(--blue)"/>
          <rect x="324" y="254" width="244" height="34" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="336" y="128" width="120" height="10" fill="var(--muted)" opacity="0.5"/>
          <rect x="336" y="174" width="152" height="10" fill="var(--muted)" opacity="0.5"/>
          <rect x="336" y="220" width="136" height="10" fill="var(--blue)" opacity="0.7"/>
          <rect x="336" y="266" width="104" height="10" fill="var(--muted)" opacity="0.5"/>
          <rect x="72" y="120" width="184" height="56" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="72" y="196" width="184" height="56" fill="var(--tile)" stroke="var(--green)"/>
          <path d="M256 148H304M256 224H304" stroke="var(--green)" stroke-width="1.3"/>
          <text x="64" y="62" class="fm-bp-dim">OS SYSTEM TRAY · MENUBAR HOST</text>
          <text x="86" y="152" class="fm-bp-dim">EVENT HOOK · HOTKEY</text>
          <text x="86" y="228" class="fm-bp-dim">LOCAL STATE STORE</text>
          <text x="324" y="314" class="fm-bp-dim">TRAY POPOVER · ZERO LATENCY</text>
        </g>
      </svg>
    `,
    api: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="Systems API and ledger pipeline blueprint">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M64 32V348M192 32V348M320 32V348M448 32V348M576 32V348" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 5" opacity="0.45"/>
          <rect x="32" y="24" width="576" height="332" fill="none" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="52" y="76" width="136" height="96" fill="var(--surface)" stroke="var(--line)"/>
          <rect x="236" y="76" width="168" height="96" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.3"/>
          <rect x="452" y="76" width="136" height="96" fill="var(--surface)" stroke="var(--green)" stroke-width="1.3"/>
          <rect x="52" y="216" width="536" height="104" fill="var(--tile)" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <path d="M188 124H236M404 124H452M320 172V216" stroke="var(--blue)" stroke-width="1.5"/>
          <path d="M76 254H564M76 286H564" stroke="var(--line)" stroke-width="1"/>
          <rect x="76" y="232" width="120" height="12" fill="var(--blue)" opacity="0.65"/>
          <rect x="220" y="232" width="156" height="12" fill="var(--muted)" opacity="0.4"/>
          <rect x="488" y="232" width="76" height="12" fill="var(--green)" opacity="0.65"/>
          <rect x="76" y="264" width="104" height="12" fill="var(--blue)" opacity="0.45"/>
          <rect x="220" y="264" width="132" height="12" fill="var(--muted)" opacity="0.4"/>
          <rect x="488" y="264" width="76" height="12" fill="var(--green)" opacity="0.5"/>
          <text x="68" y="106" class="fm-bp-dim">INGRESS · REST</text>
          <text x="68" y="142" class="fm-bp-dim">IDEMPOTENCY KEY</text>
          <text x="252" y="106" class="fm-bp-dim">LEDGER ENGINE</text>
          <text x="252" y="142" class="fm-bp-dim">DOUBLE-ENTRY TX</text>
          <text x="468" y="106" class="fm-bp-dim">EVENT LOG</text>
          <text x="468" y="142" class="fm-bp-dim">APPEND-ONLY</text>
        </g>
      </svg>
    `,
    web: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="Static web and SPA architecture blueprint">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M32 80H608M32 160H608M32 240H608M32 320H608" stroke="var(--line)" stroke-width="1" opacity="0.4"/>
          <rect x="32" y="24" width="576" height="332" fill="none" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="52" y="56" width="248" height="268" fill="var(--surface)" stroke="var(--line)"/>
          <rect x="332" y="56" width="256" height="120" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.3"/>
          <rect x="332" y="204" width="256" height="120" fill="var(--tile)" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <path d="M300 116H332M300 264H332" stroke="var(--blue)" stroke-width="1.4"/>
          <rect x="72" y="84" width="208" height="28" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="72" y="128" width="208" height="72" fill="var(--blue)" opacity="0.16" stroke="var(--blue)"/>
          <rect x="72" y="216" width="208" height="84" fill="var(--tile)" stroke="var(--line)"/>
          <path d="M352 100H564M352 126H524M352 152H548" stroke="var(--muted)" stroke-width="1.5" opacity="0.6"/>
          <path d="M352 246H556M352 272H508M352 298H536" stroke="var(--muted)" stroke-width="1.5" opacity="0.6"/>
          <text x="72" y="74" class="fm-bp-dim">STATIC HTML · 0 BUILD</text>
          <text x="352" y="80" class="fm-bp-dim">DOMPARSER SPA SWAP</text>
          <text x="352" y="226" class="fm-bp-dim">COMPOSITOR MOTION</text>
        </g>
      </svg>
    `,
    cli: `
      <svg class="fm-stage__svg" viewBox="0 0 640 380" role="img" aria-label="CLI developer tool pipeline blueprint">
        <g class="fm-bp-layer fm-bp-layer--grid" data-bp-layer="grid">
          <path d="M48 32V348M160 32V348M272 32V348M384 32V348M496 32V348M592 32V348" stroke="var(--line)" stroke-width="1" opacity="0.35"/>
          <rect x="32" y="24" width="576" height="332" fill="none" stroke="var(--line)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--mid" data-bp-layer="mid">
          <rect x="52" y="52" width="536" height="176" fill="var(--surface)" stroke="var(--text)" stroke-width="1.2"/>
          <rect x="52" y="52" width="536" height="28" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="52" y="252" width="164" height="76" fill="var(--tile)" stroke="var(--line)"/>
          <rect x="238" y="252" width="164" height="76" fill="var(--tile)" stroke="var(--blue)"/>
          <rect x="424" y="252" width="164" height="76" fill="var(--tile)" stroke="var(--green)"/>
        </g>
        <g class="fm-bp-layer fm-bp-layer--fg" data-bp-layer="fg">
          <text x="72" y="114" fill="var(--blue)" font-family="ui-monospace, monospace" font-size="14">$ tool run --watch ./src</text>
          <path d="M72 138H440M72 160H380M72 182H512M72 204H292" stroke="var(--muted)" stroke-width="1.5" opacity="0.65"/>
          <path d="M216 290H238M402 290H424" stroke="var(--blue)" stroke-width="1.4"/>
          <text x="68" y="70" class="fm-bp-dim">STDOUT · STDERR · ZERO DEPS</text>
          <text x="68" y="284" class="fm-bp-dim">01 PARSE INPUT</text>
          <text x="254" y="284" class="fm-bp-dim">02 TRANSFORM</text>
          <text x="440" y="284" class="fm-bp-dim">03 EMIT EXIT 0</text>
        </g>
      </svg>
    `,
  };

  let mountedHost = null;
  let activeStage = null;
  let activeSheetWrap = null;
  let sheetCard = null;
  let teardown = null;

  const unmount = () => {
    teardown?.();
    teardown = null;
    sheetCard?.destroy?.();
    sheetCard = null;
    activeSheetWrap?.remove();
    activeSheetWrap = null;
    activeStage?.remove();
    activeStage = null;
    mountedHost = null;
  };

  const mount = () => {
    const host = document.querySelector("[data-fm-showcase-host]");
    const listHost = document.querySelector("[data-fm-showcase-list]");
    const dataNode = document.getElementById("fm-showcase-data");
    if (!host || !listHost || !dataNode) { unmount(); return; }
    if (host === mountedHost && activeStage?.isConnected) return;
    unmount();

    let payload;
    try { payload = JSON.parse(dataNode.textContent); } catch { return; }
    const projects = Array.isArray(payload?.projects) ? [...payload.projects] : [];

    // On software.html, also merge any projects published via tools/publish.html
    // (#fm-projects-source) that aren't already listed in #fm-showcase-data.
    const publishedNode = document.getElementById("fm-projects-source");
    if (publishedNode) {
      try {
        const published = JSON.parse(publishedNode.textContent);
        if (Array.isArray(published)) {
          const seen = new Set(projects.map((p) => p.id));
          for (const pub of published) {
            if (!pub?.id || seen.has(pub.id)) continue;
            seen.add(pub.id);
            projects.unshift({
              id: pub.id,
              title: pub.name || pub.id,
              category: "Published",
              status: "Live",
              tagline: pub.tagline || "Software project",
              summary: pub.tagline || "Published project entry.",
              url: pub.url || "",
              linkLabel: "Open project",
              blueprint: "api",
              specs: [
                { label: "Source", value: "Published" },
                { label: "Type", value: "Software" },
                { label: "State", value: "Live" },
              ],
              hotspots: [],
              phases: [
                { name: "Overview", detail: pub.tagline || "Open the linked repository to explore the implementation." },
              ],
            });
          }
        }
      } catch { /* ignore malformed source */ }
    }
    if (projects.length === 0) return;

    mountedHost = host;
    const el = window.FmEl;
    const categories = ["All", ...new Set(projects.map((p) => p.category).filter(Boolean))];
    let activeCategory = "All";
    let filtered = [...projects];
    let activeIndex = 0;
    let activeHotspot = 0;
    let activeStep = 0;
    let showGrid = true;
    let showCallouts = true;
    let parallaxRaf = 0;

    // ---- Build right-hand stage (desktop fixed / mobile inline) ----
    const stageTpl = document.createElement("template");
    stageTpl.innerHTML = `
      <section class="fm-showcase" aria-label="Project showcase">
        <div class="fm-showcase__panels">
          <section class="fm-panel fm-stage-panel" data-fm-card-obscure="right" aria-labelledby="fm-stage-heading">
            <div class="fm-panel__head fm-stage__head">
              <div class="fm-stage__meta">
                <span class="fm-stage__counter fm-number" data-fm-stage-counter>01 / 04</span>
                <span class="fm-tag" data-fm-stage-status>Placeholder</span>
              </div>
              <div class="fm-stage__controls">
                <div class="fm-seg" role="group" aria-label="Blueprint layers">
                  <button class="fm-seg__btn" type="button" data-fm-layer="grid" aria-pressed="true">Grid</button>
                  <button class="fm-seg__btn" type="button" data-fm-layer="callouts" aria-pressed="true">Pins</button>
                </div>
                <div class="fm-stage__nav">
                  <button class="fm-icon-btn fm-stage__nav-btn" type="button" data-fm-prev aria-label="Previous project">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6M11 6l-6 6 6 6"/></svg>
                  </button>
                  <button class="fm-icon-btn fm-stage__nav-btn" type="button" data-fm-next aria-label="Next project">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>
                  </button>
                </div>
              </div>
            </div>

            <div class="fm-stage__viewport" data-fm-viewport>
              <div class="fm-stage__canvas" data-fm-canvas></div>
              <div class="fm-stage__hotspots" data-fm-hotspots></div>
              <div class="fm-stage__reticle" data-fm-reticle aria-hidden="true">
                <span class="fm-stage__axis fm-stage__axis--x" data-fm-axis-x></span>
                <span class="fm-stage__axis fm-stage__axis--y" data-fm-axis-y></span>
                <span class="fm-stage__coords fm-number" data-fm-coords>X 000 · Y 000</span>
              </div>
            </div>

            <div class="fm-stage__callout" data-fm-callout>
              <span class="fm-stage__callout-id fm-number" data-fm-callout-id>01</span>
              <div class="fm-stage__callout-copy">
                <strong class="fm-stage__callout-title" data-fm-callout-title></strong>
                <p class="fm-caption" data-fm-callout-body></p>
              </div>
            </div>
          </section>

          <section class="fm-panel fm-brief-panel" data-fm-card-obscure="right" aria-labelledby="fm-stage-heading">
            <div class="fm-brief__head">
              <div>
                <h2 class="fm-heading-md" id="fm-stage-heading" data-fm-brief-title></h2>
                <p class="fm-caption" data-fm-brief-tagline></p>
              </div>
              <div class="fm-row fm-brief__actions">
                <a class="fm-btn" data-fm-brief-link target="_blank" rel="noopener" hidden>View repo ↗</a>
                <button class="fm-btn fm-btn--primary" type="button" data-fm-sheet-open aria-expanded="false" aria-controls="project-sheet">
                  Inspect breakdown
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>
                </button>
              </div>
            </div>
            <p class="fm-brief__summary" data-fm-brief-summary></p>
            <div class="fm-stats fm-brief__specs" data-fm-brief-specs></div>
          </section>

          <section class="fm-panel fm-process-panel" data-fm-card-obscure="right" aria-labelledby="fm-process-heading">
            <div class="fm-panel__head">
              <h3 class="fm-panel__title" id="fm-process-heading">Build phases</h3>
              <span class="fm-caption" data-fm-process-hint>Skeleton outline</span>
            </div>
            <div class="fm-process__tabs" data-fm-process-tabs role="tablist" aria-label="Project build phases"></div>
            <p class="fm-note fm-process__body" data-fm-process-body></p>
          </section>
        </div>
      </section>
    `.trim();
    const stage = stageTpl.content.firstElementChild;
    activeStage = stage;

    // ---- Build left-area breakdown case-study sheet ----
    const sheetWrap = el("div", "fm-sheet-host");
    sheetWrap.innerHTML = `
      <article class="fm-app-form fm-project-sheet" id="project-sheet" role="dialog" aria-labelledby="fm-sheet-title" hidden>
        <div class="fm-project-sheet__bar">
          <div class="fm-project-sheet__bar-left">
            <span class="fm-stage__counter fm-number" data-fm-sheet-counter>01 / 04</span>
            <span class="fm-tag" data-fm-sheet-category></span>
          </div>
          <div class="fm-project-sheet__bar-right">
            <a class="fm-btn fm-project-sheet__ext" data-fm-sheet-link target="_blank" rel="noopener" hidden>Open ↗</a>
            <button class="fm-icon-btn" type="button" data-fm-sheet-prev aria-label="Previous project">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6M11 6l-6 6 6 6"/></svg>
            </button>
            <button class="fm-icon-btn" type="button" data-fm-sheet-next aria-label="Next project">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>
            </button>
            <button class="fm-icon-btn" type="button" data-fm-sheet-close aria-label="Close breakdown">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
            </button>
          </div>
        </div>
        <div class="fm-project-sheet__body" data-fm-sheet-body>
          <header class="fm-project-sheet__head">
            <h2 class="fm-heading-xl fm-project-sheet__title" id="fm-sheet-title" data-fm-sheet-title></h2>
            <p class="fm-body-lg fm-muted" data-fm-sheet-tagline></p>
          </header>
          <div class="fm-project-sheet__media" data-fm-sheet-media></div>
          <div class="fm-project-sheet__grid" data-fm-sheet-sections></div>
          <div class="fm-project-sheet__slots">
            <h3 class="fm-panel__title">Media &amp; artifact slots</h3>
            <div class="fm-project-sheet__slot-grid" data-fm-sheet-slots></div>
          </div>
        </div>
      </article>
    `;
    document.body.append(sheetWrap);
    activeSheetWrap = sheetWrap;
    const sheetEl = sheetWrap.querySelector("#project-sheet");

    // Mount stage into desktop split area or inline host (same rule as dashboard.js).
    const placeStage = () => {
      if (!stage.isConnected && !host.isConnected) return;
      if (inline.matches) {
        if (stage.parentNode !== host) host.replaceChildren(stage);
      } else {
        const main = document.querySelector("main.home");
        if (main && main.parentNode) {
          if (stage.parentNode !== main.parentNode || stage.previousSibling !== main) main.after(stage);
        } else if (stage.parentNode !== document.body) {
          document.body.append(stage);
        }
      }
    };
    placeStage();

    // Wire left-area case-study sheet via shared FmCards shell.
    sheetCard = window.FmCards?.create({
      id: "project-sheet",
      area: "left",
      node: sheetEl,
      closeSelector: "[data-fm-sheet-close]",
      focusSelector: "[data-fm-sheet-close]",
      closeAnimation: "fm-paper-out",
      inlineAnchor: () => stage,
    });

    // DOM handles
    const counterEl = stage.querySelector("[data-fm-stage-counter]");
    const statusEl = stage.querySelector("[data-fm-stage-status]");
    const viewportEl = stage.querySelector("[data-fm-viewport]");
    const canvasEl = stage.querySelector("[data-fm-canvas]");
    const hotspotsEl = stage.querySelector("[data-fm-hotspots]");
    const reticleEl = stage.querySelector("[data-fm-reticle]");
    const axisX = stage.querySelector("[data-fm-axis-x]");
    const axisY = stage.querySelector("[data-fm-axis-y]");
    const coordsEl = stage.querySelector("[data-fm-coords]");
    const calloutBox = stage.querySelector("[data-fm-callout]");
    const calloutIdEl = stage.querySelector("[data-fm-callout-id]");
    const calloutTitleEl = stage.querySelector("[data-fm-callout-title]");
    const calloutBodyEl = stage.querySelector("[data-fm-callout-body]");
    const briefTitleEl = stage.querySelector("[data-fm-brief-title]");
    const briefTaglineEl = stage.querySelector("[data-fm-brief-tagline]");
    const briefSummaryEl = stage.querySelector("[data-fm-brief-summary]");
    const briefSpecsEl = stage.querySelector("[data-fm-brief-specs]");
    const briefLinkEl = stage.querySelector("[data-fm-brief-link]");
    const processTabsEl = stage.querySelector("[data-fm-process-tabs]");
    const processBodyEl = stage.querySelector("[data-fm-process-body]");
    const sheetOpenBtn = stage.querySelector("[data-fm-sheet-open]");
    const layerBtns = [...stage.querySelectorAll("[data-fm-layer]")];

    const sheetCounterEl = sheetEl.querySelector("[data-fm-sheet-counter]");
    const sheetCategoryEl = sheetEl.querySelector("[data-fm-sheet-category]");
    const sheetTitleEl = sheetEl.querySelector("[data-fm-sheet-title]");
    const sheetTaglineEl = sheetEl.querySelector("[data-fm-sheet-tagline]");
    const sheetLinkEl = sheetEl.querySelector("[data-fm-sheet-link]");
    const sheetMediaEl = sheetEl.querySelector("[data-fm-sheet-media]");
    const sheetSectionsEl = sheetEl.querySelector("[data-fm-sheet-sections]");
    const sheetSlotsEl = sheetEl.querySelector("[data-fm-sheet-slots]");
    const sheetBodyEl = sheetEl.querySelector("[data-fm-sheet-body]");

    const settle = (...nodes) => {
      if (reduceMotion.matches || !nodes.length) return;
      for (const n of nodes) n.classList.remove("is-entering");
      void nodes[0].offsetWidth;
      for (const n of nodes) n.classList.add("is-entering");
    };

    const currentProject = () => filtered[activeIndex] || filtered[0];

    const syncLayers = () => {
      viewportEl.classList.toggle("is-grid-hidden", !showGrid);
      viewportEl.classList.toggle("is-callouts-hidden", !showCallouts);
      layerBtns.forEach((btn) => {
        const key = btn.dataset.fmLayer;
        const on = key === "grid" ? showGrid : showCallouts;
        btn.setAttribute("aria-pressed", String(on));
      });
    };

    const renderCallout = (project) => {
      const pins = Array.isArray(project.hotspots) ? project.hotspots : [];
      const pin = pins[activeHotspot] || pins[0];
      if (!pin) {
        calloutBox.hidden = true;
        return;
      }
      calloutBox.hidden = false;
      calloutIdEl.textContent = String(activeHotspot + 1).padStart(2, "0");
      calloutTitleEl.textContent = pin.label || "";
      calloutBodyEl.textContent = pin.detail || "";
      hotspotsEl.querySelectorAll(".fm-hotspot").forEach((btn, idx) => {
        btn.setAttribute("aria-pressed", String(idx === activeHotspot));
      });
      settle(calloutBox);
    };

    const renderStep = (project) => {
      const steps = Array.isArray(project.phases) ? project.phases : [];
      const step = steps[activeStep] || steps[0];
      if (!step) return;
      processTabsEl.querySelectorAll(".fm-process__tab").forEach((btn, idx) => {
        btn.setAttribute("aria-selected", String(idx === activeStep));
      });
      processBodyEl.textContent = step.detail || "";
      settle(processBodyEl);
    };

    const syncExternalLink = (node, project, fallbackLabel) => {
      const safe = typeof project.url === "string" && /^https?:\/\//i.test(project.url.trim());
      node.hidden = !safe;
      if (safe) {
        node.href = project.url.trim();
        node.textContent = `${project.linkLabel || fallbackLabel} ↗`;
      }
    };

    const renderSheet = (project) => {
      sheetCounterEl.textContent = `${String(activeIndex + 1).padStart(2, "0")} / ${String(filtered.length).padStart(2, "0")}`;
      sheetCategoryEl.textContent = `${project.category || "Project"} · ${project.status || "Skeleton"}`;
      sheetTitleEl.textContent = project.title || "";
      sheetTaglineEl.textContent = project.tagline || "";
      syncExternalLink(sheetLinkEl, project, "View repo");

      if (project.image) {
        const img = el("img", "fm-stage__img");
        img.src = project.image;
        img.alt = project.alt || project.title || "";
        sheetMediaEl.replaceChildren(img);
      } else {
        sheetMediaEl.innerHTML = BLUEPRINTS[project.blueprint] || BLUEPRINTS.tokens;
      }

      const secFrag = document.createDocumentFragment();
      const blocks = [
        { label: "01 · Context & problem", text: project.problem || project.summary },
        { label: "02 · Architecture & approach", text: project.approach || "" },
        { label: "03 · Deliverables & notes", text: project.deliverables || "" },
      ];
      for (const b of blocks) {
        if (!b.text) continue;
        const card = el("section", "fm-sheet-block");
        card.append(el("h3", "fm-sheet-block__label fm-number", b.label), el("p", "fm-sheet-block__text", b.text));
        secFrag.append(card);
      }
      sheetSectionsEl.replaceChildren(secFrag);

      const slots = Array.isArray(project.artifacts) && project.artifacts.length
        ? project.artifacts
        : ["Hero capture slot", "Detail / schematic slot", "Outcome / link slot"];
      const slotFrag = document.createDocumentFragment();
      slots.forEach((label, idx) => {
        const box = el("div", "fm-artifact-slot");
        box.append(
          el("span", "fm-artifact-slot__index fm-number", String(idx + 1).padStart(2, "0")),
          el("span", "fm-artifact-slot__label", label),
        );
        slotFrag.append(box);
      });
      sheetSlotsEl.replaceChildren(slotFrag);
      sheetBodyEl.scrollTop = 0;
    };

    const renderStage = ({ animate = true } = {}) => {
      const project = currentProject();
      if (!project) return;
      activeHotspot = 0;
      activeStep = 0;

      const idxLabel = `${String(activeIndex + 1).padStart(2, "0")} / ${String(filtered.length).padStart(2, "0")}`;
      counterEl.textContent = idxLabel;
      statusEl.textContent = project.status || "Skeleton";
      briefTitleEl.textContent = project.title || "";
      briefTaglineEl.textContent = project.tagline || "";
      briefSummaryEl.textContent = project.summary || "";
      syncExternalLink(briefLinkEl, project, "View repo");

      // Canvas: real image if supplied, otherwise interactive SVG blueprint.
      if (project.image) {
        const img = el("img", "fm-stage__img");
        img.src = project.image;
        img.alt = project.alt || project.title || "";
        canvasEl.replaceChildren(img);
      } else {
        canvasEl.innerHTML = BLUEPRINTS[project.blueprint] || BLUEPRINTS.tokens;
      }

      // Hotspots
      const pinFrag = document.createDocumentFragment();
      (project.hotspots || []).forEach((pin, idx) => {
        const btn = el("button", "fm-hotspot");
        btn.type = "button";
        btn.style.left = `${pin.x}%`;
        btn.style.top = `${pin.y}%`;
        btn.setAttribute("aria-label", `Inspect ${pin.label}`);
        btn.setAttribute("aria-pressed", String(idx === 0));
        btn.append(el("span", "fm-hotspot__num fm-number", String(idx + 1).padStart(2, "0")));
        btn.addEventListener("click", () => {
          activeHotspot = idx;
          renderCallout(project);
        });
        pinFrag.append(btn);
      });
      hotspotsEl.replaceChildren(pinFrag);
      renderCallout(project);

      // Specs
      const specFrag = document.createDocumentFragment();
      (project.specs || []).slice(0, 3).forEach((spec, idx) => {
        const box = el("div", idx === 0 ? "fm-stat fm-stat--featured" : "fm-stat");
        box.append(
          el("span", "fm-stat__value fm-brief__spec-val", spec.value),
          el("span", "fm-stat__label", spec.label),
        );
        specFrag.append(box);
      });
      briefSpecsEl.replaceChildren(specFrag);

      // Build phases
      const phaseFrag = document.createDocumentFragment();
      (project.phases || []).forEach((phase, idx) => {
        const btn = el("button", "fm-process__tab");
        btn.type = "button";
        btn.role = "tab";
        btn.setAttribute("aria-selected", String(idx === 0));
        btn.append(
          el("span", "fm-process__num fm-number", String(idx + 1).padStart(2, "0")),
          el("span", "fm-process__name", phase.name),
        );
        btn.addEventListener("click", () => {
          activeStep = idx;
          renderStep(project);
        });
        phaseFrag.append(btn);
      });
      processTabsEl.replaceChildren(phaseFrag);
      renderStep(project);

      // Sync active item in left index
      listHost.querySelectorAll(".fm-showcase-item").forEach((btn, idx) => {
        const isCurrent = idx === activeIndex;
        btn.classList.toggle("is-active", isCurrent);
        btn.setAttribute("aria-current", isCurrent ? "true" : "false");
      });

      if (!sheetEl.hidden) renderSheet(project);
      syncLayers();
      if (animate) settle(canvasEl, briefTitleEl, briefSpecsEl);
    };

    // ---- Build left-column filter bar + selectable project tiles ----
    const renderList = () => {
      const frag = document.createDocumentFragment();

      if (categories.length > 2) {
        const bar = el("div", "fm-showcase-filters");
        bar.setAttribute("role", "tablist");
        bar.setAttribute("aria-label", "Filter projects");
        for (const cat of categories) {
          const btn = el("button", "fm-filter-btn", cat);
          btn.type = "button";
          btn.setAttribute("role", "tab");
          btn.setAttribute("aria-selected", String(cat === activeCategory));
          btn.addEventListener("click", () => {
            if (cat === activeCategory) return;
            activeCategory = cat;
            filtered = cat === "All" ? [...projects] : projects.filter((p) => p.category === cat);
            activeIndex = 0;
            renderList();
            renderStage({ animate: true });
          });
          bar.append(btn);
        }
        frag.append(bar);
      }

      const list = el("div", "fm-showcase-list");
      filtered.forEach((p, idx) => {
        const item = el("button", "fm-tile fm-showcase-item");
        item.type = "button";
        item.classList.toggle("is-active", idx === activeIndex);
        item.setAttribute("aria-current", idx === activeIndex ? "true" : "false");

        const top = el("span", "fm-showcase-item__top");
        top.append(
          el("span", "fm-showcase-item__num fm-number", String(idx + 1).padStart(2, "0")),
          el("span", "fm-tag", p.category || "Concept"),
        );

        const copy = el("span", "fm-showcase-item__copy");
        copy.append(
          el("span", "fm-showcase-item__title", p.title),
          el("span", "fm-caption", p.tagline),
        );

        const foot = el("span", "fm-showcase-item__foot");
        foot.append(
          el("span", "fm-caption", p.status || "Skeleton"),
          el("span", "fm-showcase-item__arrow", "→"),
        );

        item.append(top, copy, foot);
        item.addEventListener("click", () => {
          const changed = idx !== activeIndex;
          activeIndex = idx;
          renderStage({ animate: changed });
          if (inline.matches) stage.scrollIntoView({ block: "nearest" });
        });
        list.append(item);
      });
      frag.append(list);

      listHost.replaceChildren(frag);
      window.FmReveal?.attachAll(".fm-showcase-item", listHost, { surface: true });
    };

    const stepProject = (delta) => {
      if (filtered.length <= 1) return;
      activeIndex = (activeIndex + delta + filtered.length) % filtered.length;
      renderStage({ animate: true });
    };

    // ---- Fine-pointer blueprint parallax + crosshair reticle (compositor-only) ----
    let vpRect = null;
    let pointerX = 0;
    let pointerY = 0;
    const clearVpRect = () => { vpRect = null; };
    const paintParallax = () => {
      parallaxRaf = 0;
      if (!fine.matches || reduceMotion.matches) return;
      if (!vpRect) vpRect = viewportEl.getBoundingClientRect();
      if (!vpRect.width || !vpRect.height) return;
      const x = Math.max(0, Math.min(vpRect.width, pointerX - vpRect.left));
      const y = Math.max(0, Math.min(vpRect.height, pointerY - vpRect.top));
      const nx = (x / vpRect.width - 0.5) * 2;  // -1..1
      const ny = (y / vpRect.height - 0.5) * 2; // -1..1

      axisX.style.transform = `translate3d(0, ${Math.round(y)}px, 0)`;
      axisY.style.transform = `translate3d(${Math.round(x)}px, 0, 0)`;
      coordsEl.textContent = `X ${String(Math.round((x / vpRect.width) * 640)).padStart(3, "0")} · Y ${String(Math.round((y / vpRect.height) * 380)).padStart(3, "0")}`;

      const grid = canvasEl.querySelector('[data-bp-layer="grid"]');
      const mid = canvasEl.querySelector('[data-bp-layer="mid"]');
      const fg = canvasEl.querySelector('[data-bp-layer="fg"]');
      if (grid) grid.style.transform = `translate3d(${(nx * -3).toFixed(1)}px, ${(ny * -2).toFixed(1)}px, 0)`;
      if (mid) mid.style.transform = `translate3d(${(nx * 5).toFixed(1)}px, ${(ny * 3.5).toFixed(1)}px, 0)`;
      if (fg) fg.style.transform = `translate3d(${(nx * 9).toFixed(1)}px, ${(ny * 6).toFixed(1)}px, 0)`;
    };

    const onViewportEnter = (e) => {
      if (!fine.matches || reduceMotion.matches) return;
      vpRect = viewportEl.getBoundingClientRect();
      reticleEl.classList.add("is-active");
      pointerX = e.clientX;
      pointerY = e.clientY;
      paintParallax();
    };
    const onViewportMove = (e) => {
      if (!fine.matches || reduceMotion.matches) return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!parallaxRaf) parallaxRaf = requestAnimationFrame(paintParallax);
    };
    const onViewportLeave = () => {
      vpRect = null;
      if (parallaxRaf) { cancelAnimationFrame(parallaxRaf); parallaxRaf = 0; }
      reticleEl.classList.remove("is-active");
      canvasEl.querySelectorAll("[data-bp-layer]").forEach((layer) => {
        layer.style.transform = "";
      });
    };

    viewportEl.addEventListener("pointerenter", onViewportEnter);
    viewportEl.addEventListener("pointermove", onViewportMove, { passive: true });
    viewportEl.addEventListener("pointerleave", onViewportLeave);

    // Controls
    stage.querySelector("[data-fm-prev]").addEventListener("click", () => stepProject(-1));
    stage.querySelector("[data-fm-next]").addEventListener("click", () => stepProject(1));
    sheetEl.querySelector("[data-fm-sheet-prev]").addEventListener("click", () => stepProject(-1));
    sheetEl.querySelector("[data-fm-sheet-next]").addEventListener("click", () => stepProject(1));
    sheetEl.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); stepProject(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stepProject(1); }
    });
    layerBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.fmLayer === "grid") showGrid = !showGrid;
        else showCallouts = !showCallouts;
        syncLayers();
      });
    });
    sheetOpenBtn.addEventListener("click", () => {
      const p = currentProject();
      if (!p) return;
      renderSheet(p);
      sheetCard?.open(sheetOpenBtn);
    });

    const onInlineChange = () => placeStage();
    inline.addEventListener?.("change", onInlineChange);
    window.addEventListener("resize", clearVpRect, { passive: true });
    window.addEventListener("scroll", clearVpRect, { capture: true, passive: true });

    teardown = () => {
      if (parallaxRaf) { cancelAnimationFrame(parallaxRaf); parallaxRaf = 0; }
      inline.removeEventListener?.("change", onInlineChange);
      window.removeEventListener("resize", clearVpRect);
      window.removeEventListener("scroll", clearVpRect, { capture: true });
    };

    renderList();
    renderStage({ animate: false });
    window.FmReveal?.attachAll(".fm-showcase__panels > .fm-panel", stage);
  };

  mount();

  window.addEventListener("pageshow", (event) => {
    if (!event.persisted || reduceMotion.matches || !activeStage?.isConnected) return;
    activeStage.classList.remove("is-leaving");
    const panels = activeStage.querySelectorAll(".fm-showcase__panels > .fm-panel");
    panels.forEach((panel) => { panel.style.animation = "none"; });
    void activeStage.offsetWidth;
    panels.forEach((panel) => { panel.style.animation = ""; });
  });

  window.FmShowcase = { mount, unmount };
})();
