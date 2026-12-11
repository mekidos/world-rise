// Round display: header, timer and live ranking while playing; result screen, countdown and "LET'S GO" between rounds.
import { placeholderAvatar } from './fx.js';

const CSS = `
  /* ---- header at the top edge ---- */
  .rd-head { position:absolute; left:0; right:0; top:1.1%; text-align:center; font:900 4.7vw "Segoe UI",sans-serif; letter-spacing:.01em; white-space:nowrap;
    color:#7dff6b; text-shadow:0 0.35vw 0.7vw #000, 0 0 1.4vw #000, 0 0 0.5vw #000; }
  .rd-head i { font-style:normal; display:inline-block; white-space:pre; }
  .rd-head .hl { color:#ffd84a; }
  .rd-head i.ar { color:#ff1f2f !important; -webkit-text-fill-color:#ff1f2f !important; text-shadow:0 0 1.6vw #ff0018, 0 0 3vw #ff0018 !important; animation:hdArrow .7s ease-in-out infinite alternate !important; }
  @keyframes hdArrow { from { opacity:1; transform:translateY(-0.5vw) scale(1.1); } to { opacity:.15; transform:translateY(0.6vw) scale(.9); } }
  /* glow: the shadow of the text stays still; the pulsing green light is a copy of the letters above it (transparent letters, only their
     shadow) that fades in and out. Fading (opacity) is done by the graphics card; the old animated text-shadow made the browser
     recalculate every letter in every frame (measured: about 300 ms of work per second). */
  .rd-head.fx-glow { text-shadow:0 0.35vw 0.7vw #000, 0 0 1.2vw #000, 0 0 1.5vw #38ff5e88; }
  .rd-head .hglow { display:none; position:absolute; left:0; right:0; top:0; pointer-events:none; color:transparent; -webkit-text-fill-color:transparent; text-shadow:0 0 3.2vw #6dff7c, 0 0 6vw #38ff5e; opacity:0; will-change:opacity; }
  .rd-head .hglow i, .rd-head .hglow i.ar { animation:none !important; text-shadow:inherit !important; color:transparent !important; -webkit-text-fill-color:transparent !important; }
  .rd-head .hglow i.ar { visibility:hidden; }
  .rd-head.fx-glow .hglow { display:block; animation:hd-glow-o 1.8s ease-in-out infinite; }
  @keyframes hd-glow-o { 0%,100% { opacity:0; } 50% { opacity:1; } }
  .rd-head.fx-rainbow i { animation:hd-rainbow 3s linear infinite; animation-delay:calc(var(--i) * -0.09s); }
  @keyframes hd-rainbow { 0% { color:#ff5a5a; } 17% { color:#ffb84a; } 33% { color:#fff04a; } 50% { color:#5aff7a; } 67% { color:#4ad2ff; } 83% { color:#c77dff; } 100% { color:#ff5a5a; } }
  /* shine: each letter grows a little (transform) and a white copy of it flashes up (opacity): both done by the graphics card */
  .rd-head.fx-shine > i { position:relative; animation:hd-shine 2.6s linear infinite; animation-delay:calc(var(--i) * 0.045s); }
  .rd-head.fx-shine > i::after { content:attr(data-c); position:absolute; left:0; top:0; color:#fff; -webkit-text-fill-color:#fff; text-shadow:0 0 1.2vw #fff, 0 0 2vw #fff; opacity:0; animation:hd-shine-o 2.6s linear infinite; animation-delay:inherit; pointer-events:none; }
  .rd-head.fx-shine > i.ar::after { content:none; }
  @keyframes hd-shine { 0%,14%,100% { transform:none; } 6% { transform:scale(1.12); } }
  @keyframes hd-shine-o { 0%,14%,100% { opacity:0; } 6% { opacity:.85; } }
  .rd-head.fx-wave i { animation:hd-wave 1.5s ease-in-out infinite; animation-delay:calc(var(--i) * 0.05s); }
  @keyframes hd-wave { 0%,60%,100% { transform:translateY(0); } 30% { transform:translateY(-1.5vw); } }
  .rd-head.fx-neon { color:#ff7ae0; text-shadow:0 0 1vw #000, 0 0 1.6vw #ff3fd0, 0 0 4vw #ff3fd0, 0 0 7vw #b300ff; animation:hd-neon 3.2s linear infinite; will-change:opacity; }      /* (the flicker is only the brightness: done by the graphics card) */
  .rd-head.fx-neon .hl { color:#7af0ff; }
  @keyframes hd-neon { 0%,18%,22%,62%,66%,100% { opacity:1; } 20%,64% { opacity:.45; } }

  /* ---- timer (also counts down to the next round) ---- */
  .rd-timer { position:absolute; left:50%; top:15.8%; transform:translateX(-50%); padding:0.2vw 3.2vw 0.6vw; border-radius:2.2vw; background:#0b1026e6; border:0.35vw solid #ffffff2e; text-align:center; z-index:3; }
  .rd-timer small { display:none; font:800 1.7vw "Segoe UI",sans-serif; letter-spacing:.22em; color:#ffd84a; margin:0.5vw 0 -0.5vw; white-space:nowrap; }
  .rd-timer.next { top:6.6%; border-color:#ffd84a88; } .rd-timer.next small { display:block; }
  .rd-timer span { display:block; font:800 5.8vw "Segoe UI",sans-serif; color:#fff; font-variant-numeric:tabular-nums; line-height:1.15; }
  .rd-timer.last span { color:#ff5a5a; animation:rd-beat 1s infinite; }
  @keyframes rd-beat { 0% { transform:scale(1.18); } 30% { transform:scale(1); } 100% { transform:scale(1); } }
  .rd-hurry { position:absolute; right:63%; top:16.5%; font:900 4.6vw "Segoe UI",sans-serif; color:#ff4d4d; white-space:nowrap; letter-spacing:.03em; display:none;
    -webkit-text-stroke:0.25vw #2a0000; paint-order:stroke fill; text-shadow:0 0 2vw #ff0000, 0 0.4vw 0.8vw #000; animation:rd-hurry .5s ease-in-out infinite alternate; }
  .rd-hurry.on { display:block; }
  @keyframes rd-hurry { from { transform:rotate(-5deg) scale(.94); } to { transform:rotate(-2deg) scale(1.1); color:#ffd84a; } }

  /* ---- huge texts in the middle: countdown, LET'S GO, GAME OVER ---- */
  .bg-num { position:absolute; left:0; right:0; top:50%; text-align:center; font:900 62vw/1 "Segoe UI",sans-serif; color:#ff3b3b; z-index:6;
    -webkit-text-stroke:1.2vw #3a0000; paint-order:stroke fill; text-shadow:0 0 8vw #ff0000, 0 2vw 3vw #000; animation:bg-num 1s cubic-bezier(.2,1.4,.4,1) forwards; }
  @keyframes bg-num { 0% { transform:translateY(-50%) scale(3.2); opacity:0; } 14% { transform:translateY(-50%) scale(1); opacity:1; } 84% { transform:translateY(-50%) scale(.92); opacity:1; }
    100% { transform:translateY(-50%) scale(.3) rotate(12deg); opacity:0; } }
  .bg-word { position:absolute; left:0; right:0; top:50%; text-align:center; font:900 19vw/1 "Segoe UI",sans-serif; white-space:nowrap; z-index:6; letter-spacing:.01em; transform:translateY(-50%); }
  .bg-word i { font-style:normal; display:inline-block; white-space:pre; -webkit-text-stroke:0.9vw #14002a; paint-order:stroke fill;
    text-shadow:0 1vw 0 #14002a; animation:bg-in .9s cubic-bezier(.2,1.5,.4,1) both; animation-delay:calc(var(--i) * 0.05s); }
  /* the letters stand on a curve (--cy, --cr): a smile */
  @keyframes bg-in { 0% { transform:translateY(60vw) rotate(40deg) scale(.2); opacity:0; } 45% { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; }
    70% { transform:translateY(calc(var(--cy) - 3vw)) rotate(var(--cr)) scale(1.12); } 100% { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; } }
  .bg-word .glint { position:absolute; font:400 9vw/1 "Segoe UI Symbol","Segoe UI",sans-serif; color:#fff; -webkit-text-stroke:0; text-shadow:0 0 1.2vw #fff, 0 0 3vw #9fe8ff;
    animation:bg-glint 0.7s ease-in-out both; pointer-events:none; }
  @keyframes bg-glint { 0%,100% { transform:translate(-50%,-50%) scale(0) rotate(0deg); opacity:0; } 50% { transform:translate(-50%,-50%) scale(1) rotate(90deg); opacity:1; } }
  /* GAME OVER: drops in and rattles like in an earthquake */
  .bg-word.over { font-size:15.5vw; }
  .bg-word.over i { color:#ff3b3b !important; -webkit-text-stroke:0.9vw #2a0000; text-shadow:0 1vw 0 #2a0000; animation:bg-over 1s linear both; animation-delay:calc(var(--i) * 0.03s); }
  @keyframes bg-over { 0% { transform:translateY(-70vw) scale(1.6); opacity:0; } 18% { transform:translateY(0) scale(1); opacity:1; }
    24% { transform:translate(-1.6vw,1.2vw) rotate(-7deg); } 33% { transform:translate(1.5vw,-1vw) rotate(6deg); } 42% { transform:translate(-1.3vw,-0.8vw) rotate(-5deg); }
    51% { transform:translate(1.2vw,1vw) rotate(5deg); } 60% { transform:translate(-0.9vw,0.6vw) rotate(-3deg); } 70% { transform:translate(0.8vw,-0.5vw) rotate(3deg); }
    80% { transform:translate(-0.5vw,0.3vw) rotate(-2deg); } 90% { transform:translate(0.3vw,-0.2vw) rotate(1deg); } 100% { transform:none; opacity:1; } }
  /* ---- ways for LET'S GO to leave ---- */
  .bg-word.x-fly i { animation:x-fly 0.8s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-fly { from { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; } to { transform:translate(var(--x), var(--y)) rotate(var(--r)) scale(2.2); opacity:0; } }
  .bg-word.x-zoom i { animation:x-zoom 0.7s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-zoom { from { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; } to { transform:translateY(var(--cy)) rotate(var(--cr)) scale(7); opacity:0; } }
  .bg-word.x-drop i { animation:x-drop 0.9s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-drop { 0% { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; } 25% { transform:translateY(calc(var(--cy) - 5vw)) rotate(var(--cr)); opacity:1; } 100% { transform:translateY(130vw) rotate(var(--r)); opacity:1; } }
  .bg-word.x-spin i { animation:x-spin 0.8s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-spin { from { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; } to { transform:translateX(calc(var(--u) * -34vw)) rotate(720deg) scale(0); opacity:0; } }
  .bg-word.x-rocket i { animation:x-rocket 0.8s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-rocket { 0% { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; } 30% { transform:translateY(calc(var(--cy) + 3vw)) rotate(var(--cr)) scale(1.1,.75); opacity:1; } 100% { transform:translateY(-140vw) scale(.8,1.5); opacity:1; } }
  .bg-word.x-slide i { animation:x-slide 0.75s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-slide { 0% { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; } 25% { transform:translateX(-6vw) translateY(var(--cy)) skewX(12deg); opacity:1; } 100% { transform:translateX(130vw) translateY(var(--cy)) skewX(-28deg); opacity:1; } }
  .bg-word.x-flip i { animation:x-flip 0.6s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-flip { 0% { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; } 100% { transform:translateY(var(--cy)) rotate(var(--cr)) rotateX(90deg) rotateY(70deg) scale(1.3); opacity:0; } }
  .bg-word.x-pop i { animation:x-pop 0.34s ease-in both; animation-delay:calc(var(--i) * 0.075s); }
  @keyframes x-pop { 0% { transform:translateY(var(--cy)) rotate(var(--cr)); opacity:1; filter:brightness(1); } 70% { transform:translateY(var(--cy)) rotate(var(--cr)) scale(1.5); opacity:1; filter:brightness(1.7); }
    82% { transform:translateY(var(--cy)) rotate(var(--cr)) scale(1.75); opacity:1; filter:brightness(4); } 86%,100% { transform:translateY(var(--cy)) rotate(var(--cr)) scale(1.9); opacity:0; } }
  .bg-word.x-burst i { animation:x-burst 0.45s ease-out both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-burst { from { transform:none; opacity:1; } 60% { transform:scale(1.6); opacity:1; } to { transform:scale(2.7); opacity:0; } }
  .bg-word.x-crumble i { animation:x-crumble 1s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-crumble { 0% { transform:none; opacity:1; } 15% { transform:rotate(calc(var(--u) * 8deg)); opacity:1; } 100% { transform:translate(calc(var(--u) * 12vw), 120vw) rotate(var(--r)); opacity:1; } }
  .bg-word.x-melt i { transform-origin:50% 0; }
  .bg-word.x-melt i { animation:x-melt 1s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-melt { 0% { transform:none; opacity:1; filter:none; } 100% { transform:translateY(14vw) scale(.55,3.4); opacity:0; filter:brightness(.6); } }
  .bg-word.x-shatter i { animation:x-shatter 0.55s ease-out both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-shatter { from { transform:none; opacity:1; } to { transform:translate(var(--x), var(--y)) rotate(var(--r)) scale(.3); opacity:0; } }
  .bg-word.x-sink i { animation:x-sink 1.05s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-sink { 0% { transform:none; opacity:1; } 100% { transform:translateY(42vw) rotate(calc(var(--u) * -12deg)); opacity:0; filter:brightness(.4); } }
  .bg-word.x-hole i { animation:x-hole 0.9s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-hole { from { transform:none; opacity:1; } to { transform:translateX(calc(var(--u) * -34vw)) rotate(-540deg) scale(0); opacity:0; } }
  .bg-word.x-tv i { animation:x-tv 0.55s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-tv { 0% { transform:none; opacity:1; filter:none; } 45% { transform:scale(1.35,.05); opacity:1; filter:brightness(3); } 100% { transform:scale(0,.05); opacity:0; filter:brightness(4); } }
  .bg-word.x-burn i { animation:x-burn 1s ease-in both; animation-delay:calc(var(--i) * 0.035s); }
  @keyframes x-burn { 0% { transform:none; opacity:1; filter:none; } 40% { transform:scale(1.05); filter:brightness(1.8) sepia(1) saturate(6) hue-rotate(-20deg); opacity:1; } 100% { transform:translateY(-26vw) scale(.5,1.2); filter:brightness(.2); opacity:0; } }
  .bg-flash { position:absolute; inset:0; background:radial-gradient(circle,#ffffffcc,#ffd84a55 40%,#0000 70%); z-index:5; animation:bg-flash .7s ease-out forwards; }
  @keyframes bg-flash { from { opacity:1; transform:scale(.4); } to { opacity:0; transform:scale(2.4); } }

  /* ---- short messages in the middle of the picture ---- */
  .bn { position:absolute; left:50%; top:68%; padding:1.1vw 3.4vw 1.4vw; border-radius:2.4vw; white-space:nowrap; font:900 4.4vw "Segoe UI",sans-serif; z-index:4; display:flex; align-items:center; gap:1.6vw;
    color:#1c1400; background:linear-gradient(90deg,#ffb300,#fff3a8 50%,#ffc21a); border:0.45vw solid #fff; box-shadow:0 0 4vw #ffb300, 0 0.8vw 1.6vw #000a;
    animation:bn-in var(--ms,2.6s) cubic-bezier(.2,1.5,.4,1) both; }
  .bn small { display:block; font:800 2.1vw "Segoe UI",sans-serif; letter-spacing:.2em; opacity:.75; text-align:left; }
  .bn .ic { width:7.5vw; height:5.6vw; border-radius:0.7vw; background:center/cover no-repeat; flex:none; box-shadow:0 0 0 0.25vw #0004; display:flex; align-items:center; justify-content:center; font-size:4.4vw; }
  .bn .ic { position:relative; }
  .bn .rz { position:absolute; left:50%; top:50%; font-style:normal; font-size:5.4vw; line-height:1; pointer-events:none; opacity:0; animation:rzUp 1.7s ease-out forwards; animation-delay:calc(0.35s + var(--i) * 0.2s); }
  @keyframes rzUp { 0% { transform:translate(-50%,-50%) scale(.4); opacity:0; } 15% { opacity:1; } 100% { transform:translate(calc(-50% + var(--dx)), calc(-50% - 13vw)) rotate(var(--rot)) scale(1.1); opacity:0; } }
  .bn .ic.round { width:7vw; height:7vw; border-radius:50%; border:0.4vw solid #fff; }
  .bn.combo { background:linear-gradient(90deg,#00c2ff,#b4f5ff 50%,#28e0c8); box-shadow:0 0 4vw #00c2ff, 0 0.8vw 1.6vw #000a; top:64%; padding:1.4vw 4vw 1.6vw 2.4vw; gap:2.2vw; }
  .bn.combo .cbp { display:flex; flex:none; } .bn.combo .cbp i { width:10vw; height:10vw; border-radius:50%; border:0.5vw solid #fff; background:#223 center/cover no-repeat; margin-left:-3vw; box-shadow:0 0 1.6vw #0008; }
  .bn.combo .cbp i:first-child { margin-left:0; }
  .bn.combo .cbt { text-align:center; } .bn.combo .cbt b { display:block; font:900 5.2vw/1 "Segoe UI",sans-serif; color:#fff; -webkit-text-stroke:0.3vw #003b4d; paint-order:stroke fill; letter-spacing:.03em;
    text-shadow:0 0 2.5vw #00e5ff, 0 0.5vw 0 #003b4d; animation:cb-pump .36s ease-in-out infinite alternate; transform-origin:50% 60%; }
  .bn.combo .cbt span { display:block; margin-top:0.4vw; font:800 3.6vw "Segoe UI",sans-serif; color:#04323f; }
  @keyframes cb-pump { from { transform:scale(1) rotate(-2deg); } to { transform:scale(1.2) rotate(2deg); } }
  .bn .cpic { position:absolute; left:50%; bottom:calc(100% + 1.4vw); transform:translateX(-50%); width:50vw; aspect-ratio:16/9; object-fit:cover; border-radius:1.4vw; border:0.4vw solid #fff; box-shadow:0 0 3vw #b04dff, 0 0.8vw 1.6vw #000a; }
  .bn.event { background:linear-gradient(90deg,#7a2cff,#e3c8ff 50%,#ff5ad0); box-shadow:0 0 4vw #b04dff, 0 0.8vw 1.6vw #000a; }
  .bn.thanks { background:linear-gradient(90deg,#ff5a8a,#ffe0ea 50%,#ff9d5a); box-shadow:0 0 4vw #ff5a8a, 0 0.8vw 1.6vw #000a; top:72%; }
  .bn .gi { position:relative; width:9vw; height:9vw; flex:none; border-radius:50%; display:flex; align-items:center; justify-content:center; background:radial-gradient(circle at 40% 35%,#4a3d73,#1a1230 75%); border:0.45vw solid var(--gc,#ffd84a); box-shadow:0 0 2vw var(--gc,#ffd84a), inset 0 0 1.6vw #000a; }
  .bn .gi u { text-decoration:none; font-size:5.6vw; line-height:1; animation:giPop .9s ease-in-out infinite alternate; }
  @keyframes giPop { from { transform:scale(.92) rotate(-6deg); } to { transform:scale(1.12) rotate(6deg); } }
  .bn .gi .sp { position:absolute; left:50%; top:50%; width:2.6vw; height:2.6vw; margin:-1.3vw 0 0 -1.3vw; line-height:2.6vw; text-align:center; font-style:normal; font-size:2.6vw; color:#fff; text-shadow:0 0 1vw var(--gc,#ffd84a); transform:rotate(var(--a)) translateY(-6vw) rotate(calc(var(--a) * -1)); animation:spTw 1.1s ease-in-out infinite; animation-delay:var(--d); }
  @keyframes spTw { 0%,100% { opacity:.15; } 50% { opacity:1; } }
  .bn .gl1 { font-size:4.2vw; } .bn .gl2 { font-size:3.3vw; opacity:.85; } .bn .gl3 { font-size:2.8vw; letter-spacing:.06em; color:#7a1240; }
  .bn.thanks .ic.round { width:9vw; height:9vw; }
  /* the pulsing golden light of the thank-you banner: a light layer behind it that fades in and out (opacity, done by the graphics
     card) instead of an animated box-shadow (which had to be painted again in every frame) */
  .bn.thanks { border-color:#ffd84a; box-shadow:0 0 2vw #ffb300, 0 0 4vw #ff5a8a, 0 0.8vw 1.6vw #000a; animation:bn-in var(--ms,2.6s) cubic-bezier(.2,1.5,.4,1) both; }
  .bn.thanks::before { content:""; position:absolute; inset:-0.45vw; border-radius:inherit; border:0.45vw solid #fff6c2; box-shadow:0 0 6vw 1vw #ffd84a, 0 0 5vw #ff5a8a; opacity:0; pointer-events:none; animation:bnGlow .4s ease-in-out infinite alternate; will-change:opacity; }
  @keyframes bnGlow { from { opacity:0; } to { opacity:1; } }
  .bn.gt1 { --gc:#d9a066; } .bn.gt2 { --gc:#cfd8e3; } .bn.gt3 { --gc:#ffd84a; } .bn.gt4 { --gc:#b66bff; box-shadow:0 0 7vw #b66bff, 0 0.8vw 1.6vw #000a; } .bn.gt5 { --gc:#ff4a8a; box-shadow:0 0 9vw #ff4a8a, 0 0 4vw #44aaff, 0 0.8vw 1.6vw #000a; }
  .bn.gt4, .bn.gt5 { border-color:#ffe98a; }
  .bn.double { top:66%; font-size:5.2vw; color:#fff; background:linear-gradient(90deg,#c8001e,#ff5a1a 50%,#c8001e); border-color:#ffd84a; text-shadow:0 0.3vw 0 #5a0000;
    box-shadow:0 0 4vw #ff2a00, 0 0.8vw 1.6vw #000a; flex-direction:column; gap:0; padding:1.4vw 4vw 1.8vw; animation:bn-in var(--ms,4.5s) cubic-bezier(.2,1.5,.4,1) both; }
  .bn.double::before { content:""; position:absolute; inset:-0.45vw; border-radius:inherit; box-shadow:0 0 10vw #ffb300; background:#ffffff22; opacity:0; pointer-events:none; animation:bnGlow .5s ease-in-out infinite alternate; will-change:opacity; }      /* (same idea: the pulse is a light layer that fades) */
  .bn.double b { font-size:7.4vw; color:#ffe14a; line-height:1.05; }
  @keyframes bn-in { 0% { transform:translate(-50%,-50%) scale(.2) rotate(-6deg); opacity:0; } 10% { transform:translate(-50%,-50%) scale(1.08); opacity:1; } 15%,88% { transform:translate(-50%,-50%) scale(1); opacity:1; }
    100% { transform:translate(-50%,-180%) scale(.8); opacity:0; } }
  #hud.special .rk, #hud.special .duel, #hud.special .bn, #hud.special .monbar, #hud.special .x2, #hud.special .hurry { opacity:0 !important; transition:opacity .7s ease !important; pointer-events:none; }
  .bn.tilt { animation:bn-in-t var(--ms,2.6s) cubic-bezier(.2,1.5,.4,1) both; }
  @keyframes bn-in-t { 0% { transform:translate(-50%,-50%) perspective(var(--bp,70vw)) rotateX(var(--bx,0deg)) rotateY(var(--by,0deg)) rotateZ(var(--bz,0deg)) scale(.2) rotate(-6deg); opacity:0; } 10% { transform:translate(-50%,-50%) perspective(var(--bp,70vw)) rotateX(var(--bx,0deg)) rotateY(var(--by,0deg)) rotateZ(var(--bz,0deg)) scale(1.08); opacity:1; } 15%,88% { transform:translate(-50%,-50%) perspective(var(--bp,70vw)) rotateX(var(--bx,0deg)) rotateY(var(--by,0deg)) rotateZ(var(--bz,0deg)) scale(1); opacity:1; }
    100% { transform:translate(-50%,-180%) perspective(var(--bp,70vw)) rotateX(var(--bx,0deg)) rotateY(var(--by,0deg)) rotateZ(var(--bz,0deg)) scale(.8); opacity:0; } }
  .monbar { pointer-events:auto; cursor:pointer; position:absolute; left:50%; bottom:6.5%; width:64vw; transform:translateX(-50%) translateY(4vw); display:block; opacity:0; visibility:hidden; transition:opacity .9s ease, transform .9s cubic-bezier(.2,.8,.3,1), visibility 0s .9s; z-index:3; padding:1vw 2.2vw 1.4vw; border-radius:2.2vw; background:#0b1026ea; border:0.35vw solid #ffffff2e; box-shadow:0 0.8vw 1.6vw #000a; }
  .monbar.on { opacity:1; visibility:visible; transform:translateX(-50%); transition:opacity .9s ease, transform .9s cubic-bezier(.2,.8,.3,1), visibility 0s; }
  .monbar .mb-top { display:flex; justify-content:space-between; align-items:baseline; font:900 3vw "Segoe UI",sans-serif; color:#fff; letter-spacing:.04em; }
  .monbar .mb-top b { color:#ffd84a; } .monbar .mb-top span { font-size:2.1vw; color:#ff6a6a; letter-spacing:.18em; }
  .monbar .mb-track { position:relative; height:4.4vw; margin-top:0.8vw; border-radius:2.2vw; background:#1a1f38; overflow:hidden; border:0.25vw solid #ffffff22; }
  .monbar .mb-fill { height:100%; width:0; border-radius:2.2vw; background:linear-gradient(90deg,#7b2cbf,#ff8a1a 60%,#ff2d3d); transition:width .35s cubic-bezier(.2,.9,.3,1); box-shadow:0 0 2vw #ff8a1a99; }
  .monbar .mb-track em { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font:900 2.8vw "Segoe UI",sans-serif; font-style:normal; color:#fff; text-shadow:0 0.2vw 0.5vw #000; }
  .monbar.hot .mb-fill { animation:mbHot .5s ease-in-out infinite alternate; }
  .monbar .mb-top b { font-size:2.8vw; letter-spacing:.02em; white-space:pre-wrap; }
  .monbar .mb-skulls { display:flex; justify-content:space-between; align-items:center; margin-top:0.8vw; gap:.3vw; } .monbar .mb-top .rose-icon { display:inline-block; font:inherit; color:inherit; letter-spacing:inherit; } .monbar.pulse .mb-top .rose-icon { animation:roseZoom .6s ease-out; } @keyframes roseZoom { 50% { transform:scale(1.45); } }
  .monbar .sk { position:relative; display:block; width:5.6vw; height:5.8vw; font-size:5vw; line-height:5.8vw; text-align:center; text-decoration:none; }
  .monbar .sk::before { content:"\\1F480"; filter:grayscale(1) brightness(.32); }
  .monbar .sk b { position:absolute; inset:0; clip-path:inset(0 calc(100% - var(--f, 0%)) 0 0); filter:drop-shadow(0 0 0.8vw #ff2d3d); }
  .monbar .sk b::before { content:"\\1F480"; }
  .monbar .mb-n { display:block; text-align:right; white-space:nowrap; font:900 2.8vw "Segoe UI",sans-serif; font-style:normal; color:#fff; margin-top:0.3vw; text-shadow:0 0.2vw 0.5vw #000; }
  .monbar.hot .sk b { animation:mbHot .5s ease-in-out infinite alternate; }
  .monbar.pulse { animation:mbPulse .6s ease-out; }
  .monbar .mb-hint, .monbar .mb-ann { display:none; }
  .monbar.ann .mb-top, .monbar.ann .mb-skulls, .monbar.ann .mb-n, .monbar.ann .mb-hint { display:none; }
  .monbar.ann .mb-ann { display:block; text-align:center; padding:3vw 3vw; font:900 5.4vw "Segoe UI",sans-serif; letter-spacing:.03em; color:#fff; text-shadow:0 0 1.6vw #ff2d3d, 0 0.3vw 0.6vw #000; background:#2a0508e6; border:0.5vw solid #ff2d3d; border-radius:3vw; animation:mbAnn .45s ease-in-out infinite alternate; }
  @keyframes mbAnn { from { box-shadow:0 0 2vw #ff2d3d, inset 0 0 2vw #ff2d3d99; } to { box-shadow:0 0 8vw #ff1a1a, 0 0 3vw #ff5a3a, inset 0 0 6vw #ff1a1acc; } }
  .monbar.hint .mb-top, .monbar.hint .mb-skulls, .monbar.hint .mb-n { display:none; }
  .monbar.hint .mb-hint { display:flex; flex-direction:column; align-items:center; gap:1vw; padding:1.2vw 3vw; background:#1a1f38dd; border:0.25vw solid #ffffff33; border-radius:3vw; }
  .monbar .mb-hint .pr { display:flex; align-items:center; justify-content:center; gap:2.4vw; font:900 6.4vw "Segoe UI",sans-serif; color:#fff; line-height:1; }
  .monbar .mb-hint .pr i { font-style:normal; color:#ffd84a; } .monbar .mb-hint .pr img { width:8vw; height:8vw; object-fit:contain; } .monbar .mb-hint .pr s { text-decoration:none; font-size:6.4vw; }
  #hud .rk.big.flip { transform-style:preserve-3d; transform:translate(var(--bx,0px),var(--by,0px)) scale(var(--bs,1.38)) translateX(32.6vw) perspective(90vw) rotateY(var(--flip,0deg)) translateX(-32.6vw); } #hud .rk.flip { filter:none; } #hud .rk.flip > .rk-title, #hud .rk.flip > .rk-rows { backface-visibility:hidden; -webkit-backface-visibility:hidden; }
  .rk-row .rav { display:none; order:1; flex:none; align-items:center; padding-left:0.8vw; } .rk-row > span.nm { order:0; } .rk-row > span.pl, .rk-row > span.pt { order:2; }
  #hud .rk.big .rk-row .rav { display:flex; } .rk-row .rav i { width:2.7vw; height:2.7vw; border-radius:50%; background:#223 center/cover no-repeat; border:0.22vw solid #ffd84a; margin-left:-0.8vw; flex:none; animation:rav-in .45s cubic-bezier(.2,.9,.3,1.3) both; animation-delay:var(--d,0s); }
  @keyframes rav-in { 0% { opacity:0; transform:scale(.2); } 100% { opacity:1; transform:scale(1); } }
  .rk-back { position:absolute; left:0; top:0; width:100%; backface-visibility:hidden; transform:rotateY(180deg); } .rk-back .rk-title { border-radius:1.3vw 1.3vw 0 0; } .rk-brows { background:#0b102680; border-radius:0 0 1.3vw 1.3vw; overflow:hidden; }
  .rk-brow { height:3.0vw; display:flex; align-items:center; gap:0.9vw; padding:0 1.1vw 0 0.5vw; background:#0b1026e0; border-bottom:0.15vw solid #ffffff14; font:700 2.1vw "Segoe UI",sans-serif; color:#fff; } .rk-brow.r1 { background:linear-gradient(90deg,#7a5500f0,#0b1026e0 80%); }
  .rk-brow .bn1 { width:2.7vw; text-align:center; color:#ffd84a; font-weight:900; flex:none; } .rk-brow .ba { width:2.4vw; height:2.4vw; border-radius:50%; background:#223 center/cover no-repeat; border:0.2vw solid #ffd84a; flex:none; } .rk-brow .bm { flex:1; min-width:0; text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .rk-brow .bp { color:#fff27a; font-weight:800; white-space:nowrap; font-variant-numeric:tabular-nums; }
  #hud .rk.big { width:65.2vw; transform:translate(var(--bx,0px),var(--by,0px)) scale(var(--bs,1.38)); transform-origin:0 0; transition:transform 1s cubic-bezier(.2,.8,.3,1), width 1s, opacity .3s; z-index:30; }
  @keyframes mbHot { from { filter:brightness(1); } to { filter:brightness(1.6); } }
  @keyframes mbPulse { 0% { transform:translateX(-50%) scale(1.07); border-color:#ff2040; background:#3a0a14f2; box-shadow:0 0 5vw 1.8vw #ff1030, 0 0 0 0.5vw #ff2040, inset 0 0 3vw #ff1030aa; } 55% { transform:translateX(-50%) scale(1.02); border-color:#ff2040; box-shadow:0 0 3vw 1vw #ff1030aa, 0 0 0 0.35vw #ff2040; } 100% { transform:translateX(-50%) scale(1); } }
  .rd-x2 { position:absolute; left:50%; top:22.6%; transform:translateX(-50%); padding:0.3vw 2vw 0.5vw; border-radius:1.6vw; font:900 2.6vw "Segoe UI",sans-serif; white-space:nowrap; display:none;
    color:#ffe14a; background:#c8001eee; border:0.3vw solid #ffd84a; animation:rd-x2 .6s ease-in-out infinite alternate; z-index:3; }
  .rd-x2.on { display:block; }
  @keyframes rd-x2 { from { transform:translateX(-50%) scale(1); } to { transform:translateX(-50%) scale(1.12); box-shadow:0 0 3vw #ff2a00; } }
  /* duel of the two leading countries */
  .duel { position:absolute; left:14%; right:14%; top:10.2%; height:5.2vw; border-radius:2.6vw; overflow:hidden; display:none; background:#070b1e; border:0.4vw solid #ffe9a8; box-shadow:0 0 2.4vw #ffb30088, 0 0.6vw 1.4vw #000c, inset 0 0 1.2vw #000a; font:900 2.5vw "Segoe UI",sans-serif; color:#fff; }
  .duel::after { content:""; position:absolute; inset:0 0 50% 0; background:linear-gradient(#ffffff55,#ffffff00); pointer-events:none; border-radius:2.6vw 2.6vw 0 0; }
  .duel.on { display:block; }
  .duel .gp { display:none; position:absolute; bottom:0.7vw; left:50%; transform:translateX(-50%); z-index:3; padding:0.1vw 1.4vw; border-radius:2vw; background:#0b1026dd; border:0.2vw solid #ffe9a8; font:800 2vw "Segoe UI",sans-serif; color:#ffe9a8; white-space:nowrap; text-shadow:0 0.15vw 0.3vw #000; box-shadow:0 0.3vw 0.8vw #000a; transition:left .6s cubic-bezier(.2,.9,.3,1); }
  .duel .a { position:absolute; left:0; top:0; bottom:0; width:50%; background:repeating-linear-gradient(115deg,#ffffff22 0 1.2vw,#ffffff00 1.2vw 2.4vw) 0 0/200% 100%, linear-gradient(90deg,#ff7a00,#ffc21a); animation:duel-run 1.4s linear infinite; transition:width .6s cubic-bezier(.2,.9,.3,1); box-shadow:0.8vw 0 1.6vw #ffb300aa; }
  .duel .b { position:absolute; inset:0; background:repeating-linear-gradient(115deg,#ffffff1c 0 1.2vw,#ffffff00 1.2vw 2.4vw) 0 0/200% 100%, linear-gradient(90deg,#1a6bff,#6a5cff); animation:duel-run 1.4s linear infinite reverse; }
  @keyframes duel-run { to { background-position:-2.4vw 0, 0 0; } }
  .duel .mid { position:absolute; top:-0.3vw; bottom:-0.3vw; width:0.8vw; margin-left:-0.4vw; left:50%; background:#fff; box-shadow:0 0 1.6vw #fff, 0 0 3.6vw #ffe9a8; transition:left .6s cubic-bezier(.2,.9,.3,1); }
  .duel .mid::before { content:"VS"; position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:5.6vw; height:5.6vw; line-height:5.6vw; text-align:center; border-radius:50%; font:900 2.5vw "Segoe UI",sans-serif; color:#3a1f00; background:radial-gradient(circle at 35% 30%,#fffbe0,#ffc21a 60%,#c77a00); border:0.35vw solid #fff; box-shadow:0 0 1.6vw #ffb300, 0 0.3vw 0.8vw #000a; letter-spacing:0; }
  .duel .t { position:absolute; top:0; bottom:0; display:flex; align-items:center; gap:1vw; white-space:nowrap; text-shadow:0 0.2vw 0.5vw #000, 0 0 0.8vw #0008; z-index:2; }
  #hud.monster > *:not(.wheel):not(.lay-edit):not([class^="wh-"]):not(.bn.thanks):not(.bg-word) { visibility:hidden !important; }
  #hud.doomed .rd-timer:not(.next), #hud.doomed .rd-hurry, #hud.doomed .rd-x2, #hud.doomed .monbar { display:none !important; }
  #hud.doomed .monbar.hint, #hud.doomed .monbar.ann { display:block !important; }      /* the hint and the announcement of a summoned monster stay visible (they were hidden by the line above) */
  #hud#hud.monster > .monbar.hint, #hud#hud.monster > .monbar.ann { visibility:visible !important; }
  .duel .t .crown { position:relative; top:-0.16em; display:flex; align-items:center; font-size:3.6vw; line-height:1; filter:drop-shadow(0 0.2vw 0.3vw #000); animation:rk-crown 1.6s ease-in-out infinite; }
  .duel .t.l { left:1.4vw; } .duel .t.r { right:1.4vw; }
  .duel .fans { display:flex; align-items:center; padding-left:0.8vw; } .duel .fans u { width:3.4vw; height:3.4vw; border-radius:50%; background:#223 center/cover no-repeat; border:0.2vw solid #fff; margin-left:-0.9vw; box-shadow:0 0.15vw 0.4vw #000a; } .duel .fans u:first-child { margin-left:0; }
  .duel .t.r .fans { padding-left:0; padding-right:0.8vw; flex-direction:row-reverse; } .duel .t.r .fans u { margin-left:0; margin-right:-0.9vw; } .duel .t.r .fans u:first-child { margin-right:0; }
  .duel .bonus { display:none; align-self:center; padding:0 1vw; border-radius:1vw; background:#ffe14a; color:#3a1f00; font:900 2.2vw "Segoe UI",sans-serif; box-shadow:0 0 1.6vw #ffb300; animation:duel-bonus .5s ease-in-out infinite alternate; }
  .duel .t.bn2 .bonus { display:inline-block; }
  @keyframes duel-bonus { from { transform:scale(1); } to { transform:scale(1.18); } }
  .duel.hot { animation:duel-hot .35s ease-in-out infinite alternate; border-color:#ff9a2a; }
  .duel.hot .mid::before { animation:vs-hot .35s ease-in-out infinite alternate; }
  @keyframes duel-hot { from { box-shadow:0 0 2vw #ff7a0088, 0 0.6vw 1.4vw #000c, inset 0 0 1.2vw #000a; filter:brightness(1); } to { box-shadow:0 0 4.5vw #ff4d00, 0 0.6vw 1.4vw #000c, inset 0 0 1.2vw #000a; filter:brightness(1.25); } }
  @keyframes vs-hot { from { box-shadow:0 0 1.6vw #ffb300, 0 0.3vw 0.8vw #000a; transform:translate(-50%,-50%) scale(1); } to { box-shadow:0 0 3.6vw #ff3a00, 0 0 6vw #ff7a00, 0 0.3vw 0.8vw #000a; transform:translate(-50%,-50%) scale(1.14); } }
  .duel.swap .mid::before { animation:vs-flash .9s ease-out 1; } .duel.swap .t { animation:t-swap .9s ease-out 1; }
  @keyframes vs-flash { 0% { transform:translate(-50%,-50%) scale(1); filter:brightness(1); } 25% { transform:translate(-50%,-50%) scale(1.6) rotate(12deg); filter:brightness(2.4); } 100% { transform:translate(-50%,-50%) scale(1); filter:brightness(1); } }
  @keyframes t-swap { 0% { transform:translateX(0) scale(1); } 30% { transform:translateX(var(--sw,3vw)) scale(1.12); } 100% { transform:translateX(0) scale(1); } }
  .duel .t em { font-style:normal; font-weight:900; letter-spacing:.08em; background:#0008; border-radius:0.7vw; padding:0 0.9vw; font-size:2.2vw; }
  .duel .t span { width:5.6vw; height:4vw; border-radius:0.6vw; background:center/cover no-repeat; box-shadow:0 0 0 0.12vw #fff8; display:inline-flex; align-items:center; justify-content:center; font-size:2vw; }
  /* how to play */
  .howto { position:absolute; left:8%; right:8%; top:63%; padding:2vw 3vw 2.4vw; border-radius:2.4vw; background:#0b1026ee; border:0.4vw solid #7dff6b; box-shadow:0 0 3vw #38ff5e66, 0 0.8vw 1.6vw #000a;
    font:700 3.2vw/1.45 "Segoe UI",sans-serif; color:#fff; text-align:left; z-index:4; animation:howto 5.15s ease both; }
  .howto h3 { margin:0 0 0.8vw; font:900 3.8vw "Segoe UI",sans-serif; color:#7dff6b; letter-spacing:.1em; text-align:center; }
  .howto b { color:#ffd84a; } .howto em { font-style:normal; display:inline-block; width:4.6vw; height:4.6vw; line-height:4.6vw; border-radius:50%; background:#ffd84a; color:#1c1400; font-weight:900; text-align:center; margin-right:1.4vw; }
  .howto small { display:block; margin-top:0.6vw; font:700 2.6vw "Segoe UI",sans-serif; color:#9fc0ff; text-align:center; } .howto small b { color:#7dff6b; letter-spacing:.06em; }
  @keyframes howto { 0% { transform:translateY(40vw); opacity:0; } 7%,93% { transform:none; opacity:1; } 100% { transform:translateY(40vw); opacity:0; } }
  /* "type now": comes when LET'S GO has left, pops up, zooms and pulses, gone after three seconds */
  .rs-title.stop { color:#ff3b3b; text-shadow:0 0 2.5vw #ff2a2a, 0 0.4vw 0.8vw #000; animation:rs-pop .5s cubic-bezier(.2,1.6,.4,1) both, rs-stop 0.9s 0.5s ease-in-out infinite; }
  @keyframes rs-stop { 0%,100% { opacity:1; } 50% { opacity:.55; } }
  /* podium of the three best COUNTRIES on the result screen: the flag is printed on the block (with a little 3D), the players who gave points stand on it */
  .pod { position:absolute; left:5%; right:41%; top:47.3%; display:flex; align-items:flex-end; justify-content:center; gap:2.4vw; animation:rs-pop .6s both; }
  .pod .p { flex:1; min-width:0; text-align:center; font:800 2.1vw "Segoe UI",sans-serif; color:#fff; position:relative; }
  .pod .prow { display:flex; align-items:flex-end; justify-content:center; }
  .pod .pw { position:relative; flex:none; margin-left:-1.5vw; }
  .pod .pw:first-child { margin-left:0; }
  .pod .pa { border-radius:50%; background:#223 center/cover no-repeat; border:0.35vw solid #ffd84a; box-shadow:0 0 1.4vw #ffb300aa; }
  .pod .pw.best .pa { border-color:#fff3a8; animation:pod-ring 0.75s ease-in-out infinite alternate; }
  .pod .pn { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:0.3vw; text-shadow:0 0.2vw 0.4vw #000; }
  .pod .pc { color:#7dffb0; font-size:1.8vw; text-shadow:0 0.2vw 0.4vw #000; white-space:nowrap; }
  .pod .pp { color:#fff27a; font-size:1.9vw; text-shadow:0 0.2vw 0.4vw #000; }
  .pod .pm { font-size:1.6vw; color:#cfe6ff; text-shadow:0 0.2vw 0.4vw #000; }
  .pod .st { position:relative; margin:1.2vw 0.6vw 0 0; border-radius:0.5vw; background:#334 center/cover no-repeat; box-shadow:0.9vw 0.8vw 0 #0007, inset 0 0 0 0.2vw #ffffff55; }
  .pod .st::before { content:''; position:absolute; left:0; right:0; top:-1.7vw; height:1.7vw; background:inherit; background-size:100% 500%; background-position:top; filter:brightness(1.3); transform-origin:bottom; transform:perspective(22vw) rotateX(55deg); border-radius:0.5vw 0.5vw 0 0; }
  .pod .st::after { content:''; position:absolute; top:0; bottom:0; right:-1.3vw; width:1.3vw; background:inherit; background-size:500% 100%; background-position:right; filter:brightness(0.5); transform-origin:left; transform:perspective(22vw) rotateY(-55deg); }
  .pod .st .rkn { position:absolute; left:0; right:0; bottom:0.4vw; font:900 3.4vw/1 "Segoe UI",sans-serif; color:#fff; -webkit-text-stroke:0.35vw #000b; paint-order:stroke fill; text-shadow:0 0.2vw 0.5vw #000; }
  .pod .p1 .st { height:8.4vw; } .pod .p2 .st { height:6.2vw; } .pod .p3 .st { height:4.6vw; }
  .rs.bye .pod { animation:rs-burst .6s ease-in both !important; }
  /* the icon of the leader moves in its own way */
  .rk-row .n, .icw { position:relative; display:inline-block; }
  .pod .picon { position:absolute; right:-1.6vw; top:-2vw; font-size:4.2vw; line-height:1; filter:drop-shadow(0 0.3vw 0.5vw #000a); }
  @keyframes pod-gold { from { background-position:130% 0; filter:brightness(1); } 50% { filter:brightness(1.45); } to { background-position:-130% 0; filter:brightness(1); } }
  @keyframes pod-ring { from { box-shadow:0 0 2vw #ffb300aa; } to { box-shadow:0 0 4.5vw #fff3a8, 0 0 1vw #fff; border-color:#fff7c2; } }
  .ic-goat { animation:ic-sway 1.4s ease-in-out infinite; }
  .ic-unicorn { animation:ic-glitter 1.2s linear infinite; }
  .ic-rocket { animation:ic-rocket .12s linear infinite; }
  .ic-fire { animation:ic-fire .35s ease-in-out infinite alternate; transform-origin:50% 90%; }
  .ic-dino { animation:ic-walk .7s steps(2) infinite; }
  .ic-alien { animation:ic-blink 2.6s linear infinite; }
  .ic-pizza { animation:ic-pizza 2.4s ease-in-out infinite; }
  .ic-diamond { animation:ic-glitter .9s linear infinite; }
  .ic-duck { animation:ic-nod .7s ease-in-out infinite alternate; transform-origin:50% 95%; }
  .ic-muscle { animation:ic-flex .9s ease-in-out infinite; transform-origin:30% 80%; }
  .ic-unicorn::after, .ic-diamond::after { content:"✨"; position:absolute; left:-0.4vw; top:-0.9vw; font-size:1.5vw; animation:ic-spark .8s ease-in-out infinite; }
  .ic-rocket::after { content:"🔥"; position:absolute; left:-0.5vw; bottom:-1vw; font-size:1.5vw; transform:rotate(225deg); animation:ic-flame .1s linear infinite alternate; }
  @keyframes ic-sway { 0%,100% { transform:translateX(-0.35vw) rotate(-8deg); } 50% { transform:translateX(0.35vw) rotate(8deg); } }
  @keyframes ic-glitter { 0%,100% { filter:brightness(1) hue-rotate(0deg); transform:scale(1); } 30% { filter:brightness(1.9) hue-rotate(40deg) drop-shadow(0 0 0.8vw #fff); transform:scale(1.15); } 60% { filter:brightness(1.2) hue-rotate(-30deg); } }
  @keyframes ic-rocket { 0% { transform:translate(0,0); } 25% { transform:translate(0.12vw,-0.18vw); } 50% { transform:translate(-0.1vw,-0.05vw); } 75% { transform:translate(0.08vw,-0.2vw); } 100% { transform:translate(0,0); } }
  @keyframes ic-flame { from { transform:rotate(225deg) scale(.8); opacity:.75; } to { transform:rotate(225deg) scale(1.25); opacity:1; } }
  @keyframes ic-fire { from { transform:scale(1,.92) skewX(-5deg); filter:brightness(.95); } to { transform:scale(1.08,1.18) skewX(5deg); filter:brightness(1.4); } }
  @keyframes ic-walk { 0% { transform:translate(-0.3vw,0) rotate(-6deg); } 100% { transform:translate(0.5vw,-0.25vw) rotate(6deg); } }
  @keyframes ic-blink { 0%,88%,100% { transform:scaleY(1); } 92%,95% { transform:scaleY(.15); } }
  @keyframes ic-pizza { 0%,100% { transform:rotate(-14deg); } 50% { transform:rotate(14deg) scale(1.08); } }
  @keyframes ic-nod { from { transform:rotate(-16deg); } to { transform:rotate(14deg); } }
  @keyframes ic-flex { 0%,100% { transform:scale(1); } 45% { transform:scale(1.4) rotate(-10deg); } 60% { transform:scale(1.3) rotate(-6deg); } }
  @keyframes ic-spark { 0%,100% { transform:scale(.2) rotate(0deg); opacity:0; } 50% { transform:scale(1.1) rotate(40deg); opacity:1; } }

  /* ---- result screen ---- */
  .rs { position:absolute; inset:0; font-family:"Segoe UI",sans-serif; color:#fff; text-align:center; }
  .rs-title { position:absolute; left:0; right:0; top:13.2%; font:900 7.2vw/1 "Segoe UI",sans-serif; letter-spacing:.06em; color:#fff;
    -webkit-text-stroke:0.8vw #0a1030; paint-order:stroke fill;
    text-shadow:0 0 2.5vw #4a8dff, 0 0.4vw 0.8vw #000; animation:rs-pop .6s cubic-bezier(.2,1.6,.4,1) both; }
  .rs-winner { position:absolute; left:5%; right:5%; top:19.8%; height:8.2vw; border-radius:2.4vw; display:flex; align-items:center; gap:2vw; padding:0 3vw;
    background:linear-gradient(90deg,#b77400,#ffd84a 45%,#fff3a8 60%,#ffc21a); color:#2a1c00; box-shadow:0 0 4vw #ffb300aa, 0 0.6vw 1.4vw #000a;
    animation:rs-pop .7s .25s cubic-bezier(.2,1.6,.4,1) both; }
  .rs-winner .cup { font-size:5.6vw; }
  .rs-winner .lbl { font:800 2.4vw "Segoe UI",sans-serif; letter-spacing:.12em; opacity:.75; text-align:left; line-height:1.1; }
  .rs-winner .wf { width:8vw; height:6vw; border-radius:0.7vw; background:center/cover no-repeat; box-shadow:0 0 0 0.25vw #2a1c0066; flex:none; display:flex; align-items:center; justify-content:center; font-size:4vw; }
  .rs-winner .wn { flex:1; text-align:left; font:900 5.2vw "Segoe UI",sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .rs-winner .wavs { display:flex; align-items:center; flex:none; padding-left:0.6vw; }
  .rs-winner .wav { position:relative; width:3.5vw; height:3.5vw; margin-left:-0.8vw; border:0.22vw solid #583b00; border-radius:50%; background:#5c4b22 center/cover no-repeat; box-shadow:0 0.2vw 0.45vw #0005; }
  .rs-winner .wav:first-child { width:4.2vw; height:4.2vw; margin-left:0; border-color:#fff1a8; z-index:2; }
  .rs-winner .wav:first-child::after { content:'👑'; position:absolute; top:-1.6vw; left:50%; transform:translateX(-50%); font:900 1.8vw/1 "Segoe UI Emoji","Segoe UI",sans-serif; filter:drop-shadow(0 0.1vw 0.15vw #0008); }
  .rs-winner .wp { margin-left:auto; font:900 4.6vw "Segoe UI",sans-serif; white-space:nowrap; text-align:right; flex:none; }
  .rs-sub { position:absolute; left:0; right:0; top:24.8%; font:800 2.6vw "Segoe UI",sans-serif; letter-spacing:.2em; color:#9fc0ff; text-shadow:0 0.2vw 0.5vw #000; animation:rs-pop .5s both; }
  .rs-plist { position:absolute; left:5%; right:5%; top:26.5%; margin:0; padding:0; list-style:none; } .rs-plist li { height:4.1vw; margin-bottom:0.35vw; display:flex; align-items:center; gap:1.5vw; padding:0 2.2vw 0 1.2vw; border-radius:1.4vw; background:#0b1026e0; border:0.25vw solid #ffffff1f; font:700 2.8vw "Segoe UI",sans-serif; animation:rs-in .45s both; } .rs-plist li:nth-child(1) { background:linear-gradient(90deg,#6b4a00e6,#0b1026e0 70%); border-color:#ffd84a99; } .rs-plist .pn { width:4vw; font:900 2.9vw "Segoe UI",sans-serif; color:#ffd84a; flex:none; } .rs-plist .pa { width:3.3vw; height:3.3vw; border-radius:50%; background:#223 center/cover no-repeat; border:0.25vw solid #ffd84a; flex:none; } .rs-plist .pm { flex:1; min-width:0; text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .rs-plist .pp { color:#fff27a; font-weight:800; white-space:nowrap; font-variant-numeric:tabular-nums; }
  .rs-list { position:absolute; left:5%; right:5%; top:26.5%; margin:0; padding:0; list-style:none; }
  .rs-row { height:4.9vw; margin-bottom:0.4vw; display:flex; align-items:center; gap:1.5vw; padding:0 2.2vw 0 1.2vw; border-radius:1.5vw;
    background:#0b1026e0; border:0.25vw solid #ffffff1f; font:700 3.1vw "Segoe UI",sans-serif; animation:rs-in .45s both; }
  .rs-row { position:relative; overflow:hidden; }
  .rs-row > * { position:relative; z-index:1; } .rs-row > .fb { position:absolute; z-index:0; left:50%; right:0; top:0; bottom:0; background:center/cover no-repeat; opacity:0.92; box-shadow:inset 0 0 1.5vw 0.5vw #000c, inset 1.8vw 0 1.6vw -0.6vw #0b1026; }
  .rs-row > .fb::after, .rk-row > .fb::after { content:''; position:absolute; inset:0; background:linear-gradient(90deg,#0000 15%,#000c 100%); }
  .rs-row .pt, .rs-row .more { text-shadow:0 0.15vw 0.4vw #000, 0 0 0.8vw #000c; }
  .rs-row.r1 { background:linear-gradient(90deg,#6b4a00e6,#0b1026e0 70%); border-color:#ffd84a99; }
  .rs-row.r2 { border-color:#d8e2f099; } .rs-row.r3 { border-color:#e0935a99; }
  .rs-row .rsn { width:4.4vw; font:900 3.3vw "Segoe UI",sans-serif; color:#ffd84a; flex:none; }
  .rs-row .fl { width:5.4vw; height:4vw; border-radius:0.5vw; background:#334 center/cover no-repeat; flex:none; box-shadow:0 0 0 0.15vw #ffffff40; display:flex; align-items:center; justify-content:center; font-size:2.6vw; }
  .rs-row .nm { flex:1; min-width:0; text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .rs-row .avs { display:flex; flex:none; padding-left:1vw; }
  .rs-row .av { width:3.9vw; height:3.9vw; border-radius:50%; background:#223 center/cover no-repeat; border:0.3vw solid #ffd84a; margin-left:-1vw; flex:none; }
  .rs-row .more { color:#9fc0ff; font-weight:600; font-size:2.3vw; margin-left:0.6vw; }
  .rs-row .pt { width:14vw; text-align:right; font-weight:800; color:#fff27a; white-space:nowrap; flex:none; }
  .rs-empty { margin-top:5vw; padding:3.2vw 3vw; border-radius:2.2vw; background:#96001eee; border:0.45vw solid #ff7a8f; color:#fff;
    font:800 3.9vw "Segoe UI",sans-serif; line-height:1.35; box-shadow:0 0 3vw #c8102e99, 0 0.6vw 1.4vw #000a; text-shadow:0 0.2vw 0.4vw #0008; }
  .rs-champ { position:absolute; left:0; right:0; top:79.2%; animation:rs-pop .7s 2.7s cubic-bezier(.2,1.6,.4,1) both; }
  .rs-champ small { display:block; font:800 2.5vw "Segoe UI",sans-serif; letter-spacing:.3em; color:#ffd84a; text-shadow:0 0.2vw 0.5vw #000; }
  .rs-champ b { display:block; font:900 7.4vw "Segoe UI",sans-serif; line-height:1.05; color:#fff3a8; white-space:nowrap;
    text-shadow:0 0 3vw #ff9d00, 0 0.5vw 1vw #000, 0 0 0.8vw #000; text-transform:uppercase; }
  .rs-champ em { display:block; font:700 3.5vw "Segoe UI",sans-serif; font-style:normal; color:#d6e4ff; margin-top:0.4vw; text-shadow:0 0.25vw 0.6vw #000, 0 0 0.6vw #000; }
  .rs-champ em span { color:#ffd84a; font-weight:800; }
  @keyframes rs-pop { from { transform:scale(.3); opacity:0; } to { transform:scale(1); opacity:1; } }
  @keyframes rs-in { from { transform:translateX(-12vw); opacity:0; } to { transform:none; opacity:1; } }
  .rs-conf { position:absolute; top:-3vw; width:1.6vw; height:2.6vw; border-radius:0.3vw; animation:rs-fall linear infinite; }
  @keyframes rs-fall { from { transform:translateY(-5vh) rotate(0); } to { transform:translateY(110vh) rotate(720deg); } }
  /* the result screen leaves: the rows shoot out to both sides, the rest bursts apart */
  .rs.bye .rs-row { animation:rs-out .65s cubic-bezier(.6,0,.9,.4) both !important; animation-delay:calc(var(--n) * 0.035s) !important; }
  .rs.bye .rs-title, .rs.bye .rs-winner, .rs.bye .rs-sub, .rs.bye .rs-champ, .rs.bye .rs-empty { animation:rs-burst .6s ease-in both !important; }
  .rs.bye .rs-conf { transition:opacity .4s; opacity:0; }
  @keyframes rs-out { to { transform:translateX(var(--dir)) rotate(var(--rot)) scale(.6); opacity:0; } }
  @keyframes rs-burst { 30% { transform:scale(1.12); opacity:1; filter:brightness(2); } 100% { transform:scale(.1) rotate(-14deg); opacity:0; filter:brightness(3) blur(0.6vw); } }

  /* ---- live ranking of the countries, top right ---- */
  .rk { z-index:10; position:absolute; right:1.4%; top:15.8%; width:36vw; font-family:"Segoe UI",sans-serif; filter:drop-shadow(0 0.5vw 1vw #0009); transition:opacity .3s; }
  .rk.empty { opacity:0; }
  /* the new version of the list (switchable in the settings): turnable in space, own background, own frame, any size */
  .rk.v2 { box-sizing:border-box; transform-origin:50% 50%; transform:perspective(var(--rkp,70vw)) rotateX(var(--rkx,0deg)) rotateY(var(--rky,0deg)) rotateZ(var(--rkz,0deg)) scale(var(--rks,1)); padding:var(--rkpad,0); border-radius:var(--rkrad,1.6vw); }
  .rk.v2.bg { background:var(--rkbg); }
  .rk.v2.bg .rk-title { background:transparent; } .rk.v2.bg .rk-rows { background:transparent; }
  .rk.v2.fr { border:var(--rkbw,0.4vw) solid var(--rkbc,#ffd84a); box-shadow:var(--rkglow,none); }
  .rk-title { font:800 1.85vw "Segoe UI",sans-serif; letter-spacing:.2em; color:#ffd84a; text-align:center; background:#0b1026f0; border-radius:1.3vw 1.3vw 0 0; padding:0.55vw 0 0.5vw; border-bottom:0.2vw solid #ffd84a66; }
  .rk-rows { position:relative; transition:height .4s; background:#0b102680; border-radius:0 0 1.3vw 1.3vw; overflow:hidden; }
  .rk-row { position:absolute; left:0; right:0; top:0; height:3.55vw; display:flex; align-items:center; gap:0.9vw; padding:0 1.1vw 0 0.5vw; background:#0b1026e0;
    border-bottom:0.15vw solid #ffffff14; font:700 2.2vw "Segoe UI",sans-serif; color:#fff; transition:transform .5s cubic-bezier(.2,.9,.3,1); animation:rk-in .4s both; }
  .rk-row.r1 { background:linear-gradient(90deg,#7a5500f0,#0b1026e0 80%); }
  .rk-row > span { position:relative; z-index:1; } .rk-row > span.fb { position:absolute; z-index:0; left:50%; right:0; top:0; bottom:0; background:center/cover no-repeat; opacity:0.92; box-shadow:inset 0 0 1.5vw 0.5vw #000c, inset 1.8vw 0 1.6vw -0.6vw #0b1026; }
  .rk-row .pt, .rk-row .pl { text-shadow:0 0.15vw 0.4vw #000, 0 0 0.8vw #000c; }
  .rk-row .n { width:2.7vw; color:#ffd84a; font-weight:900; text-align:center; flex:none; }
  .rk-row.r1 .n { font-size:2.5vw; background:#000; border-radius:0.7vw; height:3.1vw; line-height:3.1vw; box-shadow:0 0 0 0.15vw #ffd84a55; }
  .ic-crown { animation:rk-crown 1.6s ease-in-out infinite; }
  @keyframes rk-crown { 0%,100% { transform:rotate(-10deg) scale(1); } 50% { transform:rotate(10deg) scale(1.18); } }
  .rk-row .f { width:4.2vw; height:3.05vw; border-radius:0.4vw; background:#334 center/cover no-repeat; flex:none; box-shadow:0 0 0 0.12vw #ffffff40;
    display:flex; align-items:center; justify-content:center; font-size:2vw; }
  .rk-row .nm { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:left; }
  .rk-row .pl { color:#9fc0ff; font-size:1.8vw; font-weight:600; white-space:nowrap; flex:none; }
  .rk-row .pt { color:#fff27a; font-weight:800; white-space:nowrap; flex:none; min-width:6.4vw; text-align:right; font-variant-numeric:tabular-nums; }
  .rk-row.hit .pt { animation:rk-hit .7s; }
  .cv { position:absolute; inset:0; z-index:20; opacity:0; pointer-events:none; transition:opacity .9s ease; background:#03040c; }
  .cv.on { opacity:1; }
  .cvl { position:absolute; left:50%; bottom:19%; transform:translateX(-50%); width:84%; text-align:center; }
  .cvl-t { font:900 4.6vw "Segoe UI",sans-serif; color:#fff; -webkit-text-stroke:0.3vw #3a0010; paint-order:stroke fill; text-shadow:0 0 3vw #ff2d55, 0 0.6vw 1vw #000a; letter-spacing:.04em; }
  .cvl-b { margin-top:1.6vw; height:3vw; border-radius:2vw; background:#0008; border:0.35vw solid #ffffffcc; overflow:hidden; box-shadow:0 0 2vw #ff2d55aa; }
  .cvl-b i { display:block; height:100%; width:0; background:linear-gradient(90deg,#ff2d55,#ff8a5c); transition:width .4s; }
  .cv .cvbg { position:absolute; inset:0; background:center/cover no-repeat; }
  .cv .cvbg video { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
  .cv .cvh, .cv .cvs { position:absolute; width:94%; left:50%; top:12%; transform:translate(-50%,-50%); text-align:center; }
  .cv.edit { pointer-events:auto; } .cv.edit .cvh, .cv.edit .cvs { cursor:move; outline:0.4vw dashed #38ff5e; background:#38ff5e22; user-select:none; }
  .cv .cvh { line-height:1.05; letter-spacing:.03em; color:#fff; -webkit-text-stroke:0.5vw #0b1a3a; paint-order:stroke fill; text-shadow:0 0 5vw #4aa8ff, 0 1vw 1vw #000a; }
  .cv .cvs { line-height:1.2; color:#ffe14a; -webkit-text-stroke:0.35vw #2a1c00; paint-order:stroke fill; text-shadow:0 0 3vw #ff8a1a, 0 0.8vw 1vw #000a; }
  .wp { width:78vw; padding:3vw 4vw; border-radius:3vw; background:#0a1030e8; border:0.4vw solid #ffffff33; box-shadow:0 0 6vw #000; color:#fff; font:700 3.6vw "Segoe UI",sans-serif; text-align:left; }
  .wp.incv { position:absolute; left:50%; bottom:15%; transform:translateX(-50%); width:84vw; z-index:3; }
  .wp .wpt { font:900 3.2vw "Segoe UI",sans-serif; letter-spacing:.22em; color:#ffd84a; margin-bottom:1.4vw; text-align:center; }
  .wp ul { list-style:none; margin:0 0 1.6vw; padding:0; display:grid; grid-template-columns:1fr 1fr; gap:0.4vw 3vw; }
  .wp li { color:#7d86a8; } .wp li::before { content:attr(data-m) " "; display:inline-block; width:4.2vw; } .wp li.run { color:#fff; } .wp li.run::before { color:#4be08a; } .wp li.done { color:#9fe8b4; }
  .wp .wpd { color:#9fc0ff; font:600 3.3vw "Segoe UI",sans-serif; min-height:4.2vw; margin-bottom:1.2vw; text-align:center; }
  .wp .bar { width:100%; height:2.6vw; border-radius:2vw; background:#1a1f38; overflow:hidden; border:0.3vw solid #ffffff33; } .wp .bar i { display:block; height:100%; width:0; background:linear-gradient(90deg,#7b2cbf,#4be08a); transition:width .2s; }
  .warm { position:absolute; inset:0; z-index:30; background:#02030aee; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3vw; color:#fff; font:800 5vw "Segoe UI",sans-serif; text-align:center; padding:0 8vw; }
  .warm small { font:600 3.4vw "Segoe UI",sans-serif; color:#9fc0ff; }
  .warm .bar { width:70vw; height:3vw; border-radius:2vw; background:#1a1f38; overflow:hidden; border:0.3vw solid #ffffff33; } .warm .bar i { display:block; height:100%; width:0; background:linear-gradient(90deg,#7b2cbf,#4be08a); transition:width .25s; }
  .rkfly { position:absolute; z-index:6; font-style:normal; font-size:3.4vw; line-height:1; margin:-1.7vw 0 0 -1.7vw; pointer-events:none; animation:rkfly 1s ease-in forwards; text-shadow:0 0 1.2vw #ffd84a; }
  @keyframes rkfly { 0% { transform:translate(var(--dx),var(--dy)) scale(.5); opacity:0; } 25% { opacity:1; } 100% { transform:translate(0,0) scale(1.15); opacity:0; } }
  @keyframes rk-in { from { opacity:0; } to { opacity:1; } }
  @keyframes rk-hit { 0% { transform:scale(1.45); color:#fff; text-shadow:0 0 1.5vw #ffb300; } 100% { transform:none; } }
`;

