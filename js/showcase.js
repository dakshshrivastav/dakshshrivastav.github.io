// Gallery covers open into annotated drawings. Only trusted local artwork is HTML.
(() => {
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

  const covers = {
    tokens: '<b>Folio</b><i>× Metro</i><span></span>',
    interface: '<strong>Ledger</strong><small>Reconciliation</small><span>Received <em>+ 420.00</em></span><span>Transfer <em>− 420.00</em></span>',
    motion: '<i></i><i></i><i></i>',
    editorial: '<b>Aa</b><i>Regular<br>Italic</i>',
    tray: '<strong>TrayTrail</strong><span>╱╲╱╲╱╲</span><small>⌃　 ◈　 ◔　 10:24</small>',
    api: '<b>Debit</b><b>Credit</b>',
    web: '<strong>&lt;main&gt;</strong><i>↳ index.html</i>',
    cli: '<span>$ check</span><span>✓ build<br>✓ test</span><span>$_</span>',
  };

  const EASE_OUT = "cubic-bezier(0.1, 0.9, 0.2, 1)";
  const EASE_IN_OUT = "cubic-bezier(0.2, 0, 0, 1)";

  let mountedHost;
  let dialog;
  let activeFilterState = "all";
  let resetFilterFn = null;
  let pivotAbort = null;
  let dialogClosing = false;

  const unmount = () => {
    pivotAbort?.();
    pivotAbort = null;
    resetFilterFn = null;
    activeFilterState = "all";
    dialogClosing = false;
    dialog?.close();
    dialog?.remove();
    dialog = null;
    document.body.classList.remove("fm-folio-detail-open");
    mountedHost?.replaceChildren();
    mountedHost = null;
  };

  const mount = () => {
    const host = document.querySelector("[data-fm-showcase-host]");
    if (host && mountedHost === host) return;
    unmount();
    if (!host) return;
    const dataNode = document.getElementById("fm-showcase-data");
    if (!dataNode) return;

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
    const el = window.FmEl || (window.FmEl = (tag, cls, text) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text != null) node.textContent = text;
      return node;
    });
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    dialog = el("dialog", "folio-detail");
    dialog.setAttribute("aria-labelledby", "folio-title");
    dialog.addEventListener("close", () => {
      document.body.classList.remove("fm-folio-detail-open");
    });

    const closeDialog = () => {
      if (!dialog || !dialog.open || dialogClosing) return;
      if (reduceMotion.matches) { dialog.close(); return; }
      dialogClosing = true;
      dialog.classList.add("is-closing");
      dialog.getAnimations().forEach((a) => a.cancel());
      const anim = dialog.animate(
        [
          { opacity: 1, transform: "perspective(1800px) translate3d(0, 0, 0) rotateY(0deg)" },
          { opacity: 0, transform: "perspective(1800px) translate3d(-18px, 0, 0) rotateY(4deg)" },
        ],
        { duration: 190, easing: EASE_IN_OUT, fill: "forwards" },
      );
      const finish = () => {
        if (!dialog) return;
        dialogClosing = false;
        dialog.classList.remove("is-closing");
        anim.cancel();
        if (dialog.open) dialog.close();
      };
      anim.onfinish = finish;
      anim.oncancel = finish;
    };

    dialog.addEventListener("cancel", (event) => {
      if (reduceMotion.matches) return;
      event.preventDefault();
      closeDialog();
    });

    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) closeDialog();
    });
    document.body.append(dialog);
    const action = (label, onClick) => {
      const button = el("button", "fm-btn", label);
      button.type = "button";
      button.onclick = onClick;
      return button;
    };
    const artwork = (project, cover) => {
      const art = el("span", cover ? `folio-art art-${project.blueprint}` : "folio-drawing");
      if (project.image) {
        const image = el("img");
        image.src = project.image;
        image.alt = project.title;
        art.append(image);
      } else {
        art.innerHTML = (cover && covers[project.blueprint]) || BLUEPRINTS[project.blueprint] || "";
      }
      return art;
    };

    const inspect = (index, { viaCycle = false } = {}) => {
      const project = projects[index];
      const top = el("div", "folio-bar");
      const close = action("← Gallery", closeDialog);
      top.append(close, action("Next project →", () => inspect((index + 1) % projects.length, { viaCycle: true })));
      const title = el("h2", "fm-heading-xl", project.title);
      title.id = "folio-title";
      const notes = el("div", "folio-notes");
      notes.append(title, el("p", "fm-body-lg", project.tagline));
      const drawing = artwork(project, false);
      for (const point of project.hotspots || []) {
        const row = el("details");
        const summary = el("summary", null, point.label);
        row.append(summary, el("p", null, point.detail));
        const pin = action("+", () => {
          row.open = true;
          summary.focus();
        });
        pin.className = "folio-pin";
        pin.setAttribute("aria-label", point.label);
        pin.style.left = `${point.x}%`;
        pin.style.top = `${point.y}%`;
        row.name = "folio-focus";
        row.ontoggle = () => { pin.textContent = row.open ? "−" : "+"; };
        drawing.append(pin);
        notes.append(row);
      }
      const specs = Array.isArray(project.specs) ? project.specs : [];
      const specLine = specs.map((item) => item?.value).filter(Boolean).join(" · ");
      if (specLine) notes.append(el("p", "fm-caption", specLine));
      if (project.url && /^https:\/\//.test(project.url)) {
        const link = el("a", "fm-btn", project.linkLabel || "Open project");
        link.href = project.url;
        link.target = "_blank";
        link.rel = "noopener";
        notes.append(link);
      }
      const wasOpen = dialog.open;
      dialogClosing = false;
      dialog.classList.remove("is-closing");
      dialog.replaceChildren(top, drawing, notes);
      if (!wasOpen) {
        dialog.showModal();
        document.body.classList.add("fm-folio-detail-open");
        if (!reduceMotion.matches) {
          dialog.getAnimations().forEach((a) => a.cancel());
          dialog.animate(
            [
              { opacity: 0, transform: "perspective(1800px) translate3d(24px, 0, 0) rotateY(-5deg)" },
              { opacity: 1, offset: 0.45 },
              { opacity: 1, transform: "perspective(1800px) translate3d(0, 0, 0) rotateY(0deg)" },
            ],
            { duration: 280, easing: EASE_OUT },
          );
        }
      } else if (viaCycle && !reduceMotion.matches) {
        // Win8 enterContent rule: update multi-container content simultaneously
        // against reading order without disjoint staggering.
        for (const pane of [drawing, notes]) {
          pane.animate(
            [
              { opacity: 0, transform: "translate3d(24px, 0, 0)" },
              { opacity: 1, transform: "translate3d(0, 0, 0)" },
            ],
            { duration: 230, easing: EASE_OUT },
          );
        }
      }
      dialog.scrollTop = 0;
      close.focus();
    };

    const buildPiece = (project, index) => {
      const piece = action("", () => inspect(index));
      piece.className = "folio-piece";
      piece.dataset.category = (project.category || "").toLowerCase();
      piece.setAttribute("aria-haspopup", "dialog");
      const cover = artwork(project, true);
      cover.setAttribute("aria-hidden", "true");
      const status = Array.isArray(project.specs) ? project.specs.at(-1)?.value : "";
      const metaText = [project.category, status].filter(Boolean).join(" · ");
      const meta = el("span", "folio-meta");
      meta.append(el("span", "folio-title", project.title));
      if (project.tagline) meta.append(el("span", "folio-tagline", project.tagline));
      if (metaText) meta.append(el("span", "fm-caption", metaText));
      piece.append(cover, meta);
      return piece;
    };

    const pivotNav = document.querySelector(".fm-pivot");
    const filterBtns = pivotNav ? [...pivotNav.querySelectorAll("[data-fm-section-filter]")] : [];
    const desktopStage = window.matchMedia("(min-width: 1024px)");
    const viewportEl = host.closest(".folio-viewport");

    // Non-looping persistent horizontal canvas for gallery sub-sections
    // (all | systems | product | visual):
    //   - Headers stay in fixed linear spatial order (never looping or
    //     rearranging), sliding off-canvas to the left with --pano-peek of the
    //     previous header still showing at the left margin.
    //   - Below, each sub-section owns a persistent solid .folio-pane on a
    //     continuous horizontal .folio-track that translates off-screen /
    //     on-screen with ZERO opacity fade and a matching left-edge peek of the
    //     previous pane.
    if (pivotNav && filterBtns.length > 1) {
      const items = filterBtns.map((btn) => ({
        key: (btn.dataset.fmSectionFilter || "all").toLowerCase(),
        btn,
      }));
      const n = items.length;
      let activeIdx = Math.max(0, items.findIndex((it) => it.btn.classList.contains("is-active")));

      host.classList.add("folio-track-host");
      const track = el("div", "folio-track");
      const panes = items.map((it, paneIdx) => {
        const pane = el("div", "folio-wall folio-pane");
        if (it.key !== "all") pane.classList.add("is-filtered");
        const matched = projects
          .map((p, projIdx) => ({ p, projIdx }))
          .filter(({ p }) => it.key === "all" || (p.category || "").toLowerCase() === it.key);
        pane.dataset.filterCount = String(matched.length);
        matched.forEach(({ p, projIdx }) => pane.append(buildPiece(p, projIdx)));
        const isCurrent = paneIdx === activeIdx;
        pane.classList.toggle("is-active", isCurrent);
        pane.inert = !isCurrent;
        if (!isCurrent) pane.setAttribute("aria-hidden", "true");
        track.append(pane);
        return pane;
      });
      host.replaceChildren(track);
      viewportEl?.classList.add("is-hydrated");
      window.FmReveal?.attachAll?.(".folio-art", track);

      let activeHeaderAnims = [];
      let trackAnim = null;

      const syncMobilePivotScroll = (idx, { smooth = false } = {}) => {
        if (desktopStage.matches || !pivotNav) return;
        const maxScroll = Math.max(0, pivotNav.scrollWidth - pivotNav.clientWidth);
        if (maxScroll <= 2) {
          pivotNav.scrollLeft = 0;
          return;
        }
        const target = items[idx]?.btn;
        if (!target) return;
        const dest = idx === 0 ? 0 : Math.max(0, Math.min(maxScroll, Math.round(target.offsetLeft - 56)));
        if (smooth) pivotNav.scrollTo({ left: dest, behavior: "smooth" });
        else pivotNav.scrollLeft = dest;
      };

      const computeHeaderShift = (idx) => {
        if (!desktopStage.matches || idx === 0) return 0;
        const first = items[0]?.btn;
        const target = items[idx]?.btn;
        if (!first || !target) return 0;
        return -(target.offsetLeft - first.offsetLeft);
      };

      const computeTrackShift = (idx) => {
        if (idx === 0) return 0;
        const first = panes[0];
        const target = panes[idx];
        if (!first || !target) return 0;
        return -(target.offsetLeft - first.offsetLeft);
      };

      const readLiveTranslateX = (node, fallback) => {
        try {
          const t = getComputedStyle(node).transform;
          if (!t || t === "none") return fallback;
          return new DOMMatrixReadOnly(t).m41;
        } catch {
          return fallback;
        }
      };

      const syncRestingPositions = () => {
        if (!track.isConnected) return;
        if (desktopStage.matches) {
          const hShift = computeHeaderShift(activeIdx);
          pivotNav.style.setProperty("--pivot-shift", `${hShift}px`);
        } else {
          pivotNav.style.removeProperty("--pivot-shift");
          syncMobilePivotScroll(activeIdx, { smooth: false });
        }
        if (!trackAnim) {
          const tShift = computeTrackShift(activeIdx);
          track.style.transform = `translate3d(${tShift}px, 0, 0)`;
        }
      };

      const applyActiveState = (idx) => {
        activeIdx = idx;
        activeFilterState = items[idx].key;
        items.forEach((it, i) => {
          const cur = i === idx;
          it.btn.classList.toggle("is-active", cur);
          it.btn.setAttribute("aria-pressed", String(cur));
        });
        panes.forEach((pane, i) => {
          const cur = i === idx;
          pane.classList.toggle("is-active", cur);
          pane.inert = !cur;
          if (cur) pane.removeAttribute("aria-hidden");
          else pane.setAttribute("aria-hidden", "true");
        });
        window.FmTransitions?.syncBack?.();
      };

      const switchTo = (nextIdx) => {
        const clamped = Math.max(0, Math.min(n - 1, nextIdx));
        if (clamped === activeIdx) return;

        const prevHeaderShift = readLiveTranslateX(items[0].btn, computeHeaderShift(activeIdx));
        const prevTrackShift = readLiveTranslateX(track, computeTrackShift(activeIdx));

        activeHeaderAnims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } });
        activeHeaderAnims = [];
        if (trackAnim) {
          try { trackAnim.cancel(); } catch { /* ignore */ }
          trackAnim = null;
        }

        // Keep all panes expanded in layout while panning across them.
        track.classList.add("is-panning");
        applyActiveState(clamped);

        const nextHeaderShift = computeHeaderShift(clamped);
        const nextTrackShift = computeTrackShift(clamped);
        if (desktopStage.matches) {
          pivotNav.style.setProperty("--pivot-shift", `${nextHeaderShift}px`);
        } else {
          pivotNav.style.removeProperty("--pivot-shift");
          syncMobilePivotScroll(clamped, { smooth: !reduceMotion.matches });
        }
        track.style.transform = `translate3d(${nextTrackShift}px, 0, 0)`;

        if (reduceMotion.matches) {
          track.classList.remove("is-panning");
          return;
        }

        const stepDist = Math.max(1, Math.abs(nextTrackShift - prevTrackShift));
        const baseStride = panes[1] ? Math.max(1, panes[1].offsetLeft - panes[0].offsetLeft) : stepDist;
        const duration = Math.min(580, Math.round(430 + Math.min(2, stepDist / baseStride - 1) * 65));

        if (desktopStage.matches) {
          items.forEach((it) => {
            const anim = it.btn.animate(
              [
                { transform: `translate3d(${prevHeaderShift}px, 0, 0)` },
                { transform: `translate3d(${nextHeaderShift}px, 0, 0)` },
              ],
              { duration, easing: EASE_OUT },
            );
            activeHeaderAnims.push(anim);
          });
        }

        const anim = track.animate(
          [
            { transform: `translate3d(${prevTrackShift}px, 0, 0)` },
            { transform: `translate3d(${nextTrackShift}px, 0, 0)` },
          ],
          { duration, easing: EASE_OUT },
        );
        trackAnim = anim;
        const finishPan = () => {
          if (trackAnim !== anim) return;
          trackAnim = null;
          track.classList.remove("is-panning");
        };
        anim.onfinish = finishPan;
        anim.oncancel = finishPan;
      };

      items.forEach((it, idx) => {
        it.btn.addEventListener("click", () => {
          if (idx === activeIdx) {
            if (activeIdx !== 0) switchTo(0);
            return;
          }
          switchTo(idx);
        });
      });

      // Clicking the peeking previous pane in the left margin slides back one pane.
      const onViewportClick = (event) => {
        if (activeIdx <= 0 || !viewportEl) return;
        const padLeft = parseFloat(getComputedStyle(viewportEl).paddingLeft) || 0;
        const rect = viewportEl.getBoundingClientRect();
        if (padLeft > 0 && event.clientX - rect.left < padLeft - 8) {
          event.preventDefault();
          switchTo(activeIdx - 1);
        }
      };
      viewportEl?.addEventListener("click", onViewportClick);

      // 1:1 horizontal touch swipe across gallery Pivot panes on mobile (<1024px).
      let swipeDrag = null;
      let suppressSwipeClickUntil = 0;
      const onSwipeClickCapture = (event) => {
        if (performance.now() < suppressSwipeClickUntil) {
          event.preventDefault();
          event.stopPropagation();
        }
      };
      const swipeHost = host.closest(".fm-stage") || viewportEl;
      const onSwipeDown = (event) => {
        if (desktopStage.matches || event.pointerType === "mouse" || !event.isPrimary) return;
        if (document.querySelector(".fm-app-form:not([hidden]), #resume-view:not([hidden])")) return;
        if (event.target.closest("input, select, textarea, .fm-stage__top, .fm-stage__skyline, .fm-pivot, .fm-spokes, .fm-app-form, dialog")) return;
        swipeDrag = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          t: performance.now(),
          baseShift: computeTrackShift(activeIdx),
          locked: false,
          aborted: false,
          dx: 0,
        };
      };
      const onSwipeMove = (event) => {
        if (!swipeDrag || event.pointerId !== swipeDrag.id || swipeDrag.aborted) return;
        const dx = event.clientX - swipeDrag.x;
        const dy = event.clientY - swipeDrag.y;
        if (!swipeDrag.locked) {
          if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { swipeDrag.aborted = true; return; }
          if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            swipeDrag.locked = true;
            if (trackAnim) { try { trackAnim.cancel(); } catch { /* ignore */ } trackAnim = null; }
            track.classList.add("is-panning");
          } else {
            return;
          }
        }
        swipeDrag.dx = dx;
        const atEdge = (activeIdx === 0 && dx > 0) || (activeIdx === n - 1 && dx < 0);
        const damped = atEdge ? dx * 0.28 : dx;
        track.style.transform = `translate3d(${swipeDrag.baseShift + damped}px, 0, 0)`;
      };
      const onSwipeEnd = (event) => {
        if (!swipeDrag || (event && event.pointerId !== swipeDrag.id)) return;
        const d = swipeDrag;
        swipeDrag = null;
        if (!d.locked) return;
        suppressSwipeClickUntil = performance.now() + 260;
        const dt = Math.max(1, performance.now() - d.t);
        const vx = d.dx / dt;
        const vpWidth = viewportEl?.clientWidth || window.innerWidth;
        const threshold = Math.min(64, vpWidth * 0.18);
        if ((d.dx < -threshold || vx < -0.3) && activeIdx < n - 1) {
          switchTo(activeIdx + 1);
        } else if ((d.dx > threshold || vx > 0.3) && activeIdx > 0) {
          switchTo(activeIdx - 1);
        } else {
          const fromX = readLiveTranslateX(track, d.baseShift);
          track.style.transform = `translate3d(${d.baseShift}px, 0, 0)`;
          if (reduceMotion.matches) {
            track.classList.remove("is-panning");
          } else {
            const anim = track.animate(
              [
                { transform: `translate3d(${fromX}px, 0, 0)` },
                { transform: `translate3d(${d.baseShift}px, 0, 0)` },
              ],
              { duration: 260, easing: EASE_OUT },
            );
            trackAnim = anim;
            const done = () => {
              if (trackAnim !== anim) return;
              trackAnim = null;
              track.classList.remove("is-panning");
            };
            anim.onfinish = done;
            anim.oncancel = done;
          }
        }
      };
      swipeHost?.addEventListener("click", onSwipeClickCapture, true);
      swipeHost?.addEventListener("pointerdown", onSwipeDown, { passive: true });
      swipeHost?.addEventListener("pointermove", onSwipeMove, { passive: true });
      swipeHost?.addEventListener("pointerup", onSwipeEnd, { passive: true });
      swipeHost?.addEventListener("pointercancel", onSwipeEnd, { passive: true });

      syncRestingPositions();
      document.fonts?.ready?.then(syncRestingPositions);
      let resizeRaf = 0;
      const onResize = () => {
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          syncRestingPositions();
        });
      };
      window.addEventListener("resize", onResize, { passive: true });

      resetFilterFn = () => {
        if (activeIdx !== 0) switchTo(0);
      };
      pivotAbort = () => {
        if (resizeRaf) { cancelAnimationFrame(resizeRaf); resizeRaf = 0; }
        activeHeaderAnims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } });
        activeHeaderAnims = [];
        if (trackAnim) { try { trackAnim.cancel(); } catch { /* ignore */ } trackAnim = null; }
        swipeHost?.removeEventListener("click", onSwipeClickCapture, true);
        viewportEl?.removeEventListener("click", onViewportClick);
        swipeHost?.removeEventListener("pointerdown", onSwipeDown);
        swipeHost?.removeEventListener("pointermove", onSwipeMove);
        swipeHost?.removeEventListener("pointerup", onSwipeEnd);
        swipeHost?.removeEventListener("pointercancel", onSwipeEnd);
        window.removeEventListener("resize", onResize);
        host.classList.remove("folio-track-host");
      };
    } else {
      projects.forEach((project, index) => host.append(buildPiece(project, index)));
      viewportEl?.classList.add("is-hydrated");
      window.FmReveal?.attachAll?.(".folio-art", host);
    }
  };
  window.FmShowcase = {
    mount,
    unmount,
    isFiltered: () => activeFilterState !== "all",
    resetFilter: () => resetFilterFn?.(),
  };
  mount();
})();
