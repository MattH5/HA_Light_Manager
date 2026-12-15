import{a as b,b as c,c as j,e as u,g as F,k as Y}from"./chunks/chunk-WBXKXIKN.js";var V=e=>Math.max(1,Math.min(100,Math.round(e)));function A(e,i,t){let n=i.real||(a=>Math.round(a));e.setAttribute("aria-valuemin",String(n(1))),e.setAttribute("aria-valuemax",String(n(100))),e.setAttribute("aria-valuenow",String(n(Math.max(1,Math.min(100,t)))));let s=e.querySelector("[data-pct]")?.textContent;s?e.setAttribute("aria-valuetext",s):e.removeAttribute("aria-valuetext")}var H=5,dt=400;function C(e,i){let t=!e.__lmDrag;if(e.__lmDrag=i,e.dataset.dragging||(e.style.setProperty("--lvl",`${i.value()}%`),A(e,i,i.value())),i.label&&e.setAttribute("aria-label",i.label),!t)return;e.setAttribute("role","slider"),e.hasAttribute("tabindex")||(e.tabIndex=0);let n,s;e.addEventListener("keydown",o=>{if(o.target!==e)return;let h=n??V(e.__lmDrag.value()),B={ArrowLeft:h-H,ArrowDown:h-H,ArrowRight:h+H,ArrowUp:h+H,Home:1,End:100}[o.key];B!==void 0&&(o.preventDefault(),n=V(B),e.dataset.dragging="1",e.style.setProperty("--lvl",`${n}%`),e.__lmDrag.preview?.(n),A(e,e.__lmDrag,n),clearTimeout(s),s=window.setTimeout(()=>{let ct=n;n=void 0,delete e.dataset.dragging,e.isConnected&&e.__lmDrag.commit(ct)},dt))});let a=null,r=!1,l=0,d=o=>{let h=e.getBoundingClientRect();return Math.max(1,Math.min(100,Math.round((o-h.left)/h.width*100)))};e.addEventListener("pointerdown",o=>{o.target.closest("button:not([data-drag-ok])")||o.pointerType==="touch"&&(o.clientX<24||o.clientX>window.innerWidth-24)||(a={x:o.clientX,y:o.clientY,id:o.pointerId},r=!1)}),e.addEventListener("pointermove",o=>{if(!a)return;let h=o.clientX-a.x,B=o.clientY-a.y;if(!r){if(Math.abs(B)>8&&Math.abs(B)>Math.abs(h)){a=null;return}if(Math.abs(h)<=8)return;r=!0,clearTimeout(s),n=void 0,e.dataset.dragging="1";try{e.setPointerCapture(a.id)}catch{}}o.preventDefault(),l=d(o.clientX),e.style.setProperty("--lvl",`${l}%`),e.__lmDrag.preview?.(l),A(e,e.__lmDrag,l)});let v=()=>{delete e.dataset.dragging,a=null,r=!1};e.addEventListener("pointerup",()=>{if(r){e.__lmDrag.commit(l);let o=h=>{h.stopPropagation(),h.preventDefault()};e.addEventListener("click",o,{capture:!0,once:!0}),setTimeout(()=>e.removeEventListener("click",o,{capture:!0}),50)}v()}),e.addEventListener("pointercancel",()=>{if(r){let o=e.__lmDrag;e.style.setProperty("--lvl",`${o.value()}%`),o.reset?o.reset():o.preview?.(o.value()),A(e,o,o.value())}v()})}var O=[[2e3,[255,138,42]],[2200,[255,154,60]],[2700,[255,180,105]],[3e3,[255,197,128]],[3500,[255,214,160]],[4e3,[255,228,191]],[4500,[255,240,224]],[5e3,[238,242,255]],[6e3,[219,231,255]],[6500,[207,224,255]]];function J(e){for(let i=1;i<O.length;i++)if(e<=O[i][0]){let[t,n]=O[i-1],[s,a]=O[i],r=Math.max(0,(e-t)/(s-t));return n.map((l,d)=>Math.round(l+(a[d]-l)*r))}return[207,224,255]}var x=e=>`rgb(${e.map(Math.round).join(",")})`;function U(e){return e?e.kelvin?J(e.kelvin):e.color&&/^#[0-9a-f]{6}$/i.test(e.color)?[1,3,5].map(i=>parseInt(e.color.slice(i,i+2),16)):e.type==="dynamic"&&e.palette?.length?e.palette[0]:e.color_mode==="rgb"&&e.rgb_color?e.rgb_color:e.color_temp_kelvin?J(e.color_temp_kelvin):[255,180,105]:[255,180,105]}function ht(e){let[i,t,n]=e.map(v=>v/255),s=Math.max(i,t,n),a=Math.min(i,t,n),r=(s+a)/2,l=s-a;return l?[((s===i?(t-n)/l%6:s===t?(n-i)/l+2:(i-t)/l+4)*60+360)%360,l/(1-Math.abs(2*r-1)),r]:[0,0,r]}function z(e,i,t){let n=a=>(a+e/30)%12,s=i*Math.min(t,1-t);return[0,8,4].map(a=>Math.round(255*(t-s*Math.max(-1,Math.min(n(a)-3,9-n(a),1)))))}function pt(e){let[i,t]=ht(e),n=(Math.max(...e)-Math.min(...e))/255,s=.4+.6*Math.min(1,n/.5);e[2]>e[0]&&(s=.22+(s-.22)*Math.max(0,Math.min(1,(n-.3)/.3)));let a=t*s;return{lb:z(i,.6*a,.9),lf:z(i,.7*a,.81),db:z(i,.36*a,.19),df:z(i,.44*a,.27)}}function Q(e){let i=pt(e);return`--dot:${x(e)};--tl:${x(i.lb)};--tlf:${x(i.lf)};--td:${x(i.db)};--tdf:${x(i.df)}`}var ut=[[/washroom|toilet|\bwc\b|\bloo\b|restroom|lavatory|cloakroom/,"mdi:toilet"],[/bath|ensuite|en-suite|shower|powder/,"mdi:shower"],[/nursery|baby|kid|child|playroom/,"mdi:teddy-bear"],[/bed|sleep|guest/,"mdi:bed-outline"],[/laundry|washing|utility/,"mdi:washing-machine"],[/kitchen|pantry/,"mdi:stove"],[/dining|dinner/,"mdi:silverware-fork-knife"],[/workshop|shed/,"mdi:hammer-wrench"],[/stud|office|desk|work|\bden\b/,"mdi:desk"],[/garage|carport/,"mdi:garage"],[/garden|yard|lawn|outdoor|outside/,"mdi:flower-outline"],[/patio|terrace|balcony|deck|porch|veranda/,"mdi:balcony"],[/\btv\b|media|cinema|theat|movie|entertain/,"mdi:television"],[/entr|foyer|door|vestibule|lobby/,"mdi:door"],[/stair|landing/,"mdi:stairs"],[/hall|corridor|passage/,"mdi:shoe-print"],[/gym|fitness/,"mdi:dumbbell"],[/librar|reading/,"mdi:bookshelf"],[/closet|wardrobe|dressing/,"mdi:hanger"],[/basement|cellar/,"mdi:stairs-down"],[/attic|loft/,"mdi:home-roof"],[/pool/,"mdi:pool"]];function w(e,i){if(e&&e!=="mdi:sofa-outline")return e;let t=(i||"").toLowerCase();return ut.find(([n])=>n.test(t))?.[1]||"mdi:sofa-outline"}var M=e=>x(U(e)),Z=e=>e.picture?.includes("token=")?`url("${encodeURI(e.picture)}")`:e.colours?.length?`linear-gradient(135deg, ${e.colours.map(i=>`rgb(${i.join(",")})`).join(", ")})`:"none",f="Auto",W="Manual",it=(e,i)=>e?.states?.[i]?.attributes||{},S=(e,i)=>it(e,i).lights||[],tt=new WeakMap,p=(e,i)=>{let t=e?.states,n=t&&tt.get(t);if(n?.has(i))return n.get(i);let s=it(e,i),a=S(e,i),l=!s.on||!a.length||a.map(d=>t[d]).some(d=>d?.state==="on"&&(d.attributes.brightness==null||d.attributes.brightness>0))?s:{...s,on:!1};return t&&(n||tt.set(t,n=new Map),n.set(i,l)),l},st=(e,i,t)=>!e||!i||e.themes!==i.themes||e.states?.[t]!==i.states?.[t]||S(i,t).some(n=>e.states?.[n]!==i.states?.[n]),at=(e,i)=>S(e,i).map(t=>e.states[t]).filter(t=>t?.state==="on");function y(e,i){let t=at(e,i).filter(n=>n.attributes.brightness!=null);return t.length?Math.round(t.reduce((n,s)=>n+s.attributes.brightness,0)/t.length/2.55):0}function et(e,i){let t=at(e,i).filter(n=>n.attributes.color_temp_kelvin);if(t.length)return Math.round(t.reduce((n,s)=>n+s.attributes.color_temp_kelvin,0)/t.length)}function nt(e,i){let t=S(e,i).map(n=>e.states[n]).filter(n=>n?.attributes?.min_color_temp_kelvin);if(t.length)return[Math.min(...t.map(n=>n.attributes.min_color_temp_kelvin)),Math.max(...t.map(n=>n.attributes.max_color_temp_kelvin))]}function gt(e,i){let t=p(e,i),n=e?.states?.[i]?.state,s=n&&n!==f&&n!==W?n:t.active_scene,a=(t.scenes||[]).find(r=>r.name===s);return a?U(a):[255,180,105]}function ot(e,i,t){let n=gt(i,t);e.style.setProperty("--scene",x(n));for(let s of Q(n).split(";")){let a=s.indexOf(":");e.style.setProperty(s.slice(0,a),s.slice(a+1))}}function X(e,i){let t=p(e,i),n=(t.scenes||[]).find(s=>s.name===t.active_scene);return n?M(n):"#ffb469"}var T=(e,i)=>i.name||p(e,i.entity).room_name||i.entity;function ft(e,i){let t=p(e,i);if(!t.on)return"Off";let n=e.states[i]?.state,s=n===f?t.active_scene:n===W?"Changed by hand":n,a=y(e,i);return[s,a?`${a}%`:""].filter(Boolean).join(" \xB7 ")||"On"}function K(e,i){let t=p(e,i);if(!t.on)return"Off";let n=e.states[i]?.state;return n===f?t.active_scene?`Auto \xB7 ${t.active_scene}`:"Auto":n===W?"Changed by hand":n}var rt=(e,i)=>e.callService("light_manager","run_action",{room:p(e,i).room_id,action:"toggle"}),L=(e,i,t)=>e.callService("select","select_option",{entity_id:i,option:t}),lt=(e,i,t)=>e.callService("light_manager","run_action",{room:p(e,i).room_id,action:"brightness",level:t}),mt=j`<svg viewBox="0 0 24 24">
  <g class="rays" fill="none"><path d="M12 -2.5v2.2M2.2 1.8l1.6 1.6M21.8 1.8l-1.6 1.6M-1.3 9h2.2M25.3 9h-2.2"/></g>
  <path class="glass" d="M12 2a7 7 0 0 0-4 12.74V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-1.26A7 7 0 0 0 12 2z"/>
  <path class="base" d="M9 18h6v1.2a1 1 0 0 1-.6.9L13.5 21h-3l-.9-.9a1 1 0 0 1-.6-.9z"/></svg>`,bt=j`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,N=e=>c`<span class="orb" style="--o:${M(e)}"></span>`,E=b`
  :host {
    --a-text: #1f1f1f; --a-sub: #5f6368; --a-offBg: #e6e6e3; --a-offBadge: #f7f7f5;
    --a-onText: #2a1a08; --a-selBg: #1f1f1f; --a-selText: #ffffff;
    --a-chipBg: rgba(255, 255, 255, 0.6); --a-track: rgba(255, 255, 255, 0.95);
    --scene: #ffb469;
    /* u1: on tints from the scene's dot colour (setTint: --tl/--tlf light, --td/--tdf dark), as in the panel */
    --a-onTint: var(--tl, color-mix(in srgb, var(--scene) 42%, #fbf8f3)); --a-onFill: var(--tlf, var(--a-onTint));
    --warm: var(--scene); --warmDeep: #2a1a08;
    font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif);
  }
  :host(.dark) {
    --a-text: #ececec; --a-sub: #a8abb0; --a-offBg: #26272b; --a-offBadge: #33353a;
    --a-onText: #ffe6c7; --a-selBg: #ffb469; --a-selText: #2a1a08;
    --a-chipBg: rgba(255, 255, 255, 0.08); --a-track: var(--a-onFill);
    --a-onTint: var(--td, color-mix(in srgb, var(--scene) 26%, #141416)); --a-onFill: var(--tdf, var(--a-onTint));
  }
  * { box-sizing: border-box; }
  button { font: inherit; color: inherit; cursor: pointer; border: none; background: none; padding: 0; }
  ha-card { background: none; box-shadow: none; border: none; overflow: visible;
    --ha-card-background: transparent; --ha-card-box-shadow: none; --ha-card-border-width: 0; }
  .pill { display: flex; align-items: center; gap: 10px; height: 56px; border-radius: 28px; padding: 0 6px; position: relative;
    overflow: hidden; background: var(--a-offBg); color: var(--a-text); }
  .pill.on { background: var(--a-onTint); color: var(--a-onText); }
  .badge { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none;
    position: relative; background: var(--a-offBadge); color: var(--a-sub); }
  /* c3 design D: the room icon is a ring when the room is off and filled with the scene colour when on */
  .badge.lit { background: none; box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--a-sub) 45%, transparent); }
  .on .badge.lit { background: var(--warm); color: var(--warmDeep); box-shadow: none; }
  :host(.dark) .on .badge.lit { box-shadow: 0 0 14px 1px color-mix(in srgb, var(--warm) 55%, transparent); }
  /* ...and a bare + after a thin divider opens the pop-up */
  .plus { margin-left: auto; width: 44px; height: 44px; flex: none; position: relative; display: flex; align-items: center; justify-content: center; }
  .plus::before { content: ""; position: absolute; left: 0; top: 12px; bottom: 12px; width: 1px; background: color-mix(in srgb, var(--a-sub) 35%, transparent); }
  .plus svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
  .end { margin-left: auto; width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; position: relative; }
  .end.pwr { background: var(--a-offBadge); }
  .on .end.pwr { background: var(--a-selBg); color: var(--a-selText); }
  .txt { min-width: 0; position: relative; line-height: 1.25; }
  .name { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sub { font-size: 13px; opacity: 0.8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .drag { touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .fill { position: absolute; left: 0; top: 0; bottom: 0; width: var(--lvl, 60%); pointer-events: none; transition: opacity 0.2s; }
  .is-off .fill { opacity: 0; }
  .chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; min-width: 0; }
  .chips::-webkit-scrollbar { display: none; }
  .chips.fit { overflow: hidden; }
  .chip[hidden] { display: none; }
  .chip.more { padding: 0 12px; font-weight: 600; }
  .is-off .bl { display: none; }
  .chips.fade { -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); }
  .chip { flex: none; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px 0 4px; border-radius: 18px;
    font-size: 13px; font-weight: 500; background: var(--a-chipBg); color: inherit; }
  /* The selected scene is tinted in its own colour (--sc on the button) with a ring, not the black/amber selection */
  .chip.sel, .scene.sel { background: color-mix(in srgb, var(--sc, #ffb469) 48%, var(--a-offBg)); color: var(--a-onText); font-weight: 600;
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc, #ffb469) 55%, #3a3330); }
  :host(.dark) .chip.sel, :host(.dark) .scene.sel { background: color-mix(in srgb, var(--sc, #ffb469) 30%, var(--a-offBg));
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc, #ffb469) 70%, var(--a-offBg)); }
  .orb { width: 28px; height: 28px; border-radius: 50%; flex: none; background: radial-gradient(circle at 35% 30%, #fff, var(--o)); }
  /* u4: in dark the dots are smaller and softer, so they don't outshine the names */
  :host(.dark) .orb { width: 24px; height: 24px; margin-left: 2px;
    background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--o) 55%, #fff), color-mix(in srgb, var(--o) 80%, #000)); }
  /* u5: off, a brightness bar is flat and says what it does */
  .bri.is-off, .drag.bri.is-off { background: transparent; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--a-sub) 45%, transparent); }
  .bri.is-off .sub, .bri.is-off b { color: var(--a-sub); font-weight: 500; }
  ha-icon { --mdc-icon-size: 22px; }
  @media (prefers-reduced-motion: reduce) { .fill { transition: none; } }
`,g;function vt(){let e=document.activeElement;for(;e?.shadowRoot?.activeElement;)e=e.shadowRoot.activeElement;return e}var _=class extends F{constructor(){super(...arguments);this._close=()=>{this.open=!1;let t=this._returnFocus;this._returnFocus=void 0,t?.isConnected&&t.focus({preventScroll:!0})};this._onKey=t=>{t.key==="Escape"&&this.open&&this._close()};this._onNav=()=>{this.open&&this._close()}}static show(t,n){g??=document.querySelector("lm-room-popup")||void 0,g||(g=document.createElement("lm-room-popup"),document.body.appendChild(g)),g._returnFocus=vt(),g.hass=t,g.entity=n,g.open=!0}static update(t){g?.open&&g.hass!==t&&(g.hass=t)}shouldUpdate(t){return t.size!==1||!t.has("hass")?!0:st(t.get("hass"),this.hass,this.entity)}_allScenes(t){this._close(),history.pushState(null,"",`/light-manager?scenes=${encodeURIComponent(t)}&back=1`),window.dispatchEvent(new CustomEvent("location-changed",{detail:{replace:!1}}))}connectedCallback(){super.connectedCallback(),window.addEventListener("keydown",this._onKey),window.addEventListener("location-changed",this._onNav),window.addEventListener("popstate",this._onNav)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("keydown",this._onKey),window.removeEventListener("location-changed",this._onNav),window.removeEventListener("popstate",this._onNav)}updated(t){t.has("open")&&this.open&&this.renderRoot.querySelector(".pwrx")?.focus({preventScroll:!0}),this.classList.toggle("dark",!!this.hass?.themes?.darkMode),ot(this,this.hass,this.entity);let n=nt(this.hass,this.entity),s=this.renderRoot.querySelector(".bri.drag");s&&C(s,{label:"Brightness",value:()=>p(this.hass,this.entity).on?y(this.hass,this.entity):0,preview:r=>this._bri=r,commit:r=>{this._bri=void 0,lt(this.hass,this.entity,r)}});let a=this.renderRoot.querySelector(".warmth.drag");a&&n&&C(a,{label:"Warmth",value:()=>{let r=et(this.hass,this.entity);return r?(r-n[0])/(n[1]-n[0]||1)*100:50},real:r=>Math.round((n[0]+(n[1]-n[0])*r/100)/50)*50,preview:r=>this._k=Math.round((n[0]+(n[1]-n[0])*r/100)/50)*50,commit:r=>{this._k=void 0;let l=Math.round((n[0]+(n[1]-n[0])*r/100)/50)*50,d=S(this.hass,this.entity).filter(v=>(this.hass.states[v]?.attributes?.supported_color_modes||[]).some(o=>o!=="onoff"&&o!=="brightness"));this.hass.callService("light","turn_on",{entity_id:d,color_temp_kelvin:l})}})}render(){if(!this.open||!this.hass||!this.entity)return u;let t=p(this.hass,this.entity),n=this.hass.states[this.entity]?.state,s=this._bri??y(this.hass,this.entity),a=nt(this.hass,this.entity),r=this._k??et(this.hass,this.entity);return c`
      <div class="backdrop" @click=${this._close}></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label=${t.room_name}>
        <div class="row">
          <div class="pill grow"><span class="badge"><ha-icon icon=${w(t.room_icon,t.room_name)}></ha-icon></span><span class="name">${t.room_name}</span></div>
          <button class="end pwrx" title="Close" aria-label="Close" @click=${this._close}><ha-icon icon="mdi:close"></ha-icon></button>
        </div>
        <div class="row ${t.on?"on":""}">
          <div class="pill grow bri drag ${t.on?"on":"is-off"}">
            <span class="fill"></span>
            <span class="badge"><ha-icon icon="mdi:brightness-6"></ha-icon></span>
            <div class="txt"><div class="name">Brightness</div><div class="sub">${t.on||this._bri!==void 0?`${s}%`:"Off \xB7 drag to turn on"}</div></div>
          </div>
          <button class="end pwr" title="Turn ${t.on?"off":"on"}" aria-label="Turn ${t.on?"off":"on"}" @click=${()=>rt(this.hass,this.entity)}><ha-icon icon="mdi:power"></ha-icon></button>
        </div>
        ${a&&t.on?c`<div class="pill warmth drag" style="--lvl:${r?(r-a[0])/(a[1]-a[0]||1)*100:50}%">
          <span class="knob" ?hidden=${!r}></span>
          <span class="badge"><ha-icon icon="mdi:thermometer"></ha-icon></span>
          <div class="txt"><div class="name">Warmth</div><div class="sub">${r?`${r}K`:"Off"}</div></div>
        </div>`:u}
        <div class="section"><ha-icon icon="mdi:palette-outline"></ha-icon>Favourite scenes</div>
        <div class="grid">
          <button class="scene ${n===f?"sel":""}" style="--sc:${X(this.hass,this.entity)}" @click=${()=>L(this.hass,this.entity,f)}>
            <span class="swatch auto"><ha-icon icon="mdi:calendar-clock"></ha-icon></span>
            <span class="txt"><span class="name">Auto</span>${n===f&&t.active_scene?c`<span class="sub">${t.active_scene}</span>`:u}</span>
          </button>
          ${(t.scenes||[]).filter(l=>l.favourite).map(l=>c`
            <button class="scene ${n===l.name?"sel":""}" style="--sc:${M(l)}" @click=${()=>L(this.hass,this.entity,l.name)}>
              ${Z(l)!=="none"?c`<span class="swatch" style="background-image:${Z(l)}; background-color:${M(l)}"></span>`:c`<span class="swatch">${N(l)}</span>`}
              <span class="txt"><span class="name">${l.name}</span></span>
            </button>`)}
          <button class="allscenes" @click=${()=>this._allScenes(t.room_id)}><ha-icon icon="mdi:format-list-bulleted"></ha-icon>All scenes</button>
        </div>
      </div>`}};_.properties={hass:{attribute:!1},entity:{},open:{type:Boolean,reflect:!0},_bri:{state:!0},_k:{state:!0}},_.styles=[E,b`
    :host { position: fixed; inset: 0; z-index: 9; display: none; }
    :host([open]) { display: flex; align-items: flex-start; justify-content: center; }
    .backdrop { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.35); backdrop-filter: blur(4px); }
    .sheet { position: relative; margin-top: 6vh; width: min(440px, calc(100vw - 24px)); max-height: 88vh; overflow: auto;
      background: var(--card-background-color, #fff); color: var(--a-text); border-radius: 32px; padding: 14px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3); display: flex; flex-direction: column; gap: 10px; animation: up 0.18s ease-out; }
    :host(.dark) .sheet { background: #1c1c1f; }
    @keyframes up { from { transform: translateY(12px); opacity: 0; } }
    @media (max-width: 600px) { :host([open]) { align-items: flex-end; } .sheet { margin: 0; width: 100vw; border-radius: 28px 28px 0 0; max-height: 92vh; } }
    .row { display: flex; gap: 8px; align-items: center; }
    .grow { flex: 1; min-width: 0; }
    .pwrx, .end.pwr { background: var(--a-offBg); }
    .bri .fill { background: var(--a-onFill); }
    .swatch .orb { width: 40px; height: 40px; }
    :host(.dark) .swatch .orb { width: 34px; height: 34px; margin: 0; }
    .warmth { background: linear-gradient(90deg, #ffb35c, #fff1dd, #cfe3ff); color: #1f1f1f; }
    :host(.dark) .warmth { background: linear-gradient(90deg, #7a4a1c, #6b6255, #3d4f6b); color: #ececec; }
    .knob { position: absolute; top: 8px; bottom: 8px; width: 6px; border-radius: 3px; left: calc(var(--lvl, 50%) - 3px); background: #fff; box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.2); pointer-events: none; }
    .section { display: flex; align-items: center; gap: 8px; margin: 6px 6px 0; font-size: 13px; color: var(--a-sub); }
    .section ha-icon { --mdc-icon-size: 18px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .allscenes { grid-column: 1 / -1; height: 48px; border-radius: 24px; border: 1.5px solid var(--a-text); display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 600; }
    .allscenes ha-icon { --mdc-icon-size: 20px; }
    .scene { display: flex; align-items: center; gap: 10px; height: 52px; padding: 0 10px 0 6px; border-radius: 26px; text-align: left; background: var(--a-offBg); }
    .scene .name { font-size: 14px; display: block; }
    .scene .sub { display: block; }
    .swatch { width: 40px; height: 40px; border-radius: 50%; flex: none; background-size: cover; background-position: center; display: flex; align-items: center; justify-content: center; }
    .swatch.auto { background: var(--a-offBadge); color: var(--a-sub); }
  `];var m=class extends F{constructor(){super(...arguments);this.openPopup=()=>_.show(this.hass,this._config.entity);this.toggle=()=>rt(this.hass,this._config.entity)}setConfig(t){if(!t?.entity)throw new Error("Pick a Light Manager room");this._config=t}shouldUpdate(t){return t.has("hass")&&this.hass&&_.update(this.hass),t.size!==1||!t.has("hass")||!this._config?!0:st(t.get("hass"),this.hass,this._config.entity)}updated(){if(!this.hass||!this._config)return;this.classList.toggle("dark",!!this.hass.themes?.darkMode),ot(this,this.hass,this._config.entity),this.renderRoot.querySelectorAll(".chips.fit").forEach(n=>{let s=()=>{let a=[...n.querySelectorAll(".chip:not(.more)")],r=n.querySelector(".more");a.forEach(l=>l.hidden=!1),r.hidden=n.scrollWidth<=n.clientWidth+1;for(let l=a.length-1,d=1;l>0&&!r.hidden&&n.scrollWidth>n.clientWidth+1;l--,d++)a[l].hidden=!0,r.textContent=`+${d}`};s(),n._ro||(n._ro=new ResizeObserver(s)).observe(n)}),this.renderRoot.querySelectorAll(".chips:not(.fit)").forEach(n=>{let s=()=>n.classList.toggle("fade",n.scrollWidth-n.scrollLeft>n.clientWidth+2);s(),n.dataset.fadeBound||(n.dataset.fadeBound="1",n.addEventListener("scroll",s,{passive:!0}))});let t=this.renderRoot.querySelector(".drag");t&&C(t,{label:`${T(this.hass,this._config)} brightness`,value:()=>p(this.hass,this._config.entity).on?y(this.hass,this._config.entity):t.classList.contains("is-off")?80:0,preview:n=>{let s=t.querySelector("[data-pct]");s&&(s.textContent=`${n}%`),t.classList.remove("is-off")},reset:()=>{let n=p(this.hass,this._config.entity).on,s=t.querySelector("[data-pct]");t.classList.toggle("is-off",!n),s&&(s.textContent=n?`${y(this.hass,this._config.entity)}%`:"Off \xB7 drag to turn on")},commit:n=>lt(this.hass,this._config.entity,n)})}iconToggle(t,n,s,a){return c`<button class="badge lit" style=${a?`width:${a}px;height:${a}px`:""} aria-label="Turn ${s} ${t?"off":"on"}"
      title="Turn ${t?"off":"on"}" @click=${this.toggle}><ha-icon icon=${n||"mdi:sofa-outline"}></ha-icon></button>`}plus(t){return c`<button class="plus" aria-label="Open ${t} scenes" title="Scenes" @click=${n=>{n.stopPropagation(),this.openPopup()}}>${bt}</button>`}static async getConfigElement(){return await import("./chunks/editors-ZEKJSTM6.js"),document.createElement("light-manager-card-editor")}static getStubConfig(t){return{entity:Object.keys(t.states).find(s=>s.startsWith("select.")&&t.states[s].attributes?.room_id&&t.states[s].attributes?.scenes)||""}}missing(){return c`<ha-card><div class="pill"><span class="txt">Light Manager room not found: ${this._config?.entity}</span></div></ha-card>`}chips(t,n=!0,s=!1){let a=p(this.hass,t),r=this.hass.states[t]?.state,l=(a.scenes||[]).filter(d=>!n||d.favourite);return c`<div class="chips ${s?"fit":""}">
      <button class="chip ${r===f?"sel":""}" style="--sc:${X(this.hass,t)};padding-left:12px" @click=${()=>L(this.hass,t,f)}>Auto</button>
      ${l.map(d=>c`<button class="chip ${r===d.name?"sel":""}" style="--sc:${M(d)}" @click=${()=>L(this.hass,t,d.name)}>
        ${N(d)}${d.name}</button>`)}
      ${s?c`<button class="chip more" hidden aria-label="More scenes" @click=${this.openPopup}></button>`:u}
    </div>`}};m.properties={hass:{attribute:!1},_config:{state:!0}};var D=class extends m{getCardSize(){return 1}getGridOptions(){return{columns:6,rows:1,min_columns:4}}render(){if(!this.hass||!this._config)return u;let i=this._config.entity;if(!this.hass.states[i])return this.missing();let t=p(this.hass,i),n=T(this.hass,this._config),s=a=>{a.target===a.currentTarget&&(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),this.toggle())};return c`<ha-card><div class="pill ${t.on?"on":""}" @click=${this.toggle} @keydown=${s}
        role="button" tabindex="0" aria-label="Turn ${n} ${t.on?"off":"on"}">
      <span class="badge lit"><ha-icon icon=${w(t.room_icon,t.room_name)}></ha-icon></span>
      <div class="txt"><div class="name">${n}</div><div class="sub">${ft(this.hass,i)}</div></div>
      ${this.plus(n)}
    </div></ha-card>`}};D.styles=[E,b`
    :host { display: block; container-type: inline-size; }
    .pill { cursor: pointer; gap: 8px; padding: 0 0 0 6px; }
    .badge { width: 40px; height: 40px; }
    .txt { flex: 1; }
    .name { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: break-word; line-height: 1.15; }
    .plus { width: 40px; }
    @container (max-width: 200px) {
      .pill { gap: 6px; } .badge, .plus { width: 36px; } .badge { height: 36px; } .badge ha-icon { --mdc-icon-size: 20px; }
      .name { font-size: 14px; } .sub { font-size: 11.5px; }
    }
    @container (max-width: 172px) { .name { font-size: 13px; } }
  `];var I=class extends m{getCardSize(){return 1}getGridOptions(){return{columns:12,rows:1,min_columns:6}}render(){if(!this.hass||!this._config)return u;let i=this._config.entity;if(!this.hass.states[i])return this.missing();let t=p(this.hass,i),n=T(this.hass,this._config);return c`<ha-card><div class="pill drag ${t.on?"on":"is-off"}">
      <span class="fill"></span>
      ${this.iconToggle(t.on,w(t.room_icon,t.room_name),n)}
      <div class="txt"><div class="name">${n}</div><div class="sub">${t.on?c`${K(this.hass,i).replace(/^Auto · /,"")} · <span data-pct .textContent=${`${y(this.hass,i)}%`}></span>`:"Off"}</div></div>
      ${this.plus(n)}
    </div></ha-card>`}};I.styles=[E,b`
    .pill.on { background: var(--a-onTint); }
    .fill { background: var(--a-onFill); }
    .drag.on .txt { color: var(--a-onText); }
    .drag.is-off .txt { color: var(--a-text); }
  `];var k=class extends m{constructor(){super(...arguments);this._held=!1;this._down=t=>{this._held=!1,this._start={x:t.clientX,y:t.clientY},clearTimeout(this._holdTimer),this._holdTimer=window.setTimeout(()=>{this._held=!0,this.openPopup()},500)};this._move=t=>{this._start&&Math.hypot(t.clientX-this._start.x,t.clientY-this._start.y)>10&&clearTimeout(this._holdTimer)};this._up=()=>clearTimeout(this._holdTimer);this._click=()=>{if(this._held){this._held=!1;return}this.toggle()};this.showsName=!0}getCardSize(){return 2}getGridOptions(){return{columns:3,rows:"auto",min_columns:3}}willUpdate(){let t=this.layout==="grid";this.toggleAttribute("grid",t),this.toggleAttribute("fill",t&&typeof this._config?.grid_options?.rows=="number")}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this._holdTimer),this._held=!1}render(){if(!this.hass||!this._config)return u;let t=this._config.entity;if(!this.hass.states[t])return this.missing();let n=p(this.hass,t),s=T(this.hass,this._config);return c`<ha-card><button class="tile ${n.on?"on":""}" aria-pressed=${n.on?"true":"false"} aria-label="${s} lights"
        title="${this.showsName?"":`${s}: `}Tap to switch ${n.on?"off":"on"}; hold for scenes"
        @pointerdown=${this._down} @pointermove=${this._move} @pointerup=${this._up} @pointercancel=${this._up} @pointerleave=${this._up}
        @contextmenu=${a=>a.preventDefault()} @click=${this._click}
        @keydown=${a=>{(a.key==="ContextMenu"||a.key==="Enter"&&a.shiftKey)&&(a.preventDefault(),this.openPopup())}}>
      ${this.face(n.on,s,w(n.room_icon,n.room_name))}
    </button></ha-card>`}face(t,n,s){return c`<span class="bulb" aria-hidden="true"><span class="halo"></span>${mt}</span>
      <span class="n">${n}</span>
      <span class="st">${t?"On":"Off"}</span>`}};k.properties={...m.properties,layout:{}},k.styles=[E,b`
    :host { --a-offIcon: #a9aaa6; }
    :host(.dark) { --a-offIcon: #5b5d63; }
    :host { display: block; }
    :host([fill]), :host([fill]) ha-card, :host([fill]) .tile { height: 100%; }
    :host(:not([grid])) .tile { max-width: 128px; margin: 0 auto; }
    .tile { width: 100%; aspect-ratio: 1 / 1.05; border-radius: 22px; background: var(--a-offBg); color: var(--a-sub);
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 8px 4px; min-width: 0;
      transition: background .25s; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
    .tile.on { background: var(--a-onFill); color: var(--a-onText); }
    .bulb { position: relative; display: block; width: 38%; aspect-ratio: 1; }
    .bulb svg { display: block; width: 100%; height: 100%; overflow: visible; }
    .bulb .glass { fill: var(--a-offIcon); transition: fill .25s; }
    .bulb .base { fill: var(--a-offIcon); opacity: .8; transition: fill .25s; }
    .bulb .rays { stroke: var(--scene); stroke-width: 2; stroke-linecap: round; opacity: 0; transform-origin: 12px 9px; transform: scale(.7); transition: opacity .25s, transform .25s; }
    .bulb .halo { position: absolute; inset: -35%; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--scene) 70%, transparent) 0%, transparent 65%); opacity: 0; transition: opacity .25s; }
    .on .bulb .glass { fill: var(--scene); }
    .on .bulb .base { fill: color-mix(in srgb, var(--scene) 55%, #6b5a48); }
    .on .bulb .rays { opacity: 1; transform: scale(1); }
    .on .bulb .halo { opacity: 1; }
    .n { font-size: 13px; font-weight: 600; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; position: relative; }
    .st { font-size: 12px; opacity: .8; margin-top: -4px; position: relative; }
    @media (prefers-reduced-motion: reduce) { .tile, .bulb * { transition: none; } }
  `];var P=class extends k{constructor(){super(...arguments);this.showsName=!1}face(t,n,s){return c`<ha-icon class="ri" aria-hidden="true" icon=${s||"mdi:sofa-outline"}></ha-icon>`}};P.styles=[...k.styles,b`
    /* the icon follows the tile's size only (46% of its width, at most 70% of its height) */
    .tile { container-type: size; }
    .ri { display: flex; --mdc-icon-size: min(46cqw, 70cqh); color: var(--a-offIcon); transition: color .25s, filter .25s; }
    .on .ri { color: color-mix(in srgb, var(--scene) 55%, #4a2a10); }
    :host(.dark) .on .ri { color: var(--scene); filter: drop-shadow(0 0 6px color-mix(in srgb, var(--scene) 75%, transparent)); }
    @media (prefers-reduced-motion: reduce) { .ri { transition: none; } }
  `];var R=class extends m{getCardSize(){return 3}getGridOptions(){return{columns:12,rows:3,min_columns:6}}render(){if(!this.hass||!this._config)return u;let i=this._config.entity;if(!this.hass.states[i])return this.missing();let t=p(this.hass,i),n=T(this.hass,this._config),s=this.hass.states[i]?.state,r=[null,...(t.scenes||[]).filter(o=>o.favourite)],l=[];for(let o=0;o<r.length;o+=6)l.push(r.slice(o,o+6));let d=Math.min(this._page||0,l.length-1),v=o=>{let h=o?s===o.name:s===f;return c`<button class="sb ${h?"sel":""}" style="--sc:${o?M(o):X(this.hass,i)}" aria-pressed=${h?"true":"false"}
        @click=${()=>L(this.hass,i,o?o.name:f)}>
        ${o?N(o):c`<span class="orb auto"><ha-icon icon="mdi:calendar-clock"></ha-icon></span>`}
        <span class="nm">${o?o.name:"Auto"}</span></button>`};return c`<ha-card><div class="box ${t.on?"on":""}">
      <div class="pill drag ${t.on?"on":"is-off"}">
        <span class="fill"></span>
        ${this.iconToggle(t.on,w(t.room_icon,t.room_name),n)}
        <div class="txt"><div class="name">${n}</div><div class="sub">${t.on?c`${K(this.hass,i).replace(/^Auto · /,"")} · <span data-pct .textContent=${`${y(this.hass,i)}%`}></span>`:"Off"}</div></div>
        ${this.plus(n)}
      </div>
      <div class="pages" @scroll=${o=>{let h=o.currentTarget;this._page=Math.round(h.scrollLeft/Math.max(1,h.clientWidth))}}>
        ${l.map(o=>c`<div class="pg">${o.map(v)}</div>`)}
      </div>
      ${l.length>1?c`<div class="dots" aria-hidden="true">${l.map((o,h)=>c`<i class=${h===d?"on":""}></i>`)}</div>`:u}
    </div></ha-card>`}};R.properties={...m.properties,_page:{state:!0}},R.styles=[E,b`
    .box { border-radius: 28px; padding: 6px; background: var(--a-offBg); display: flex; flex-direction: column; gap: 6px; }
    .box.on { background: var(--a-onTint); }
    .pill.on { background: var(--a-offBadge); }
    :host(.dark) .pill.on { background: var(--a-offBg); }
    .pill.is-off { background: var(--a-offBadge); }
    .fill { background: var(--a-onFill); }
    :host(.dark) .sb .orb { width: 30px; height: 30px; }
    .drag.on .txt { color: var(--a-onText); }
    .drag.is-off .txt { color: var(--a-text); }
    .pages { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: none; }
    .pages::-webkit-scrollbar { display: none; }
    .pg { flex: 0 0 100%; scroll-snap-align: start; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; padding: 2px 2px 0; align-content: start; }
    .sb { display: flex; align-items: center; gap: 8px; height: 44px; border-radius: 22px; padding: 0 10px 0 4px; min-width: 0; text-align: left; font-size: 13px; color: var(--a-text); }
    .sb .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
    .sb .orb { width: 34px; height: 34px; }
    .sb .orb.auto { background: var(--a-offBadge); display: flex; align-items: center; justify-content: center; color: var(--a-sub); }
    .sb .orb.auto ha-icon { --mdc-icon-size: 18px; }
    .sb.sel { background: color-mix(in srgb, var(--sc) 48%, var(--a-offBg)); color: var(--a-onText); font-weight: 600; box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 55%, #3a3330); }
    :host(.dark) .sb.sel { background: color-mix(in srgb, var(--sc) 30%, var(--a-offBg)); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 70%, var(--a-offBg)); }
    .dots { display: flex; justify-content: center; gap: 5px; padding: 0 0 4px; }
    .dots i { width: 6px; height: 6px; border-radius: 3px; background: var(--a-sub); opacity: .4; transition: width .2s; }
    .dots i.on { width: 16px; opacity: .8; }
    @media (prefers-reduced-motion: reduce) { .dots i { transition: none; } .pages { scroll-behavior: auto; } }
  `];var G=class extends m{getCardSize(){return this._config?.brightness?3:1}getGridOptions(){return{columns:12,rows:this._config?.brightness?3:1,min_columns:6}}render(){if(!this.hass||!this._config)return u;let i=this._config.entity;if(!this.hass.states[i])return this.missing();let t=p(this.hass,i),n=T(this.hass,this._config);if(!this._config.brightness)return c`<ha-card><div class="compact ${t.on?"on":""}">
        ${this.iconToggle(t.on,w(t.room_icon,t.room_name),n,40)}
        <div class="txt" style="flex:none;width:72px"><div class="name">${n}</div><div class="sub">${t.on?t.active_scene||"On":"Off"}</div></div>
        <div style="flex:1;min-width:0">${this.chips(i,!0,!0)}</div>
        ${this.plus(n)}
      </div></ha-card>`;let s=y(this.hass,i);return c`<ha-card><div class="hue ${t.on?"on":""}">
      <div class="head">
        ${this.iconToggle(t.on,w(t.room_icon,t.room_name),n,52)}
        <div class="txt" style="flex:1"><div class="name">${n}</div><div class="sub">${K(this.hass,i)}</div></div>
        ${this.plus(n)}
      </div>
      ${this.chips(i)}
      <div class="bri drag ${t.on?"":"is-off"}"><span class="fill"></span><b><span class="bl">Brightness</span><span data-pct style="margin-left:4px" .textContent=${t.on?`${s}%`:"Off \xB7 drag to turn on"}></span></b></div>
    </div></ha-card>`}};G.styles=[E,b`
    .hue { border-radius: 28px; padding: 14px; background: var(--a-offBg); color: var(--a-text); display: flex; flex-direction: column; gap: 12px; }
    .hue.on { background: var(--a-onTint); color: var(--a-onText); }
    .head { display: flex; align-items: center; gap: 12px; }
    .bri { position: relative; height: 48px; border-radius: 24px; background: var(--a-chipBg); overflow: hidden; }
    .bri .fill { background: var(--a-track); }
    .bri b { position: absolute; left: 16px; top: 0; bottom: 0; display: flex; align-items: center; font-size: 14px; font-weight: 600; pointer-events: none; }
    .compact { border-radius: 28px; padding: 8px 4px 8px 8px; background: var(--a-offBg); color: var(--a-text); display: flex; align-items: center; gap: 10px; }
    .compact.on { background: var(--a-onTint); color: var(--a-onText); }
    .compact .chips { gap: 6px; }
    .compact .chip:not(.sel) { background: var(--a-offBadge); }
  `];var $=(e,i)=>{customElements.get(e)||customElements.define(e,i)};$("lm-room-popup",_);$("light-manager-room-card",D);$("light-manager-slider-card",I);$("light-manager-toggle-card",k);$("light-manager-icon-toggle-card",P);$("light-manager-hue-card",G);$("light-manager-scenes-card",R);var q=window;q.customCards=q.customCards||[];for(let[e,i,t]of[["light-manager-room-card","Light Manager room","Room button: tap toggles, + opens scenes, brightness and warmth."],["light-manager-slider-card","Light Manager room with brightness","Room button you drag sideways to dim; the icon switches the room, + opens scenes."],["light-manager-toggle-card","Light Manager toggle","Bulb tile (4 per row): tap toggles the room, hold for scenes."],["light-manager-icon-toggle-card","Light Manager toggle \xB7 room icon","Small toggle showing the room's own icon (4 per row): tap toggles the room, hold for scenes."],["light-manager-scenes-card","Light Manager scene buttons","Brightness button on top, Auto and the room's favourite scenes as buttons below; swipe for more."],["light-manager-hue-card","Light Manager controls","Full controls: the icon switches the room, + opens scenes; Auto, favourite scenes and a brightness bar. Untick the bar for Compact controls."]])q.customCards.some(n=>n.type===e)||q.customCards.push({type:e,name:i,description:t,preview:!0,documentationURL:"https://github.com/MattH5/HA_Light_Manager#light-manager-cards"});Y();