const HOWTO_HTML = '<h3>HOW TO PLAY</h3><div><em>1</em>Type a <b>country name</b> in the chat</div><div><em>2</em>Your country rises: <b>+10 m</b></div><div><em>3</em>The <b>highest country</b> wins the round</div><small>Short codes work too: <b>GER</b> \u00B7 <b>USA</b> \u00B7 <b>BRA</b> \u00B7 <b>JPN</b></small>';
export const HEADER_EFFECTS = ['glow', 'rainbow', 'shine', 'wave', 'neon'];
// ways the big words leave the picture (chosen in the settings window)
export const GO_OUT = ['fly', 'zoom', 'drop', 'spin', 'rocket', 'slide', 'flip', 'pop'];
export const OVER_OUT = ['burst', 'crumble', 'melt', 'shatter', 'sink', 'hole', 'tv', 'burn'];
// icon of the leading country in the live ranking (chosen in the settings window)
export const RANK_ICONS = { crown: '\u{1F451}', unicorn: '\u{1F984}', rocket: '\u{1F680}', diamond: '\u{1F48E}', one: '1' };
// where the 3D model of the winner sits on the result screen (used by the game for globe.showTrophy)
export const TROPHY_POS = { x: 0.69, y: 0.674, size: 0.146 };
// the player list waits until the winning country has left the globe and flown to its place
export const LIST_DELAY = 2.3;
// the waving flag: x = pole, y = middle of the cloth, w = cloth width as a fraction of the picture height
export const FLAG_POS = { x: 0.085, y: 0.717, w: 0.19 };
const FUN_FLAGS = { XAT: ['\u{1F531}', 'linear-gradient(160deg,#0a6a8a,#2fd0c8)'], XWK: ['\u{1F43E}', 'linear-gradient(160deg,#1b0b33,#7a2cff)'] };
const WORD_COLORS = ['#ff5a5a', '#ffb84a', '#fff04a', '#5aff7a', '#4ad2ff', '#c77dff', '#ff7ae0'];

