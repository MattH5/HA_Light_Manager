import{a as k,b as u,d as P,e as x,f as S,g as M,h as R,i as H,j as D}from"./chunk-WBXKXIKN.js";var O={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},z=o=>(...t)=>({_$litDirective$:o,values:t}),E=class{constructor(t){}get _$AU(){return this._$AM._$AU}_$AT(t,s,i){this._$Ct=t,this._$AM=s,this._$Ci=i}_$AS(t,s){return this.update(t,s)}update(t,s){return this.render(...s)}};var{I:G}=S,B=o=>o;var Y=()=>document.createComment(""),v=(o,t,s)=>{let i=o._$AA.parentNode,e=t===void 0?o._$AB:t._$AA;if(s===void 0){let n=i.insertBefore(Y(),e),r=i.insertBefore(Y(),e);s=new G(n,r,o,o.options)}else{let n=s._$AB.nextSibling,r=s._$AM,l=r!==o;if(l){let c;s._$AQ?.(o),s._$AM=o,s._$AP!==void 0&&(c=o._$AU)!==r._$AU&&s._$AP(c)}if(n!==e||l){let c=s._$AA;for(;c!==n;){let g=B(c).nextSibling;B(i).insertBefore(c,e),c=g}}}return s},y=(o,t,s=o)=>(o._$AI(t,s),o),K={},I=(o,t=K)=>o._$AH=t,U=o=>o._$AH,T=o=>{o._$AR(),o._$AA.remove()};var V=(o,t,s)=>{let i=new Map;for(let e=t;e<=s;e++)i.set(o[e],e);return i},N=z(class extends E{constructor(o){if(super(o),o.type!==O.CHILD)throw Error("repeat() can only be used in text expressions")}dt(o,t,s){let i;s===void 0?s=t:t!==void 0&&(i=t);let e=[],n=[],r=0;for(let l of o)e[r]=i?i(l,r):r,n[r]=s(l,r),r++;return{values:n,keys:e}}render(o,t,s){return this.dt(o,t,s).values}update(o,[t,s,i]){let e=U(o),{values:n,keys:r}=this.dt(t,s,i);if(!Array.isArray(e))return this.ut=r,n;let l=this.ut??=[],c=[],g,_,d=0,f=e.length-1,a=0,p=n.length-1;for(;d<=f&&a<=p;)if(e[d]===null)d++;else if(e[f]===null)f--;else if(l[d]===r[a])c[a]=y(e[d],n[a]),d++,a++;else if(l[f]===r[p])c[p]=y(e[f],n[p]),f--,p--;else if(l[d]===r[p])c[p]=y(e[d],n[p]),v(o,c[p+1],e[d]),d++,p--;else if(l[f]===r[a])c[a]=y(e[f],n[a]),v(o,e[d],e[f]),f--,a++;else if(g===void 0&&(g=V(r,a,p),_=V(l,d,f)),g.has(l[d]))if(g.has(l[f])){let m=_.get(r[a]),h=m!==void 0?e[m]:null;if(h===null){let $=v(o,e[d]);y($,n[a]),c[a]=$}else c[a]=y(h,n[a]),v(o,e[d],h),e[m]=null;a++}else T(e[f]),f--;else T(e[d]),d++;for(;a<=p;){let m=v(o,c[p+1]);y(m,n[a]),c[a++]=m}for(;d<=f;){let m=e[d++];m!==null&&T(m)}return this.ut=r,I(o,c),P}});var j="cubic-bezier(.2,.8,.2,1)",X=()=>window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,b=o=>[...o.children].filter(t=>t instanceof HTMLElement&&!!t.dataset.key);function Q(o,t,s){if(!X())for(let i of b(o)){if(i===s)continue;let e=t.get(i.dataset.key);if(!e)continue;let n=i.getBoundingClientRect(),r=e.left-n.left,l=e.top-n.top;!r&&!l||(i.style.transition="none",i.style.transform=`translate(${r}px, ${l}px)`,i.offsetWidth,i.style.transition=`transform 180ms ${j}`,i.style.transform="",i.addEventListener("transitionend",()=>{i.style.transition=""},{once:!0}))}}function q(o){let t=o.getBoundingClientRect(),s=getComputedStyle(o).transform;if(!s||s==="none")return t;let i=new DOMMatrixReadOnly(s);return{left:t.left-i.m41,right:t.right-i.m41,top:t.top-i.m42,bottom:t.bottom-i.m42}}var J=o=>new Map(b(o).map(t=>[t.dataset.key,t.getBoundingClientRect()]));function W(o,t,s){let e=(s||o.currentTarget).closest("[data-key]"),n=e?.parentElement;if(!e||!n)return;o.preventDefault();let r=b(n).map(a=>[a,a.nextSibling]),l={x:o.clientX,y:o.clientY},c={x:o.clientX,y:o.clientY},g=0;e.classList.add("lifting"),e.style.zIndex="5";try{navigator.vibrate?.(8)}catch{}let _=()=>{e.style.transform=`translate(${c.x-l.x}px, ${c.y-l.y}px) scale(1.04)`},d=a=>{if(c={x:a.clientX,y:a.clientY},_(),performance.now()-g<200)return;let p=b(n).find(L=>{if(L===e)return!1;let C=q(L);return a.clientX>=C.left&&a.clientX<=C.right&&a.clientY>=C.top&&a.clientY<=C.bottom});if(!p)return;let m=J(n),h={x:e.offsetLeft,y:e.offsetTop},$=b(n);$.indexOf(p)>$.indexOf(e)?p.after(e):p.before(e),l={x:l.x+e.offsetLeft-h.x,y:l.y+e.offsetTop-h.y},_(),Q(n,m,e),g=performance.now()},f=()=>{window.removeEventListener("pointermove",d),window.removeEventListener("pointerup",f),window.removeEventListener("pointercancel",f);let a=b(n).map(m=>m.dataset.key),p=()=>{e.classList.remove("lifting"),e.style.transition=e.style.transform=e.style.zIndex="";for(let[m,h]of r)n.insertBefore(m,h);t.onDrop(a)};if(X()){p();return}e.style.transition=`transform 180ms ${j}`,e.style.transform="translate(0, 0)",setTimeout(p,190)};window.addEventListener("pointermove",d),window.addEventListener("pointerup",f),window.addEventListener("pointercancel",f)}var w=class extends M{setConfig(t){this._config=t}_set(t){this._config={...this._config,...t},this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:this._config},bubbles:!0,composed:!0}))}render(){if(!this.hass||!this._config)return x;let t=Object.keys(this.hass.states).filter(e=>e.startsWith("select.")&&this.hass.states[e].attributes?.room_id&&this.hass.states[e].attributes?.scenes).sort((e,n)=>String(this.hass.states[e].attributes.room_name).localeCompare(String(this.hass.states[n].attributes.room_name))),s=this._config.type?.endsWith("light-manager-hue-card"),i=/light-manager-(icon-)?toggle-card$/.test(this._config.type||"");return u`
      <label>Room
        <select @change=${e=>this._set({entity:e.target.value})}>
          <option value="" ?selected=${!this._config.entity}>Pick a room…</option>
          ${t.map(e=>u`<option value=${e} ?selected=${e===this._config.entity}>${this.hass.states[e].attributes.room_name}</option>`)}
        </select></label>
      <label>Name (optional)
        <input type="text" .value=${this._config.name||""} placeholder=${this.hass.states[this._config.entity]?.attributes?.room_name||""}
          @change=${e=>this._set({name:e.target.value||void 0})} /></label>
      ${s?u`<label class="check"><input type="checkbox" .checked=${!!this._config.brightness}
          @change=${e=>this._set({brightness:e.target.checked})} />Full controls: show the brightness bar (off = Compact controls, one row)</label>`:x}
      ${i?u`<label class="check"><input type="checkbox" .checked=${this._config.type.includes("icon-toggle")}
          @change=${e=>this._set({type:`custom:light-manager-${e.target.checked?"icon-":""}toggle-card`})} />Room icon: show the room's icon instead of the bulb and name</label>`:x}
      <p>Scenes, plan and favourites come from Light Manager.</p>`}};w.properties={hass:{attribute:!1},_config:{state:!0}},w.styles=k`
    :host { display: flex; flex-direction: column; gap: 12px; }
    label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
    label.check { flex-direction: row; align-items: center; gap: 8px; }
    select, input[type="text"] { font: inherit; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); }
    p { margin: 0; font-size: 12px; opacity: 0.7; }
  `;var A=class extends M{setConfig(t){this._config={...t,type:t?.type||H}}_set(t){let s={...this._config,...t};s.title||delete s.title,s.only_listed||delete s.only_listed,this._config=s,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:s},bubbles:!0,composed:!0}))}_rows(){let t={...this._config,only_listed:!1},s=new Map((this._config.rooms||[]).map(i=>[i.room,i.card]));return D(t,this.hass).map(i=>({...i,own:s.get(i.id)}))}_setRoom(t,s){let i=this._rows();this._set({rooms:i.map(e=>({room:e.id,...e.id===t?s?{card:s}:{}:e.own?{card:e.own}:{}}))})}_order(t){let s=new Map(this._rows().map(i=>[i.id,i.own]));this._set({rooms:t.map(i=>({room:i,...s.get(i)?{card:s.get(i)}:{}}))})}render(){if(!this._config)return x;let t=this._config,s=t.card||"room",i=this._rows(),e=R.filter(n=>n.id!=="none");return u`
      <label class="field">Heading<input type="text" placeholder="None" .value=${t.title||""} @change=${n=>this._set({title:n.target.value.trim()})} /></label>
      <div class="seg" role="radiogroup" aria-label="Rooms">
        ${[[!1,"All rooms"],[!0,"Only these rooms"]].map(([n,r])=>u`<button role="radio" aria-checked=${!!t.only_listed===n?"true":"false"}
          class=${!!t.only_listed===n?"on":""} @click=${()=>this._set(n?{only_listed:!0,rooms:i.map(l=>({room:l.id,...l.own?{card:l.own}:{}}))}:{only_listed:!1})}>${r}</button>`)}
      </div>
      <label class="field">Card for ${t.only_listed?"these rooms":"rooms, including new ones"}
        <select @change=${n=>this._set({card:n.target.value})}>${e.map(n=>u`<option value=${n.id} ?selected=${n.id===s}>${n.label}</option>`)}</select></label>
      <div class="list" data-roomlist>${N(i,n=>n.id,n=>u`<div class="row ${n.card==="none"?"out":""}" data-key=${n.id}>
        <button class="handle" aria-label="Move ${n.name}" @pointerdown=${r=>W(r,{onDrop:l=>this._order(l)})}>☰</button>
        <span class="name">${n.name}</span>
        <select aria-label="Card for ${n.name}" @change=${r=>this._setRoom(n.id,r.target.value)}>
          <option value="" ?selected=${!n.own}>Same as above</option>
          ${R.map(r=>u`<option value=${r.id} ?selected=${n.own===r.id}>${r.short}</option>`)}
        </select></div>`)}</div>
      ${i.length?x:u`<div class="note">No Light Manager rooms yet.</div>`}
      <div class="note">Updates by itself when you add or change rooms. To edit cards one by one, use HA's "Take control" or the dashboard maker.</div>`}};A.properties={hass:{attribute:!1},_config:{state:!0}},A.styles=k`
    :host { display: flex; flex-direction: column; gap: 12px; }
    .field { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--secondary-text-color); }
    input, select { font: inherit; font-size: 14px; color: var(--primary-text-color); background: var(--card-background-color, #fff);
      border: 1px solid var(--divider-color, #ccc); border-radius: 12px; padding: 10px 12px; min-height: 44px; box-sizing: border-box; }
    .seg { display: flex; gap: 4px; padding: 4px; border-radius: 22px; background: var(--secondary-background-color, #eee); }
    .seg button { flex: 1; min-height: 36px; border: 0; border-radius: 18px; background: none; font: inherit; font-size: 13px; color: var(--primary-text-color, #1d1d1f); cursor: pointer; }
    .seg button.on { background: var(--primary-text-color, #1d1d1f); color: var(--card-background-color, #fff); }
    .list { display: flex; flex-direction: column; border-radius: 16px; overflow: hidden; background: var(--secondary-background-color, #eee); }
    .row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; min-height: 48px; background: var(--secondary-background-color, #eee);
      border-bottom: 1px solid var(--divider-color, #ddd); }
    .row:last-child { border-bottom: 0; }
    .row.out .name { opacity: .5; }
    .handle { width: 44px; height: 44px; border: 0; background: none; color: var(--secondary-text-color); font-size: 18px; cursor: grab; touch-action: none; }
    .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; }
    .row select { width: 46%; max-width: 200px; min-height: 40px; padding: 6px 8px; }
    .note { font-size: 12px; color: var(--secondary-text-color); }
  `;var F=(o,t)=>{customElements.get(o)||customElements.define(o,t)};F("light-manager-card-editor",w);F("light-manager-section-editor",A);
/*! Bundled license information:

lit-html/directive.js:
lit-html/directives/repeat.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/directive-helpers.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