const fmt = n => Math.round(n).toLocaleString('en-US');
function clock(sec) { const s = Math.max(0, Math.ceil(sec)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
function setFlag(el, c) {
  const fun = FUN_FLAGS[c.id];
  if (fun) { el.textContent = fun[0]; el.style.background = fun[1]; }
  else if (c.iso2) el.style.backgroundImage = 'url("node_modules/flag-icons/flags/4x3/' + c.iso2.toLowerCase() + '.svg")';
}

/** the background of the title / closing picture: a picture, or a short film that plays in a loop (no sound) */
function paintCoverBg(e, src) {
  const bg = e.querySelector('.cvbg'), isVid = /^data:video\//.test(String(src));
  if (isVid) {
    let v = bg.querySelector('video'); if (!v) { v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute('muted', ''); bg.appendChild(v); }
    bg.style.backgroundImage = ''; if (v.dataset.k !== String(src).length + ':' + String(src).slice(-40)) { v.dataset.k = String(src).length + ':' + String(src).slice(-40); v.src = src; }
    const p = v.play(); if (p && p.catch) p.catch(() => { /* played again at the next try */ });
  } else { const v = bg.querySelector('video'); if (v) { try { v.pause(); } catch (x) { /* gone */ } v.remove(); } bg.style.backgroundImage = 'url("' + src + '")'; }
}
export function createRoundHud(hud) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  // header: one element per letter, so effects can run through the text
  let thanksEl = null; const thanksQ = [];      // the gift banner on the screen and the ones waiting
  const head = document.createElement('div'); head.className = 'rd-head';
  let n = 0;
  // the one hint text on top: "TYPE YOUR COUNTRY NOW!" (and "STOP TYPING!" when the game is over); a red arrow pointing down on each side blinks all the time
  let hintMode = 'type', displayText = { hintTypeText:'TYPE YOUR COUNTRY NOW!', hintStopText:'STOP TYPING!', gameOverText:'GAME OVER', letsGoText:"LET'S GO!" };
  function setHint(mode) {
    hintMode = mode === 'stop' ? 'stop' : 'type'; head.textContent = ''; let n = 0;
    const message = hintMode === 'stop' ? displayText.hintStopText : displayText.hintTypeText;
    for (const [text, hl] of [['\u25BC','ar'], [' '+message+' ',false], ['\u25BC','ar']]) for (const ch of text) { const i = document.createElement('i'); i.textContent = ch; i.dataset.c = ch; if (hl) i.className = hl; i.style.setProperty('--i',n++); head.appendChild(i); }
    const glow = document.createElement('span'); glow.className = 'hglow'; for (const i of [...head.children]) glow.appendChild(i.cloneNode(true)); head.appendChild(glow);      // (the light layer of the glow effect: the same letters in the same places)
  }
  setHint('type');
  const timerBox = document.createElement('div'); timerBox.className = 'rd-timer'; timerBox.innerHTML = '<small>NEXT ROUND STARTS IN</small><span>00:00</span>';
  const hurry = document.createElement('div'); hurry.className = 'rd-hurry'; hurry.textContent = 'HURRY UP!';
  const rank = document.createElement('div'); rank.className = 'rk empty';
  rank.innerHTML = '<div class="rk-title">TOP COUNTRIES</div><div class="rk-rows"></div>';
  const rankRows = rank.lastChild, rankEls = new Map();
  const rankSpin = {      // the list can turn all the time (degrees per second round one axis); the angles of the settings are the start
    on: false, base: { x: 0, y: 0, z: 0 }, speed: 0, axis: 'y', t0: 0,
    apply(t) { const a = { ...this.base }; a[this.axis] = (a[this.axis] + this.speed * t) % 360; rank.style.setProperty('--rkx', a.x.toFixed(2) + 'deg'); rank.style.setProperty('--rky', a.y.toFixed(2) + 'deg'); rank.style.setProperty('--rkz', a.z.toFixed(2) + 'deg'); },
    tick: () => { if (!rankSpin.on) return; rankSpin.apply((performance.now() - rankSpin.t0) / 1000); requestAnimationFrame(rankSpin.tick); }
  };
  hud.insertBefore(rank, hud.firstChild);      // below the profile pictures
  const x2 = document.createElement('div'); x2.className = 'rd-x2'; x2.textContent = 'DOUBLE POINTS \u00D72';
  const duel = document.createElement('div'); duel.className = 'duel';
  duel.innerHTML = '<div class="b"></div><div class="a"></div><div class="mid"></div><div class="gp"></div><div class="t l"><span></span><em></em><i></i><div class="fans"></div></div><div class="t r"><div class="fans"></div><b class="bonus">x2</b><i></i><em></em><span></span></div>';
  duel.querySelectorAll('i').forEach(e => { e.style.fontStyle = 'normal'; });
  const monEl = document.createElement('div'); monEl.className = 'monbar';
  const MON_HTML = '<div class="mb-top"><b>Send Roses \u{1F339} to summon the Wheel of DOOM</b></div><div class="mb-skulls">' + '<s class="sk"><b></b></s>'.repeat(8) + '<em class="mb-n">0 / 100</em></div><div class="mb-hint"></div><div class="mb-ann"></div>';
  const paintMon = (p, txt) => { monEl.querySelectorAll('.sk b').forEach((q, i) => q.style.setProperty('--f', (Math.max(0, Math.min(1, p * 8 - i)) * 100) + '%')); monEl.querySelector('.mb-n').textContent = txt; };
  monEl.innerHTML = MON_HTML;
  hud.append(head, duel, timerBox, hurry, x2, monEl);
  let duelLead = '', duelIds = '', bannerEl = null, iconName = 'crown';
  const timerText = timerBox.querySelector('span');
  let results = null, lastClock = '', rankIcon = RANK_ICONS.crown;
  const setNo = (el, i) => { el.textContent = rankNo(i); el.className = 'n' + (i === 0 ? ' ic-' + iconName : ''); };
  const ROW_VW = 3.55;
  const rankNo = i => (i === 0 ? rankIcon : String(i + 1));

  /** curve > 0: the letters stand on a smile. After `hold` seconds the word leaves in the way `outName`;
   *  for the ways in `sparks`, onPop(letter element, colour) is called for every letter (the game throws sparks there). */
  function bigWord(text, cls, hold, curve, outName, sparks, onPop) {
    const w = document.createElement('div'); w.className = 'bg-word ' + (cls || '');
    const chars = [...text], n = chars.length, letters = [];
    chars.forEach((ch, i) => {
      const e = document.createElement('i'), u = n > 1 ? i / (n - 1) * 2 - 1 : 0, col = WORD_COLORS[i % WORD_COLORS.length];
      e.textContent = ch; e.style.color = col;
      e.style.setProperty('--i', i); e.style.setProperty('--u', u.toFixed(3));
      e.style.setProperty('--cy', (-u * u * curve).toFixed(2) + 'vw'); e.style.setProperty('--cr', (-u * curve * 1.7).toFixed(1) + 'deg');
      e.style.setProperty('--x', ((Math.random() - 0.5) * 90).toFixed(0) + 'vw'); e.style.setProperty('--y', ((Math.random() - 0.5) * 120).toFixed(0) + 'vw');
      e.style.setProperty('--r', ((Math.random() - 0.5) * 240).toFixed(0) + 'deg');
      w.appendChild(e); if (ch.trim()) letters.push([e, cls === 'over' ? '#ff5a3a' : col, i]);
    });
    hud.appendChild(w);
    setTimeout(() => {
      w.classList.add('x-' + outName);
      if (onPop && sparks[outName]) for (const [e, col, i] of letters) setTimeout(() => { if (e.isConnected) onPop(e, sparks[outName] === true ? col : sparks[outName]); }, sparks.at * 1000 + i * (sparks.step || 35));
    }, hold * 1000);
    setTimeout(() => w.remove(), hold * 1000 + 1500);
    return w;
  }
  const pickOut = (name, list) => (list.includes(name) ? name : list[Math.floor(Math.random() * list.length)]);
  const where = (onPop) => (e, col) => { const r = e.getBoundingClientRect(), h = hud.getBoundingClientRect(); onPop && onPop((r.left + r.width / 2 - h.left) / h.width, (r.top + r.height / 2 - h.top) / h.height, col); };
  /** little stars that flash on a word, like on bright white teeth in an advert */
  function glints(w, from, until) {
    const letters = [...w.querySelectorAll('i')].filter(e => e.textContent.trim());
    for (let t = from; t < until; t += 110) setTimeout(() => {
      if (!w.isConnected) return;
      const e = letters[Math.floor(Math.random() * letters.length)], r = e.getBoundingClientRect(), wr = w.getBoundingClientRect();
      const g = document.createElement('span'); g.className = 'glint'; g.textContent = '\u2726';
      g.style.left = (r.left - wr.left + r.width * (0.2 + Math.random() * 0.6)) + 'px'; g.style.top = (r.top - wr.top + r.height * (0.15 + Math.random() * 0.5)) + 'px';
      g.style.fontSize = (5 + Math.random() * 7).toFixed(1) + 'vw';
      w.appendChild(g); setTimeout(() => g.remove(), 720);
    }, t);
  }

  return {
    /** list: [{id, name, iso2, pts, players}] best first (at most 10) */
    setRanking(list) {
      const keep = new Set();
      list.forEach((c, i) => {
        keep.add(c.id);
        let r = rankEls.get(c.id);
        if (!r) {
          const row = document.createElement('div'); row.className = 'rk-row';
          row.innerHTML = '<span class="n"></span><span class="f"></span><span class="nm"></span><span class="pl"></span><span class="pt"></span><span class="fb"></span>';
          setFlag(row.children[1], c); setFlag(row.children[5], c);
          row.children[2].textContent = c.name;
          rankRows.appendChild(row);
          r = { row, pts: -1, players: -1, i: -1 }; rankEls.set(c.id, r);
        }
        if (r.i !== i) { r.i = i; r.row.style.transform = 'translateY(' + (i * ROW_VW).toFixed(2) + 'vw)'; setNo(r.row.children[0], i); r.row.classList.toggle('r1', i === 0); }
        if (r.players !== c.players) { r.players = c.players; r.row.children[3].textContent = '\u{1F464}' + c.players; }
        if (r.pts !== c.pts) {
          if (r.pts >= 0) { r.row.classList.remove('hit'); void r.row.offsetWidth; r.row.classList.add('hit'); }
          r.pts = c.pts; r.row.children[4].textContent = fmt(c.pts) + ' m';
        }
      });
      for (const [id, r] of rankEls) if (!keep.has(id)) { r.row.remove(); rankEls.delete(id); }
      if (!list.length) { rankRows.textContent = ''; rankEls.clear(); }
      rankRows.style.height = (list.length * ROW_VW).toFixed(2) + 'vw';
      rank.classList.toggle('empty', !list.length);
    },
    /** name: a key of RANK_ICONS */
    setRankIcon(name) { iconName = RANK_ICONS[name] ? name : 'crown'; rankIcon = RANK_ICONS[iconName]; for (const r of rankEls.values()) if (r.i === 0) setNo(r.row.children[0], 0); },
    /** time left in the round; the last 10 seconds are red, with "HURRY UP!" beside the clock */
    setTimer(sec) {
      const t = clock(sec);
      if (t !== lastClock) { lastClock = t; timerText.textContent = t; }
      timerBox.classList.remove('next');
      timerBox.classList.toggle('last', sec <= 10);
      hurry.classList.toggle('on', sec <= 10 && sec > 0);
    },
    /** the clock box is hidden (the last round of the game: nothing counts down any more) */
    hideTimerBox(on) { timerBox.style.display = on ? 'none' : ''; },
    /** the new version of the Top Countries list: o = the settings (rkStyle 'v2' = new, anything else = the old one) */
    setRankStyle(o) {
      o = o || {}; const on = o.rkStyle === 'v2';
      for (const k of ['--rkp', '--rkx', '--rky', '--rkz', '--rks', '--rkbg', '--rkbw', '--rkbc', '--rkglow', '--rkpad', '--rkrad']) rank.style.removeProperty(k);
      rank.classList.toggle('v2', on); rank.classList.remove('bg', 'fr'); rankSpin.on = false;
      if (!on) return;
      const hexA = (h, a) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(h || '')); return m ? `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})` : 'transparent'; };
      const n = (v, d) => (Number.isFinite(+v) && v !== '' && v != null ? +v : d);
      rankSpin.base = { x: n(o.rkX, 0), y: n(o.rkY, 0), z: n(o.rkZ, 0) }; rankSpin.speed = n(o.rkSpin, 0); rankSpin.axis = o.rkSpinAxis || 'y'; rankSpin.t0 = performance.now();
      rank.style.setProperty('--rkp', n(o.rkPersp, 70) + 'vw'); rank.style.setProperty('--rks', (n(o.rkScale, 100) / 100).toFixed(3));
      rankSpin.apply(0);
      if (o.rkBgOn) { rank.classList.add('bg'); rank.style.setProperty('--rkbg', `linear-gradient(135deg, ${hexA(o.rkBg1 || '#1a2a6c', n(o.rkBgA, 85) / 100)}, ${hexA(o.rkBg2 || '#b21f1f', n(o.rkBgA, 85) / 100)})`); }
      if (o.rkFrameOn) { rank.classList.add('fr'); rank.style.setProperty('--rkbw', n(o.rkFrameW, 0.4) + 'vw'); rank.style.setProperty('--rkbc', o.rkFrameColor || '#ffd84a'); if (o.rkFrameGlow) rank.style.setProperty('--rkglow', `0 0 1.4vw ${o.rkFrameColor || '#ffd84a'}, inset 0 0 1.2vw ${hexA(o.rkFrameColor || '#ffd84a', 0.5)}`); }
      if (o.rkBgOn || o.rkFrameOn) rank.style.setProperty('--rkpad', '1vw');
      if (rankSpin.speed) { rankSpin.on = true; requestAnimationFrame(rankSpin.tick); }
    },
    /** result screen: the same clock, moved to the top, counts down to the next round */
    setNext(sec) {
      const t = clock(sec);
      if (t !== lastClock) { lastClock = t; timerText.textContent = t; }
      timerBox.classList.add('next'); hurry.classList.remove('on');
      timerBox.classList.toggle('last', sec <= 5);
    },
    /** one huge red number in the middle of the picture */
    bigNumber(n) {
      const e = document.createElement('div'); e.className = 'bg-num'; e.textContent = n;
      hud.appendChild(e); setTimeout(() => e.remove(), 1020);
    },
    /** out: one of GO_OUT or 'mix' */
    letsGo(out, onPop) {
      const f = document.createElement('div'); f.className = 'bg-flash'; hud.appendChild(f); setTimeout(() => f.remove(), 720);
      glints(bigWord(displayText.letsGoText, 'lets-go', 1.75, 7, pickOut(out, GO_OUT), { at: 0.285, step: 75, pop: 'rainbow' }, where(onPop)), 450, 1650);
    },
    /** out: one of OVER_OUT or 'mix'; onPop(x, y, colour) with picture positions 0..1 is called when a letter throws sparks */
    gameOver(onPop, out) {
      hurry.classList.remove('on');
      bigWord(displayText.gameOverText, 'over', 1.3, 0, pickOut(out, OVER_OUT), { at: 0.2, burst: true, shatter: true, burn: '#ff8a1a' }, where(onPop));
    },
    /** kind: '' (gold), 'combo', 'event', 'thanks' or 'double'. icon: {id, iso2} of a country, {avatar} of a viewer, or an emoji */
    banner(o) {
      const isT = o.kind === 'thanks', me = this;
      if (isT && thanksEl) { thanksQ.push(o); return; }      // a gift banner stays its full time; the next one waits in line
      if (!isT && bannerEl) bannerEl.remove();
      const b = document.createElement('div'); if (isT) thanksEl = b; else bannerEl = b; b.className = 'bn ' + (o.kind || ''); b.style.setProperty('--ms', (o.ms || 2600) + 'ms');
      if (o.gift) b.classList.add('gt' + o.gift.tier);
      if ((o.tilt || o.kind === 'event') && rank.classList.contains('v2')) { b.classList.add('tilt'); for (const [a, v] of [['--bx', '--rkx'], ['--by', '--rky'], ['--bz', '--rkz'], ['--bp', '--rkp']]) { const val = rank.style.getPropertyValue(v); if (val) b.style.setProperty(a, val); } }      // (the same angle as the list of top countries)
      if (o.icon && !(o.kind === 'combo' && o.people)) {
        const ic = document.createElement('span'); ic.className = 'ic';
        if (typeof o.icon === 'string') ic.textContent = o.icon;
        else if (o.icon.avatar !== undefined) { ic.className = 'ic round'; ic.style.backgroundImage = `url("${o.icon.avatar || placeholderAvatar(o.icon.name)}")`; }
        else setFlag(ic, o.icon);
        b.appendChild(ic);
        if (o.gift) {      // the gift itself: a picture in a ring that glows by coin value, with sparkles around it
          const gi = document.createElement('span'); gi.className = 'gi'; gi.innerHTML = '<u>' + o.gift.emoji + '</u>';
          const n = 4 + o.gift.tier * 2;
          for (let i = 0; i < n; i++) { const s = document.createElement('i'); s.className = 'sp'; s.textContent = i % 2 ? '\u2726' : '\u2727'; s.style.setProperty('--a', (i * 360 / n) + 'deg'); s.style.setProperty('--d', (i * 0.13).toFixed(2) + 's'); gi.appendChild(s); }
          b._gi = gi;
        }
        if (o.rose) for (let i = 0; i < 5; i++) {      // five little roses bubble out of the small picture
          const z = document.createElement('i'); z.className = 'rz'; z.textContent = '\u{1F339}'; z.style.setProperty('--i', i); z.style.setProperty('--dx', ((i - 2) * 3.2 + (Math.random() - 0.5) * 2).toFixed(1) + 'vw'); z.style.setProperty('--rot', ((Math.random() - 0.5) * 70).toFixed(0) + 'deg'); ic.appendChild(z);
        }
      }
      if (o.kind === 'combo' && o.people) {
        const pe = document.createElement('div'); pe.className = 'cbp';
        for (const p of o.people.slice(0, 3)) { const i = document.createElement('i'); i.style.backgroundImage = `url("${p.avatar || placeholderAvatar(p.name)}")`; pe.appendChild(i); }
        b.insertBefore(pe, b.firstChild);
      }
      const t = document.createElement('div');
      if (o.kind === 'combo' && o.people) t.className = 'cbt';
      if (o.small && !(o.kind === 'combo' && o.people)) { const sm = document.createElement('small'); sm.textContent = o.small; t.appendChild(sm); }
      if (o.kind === 'combo' && o.people) { const big = document.createElement('b'); big.textContent = o.small; t.appendChild(big); const sp = document.createElement('span'); sp.textContent = o.text; t.appendChild(sp); }
      else if (o.kind === 'double') { t.appendChild(document.createTextNode(o.text)); const big = document.createElement('b'); big.textContent = o.big || ''; t.appendChild(document.createElement('br')); t.appendChild(big); t.style.textAlign = 'center'; }
      else if (o.gift) {
        const l1 = document.createElement('div'); l1.className = 'gl1'; l1.textContent = o.text; t.appendChild(l1);
        const l2 = document.createElement('div'); l2.className = 'gl2'; l2.textContent = o.gift.line; t.appendChild(l2);
        if (o.gift.pts) { const l3 = document.createElement('div'); l3.className = 'gl3'; l3.textContent = o.gift.pts; t.appendChild(l3); }
      }
      else t.appendChild(document.createTextNode(o.text));
      b.appendChild(t); if (b._gi) b.appendChild(b._gi);
      if (o.pic) { const im = document.createElement('img'); im.className = 'cpic'; im.alt = ''; im.onerror = () => im.remove(); im.src = o.pic; b.appendChild(im); }      // a picture above the card (the capital); it goes away with the card
      hud.appendChild(b);      // (gift picture on the right, viewer on the left)
      setTimeout(() => { b.remove(); if (bannerEl === b) bannerEl = null; if (thanksEl === b) { thanksEl = null; const nx = thanksQ.shift(); if (nx) me.banner(nx); } }, Math.max(2000, o.ms || 2600) + 50);
    },
    setDouble(on) { x2.classList.toggle('on', !!on); },
    /** the MON bar: n of need words typed; n = null hides it */
    setMon(n, need) {
      if (n == null) { if (!monEl.classList.contains('hint') && !monEl.classList.contains('ann')) monEl.classList.remove('on', 'hot'); return; }
      monEl.classList.remove('hint', 'ann');
      const p = Math.max(0, Math.min(1, n / Math.max(1, need)));
      monEl.classList.add('on'); paintMon(p, n + ' / ' + need); monEl.classList.toggle('hot', p >= 0.8);
    },
    /** the hint strip "monster = gift": items [{icon (picture or ''), emoji, gift}] in the place of the MON bar */
    monHint(items) {
      if (!items) { if (monEl.classList.contains('hint')) { monEl.classList.remove('on'); setTimeout(() => { if (!monEl.classList.contains('on')) monEl.classList.remove('hint','hot'); }, 1000); } return; }
      monEl.classList.remove('ann');
      const box = monEl.querySelector('.mb-hint'); box.textContent = '';
      for (const it of items) {
        const p = document.createElement('div'); p.className = 'pr';
        if (it.icon) { const im = document.createElement('img'); im.src = it.icon; p.appendChild(im); } else { const s = document.createElement('s'); s.textContent = it.emoji || '\u{1F47E}'; p.appendChild(s); }
        const e = document.createElement('i'); e.textContent = '='; const g = document.createElement('s'); g.textContent = it.gift || '\u{1F381}'; p.append(e, g); box.appendChild(p);
      }
      monEl.classList.add('on', 'hint'); monEl.classList.remove('hot');
    },
    /** the announcement in the place of the MON bar (red glowing edges); text = null: the bar is hidden */
    monAnn(text) {
      if (text == null) { monEl.classList.remove('on'); setTimeout(() => { if (!monEl.classList.contains('on')) monEl.classList.remove('ann','hint','hot'); }, 1000); return; }
      monEl.querySelector('.mb-ann').textContent = text; monEl.classList.remove('hint', 'hot'); monEl.classList.add('on', 'ann');
    },
    /** the ranking list steps forward (big, like the result table) */
    /** special events (sleigh, mothership, astronaut, aliens): the overlays fade out softly and come back when the event is over */
    setSpecial(on) { hud.classList.toggle('special', !!on); },
    rankIsBig() { return rank.classList.contains('big'); },
    /** the big list turns round by 180 degrees (like a card, around the vertical axis) and shows the ten best players on its back */
    rankFlip(players) {
      if (!rank.classList.contains('big') || !players || !players.length) return false;
      rank.querySelectorAll('.rk-back').forEach(e => e.remove());
      const back = document.createElement('div'); back.className = 'rk-back'; const bt = document.createElement('div'); bt.className = 'rk-title'; bt.textContent = 'TOP 10 PLAYERS'; back.appendChild(bt);
      const rows = document.createElement('div'); rows.className = 'rk-brows';
      players.slice(0, 10).forEach((p, k) => { const row = document.createElement('div'); row.className = 'rk-brow' + (k === 0 ? ' r1' : ''); const n = document.createElement('span'); n.className = 'bn1'; n.textContent = k === 0 ? '\u{1F451}' : String(k + 1); const a = document.createElement('span'); a.className = 'ba'; a.style.backgroundImage = 'url("' + (p.avatar || placeholderAvatar(p.name)) + '")'; const m = document.createElement('span'); m.className = 'bm'; m.textContent = p.name; const t = document.createElement('span'); t.className = 'bp'; t.textContent = fmt(p.pts) + ' pts'; row.append(n, a, m, t); rows.appendChild(row); });
      back.appendChild(rows); rank.appendChild(back); rank.classList.add('flip');
      const cs = getComputedStyle(rank), bx = cs.getPropertyValue('--bx').trim() || '0px', by = cs.getPropertyValue('--by').trim() || '0px', bs = parseFloat(cs.getPropertyValue('--bs')) || 1.38;
      const f = (deg, k) => 'translate(' + bx + ',' + by + ') scale(' + (bs * k).toFixed(4) + ') translateX(32.6vw) perspective(90vw) rotateY(' + deg + 'deg) translateX(-32.6vw)';
      rank.style.setProperty('--flip', '180deg');
      try { rank.animate([{ transform: f(0, 1) }, { transform: f(90, 1.07), offset: 0.5 }, { transform: f(180, 1) }], { duration: 1300, easing: 'ease-in-out' }); } catch (e) { /* the end state is set by the variable */ }
      return true;
    },
    rankBig(on, tops) {      // the same place and size as the list of the result screen (5 % from the left, 90 % wide, rows 4.9vw high, from 26.5 % of the height): measured, so it also fits when the list was moved in the layout
      if (!on) { rank.classList.remove('big', 'flip'); rank.style.removeProperty('--flip'); rank.querySelectorAll('.rk-back, .rav').forEach(e => e.remove()); return; }
      rank.querySelectorAll('.rav').forEach(e => e.remove());      // the players who gave each country its points appear (small profile pictures) while the list grows
      if (tops) for (const [id, r] of rankEls) { const L = tops[id]; if (!L || !L.length) continue; const box = document.createElement('span'); box.className = 'rav'; L.slice(0, 5).forEach((u, k) => { const i = document.createElement('i'); i.style.backgroundImage = 'url("' + (u.avatar || placeholderAvatar(u.name)) + '")'; i.style.setProperty('--d', (0.35 + r.i * 0.08 + k * 0.06).toFixed(2) + 's'); i.title = u.name; box.appendChild(i); }); r.row.appendChild(box); }

      const S = 4.9 / 3.55; rank.style.transition = 'none'; rank.style.setProperty('--bx', '0px'); rank.style.setProperty('--by', '0px'); rank.style.setProperty('--bs', '1'); rank.classList.add('big');
      const R0 = rank.getBoundingClientRect(), rw = rankRows.getBoundingClientRect(), L = (R0.width / (rank.offsetWidth || 1)) || 1, W = innerWidth, H = innerHeight;
      const dx = (0.05 * W - R0.left) / L, dy = (0.265 * H - R0.top - (rw.top - R0.top) * S) / L;
      rank.classList.remove('big'); void rank.offsetWidth; rank.style.transition = '';
      rank.style.setProperty('--bx', dx.toFixed(1) + 'px'); rank.style.setProperty('--by', dy.toFixed(1) + 'px'); rank.style.setProperty('--bs', S.toFixed(4));
      rank.classList.add('big');
    },
    monPulse() { monEl.classList.remove('pulse'); void monEl.offsetWidth; monEl.classList.add('pulse'); },      // every MON: only the box lights up red
    /** a, b: {id, name, iso2, pts} of the two leading countries, or nothing to hide the bar */
    setDuel(a, b, ex = {}) {
      if (!a || !b) { duel.classList.remove('on'); duelIds = ''; duelLead = ''; return; }
      duel.classList.add('on');
      const share = Math.max(8, Math.min(92, a.pts / (a.pts + b.pts) * 100));
      duel.querySelector('.a').style.width = share + '%'; duel.querySelector('.mid').style.left = share + '%';
      const gp = a.pts - b.pts;       const tl = duel.querySelector('.t.l'), tr = duel.querySelector('.t.r');
      if (duelIds !== a.id + '|' + b.id) {
        duelIds = a.id + '|' + b.id;
        for (const [box, c] of [[tl, a], [tr, b]]) { const sp = box.querySelector('span'); box.querySelector('em').textContent = c.code || ''; box.querySelector('em').style.display = c.code ? '' : 'none'; sp.textContent = ''; sp.style.background = ''; sp.style.backgroundImage = ''; setFlag(sp, c); }
      }
      tl.querySelector('i').textContent = fmt(a.pts) + ' m'; tr.querySelector('i').textContent = fmt(b.pts) + ' m';
      const drawFans = (box, list) => { const f = box.querySelector('.fans'), key = (list || []).map(q => q.name + (q.avatar ? '1' : '0')).join('|'); if (f.dataset.k === key) return; f.dataset.k = key; f.textContent = ''; for (const q of (list || [])) { const u = document.createElement('u'); u.style.backgroundImage = `url("${q.avatar || placeholderAvatar(q.name)}")`; u.title = q.name; f.appendChild(u); } };
      drawFans(tl, ex.fansA); drawFans(tr, ex.fansB);      // the best three supporters of each country
      duel.classList.toggle('hot', !!ex.hot);      // head to head: the bar burns
      tr.classList.toggle('bn2', ex.bonusLeft > 0); if (ex.bonusLeft > 0) tr.querySelector('.bonus').textContent = 'x2  ' + ex.bonusLeft + 's';      // comeback bonus of the country in second place
      if (duelLead && duelLead !== a.id && ex.swap && duelIds.startsWith(a.id + '|')) { duel.classList.remove('swap'); void duel.offsetWidth; duel.classList.add('swap'); setTimeout(() => duel.classList.remove('swap'), 1000); }      // the lead changed: the VS flashes, the flags shake
      duelLead = a.id;
      if (!tl.querySelector('.crown')) { const cr = document.createElement('b'); cr.className = 'crown'; cr.textContent = '\u{1F451}'; tl.insertBefore(cr, tl.querySelector('span')); }      // the king's crown: left of the flag of the leader
    },
    howTo() {
      const h = document.createElement('div'); h.className = 'howto';
      h.innerHTML = HOWTO_HTML;
      hud.appendChild(h); setTimeout(() => h.remove(), 5200);
    },
    /** name: one of HEADER_EFFECTS, or anything else for no effect */
    setHint,
    setDisplayText(o) {
      const changed = new Set();
      for (const k of Object.keys(displayText)) if (typeof o[k] === 'string' && displayText[k] !== o[k].slice(0,70)) { displayText[k] = o[k].slice(0,70); changed.add(k); }
      if (changed.has('hintTypeText') || changed.has('hintStopText')) setHint(hintMode);
      if (typeof o.monCaption === 'string') { const title=monEl.querySelector('.mb-top b'), text=o.monCaption.slice(0,120); if (title && (title.textContent !== text || (text.includes('🌹') && !title.querySelector('.rose-icon')))) { title.replaceChildren(); for (const part of text.split(/(🌹)/u)) { if (part === '🌹') { const rose=document.createElement('span'); rose.className='rose-icon'; rose.textContent=part; title.appendChild(rose); } else title.appendChild(document.createTextNode(part)); } } }
      for (const [cls,key] of [['over','gameOverText'],['lets-go','letsGoText']]) if (changed.has(key)) for (const el of hud.querySelectorAll('.bg-word.'+cls)) { el.textContent=''; [...displayText[key]].forEach((ch,i)=>{const span=document.createElement('i');span.textContent=ch;span.style.color=WORD_COLORS[i%WORD_COLORS.length];el.appendChild(span)}); }
    },
    /** live display of the optimisation run: the list of steps (waiting / running / done), what is being done right now and a progress bar.
     *  inCover = on the title picture (what the viewers see); otherwise on a dark screen of its own. steps = null removes it. */
    warmPanel(steps, cur, detail, pct, inCover) {
      let e = hud.querySelector('.wp');
      if (!steps) { if (e) e.remove(); const o = hud.querySelector('.warm'); if (o) o.remove(); return; }
      let host = hud;
      if (inCover) host = hud.querySelector('.cv') || hud; else { let w = hud.querySelector('.warm'); if (!w) { w = document.createElement('div'); w.className = 'warm'; hud.appendChild(w); } host = w; }
      if (!e || e.parentNode !== host) { if (e) e.remove(); e = document.createElement('div'); e.className = 'wp' + (inCover ? ' incv' : ''); e.innerHTML = '<div class="wpt">OPTIMIZATION</div><ul></ul><div class="wpd"></div><div class="bar"><i></i></div>'; host.appendChild(e); }
      const ul = e.querySelector('ul'); if (ul.children.length !== steps.length) { ul.textContent = ''; for (const s of steps) { const li = document.createElement('li'); li.textContent = s; ul.appendChild(li); } }
      [...ul.children].forEach((li, i) => { li.className = i < cur ? 'done' : i === cur ? 'run' : ''; li.dataset.m = i < cur ? '\u2714' : i === cur ? '\u25B6' : '\u25CB'; });
      e.querySelector('.wpd').textContent = detail || ''; e.querySelector('.bar i').style.width = Math.max(0, Math.min(100, pct || 0)) + '%';
    },
    /** title / closing picture over the whole game picture */
    setCoverImage(img) { const e = hud.querySelector('.cv'); if (e && img) paintCoverBg(e, img); },
    showCover(img, head, sub, instant) {
      let e = hud.querySelector('.cv'); if (!e) { e = document.createElement('div'); e.className = 'cv'; e.innerHTML = '<div class="cvbg"></div><div class="cvh"></div><div class="cvs"></div>'; hud.appendChild(e); }
      hud.appendChild(e); if (img) paintCoverBg(e, img);
      e.querySelector('.cvh').textContent = head || ''; e.querySelector('.cvs').textContent = sub || '';
      if (instant) { e.style.transition = 'none'; e.classList.add('on'); void e.offsetWidth; requestAnimationFrame(() => { e.style.transition = ''; }); } else { void e.offsetWidth; e.classList.add('on'); }
    },
    setCoverTexts(head, sub) { const e = hud.querySelector('.cv'); if (e) { e.querySelector('.cvh').textContent = head || ''; e.querySelector('.cvs').textContent = sub || ''; } },
    /** sets font, size, colour, bold / italic and place (in percent of the picture) of the two texts */
    styleCover(st) {
      const e = hud.querySelector('.cv'); if (!e) return;
      for (const [cls, k] of [['.cvh', 'head'], ['.cvs', 'sub']]) {
        const n = e.querySelector(cls), s = st[k]; if (!n || !s) continue;
        n.style.left = s.x + '%'; n.style.top = s.y + '%'; n.style.fontSize = s.size + 'vw'; n.style.color = s.color; n.style.fontFamily = '"' + s.font + '", "Segoe UI", sans-serif';
        n.style.fontWeight = s.bold ? '900' : '400'; n.style.fontStyle = s.italic ? 'italic' : 'normal';
      }
    },
    /** drag mode of the two texts: onMove(part, xPercent, yPercent) after each move */
    coverDrag(on, onMove) {
      const e = hud.querySelector('.cv'); if (!e) return; e.classList.toggle('edit', !!on);
      for (const [cls, part] of [['.cvh', 'head'], ['.cvs', 'sub']]) {
        const n = e.querySelector(cls); if (!n) continue; n.onpointerdown = null; if (!on) continue;
        n.onpointerdown = ev => {
          ev.preventDefault(); n.setPointerCapture(ev.pointerId); const H = hud.getBoundingClientRect();
          const move = e2 => { const x = Math.max(0, Math.min(100, (e2.clientX - H.left) / H.width * 100)), y = Math.max(0, Math.min(100, (e2.clientY - H.top) / H.height * 100)); n.style.left = x + '%'; n.style.top = y + '%'; onMove && onMove(part, x, y); };
          const up = () => { n.removeEventListener('pointermove', move); n.removeEventListener('pointerup', up); };
          n.addEventListener('pointermove', move); n.addEventListener('pointerup', up);
        };
      }
    },
    /** the likes counter on the title picture (null removes it) */
    coverLikes(o) {
      const e = hud.querySelector('.cv'); if (!e) return; let l = e.querySelector('.cvl');
      if (!o) { if (l) l.remove(); return; }
      if (!l) { l = document.createElement('div'); l.className = 'cvl'; l.innerHTML = '<div class="cvl-t"></div><div class="cvl-b"><i></i></div>'; e.appendChild(l); }
      l.querySelector('.cvl-t').textContent = '\u2764 ' + o.got + ' / ' + o.need + ' LIKES TO START'; l.querySelector('i').style.width = Math.round(o.got / o.need * 100) + '%';
    },
    hideCover() { const e = hud.querySelector('.cv'); if (e) e.classList.remove('on'); },
    /** a small gift: a little picture flies into the points of this country in the Top Countries list (nothing happens when the country is not listed) */
    rankFly(id, emoji) {
      const q = rankEls.get(id); if (!q || !q.row.isConnected || rank.classList.contains('empty')) return false;
      const H = hud.getBoundingClientRect(), R = q.row.getBoundingClientRect(); if (!R.width) return false;
      const e = document.createElement('i'); e.className = 'rkfly'; e.textContent = emoji || '\u{1F381}';
      e.style.left = (R.right - H.left - R.width * 0.1) + 'px'; e.style.top = (R.top - H.top + R.height / 2) + 'px';
      e.style.setProperty('--dx', (-H.width * 0.2) + 'px'); e.style.setProperty('--dy', (H.height * 0.12) + 'px');
      hud.appendChild(e); setTimeout(() => e.remove(), 1100); return true;
    },
    setHeaderFx(name) { head.className = 'rd-head' + (HEADER_EFFECTS.includes(name) ? ' fx-' + name : ''); },
    /** res: { winner: {id, name, iso2, pts, capital} | null, countries: [{id, name, iso2, pts, players, top: [{name, avatar}]}] } */
    showResults(res, opt) {
      const turned = !!(opt && opt.turned);
      this.hideResults();
      if (!turned) rank.style.display = 'none'; hurry.classList.remove('on');
      const wait = res.winner ? LIST_DELAY : 0.45;
      const podium = res.podium && res.podium.length ? res.podium : null;
      x2.classList.remove('on'); duel.classList.remove('on'); duelIds = '';
      const r = results = document.createElement('div'); r.className = 'rs';
      const el = (cls, parent, text) => { const e = document.createElement('div'); e.className = cls; if (text != null) e.textContent = text; parent.appendChild(e); return e; };
      const title = el('rs-title', r, 'ROUND OVER');
      // after three seconds the same line tells the viewers that typing does not count now
      if (res.winner) {
        const w = el('rs-winner', r);
        el('cup', w, '\u{1F3C6}');
        el('lbl', w).innerHTML = 'WINNING<br>COUNTRY';
        setFlag(el('wf', w), res.winner);
        const wn = el('wn', w, res.winner.name); if (res.winner.name.length > 14) wn.style.fontSize = (res.winner.name.length > 22 ? 3.0 : 3.9) + 'vw';
        const wavs = el('wavs', w); (res.winner.top || []).slice(0, 5).forEach((u, i) => { const a = el('wav', wavs); a.style.backgroundImage = `url("${u.avatar || placeholderAvatar(u.name)}")`; a.title = u.name + ' · ' + fmt(u.pts) + ' m' + (i === 0 ? ' · bester Spieler' : ''); a.setAttribute('aria-label', a.title); });
        el('wp', w, fmt(res.winner.pts) + ' m');
        el('rs-sub', r, 'TOP COUNTRIES AND THEIR BEST PLAYERS').style.animationDelay = (wait - 0.15) + 's';
      }
      const list = document.createElement('ol'); list.className = 'rs-list'; r.appendChild(list);
      if (turned) { list.style.display = 'none'; const sub = r.querySelector('.rs-sub'); if (sub) sub.textContent = ''; }      // (the big list that turned round is the list now: its back shows the players)
      else if (res.konto && res.konto.length) {      // the points accounts: the ten best players take the place of the list of countries (that one stays hidden, it can be switched back in the settings)
        list.style.display = 'none'; const sub = r.querySelector('.rs-sub'); if (sub) sub.textContent = 'TOP 10 PLAYERS';
        const pl = document.createElement('ol'); pl.className = 'rs-plist'; r.appendChild(pl);
        res.konto.slice(0, 10).forEach((p, k) => { const li = document.createElement('li'); li.style.animationDelay = (wait + k * 0.12) + 's'; const n = document.createElement('span'); n.className = 'pn'; n.textContent = k === 0 ? '\u{1F451}' : String(k + 1); const a = document.createElement('span'); a.className = 'pa'; a.style.backgroundImage = 'url("' + (p.avatar || placeholderAvatar(p.name)) + '")'; const m = document.createElement('span'); m.className = 'pm'; m.textContent = p.name; const t = document.createElement('span'); t.className = 'pp'; t.textContent = fmt(p.pts) + ' pts'; li.append(n, a, m, t); pl.appendChild(li); });
      }
      if (!res.countries.length) el('rs-empty', list, 'Nobody played this round. Comment a country name to score!');
      const first = podium ? 3 : 0;      // the first three stand on the podium
      res.countries.slice(first, 10).forEach((c, k) => {
        const i = k + first;
        const row = document.createElement('li'); row.className = 'rs-row r' + (i + 1); row.style.animationDelay = (wait + i * 0.07) + 's';
        row.style.setProperty('--n', i); row.style.setProperty('--dir', (i % 2 ? 1 : -1) * 120 + 'vw'); row.style.setProperty('--rot', (i % 2 ? 1 : -1) * 8 + 'deg');
        if (i === 0 && iconName !== 'one') el('rsn icw ic-' + iconName, row, rankIcon); else el('rsn', row, String(i + 1));
        setFlag(el('fl', row), c);
        el('nm', row, c.name);
        const avs = el('avs', row);      // the (at most) five players who gave this country the most points
        c.top.slice(0, 5).forEach(u => { const a = el('av', avs); a.style.backgroundImage = `url("${u.avatar || placeholderAvatar(u.name)}")`; a.title = u.name; });
        if (c.players > 5) el('more', row, '+' + (c.players - 5));
        el('pt', row, fmt(c.pts) + ' m');
        setFlag(el('fb', row), c);
        list.appendChild(row);
      });
      if (podium) {      // the three best countries stand on a podium (second, first, third); on each one stand the players who gave it points, the one with the most in the middle (and a little bigger)
        const pod = el('pod', r); pod.style.animationDelay = (wait + 0.5) + 's';
        const maxName = Math.max(1, +res.nameLen || 8);
        for (const k of [1, 0, 2]) {
          const c = res.countries[k]; if (!c) continue;
          const b = el('p p' + (k + 1), pod), row = el('prow', b), pl = (c.top || []).slice(0, 5), best = pl[0], base = [9.0, 7.4, 6.8][k];
          // arrangement: [4th, 2nd, BEST, 3rd, 5th]: the best one in the middle, the others alternately to the right and the left
          const order = []; pl.forEach((u, i) => { if (i === 0) order.push(u); else if (i % 2) order.push(u); else order.unshift(u); });
          const mid = pl.length ? order.indexOf(best) : 0;
          // sizes: the best one is biggest; the others are smaller the fewer points they gave; everything is scaled so that the row fits into its column (they overlap a little)
          const sizes = order.map(u => u === best ? base : Math.max(base * 0.5, base * (0.5 + 0.34 * (best && best.pts > 0 ? Math.sqrt(Math.max(0, u.pts) / best.pts) : 1)))), tot = sizes.reduce((q, z, i) => q + (i ? z * 0.68 : z), 0), fit = Math.min(1, 15.5 / Math.max(1, tot));
          order.forEach((u, i) => {
            const isBest = u === best, size = sizes[i] * fit;
            const w = el('pw' + (isBest ? ' best' : ''), row); w.style.zIndex = String(10 - Math.abs(i - mid)); if (i) w.style.marginLeft = (-0.32 * size) + 'vw';
            const a = el('pa', w); a.style.width = a.style.height = size + 'vw'; a.style.backgroundImage = `url("${u.avatar || placeholderAvatar(u.name)}")`; a.title = u.name + ' (' + fmt(u.pts) + ' m)';
            if (isBest && k === 0) el('picon icw ic-' + iconName, w, rankIcon);      // the winner icon: only on the one who gave the most to the winning country
          });
          if (best) { el('pn', b, String(best.name).slice(0, maxName)); el('pp', b, fmt(best.pts) + ' m'); if (best.acct > 0) el('pc', b, '\u{1F4B0} ' + fmt(best.acct)); if (c.players > pl.length) el('pm', b, '+' + (c.players - pl.length) + ' more'); }
          const st = el('st', b); setFlag(st, c); el('rkn', st, String(k + 1));
        }
      }
      if (res.winner) {
        // flag and 3D model are real 3D objects in the picture (see globe.showFlag / globe.showTrophy)
        const ch = el('rs-champ', r);
        ch.innerHTML = '<small>WINNER</small><b></b><em></em>';
        const w = res.winner.winsToday || 0;
        if (w > 1) ch.querySelector('small').textContent = 'WINNER \u00B7 ' + w + (w === 2 ? 'ND' : w === 3 ? 'RD' : 'TH') + ' WIN TODAY';
        ch.querySelector('b').textContent = res.winner.name;
        const nl = res.winner.name.length;      // long names get smaller letters, so they stay inside the picture
        if (nl > 11) ch.querySelector('b').style.fontSize = (nl > 28 ? 3.1 : nl > 21 ? 3.9 : nl > 15 ? 5.0 : 6.2) + 'vw';
        if (res.winner.capital) { const em = ch.querySelector('em'); em.textContent = 'Capital: '; const sp = document.createElement('span'); sp.textContent = res.winner.capital; em.appendChild(sp); }
        const colors = ['#ffd84a', '#ff5a8a', '#4ea8de', '#3ddc97', '#c77dff', '#ffffff'];
        for (let i = 0; i < 46; i++) {
          const c = el('rs-conf', r);
          c.style.left = (Math.random() * 100) + '%';
          c.style.background = colors[i % colors.length];
          c.style.animationDuration = (3.2 + Math.random() * 3.5) + 's';
          c.style.animationDelay = (-Math.random() * 6) + 's';
        }
      }
      hud.appendChild(r);
    },
    /** animated = the screen bursts apart instead of just disappearing */
    /** edit mode: example copies of the texts that otherwise only flash up for a moment (scene 'play' or 'results', null = remove) */
    editSamples(scene) {
      hud.querySelectorAll('.lay-sample').forEach(e => e.remove());
      if (!scene) { hurry.classList.remove('on'); monEl.classList.remove('on'); return; }
      const mk = (cls, html, style) => { const e = document.createElement('div'); e.className = cls + ' lay-sample'; e.innerHTML = html; if (style) e.style.cssText = style; hud.appendChild(e); return e; };
      if (scene === 'play' || scene === 'all') {
        hurry.classList.add('on');
        mk('howto', HOWTO_HTML);
        mk('bn', '<div><small>NEW LEADER</small>Germany</div>', 'transform:translate(-50%,-50%)');
        mk('fx-pill country', '<span>Germany</span><small>DE</small><b>1,250 m</b>', 'left:50%;top:40%;transform:translate(-50%,-50%)');
        mk('fx-name', 'GERMANY', 'left:50%;top:60%;transform:translate(-50%,-50%);opacity:1');
        mk('bg-word lets-go', [..."LET'S GO!"].map((ch, i) => `<i style="color:${WORD_COLORS[i % WORD_COLORS.length]}">${ch}</i>`).join(''), 'transform:translateY(-50%)');
      }
      if (scene === 'events' || scene === 'all') {
        const av = n => `<i style="background-image:url('${placeholderAvatar(n)}')"></i>`;
        mk('bn combo', `<div class="cbp">${av('Mia')}${av('Leon')}${av('Sofia')}</div><div class="cbt"><b>COMBO BREAKER</b><span>Germany  +20 m</span></div>`, 'transform:translate(-50%,-50%)');
        mk('bn thanks', `<span class="ic round" style="background-image:url('${placeholderAvatar('Mia')}')"></span><div><small>THANK YOU  →  Germany</small><div class="gl1">Mia</div><div class="gl2">Rose · 1 coins</div><div class="gl3">+1 pts → Germany</div></div><span class="gi"><u>\u{1F339}</u></span>`, 'transform:translate(-50%,-50%)');
        mk('bn double', 'LAST 30 SECONDS<br><b>DOUBLE POINTS \u00D72</b>', 'transform:translate(-50%,-50%);text-align:center');
        mk('bn event', '<div><small>EVENT</small>Special round</div>', 'transform:translate(-50%,-50%)');
        mk('wh-alarm', '<b>WHEEL OF DOOM</b><i>THE CHAT HAS SPOKEN</i>', 'background:none');
        mk('wh-intro', '<span style="font-size:20vw">\u{1F419}</span><b>KRAKEN</b>');
        monEl.classList.add('on'); paintMon(0.63, '63 / 100');
        const w = mk('wheel', '<div style="position:absolute;inset:0;border-radius:50%;background:conic-gradient(#7b2cbf,#c46a2c,#c4102e,#2a9df4,#ff5a1f,#5a6b8c,#16a05d,#7b2cbf);border:2vw solid #ffd84a;box-sizing:border-box"></div>');
      }
      if (scene === 'results' || scene === 'all') mk('bg-num', '5', 'transform:translateY(-50%)');
    },
    hideResults(animated) {
      rank.style.display = '';
      if (!results) return;
      const r = results; results = null;
      if (!animated) { r.remove(); return; }
      r.classList.add('bye'); setTimeout(() => r.remove(), 1050);
    }
  };
}
