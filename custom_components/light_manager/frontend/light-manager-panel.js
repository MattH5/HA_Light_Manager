var Ie=globalThis,Ue=Ie.ShadowRoot&&(Ie.ShadyCSS===void 0||Ie.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,mt=Symbol(),Vt=new WeakMap,ce=class{constructor(t,e,s){if(this._$cssResult$=!0,s!==mt)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(Ue&&t===void 0){let s=e!==void 0&&e.length===1;s&&(t=Vt.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),s&&Vt.set(e,t))}return t}toString(){return this.cssText}},Kt=o=>new ce(typeof o=="string"?o:o+"",void 0,mt),D=(o,...t)=>{let e=o.length===1?o[0]:t.reduce((s,i,n)=>s+(a=>{if(a._$cssResult$===!0)return a.cssText;if(typeof a=="number")return a;throw Error("Value passed to 'css' function must be a 'css' function result: "+a+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+o[n+1],o[0]);return new ce(e,o,mt)},Gt=(o,t)=>{if(Ue)o.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let s=document.createElement("style"),i=Ie.litNonce;i!==void 0&&s.setAttribute("nonce",i),s.textContent=e.cssText,o.appendChild(s)}},gt=Ue?o=>o:o=>o instanceof CSSStyleSheet?(t=>{let e="";for(let s of t.cssRules)e+=s.cssText;return Kt(e)})(o):o;var{is:si,defineProperty:ii,getOwnPropertyDescriptor:ni,getOwnPropertyNames:ai,getOwnPropertySymbols:oi,getPrototypeOf:ri}=Object,We=globalThis,qt=We.trustedTypes,li=qt?qt.emptyScript:"",ci=We.reactiveElementPolyfillSupport,de=(o,t)=>o,ft={toAttribute(o,t){switch(t){case Boolean:o=o?li:null;break;case Object:case Array:o=o==null?o:JSON.stringify(o)}return o},fromAttribute(o,t){let e=o;switch(t){case Boolean:e=o!==null;break;case Number:e=o===null?null:Number(o);break;case Object:case Array:try{e=JSON.parse(o)}catch{e=null}}return e}},Xt=(o,t)=>!si(o,t),Yt={attribute:!0,type:String,converter:ft,reflect:!1,useDefault:!1,hasChanged:Xt};Symbol.metadata??=Symbol("metadata"),We.litPropertyMetadata??=new WeakMap;var j=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=Yt){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let s=Symbol(),i=this.getPropertyDescriptor(t,s,e);i!==void 0&&ii(this.prototype,t,i)}}static getPropertyDescriptor(t,e,s){let{get:i,set:n}=ni(this.prototype,t)??{get(){return this[e]},set(a){this[e]=a}};return{get:i,set(a){let c=i?.call(this);n?.call(this,a),this.requestUpdate(t,c,s)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??Yt}static _$Ei(){if(this.hasOwnProperty(de("elementProperties")))return;let t=ri(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(de("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(de("properties"))){let e=this.properties,s=[...ai(e),...oi(e)];for(let i of s)this.createProperty(i,e[i])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[s,i]of e)this.elementProperties.set(s,i)}this._$Eh=new Map;for(let[e,s]of this.elementProperties){let i=this._$Eu(e,s);i!==void 0&&this._$Eh.set(i,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let s=new Set(t.flat(1/0).reverse());for(let i of s)e.unshift(gt(i))}else t!==void 0&&e.push(gt(t));return e}static _$Eu(t,e){let s=e.attribute;return s===!1?void 0:typeof s=="string"?s:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let s of e.keys())this.hasOwnProperty(s)&&(t.set(s,this[s]),delete this[s]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Gt(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,s){this._$AK(t,s)}_$ET(t,e){let s=this.constructor.elementProperties.get(t),i=this.constructor._$Eu(t,s);if(i!==void 0&&s.reflect===!0){let n=(s.converter?.toAttribute!==void 0?s.converter:ft).toAttribute(e,s.type);this._$Em=t,n==null?this.removeAttribute(i):this.setAttribute(i,n),this._$Em=null}}_$AK(t,e){let s=this.constructor,i=s._$Eh.get(t);if(i!==void 0&&this._$Em!==i){let n=s.getPropertyOptions(i),a=typeof n.converter=="function"?{fromAttribute:n.converter}:n.converter?.fromAttribute!==void 0?n.converter:ft;this._$Em=i;let c=a.fromAttribute(e,n.type);this[i]=c??this._$Ej?.get(i)??c,this._$Em=null}}requestUpdate(t,e,s,i=!1,n){if(t!==void 0){let a=this.constructor;if(i===!1&&(n=this[t]),s??=a.getPropertyOptions(t),!((s.hasChanged??Xt)(n,e)||s.useDefault&&s.reflect&&n===this._$Ej?.get(t)&&!this.hasAttribute(a._$Eu(t,s))))return;this.C(t,e,s)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:s,reflect:i,wrapped:n},a){s&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,a??e??this[t]),n!==!0||a!==void 0)||(this._$AL.has(t)||(this.hasUpdated||s||(e=void 0),this._$AL.set(t,e)),i===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,n]of this._$Ep)this[i]=n;this._$Ep=void 0}let s=this.constructor.elementProperties;if(s.size>0)for(let[i,n]of s){let{wrapped:a}=n,c=this[i];a!==!0||this._$AL.has(i)||c===void 0||this.C(i,void 0,n,c)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(s=>s.hostUpdate?.()),this.update(e)):this._$EM()}catch(s){throw t=!1,this._$EM(),s}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};j.elementStyles=[],j.shadowRootOptions={mode:"open"},j[de("elementProperties")]=new Map,j[de("finalized")]=new Map,ci?.({ReactiveElement:j}),(We.reactiveElementVersions??=[]).push("2.1.2");var vt=globalThis,Jt=o=>o,Ve=vt.trustedTypes,Qt=Ve?Ve.createPolicy("lit-html",{createHTML:o=>o}):void 0,_t="$lit$",F=`lit$${Math.random().toFixed(9).slice(2)}$`,xt="?"+F,di=`<${xt}>`,q=document,pe=()=>q.createComment(""),ue=o=>o===null||typeof o!="object"&&typeof o!="function",yt=Array.isArray,ns=o=>yt(o)||typeof o?.[Symbol.iterator]=="function",bt=`[ 	
\f\r]`,he=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Zt=/-->/g,es=/>/g,K=RegExp(`>|${bt}(?:([^\\s"'>=/]+)(${bt}*=${bt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),ts=/'/g,ss=/"/g,as=/^(?:script|style|textarea|title)$/i,wt=o=>(t,...e)=>({_$litType$:o,strings:t,values:e}),r=wt(1),$t=wt(2),Qi=wt(3),I=Symbol.for("lit-noChange"),p=Symbol.for("lit-nothing"),is=new WeakMap,G=q.createTreeWalker(q,129);function os(o,t){if(!yt(o)||!o.hasOwnProperty("raw"))throw Error("invalid template strings array");return Qt!==void 0?Qt.createHTML(t):t}var rs=(o,t)=>{let e=o.length-1,s=[],i,n=t===2?"<svg>":t===3?"<math>":"",a=he;for(let c=0;c<e;c++){let l=o[c],d,h,u=-1,g=0;for(;g<l.length&&(a.lastIndex=g,h=a.exec(l),h!==null);)g=a.lastIndex,a===he?h[1]==="!--"?a=Zt:h[1]!==void 0?a=es:h[2]!==void 0?(as.test(h[2])&&(i=RegExp("</"+h[2],"g")),a=K):h[3]!==void 0&&(a=K):a===K?h[0]===">"?(a=i??he,u=-1):h[1]===void 0?u=-2:(u=a.lastIndex-h[2].length,d=h[1],a=h[3]===void 0?K:h[3]==='"'?ss:ts):a===ss||a===ts?a=K:a===Zt||a===es?a=he:(a=K,i=void 0);let b=a===K&&o[c+1].startsWith("/>")?" ":"";n+=a===he?l+di:u>=0?(s.push(d),l.slice(0,u)+_t+l.slice(u)+F+b):l+F+(u===-2?c:b)}return[os(o,n+(o[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),s]},me=class o{constructor({strings:t,_$litType$:e},s){let i;this.parts=[];let n=0,a=0,c=t.length-1,l=this.parts,[d,h]=rs(t,e);if(this.el=o.createElement(d,s),G.currentNode=this.el.content,e===2||e===3){let u=this.el.content.firstChild;u.replaceWith(...u.childNodes)}for(;(i=G.nextNode())!==null&&l.length<c;){if(i.nodeType===1){if(i.hasAttributes())for(let u of i.getAttributeNames())if(u.endsWith(_t)){let g=h[a++],b=i.getAttribute(u).split(F),m=/([.?@])?(.*)/.exec(g);l.push({type:1,index:n,name:m[2],strings:b,ctor:m[1]==="."?Ge:m[1]==="?"?qe:m[1]==="@"?Ye:X}),i.removeAttribute(u)}else u.startsWith(F)&&(l.push({type:6,index:n}),i.removeAttribute(u));if(as.test(i.tagName)){let u=i.textContent.split(F),g=u.length-1;if(g>0){i.textContent=Ve?Ve.emptyScript:"";for(let b=0;b<g;b++)i.append(u[b],pe()),G.nextNode(),l.push({type:2,index:++n});i.append(u[g],pe())}}}else if(i.nodeType===8)if(i.data===xt)l.push({type:2,index:n});else{let u=-1;for(;(u=i.data.indexOf(F,u+1))!==-1;)l.push({type:7,index:n}),u+=F.length-1}n++}}static createElement(t,e){let s=q.createElement("template");return s.innerHTML=t,s}};function Y(o,t,e=o,s){if(t===I)return t;let i=s!==void 0?e._$Co?.[s]:e._$Cl,n=ue(t)?void 0:t._$litDirective$;return i?.constructor!==n&&(i?._$AO?.(!1),n===void 0?i=void 0:(i=new n(o),i._$AT(o,e,s)),s!==void 0?(e._$Co??=[])[s]=i:e._$Cl=i),i!==void 0&&(t=Y(o,i._$AS(o,t.values),i,s)),t}var Ke=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:s}=this._$AD,i=(t?.creationScope??q).importNode(e,!0);G.currentNode=i;let n=G.nextNode(),a=0,c=0,l=s[0];for(;l!==void 0;){if(a===l.index){let d;l.type===2?d=new ee(n,n.nextSibling,this,t):l.type===1?d=new l.ctor(n,l.name,l.strings,this,t):l.type===6&&(d=new Xe(n,this,t)),this._$AV.push(d),l=s[++c]}a!==l?.index&&(n=G.nextNode(),a++)}return G.currentNode=q,i}p(t){let e=0;for(let s of this._$AV)s!==void 0&&(s.strings!==void 0?(s._$AI(t,s,e),e+=s.strings.length-2):s._$AI(t[e])),e++}},ee=class o{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,s,i){this.type=2,this._$AH=p,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=s,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=Y(this,t,e),ue(t)?t===p||t==null||t===""?(this._$AH!==p&&this._$AR(),this._$AH=p):t!==this._$AH&&t!==I&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):ns(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==p&&ue(this._$AH)?this._$AA.nextSibling.data=t:this.T(q.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:s}=t,i=typeof s=="number"?this._$AC(t):(s.el===void 0&&(s.el=me.createElement(os(s.h,s.h[0]),this.options)),s);if(this._$AH?._$AD===i)this._$AH.p(e);else{let n=new Ke(i,this),a=n.u(this.options);n.p(e),this.T(a),this._$AH=n}}_$AC(t){let e=is.get(t.strings);return e===void 0&&is.set(t.strings,e=new me(t)),e}k(t){yt(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,s,i=0;for(let n of t)i===e.length?e.push(s=new o(this.O(pe()),this.O(pe()),this,this.options)):s=e[i],s._$AI(n),i++;i<e.length&&(this._$AR(s&&s._$AB.nextSibling,i),e.length=i)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let s=Jt(t).nextSibling;Jt(t).remove(),t=s}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},X=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,s,i,n){this.type=1,this._$AH=p,this._$AN=void 0,this.element=t,this.name=e,this._$AM=i,this.options=n,s.length>2||s[0]!==""||s[1]!==""?(this._$AH=Array(s.length-1).fill(new String),this.strings=s):this._$AH=p}_$AI(t,e=this,s,i){let n=this.strings,a=!1;if(n===void 0)t=Y(this,t,e,0),a=!ue(t)||t!==this._$AH&&t!==I,a&&(this._$AH=t);else{let c=t,l,d;for(t=n[0],l=0;l<n.length-1;l++)d=Y(this,c[s+l],e,l),d===I&&(d=this._$AH[l]),a||=!ue(d)||d!==this._$AH[l],d===p?t=p:t!==p&&(t+=(d??"")+n[l+1]),this._$AH[l]=d}a&&!i&&this.j(t)}j(t){t===p?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},Ge=class extends X{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===p?void 0:t}},qe=class extends X{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==p)}},Ye=class extends X{constructor(t,e,s,i,n){super(t,e,s,i,n),this.type=5}_$AI(t,e=this){if((t=Y(this,t,e,0)??p)===I)return;let s=this._$AH,i=t===p&&s!==p||t.capture!==s.capture||t.once!==s.once||t.passive!==s.passive,n=t!==p&&(s===p||i);i&&this.element.removeEventListener(this.name,this,s),n&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},Xe=class{constructor(t,e,s){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=s}get _$AU(){return this._$AM._$AU}_$AI(t){Y(this,t)}},ls={M:_t,P:F,A:xt,C:1,L:rs,R:Ke,D:ns,V:Y,I:ee,H:X,N:qe,U:Ye,B:Ge,F:Xe},hi=vt.litHtmlPolyfillSupport;hi?.(me,ee),(vt.litHtmlVersions??=[]).push("3.3.3");var cs=(o,t,e)=>{let s=e?.renderBefore??t,i=s._$litPart$;if(i===void 0){let n=e?.renderBefore??null;s._$litPart$=i=new ee(t.insertBefore(pe(),n),n,void 0,e??{})}return i._$AI(o),i};var kt=globalThis,O=class extends j{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=cs(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return I}};O._$litElement$=!0,O.finalized=!0,kt.litElementHydrateSupport?.({LitElement:O});var pi=kt.litElementPolyfillSupport;pi?.({LitElement:O});(kt.litElementVersions??=[]).push("4.2.2");var ge=D`
  :host {
    /* design A tokens (--a-*) are set by the panel host and inherited; HA colours are the fallback */
    --lm-radius: 24px;
    --lm-card: var(--a-group, var(--card-background-color, #1c1c1e));
    --lm-text: var(--a-text, var(--primary-text-color, #e1e1e1));
    --lm-muted: var(--a-sub, var(--secondary-text-color, #9b9b9b));
    --lm-accent: var(--a-selBg, var(--primary-color, #03a9f4));
    --lm-divider: var(--a-divider, var(--divider-color, rgba(127, 127, 127, 0.2)));
    --lm-bg: var(--a-bg, var(--primary-background-color, #111));
    --lm-chip: var(--a-offBg, rgba(127, 127, 127, 0.14));
    --lm-onaccent: var(--a-selText, var(--text-primary-color, #fff));
    color: var(--lm-text);
    font-family: var(--paper-font-body1_-_font-family, inherit);
  }
  * { box-sizing: border-box; }
  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
    border: none;
    background: none;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px; padding: 0 16px;
    border-radius: 20px;
    background: var(--lm-chip);
    font-size: 14px;
    font-weight: 500;
    transition: background 0.15s, transform 0.1s;
  }
  .btn:hover { filter: brightness(0.96); }
  .btn:active { transform: scale(0.97); }
  .btn.primary { background: var(--lm-accent); color: var(--lm-onaccent); }
  .btn.danger { color: var(--error-color, #db4437); }
  .btn.small { min-height: 32px; padding: 0 12px; font-size: 13px; border-radius: 16px; }
  .btn ha-icon { --mdc-icon-size: 18px; }
  .icon-btn {
    width: 36px; height: 36px; border-radius: 50%;
    display: inline-flex; align-items: center; justify-content: center;
  }
  .icon-btn:hover { background: var(--lm-chip); }
  .card {
    background: var(--lm-card);
    border-radius: var(--lm-radius);
    box-shadow: none;
    padding: 16px;
  }
  .chip {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 10px; border-radius: 999px; background: var(--lm-chip);
    font-size: 13px; white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis;
  }
  .chip ha-icon { --mdc-icon-size: 16px; }
  .chip.sel { background: var(--lm-accent); color: var(--lm-onaccent); }
  .chip.click { cursor: pointer; }
  .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
  .muted { color: var(--lm-muted); }
  .row { display: flex; align-items: center; gap: 8px; }
  .wrap { flex-wrap: wrap; }
  .grow { flex: 1; min-width: 0; }
  .between { justify-content: space-between; }
  .grid {
    display: grid; gap: 16px;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  }
  h2 { font-size: 18px; font-weight: 500; margin: 0; }
  h3 { font-size: 15px; font-weight: 500; margin: 0; }
  label.field { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--lm-muted); }
  input[type="text"], input[type="number"], input[type="time"], select, textarea {
    font: inherit; color: var(--lm-text); background: var(--lm-chip);
    border: 1px solid var(--lm-divider); border-radius: 14px; padding: 10px 14px; width: 100%; min-height: 44px;
  }
  textarea { font-family: var(--code-font-family, monospace); min-height: 140px; }
  input:focus, select:focus, textarea:focus { outline: 2px solid var(--lm-accent); outline-offset: -1px; }
  /* pan-y: a vertical swipe starting on a slider scrolls the page (see the panel's firstUpdated) */
  /* Sliders: big thumb and tall hit area for fingers; the filled part shows the value.
     --p (0–100%) is kept up to date by the panel. Kelvin sliders set their own gradient track. */
  input[type="range"] {
    -webkit-appearance: none; appearance: none; width: 100%; height: 36px; margin: 0;
    background: transparent; cursor: pointer; touch-action: pan-y; --p: 50%;
  }
  input[type="range"]::-webkit-slider-runnable-track {
    height: 8px; border-radius: 8px;
    background: linear-gradient(to right, var(--lm-accent) var(--p), var(--lm-chip) var(--p));
  }
  input[type="range"]::-moz-range-track { height: 8px; border-radius: 8px; background: var(--lm-chip); }
  input[type="range"]::-moz-range-progress { height: 8px; border-radius: 8px; background: var(--lm-accent); }
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none; width: 26px; height: 26px; margin-top: -9px; border-radius: 50%;
    background: #fff; border: 2px solid var(--lm-accent); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
    transition: transform 0.12s;
  }
  input[type="range"]::-moz-range-thumb {
    width: 22px; height: 22px; border-radius: 50%; background: #fff; border: 2px solid var(--lm-accent);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  }
  input[type="range"]:active::-webkit-slider-thumb { transform: scale(1.15); }
  input[type="range"]:disabled { opacity: 0.4; cursor: default; }
  input[type="range"]:focus-visible { outline: none; }
  input[type="range"]:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 4px color-mix(in srgb, var(--lm-accent) 35%, transparent); }
  input[type="color"] { width: 48px; height: 36px; border: none; background: none; padding: 0; }
  .switch { position: relative; width: 46px; height: 28px; flex: none; }
  .switch input { opacity: 0; width: 0; height: 0; }
  .switch span {
    position: absolute; inset: 0; border-radius: 14px; background: var(--a-swOff, var(--lm-chip)); transition: 0.2s; cursor: pointer;
  }
  .switch span::before {
    content: ""; position: absolute; width: 22px; height: 22px; left: 3px; top: 3px;
    border-radius: 50%; background: #fff; transition: 0.15s; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  }
  .switch input:checked + span { background: var(--a-swOn, var(--lm-accent)); }
  .switch input:checked + span::before { transform: translateX(18px); }
  .empty {
    text-align: center; padding: 48px 16px; color: var(--lm-muted);
    border: 2px dashed var(--lm-divider); border-radius: var(--lm-radius);
  }
  .empty ha-icon { --mdc-icon-size: 48px; opacity: 0.6; }
  .section { display: flex; flex-direction: column; gap: 14px; }
`;var Je=[[2e3,[255,138,42]],[2200,[255,154,60]],[2700,[255,180,105]],[3e3,[255,197,128]],[3500,[255,214,160]],[4e3,[255,228,191]],[4500,[255,240,224]],[5e3,[238,242,255]],[6e3,[219,231,255]],[6500,[207,224,255]]];function fe(o){for(let t=1;t<Je.length;t++)if(o<=Je[t][0]){let[e,s]=Je[t-1],[i,n]=Je[t],a=Math.max(0,(o-e)/(i-e));return s.map((c,l)=>Math.round(c+(n[l]-c)*a))}return[207,224,255]}var U=o=>`rgb(${o.map(Math.round).join(",")})`,be=o=>U(fe(o));function Tt(o){return o?o.kelvin?fe(o.kelvin):o.color&&/^#[0-9a-f]{6}$/i.test(o.color)?[1,3,5].map(t=>parseInt(o.color.slice(t,t+2),16)):o.type==="dynamic"&&o.palette?.length?o.palette[0]:o.color_mode==="rgb"&&o.rgb_color?o.rgb_color:o.color_temp_kelvin?fe(o.color_temp_kelvin):[255,180,105]:[255,180,105]}var St=o=>(o/=255,o<=.03928?o/12.92:((o+.055)/1.055)**2.4),ds=o=>.2126*St(o[0])+.7152*St(o[1])+.0722*St(o[2]),hs=(o,t)=>{let e=ds(o),s=ds(t);return(Math.max(e,s)+.05)/(Math.min(e,s)+.05)},Ze=(o,t,e)=>e.map((s,i)=>o[i]*t+s*(1-t));function ui(o){let[t,e,s]=o.map(d=>d/255),i=Math.max(t,e,s),n=Math.min(t,e,s),a=(i+n)/2,c=i-n;return c?[((i===t?(e-s)/c%6:i===e?(s-t)/c+2:(t-e)/c+4)*60+360)%360,c/(1-Math.abs(2*a-1)),a]:[0,0,a]}function Qe(o,t,e){let s=n=>(n+o/30)%12,i=t*Math.min(e,1-e);return[0,8,4].map(n=>Math.round(255*(e-i*Math.max(-1,Math.min(s(n)-3,9-s(n),1)))))}function mi(o){let[t,e]=ui(o),s=(Math.max(...o)-Math.min(...o))/255,i=.4+.6*Math.min(1,s/.5);o[2]>o[0]&&(i=.22+(i-.22)*Math.max(0,Math.min(1,(s-.3)/.3)));let n=e*i;return{lb:Qe(t,.6*n,.9),lf:Qe(t,.7*n,.81),db:Qe(t,.36*n,.19),df:Qe(t,.44*n,.27)}}function Rt(o){let t=mi(o);return`--dot:${U(o)};--tl:${U(t.lb)};--tlf:${U(t.lf)};--td:${U(t.db)};--tdf:${U(t.df)}`}var gi=[[/washroom|toilet|\bwc\b|\bloo\b|restroom|lavatory|cloakroom/,"mdi:toilet"],[/bath|ensuite|en-suite|shower|powder/,"mdi:shower"],[/nursery|baby|kid|child|playroom/,"mdi:teddy-bear"],[/bed|sleep|guest/,"mdi:bed-outline"],[/laundry|washing|utility/,"mdi:washing-machine"],[/kitchen|pantry/,"mdi:stove"],[/dining|dinner/,"mdi:silverware-fork-knife"],[/workshop|shed/,"mdi:hammer-wrench"],[/stud|office|desk|work|\bden\b/,"mdi:desk"],[/garage|carport/,"mdi:garage"],[/garden|yard|lawn|outdoor|outside/,"mdi:flower-outline"],[/patio|terrace|balcony|deck|porch|veranda/,"mdi:balcony"],[/\btv\b|media|cinema|theat|movie|entertain/,"mdi:television"],[/entr|foyer|door|vestibule|lobby/,"mdi:door"],[/stair|landing/,"mdi:stairs"],[/hall|corridor|passage/,"mdi:shoe-print"],[/gym|fitness/,"mdi:dumbbell"],[/librar|reading/,"mdi:bookshelf"],[/closet|wardrobe|dressing/,"mdi:hanger"],[/basement|cellar/,"mdi:stairs-down"],[/attic|loft/,"mdi:home-roof"],[/pool/,"mdi:pool"]];function ps(o,t){if(o&&o!=="mdi:sofa-outline")return o;let e=(t||"").toLowerCase();return gi.find(([s])=>s.test(e))?.[1]||"mdi:sofa-outline"}var J=()=>Math.random().toString(16).slice(2,14),et=o=>JSON.parse(JSON.stringify(o)),L=o=>typeof o=="string"?o:o?.message||o?.code||JSON.stringify(o)||String(o);function At(o){let t=o/100,e,s,i;t<=66?(e=255,s=99.47*Math.log(t)-161.12,i=t<=19?0:138.52*Math.log(t-10)-305.04):(e=329.7*Math.pow(t-60,-.1332),s=288.12*Math.pow(t-60,-.0755),i=255);let n=a=>Math.max(0,Math.min(255,Math.round(a)));return[n(e),n(s),n(i)]}function vs(o,t=1){if(!o)return"var(--divider-color)";let[e,s,i]=tt(o);return`rgba(${e}, ${s}, ${i}, ${t})`}var z=o=>"#"+(o||[255,255,255]).map(t=>t.toString(16).padStart(2,"0")).join("");var k=(o,t)=>o.states[t]?.attributes?.friendly_name||t;function ve(o,t){let e=o.entities?.[t];if(e)return e.area_id?e.area_id:e.device_id?o.devices?.[e.device_id]?.area_id:void 0}var _e=(o,t)=>t&&o.areas?.[t]?.name||"No area",P=o=>String(o??"").replace(/_/g," ").replace(/^\w/,t=>t.toUpperCase()),xe=o=>o?new Date(o).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):"\u2014";function Mt(o){return o.main_colour&&Object.keys(o.main_colour).length?{...o,...o.main_colour}:o.kind==="colour"&&o.accent?{...o,...o.accent}:o}function T(o){return o?U(Tt(Mt(o))):"#ffb469"}var tt=o=>Tt(o?Mt(o):void 0);function ye(o){let t=Mt(o);if(!(t.type!=="dynamic"||!t.palette?.length))return`linear-gradient(135deg, ${t.palette.map(e=>`rgb(${e})`).join(", ")})`}var fi=[230,230,227],Et=(o,t)=>o.map((e,s)=>Math.round(e*t+fi[s]*(1-t)));function us(o,t,e){if(o&&o.type==="dynamic"&&o.palette?.length){let i=o.palette.map(n=>Et(n,.72));return{bg:`linear-gradient(90deg, ${[...i,i[0]].map(n=>`rgb(${n})`).join(", ")})`,rgb:i[0],dyn:!0,interval:o.interval,n:i.length,brightness:o.brightness??e}}if(o&&o.color_mode==="rgb"&&o.rgb_color){let i=Et(o.rgb_color,.72);return{bg:`rgb(${i})`,rgb:i,dyn:!1,brightness:o.brightness??e}}let s=Et(fe(o?.color_temp_kelvin||t),.55);return{bg:`rgb(${s})`,rgb:s,dyn:!1,brightness:o?.brightness??e}}function _s(o,t=!0){let e=o.color_temp_kelvin||2700,i=(t&&o.main_colour&&Object.keys(o.main_colour).length?o.main_colour:void 0)||(o.type==="dynamic"||o.color_mode==="rgb"?o:{color_temp_kelvin:e,brightness:o.brightness}),n=us(i,e,o.brightness),a=o.accent&&Object.keys(o.accent).length?us({...o,...o.accent},e,o.accent.brightness??o.brightness):n;return{top:n,bottom:a,text:bi([...ms(n),...ms(a)])}}function ms(o){let t=(o.bg.match(/rgb\([^)]*\)/g)||[]).map(s=>s.match(/\d+/g).map(Number));if(t.length<2)return t.length?t:[o.rgb];let e=[];for(let s=0;s<t.length-1;s++)for(let i=0;i<1;i+=.125)e.push(Ze(t[s+1],i,t[s]));return[...e,t[t.length-1]]}var gs=.14,fs=[42,26,8];function bi(o){let t=(c,l,d)=>{for(let h=0;h<=.7;h+=.02)if(o.every(u=>hs(c,Ze(l,h,Ze([0,0,0],d,u)))>=4.6))return Math.round(h*100)/100;return .7},e=[t(fs,[255,255,255],0),t(fs,[255,255,255],gs)],s=[t([255,255,255],[0,0,0],0),t([255,255,255],[0,0,0],gs)],i=Math.max(...e)<=Math.max(...s),[n,a]=i?e:s;return{dark:i,scrL:n,scrD:a}}var bs=o=>!!o&&Object.keys(o).length>0,st=o=>!!o.ext?.dynamic||[o,o.main_colour,o.accent].some(t=>t?.type==="dynamic"||t?.breathe?.on||t?.flicker?.on),it=o=>bs(o.main_colour)||bs(o.accent)&&(o.accent.type==="dynamic"||o.accent.color_mode==="rgb");function we(o){let t=o.white_only;if(!(!t||!it(o)||o.color_mode==="brightness"))return t.mode==="off"?"off":t.mode==="dim"?t.brightness??o.brightness:void 0}function M(o,t){for(let e of t)Object.defineProperty(o.prototype,e,{configurable:!0,get(){return this.__r?.[e]},set(s){let i=this.__r??={},n=i[e];n===s||n!==n&&s!==s||(i[e]=s,this.requestUpdate())}})}var $e=class{constructor(t){this.host=t;this._viewList=[];this._previewSession=0;this._onLocation=()=>this._deepLink();this._watchList=[];this._dirtyVal=!1;t.addController(this);let e=localStorage.getItem("lm-tab")||"rooms";e==="library"&&(e={schedules:"plans",controls:"switches"}[localStorage.getItem("lm-lib")||""]||"scenes"),this._tab=["rooms","scenes","plans","switches"].includes(e)?e:"rooms"}setViews(t){this.views=t,this._viewList=Object.values(t)}requestUpdate(){this.host._rev=(this.host._rev||0)+1}get hass(){return this.host.hass}get narrow(){return this.host.narrow}lastPreview(){try{return localStorage.getItem("lm-preview")||this._lastPreview}catch{return this._lastPreview}}_startPreview(t){++this._previewSession,clearTimeout(this._pvTimer),this._pvTimer=void 0,this._previewRoom=t,this._lastPreview=t;try{localStorage.setItem("lm-preview",t)}catch{}}hostConnected(){this.hass&&!this._unsub&&this._subscribe(),window.addEventListener("location-changed",this._onLocation),this._deepLink()}hostDisconnected(){window.removeEventListener("location-changed",this._onLocation),clearTimeout(this._toastTimer),clearTimeout(this._pvTimer),this._pvTimer=void 0;for(let t of this._viewList)t.disconnected?.();this._previewRoom&&(this._previewRoom=void 0,this.hass?.callWS({type:"light_manager/preview_end",restore:!0}).catch(()=>{})),this._unsub?.then(t=>t()).catch(()=>{}),this._unsub=void 0}willUpdate(){for(let t of this._viewList)t.willUpdate?.()}updated(){this.hass&&!this._unsub&&this._subscribe();for(let t of this._viewList)t.updated?.()}needsRender(t){let e=this.hass;return!t||!e||!this._config||this._edit||this._viewList.some(s=>s.liveHass?.())||t.themes!==e.themes||t.areas!==e.areas||t.devices!==e.devices||t.entities!==e.entities||t.connection!==e.connection||t.locale!==e.locale?!0:this._watched().some(s=>t.states[s]!==e.states[s])}_watched(){if(this._watchKey?.[0]===this._config&&this._watchKey?.[1]===this._conflicts)return this._watchList;let t=new Set(["sun.sun"]);for(let e of Object.values(this._config?.status.rooms||{})){for(let s of["lights","area_lights","external"])(e[s]||[]).forEach(i=>t.add(i));(e.relay_candidates||[]).forEach(s=>{t.add(s.entity_id),s.detach_entity&&t.add(s.detach_entity)})}for(let e of this.rooms)(e.relays||[]).forEach(s=>{t.add(s.entity_id),s.detach_entity&&t.add(s.detach_entity)});for(let e of this.bindings){let s=e.config||{};[s.entity_id,s.lux_entity,...s.entities||[]].forEach(i=>i&&t.add(i))}for(let e of Object.values(this._conflicts||{}))e.items.forEach(s=>t.add(s.entity));return this._watchKey=[this._config,this._conflicts],this._watchList=[...t],this._watchList}async _ws(t,e){try{return await this.hass.callWS(t)??!0}catch(s){this._showToast(e?`${e}: ${L(s)}`:L(s));return}}_deepLink(){let t=new URLSearchParams(location.search),e=t.get("scenes");!e||!this._config?.rooms[e]||(this._tab="rooms",this._sheet={kind:"scenes",roomId:e,back:t.get("back")==="1"},history.replaceState(history.state,"",location.pathname))}_subscribe(t=!0){let e=this.hass.connection.subscribeMessage(s=>{if("rooms"in s){let i=!this._config;this._config=s,i&&this._deepLink()}else this._config&&(this._config={...this._config,status:s.status,button_devices:s.button_devices})},{type:"light_manager/subscribe",...t?{compact:!0}:{}});this._unsub=e,e.catch(s=>{this._unsub===e&&(t&&s?.code==="invalid_format"?this._subscribe(!1):this._error=L(s))})}get scenes(){return Object.values(this._config?.scenes||{})}get rooms(){return Object.values(this._config?.rooms||{})}get schedules(){return Object.values(this._config?.schedules||{})}get bindings(){return Object.values(this._config?.bindings||{})}_isColor(t){return t.kind==="colour"||t.type==="dynamic"||t.color_mode==="rgb"}_roomScenes(t){let e=this._rs(t)?.color_capable;return this.scenes.filter(s=>e||!this._isColor(s))}scene(t){if(!t)return;if(!t.startsWith("entity:"))return this._config?.scenes[t];let e=Object.values(this._config?.status.rooms||{}).map(s=>s.external_favs?.[t]).find(Boolean);return e?this._extScene(e):void 0}_extScene(t){let e=t.look?.colours||[],s=t.look?.brightness??t.brightness??0,i=e.length>1?{type:"dynamic",palette:e,effect:"rotate",interval:t.dynamic||t.smart?20:60}:{color_mode:"rgb",rgb_color:e[0]||[217,214,207]};return{id:t.ref,name:t.name,icon:t.source==="hue"?"mdi:lightbulb-group":"mdi:palette-outline",brightness:s,color_mode:"rgb",...i,ext:t}}room(t){return this._config?.rooms[t]}async _save(t,e){t==="scenes"&&e.id&&this._config?.scenes[e.id]&&(e={...e,favourite:this._config.scenes[e.id].favourite});try{let s=await this.hass.callWS({type:"light_manager/save",collection:t,item:e});if(t==="scenes"&&this._previewRoom){let i=this._previewRoom;this._previewRoom=void 0,await this.hass.callWS({type:"light_manager/preview_end",restore:!1}),await this._run([i],{type:"scene",scene_id:s.id})}return this._edit=void 0,s}catch(s){this._saveError=L(s);return}}_closeEditor(){for(let t of this._viewList)t.editorClosed?.();this._previewRoom&&(this._previewRoom=void 0,this._ws({type:"light_manager/preview_end",restore:!0})),this._edit=void 0}async _sendPreview(t=!1){let e=this._previewSession,s=this._previewRoom;if(!(!s||this._edit?.coll!=="scenes"))try{await this.hass.callWS({type:"light_manager/preview",room_id:s,scene:this._edit.item,update:t})}catch(i){if(e!==this._previewSession||s!==this._previewRoom)return;this._previewRoom=void 0,this._showToast(`Couldn't try the scene: ${L(i)}`)}}_queuePreview(){!this._previewRoom||this._pvTimer||(this._pvTimer=window.setTimeout(()=>{this._pvTimer=void 0,this._sendPreview(!0)},250))}_ask(t){return this._ask_?.done(!1),new Promise(e=>this._ask_={...t,done:s=>{this._ask_=void 0,e(s)}})}async _delete(t,e,s){await this._ask({title:`Delete "${s}"?`,ok:"Delete",cancel:"Cancel",danger:!0})&&await this._ws({type:"light_manager/delete",collection:t,item_id:e},"Couldn't delete")&&(this._edit=void 0)}_run(t,e){return this._ws({type:"light_manager/run",rooms:t,action:e})}_open(t,e,s=!1){t!=="rooms"&&(this._editAdvanced=!1),this._saveError=void 0,this._scenePart=void 0;for(let i of this._viewList)i.editorOpened?.(t,e);this._edit={coll:t,item:et(e),isNew:s,orig:JSON.stringify(e)},t!=="rooms"&&window.scrollTo(0,0)}get _dirty(){if(!this._edit)return!1;if(this._dirtyFor===this._edit)return this._dirtyVal;let t=s=>Array.isArray(s)?s.map(t):s&&typeof s=="object"?Object.fromEntries(Object.keys(s).sort().filter(i=>s[i]!==void 0&&s[i]!==null).map(i=>[i,t(s[i])])):s,e=s=>{let{photo:i,...n}=s||{};return JSON.stringify(t(n))};return this._dirtyFor=this._edit,this._dirtyVal=e(this._edit.item)!==e(JSON.parse(this._edit.orig)),this._dirtyVal}_patch(t){this._saveError=void 0,this._edit&&(this._edit={...this._edit,item:{...this._edit.item,...t}}),this._edit?.coll==="scenes"&&this._queuePreview()}_empty(t,e){return r`<div class="empty"><ha-icon icon=${t}></ha-icon><p>${e}</p></div>`}_rs(t){return this._config.status.rooms[t]}_roomName(t){return this._rs(t)?.name||this.room(t)?.name||t}get enabledRooms(){return this.rooms.filter(t=>this._rs(t.id)?.enabled)}_roomIcon(t){return ps(t.area_id?this.hass.areas?.[t.area_id]?.icon:t.icon,this._roomName(t.id))}_schedFor(t){return this.schedules.find(e=>e.enabled!==!1&&e.rooms.includes(t))}_defaultFor(t){let e=this.room(t)?.default_scene;return e&&!this._schedFor(t)?this.scene(e):void 0}_favourites(t){return(this._rs(t.id)?.favourites||[]).map(e=>this.scene(e)).filter(Boolean)}_holdLabel(t){switch(t.hold){case"until_next_period":return"held until next plan change";case"duration":return t.hold_until?`held until ${new Date(t.hold_until*1e3).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}`:"held";case"until_released":return"held until handed back";default:return"chosen by hand"}}_showToast(t,e=!1){this._toast={text:t,undo:e},clearTimeout(this._toastTimer),this._toastTimer=window.setTimeout(()=>this._toast=void 0,e?3e4:8e3)}_optNumber(t,e,s,i,n="seconds"){return r`<label class="field">${t}
      <div class="row"><input type="number" style="width:120px" min="0" step="0.5" placeholder=${i} .value=${e==null?"":String(e)}
        @change=${a=>s(a.target.value===""?void 0:Math.max(0,Number(a.target.value)))} />
        <span class="muted small">${n}</span></div>
    </label>`}_number(t,e,s,i="",n=0,a=1){return r`<label class="field">${t}
      <div class="row"><input type="number" style="width:140px" min=${n} step=${a} .value=${String(e)}
        @change=${c=>{let l=Math.max(n,Number(c.target.value)||0);c.target.value=String(l),s(l)}} />
        <span class="muted small">${i}</span></div>
    </label>`}_slider(t,e,s,i,n,a="",c=1){return r`<div class="field">
      <div class="row between"><span>${t}</span><span class="val">${e}${a}</span></div>
      <input type="range" min=${s} max=${i} step=${c} .value=${String(e)} @input=${l=>n(Number(l.target.value))} />
    </div>`}_iconField(t,e,s){return customElements.get("ha-icon-picker")?r`<ha-icon-picker .hass=${this.hass} .value=${t||""} .placeholder=${e} label="Icon"
        @value-changed=${i=>s(i.detail.value)}></ha-icon-picker>`:r`<label class="field">Icon<input type="text" placeholder=${e} .value=${t||""} @input=${i=>s(i.target.value)} /></label>`}_isColorLight(t){return(this.hass.states[t]?.attributes?.supported_color_modes||[]).some(e=>["hs","xy","rgb","rgbw","rgbww"].includes(e))}_extForRooms(t){if(!t.length||!this._config)return[];let e=t.map(i=>this._config.status.rooms[i]?.external_favs||{}),s=i=>i.source==="hue"?i.smart?0:1:2;return Object.values(e[0]).filter(i=>e.every(n=>n[i.ref])).sort((i,n)=>s(i)-s(n)||i.name.localeCompare(n.name))}_extLabel(t){return`${t.name}${t.smart?" (smart)":""}`}_extOptions(t,e,s=""){let i=t.filter(c=>c.source==="hue"),n=t.filter(c=>c.source!=="hue"),a=c=>r`<option value=${s+c.ref} ?selected=${s+c.ref===e}>${this._extLabel(c)}</option>`;return r`${i.length?r`<optgroup label="Hue scenes">${i.map(a)}</optgroup>`:""}
      ${n.length?r`<optgroup label="Home Assistant scenes">${n.map(a)}</optgroup>`:""}`}_sceneSelect(t,e,s,i=[]){let n=this._extForRooms(i),a=!!t&&!this._config?.scenes[t]&&!n.some(l=>l.ref===t),c=this.scenes.map(l=>r`<option value=${l.id} ?selected=${l.id===t}>${l.name}</option>`);return r`<select @change=${l=>e(l.target.value||null)}>
      <option value="">${s}</option>
      ${a?r`<option value=${t} selected>${this.scene(t)?.name||"A scene"} (no longer available)</option>`:""}
      ${n.length?r`<optgroup label="Light Manager scenes">${c}</optgroup>${this._extOptions(n,t)}`:c}
    </select>`}_bindingLostScene(t){let e=[t.action?.scene_id,...t.action?.scenes||[],...Object.values(t.config?.states||{}).map(i=>i?.scene_id)].filter(Boolean),s=this._extForRooms(t.rooms);return e.some(i=>!this._config?.scenes[i]&&!s.some(n=>n.ref===i))}};M($e,["_config","_tab","_roomId","_edit","_error","_toast","_settingsOpen","_saveError","_scenePart","_sheet","_previewRoom","_editAdvanced","_conflicts","_regIds","_ask_"]);var E=class{constructor(t,e){this.s=t;this.v=e}requestUpdate(){this.s.requestUpdate()}get hass(){return this.s.hass}};var vi=[[255,180,105],[255,138,70],[255,95,90],[255,70,130],[200,80,220],[130,90,255],[80,140,255],[60,200,190],[90,210,110],[255,210,80]];function _i(o,t,e=1){let s=i=>{let n=(i+o/60)%6;return e-e*t*Math.max(0,Math.min(n,4-n,1))};return[s(5),s(3),s(1)].map(i=>Math.round(i*255))}var Q=o=>o.rgb||_i(o.h,o.s);function Ct([o,t,e]){o/=255,t/=255,e/=255;let s=Math.max(o,t,e),i=Math.min(o,t,e),n=s-i,a=0;return n&&(a=s===o?(t-e)/n%6:s===t?(e-o)/n+2:(o-t)/n+4),{h:(a*60+360)%360,s:s?n/s:0}}var te=o=>`rgb(${o.join(",")})`,xi=o=>be(o).match(/\d+/g).map(Number),ke=class extends E{constructor(){super(...arguments);this._palHeld=!1}editorOpened(){this._colour=void 0}liveHass(){return!!this._colour}_openColour(e,s,i){let n=e.color_mode==="color_temp";this._colour={mode:"single",title:i.includes("accent")?"Accent colour":"Colour",sub:i,kind:n?"white":"colour",hs:{...Ct(e.rgb_color||[255,180,105]),rgb:e.rgb_color||[255,180,105]},kelvin:e.color_temp_kelvin||2700,bri:e.brightness??70,palette:[],active:0,apply:s,before:JSON.stringify(this.s._edit.item),trying:!1,startedPreview:!1}}_openPalette(e,s,i,n=0){let a=(e.palette?.length?e.palette:[[255,94,58],[255,154,68]]).map(c=>({...Ct(c),rgb:c}));this._colour={mode:"palette",title:"Palette colours",sub:i,kind:"colour",hs:a[0],kelvin:e.color_temp_kelvin||2700,bri:e.brightness??70,palette:a,active:Math.min(n,a.length-1),effect:`${P(e.effect||"rotate")} every ${e.interval??20} s`,apply:s,before:JSON.stringify(this.s._edit.item),trying:!1,startedPreview:!1}}_colourResult(e){return e.mode==="palette"?{palette:e.palette.map(Q),brightness:e.bri}:e.kind==="white"?{color_mode:"color_temp",color_temp_kelvin:e.kelvin,brightness:e.bri}:{color_mode:"rgb",rgb_color:Q(e.hs),brightness:e.bri}}_cset(e){let s={...this._colour,...e};this._colour=s,s.trying&&s.apply(this._colourResult(s))}_cCur(e){return e.mode==="palette"?e.palette[e.active]:e.hs}_cSetCur(e){let s=this._colour;s.mode==="palette"?this._cset({palette:s.palette.map((i,n)=>n===s.active?e:i)}):this._cset({hs:e})}_kRange(){let e=[...new Set(this.s.enabledRooms.flatMap(s=>this.s._rs(s.id)?.lights||[]))].map(s=>this.hass.states[s]?.attributes).filter(s=>s?.min_color_temp_kelvin);return e.length?[Math.max(2e3,Math.min(...e.map(s=>s.min_color_temp_kelvin))),Math.min(6500,Math.max(...e.map(s=>s.max_color_temp_kelvin)))]:[2e3,6500]}async _cTry(){let e=this._colour;if(e.trying){this.s._edit={...this.s._edit,item:JSON.parse(e.before)},e.startedPreview?(this.s._previewRoom=void 0,this.s._ws({type:"light_manager/preview_end",restore:!0})):this.s._queuePreview(),this._colour={...e,trying:!1,startedPreview:!1};return}let s=!1;if(!this.s._previewRoom){let i=this.v.scenes._defaultTryRoom(this.s._edit.item);i&&(this.s._startPreview(i),s=!0)}this._colour={...e,trying:!0,startedPreview:s},e.apply(this._colourResult(e)),s&&await this.s._sendPreview()}_cCancel(){let e=this._colour;e.trying&&(this.s._edit={...this.s._edit,item:JSON.parse(e.before)},e.startedPreview?(this.s._previewRoom=void 0,this.s._ws({type:"light_manager/preview_end",restore:!0})):this.s._queuePreview()),this._colour=void 0}_cDone(){let e=this._colour;e.apply(this._colourResult(e));let s=e.mode==="palette"?e.palette.map(Q):e.kind==="colour"?[Q(e.hs)]:[];if(s.length){let i=this.s._config?.settings?.recent_colours||[],n=c=>z(c),a=[...s,...i].filter((c,l,d)=>d.findIndex(h=>n(h)===n(c))===l).slice(0,8);this.hass.callWS({type:"light_manager/settings",recent_colours:a}).catch(()=>{})}this._colour=void 0}_cDrag(e,s){let i=e.currentTarget;e.preventDefault();try{i.setPointerCapture(e.pointerId)}catch{}let n=i.getBoundingClientRect();s(e,n);let a=l=>s(l,i.getBoundingClientRect()),c=()=>{i.removeEventListener("pointermove",a),i.removeEventListener("pointerup",c),i.removeEventListener("pointercancel",c)};i.addEventListener("pointermove",a),i.addEventListener("pointerup",c),i.addEventListener("pointercancel",c)}_cKey(e,s){let i={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,Home:-1e3,End:1e3}[e.key];i!==void 0&&(e.preventDefault(),s(i))}_renderColourSheet(){let e=this._colour,s=e.mode==="palette",i=!s&&e.kind==="white",n=this._cCur(e),a=i?xi(e.kelvin):Q(n),[c,l]=this._kRange(),d=(m,f)=>m.every((v,x)=>Math.abs(v-f[x])<10),h=m=>{let f=(m.h-90)*Math.PI/180;return`left:${50+Math.cos(f)*m.s*50}%;top:${50+Math.sin(f)*m.s*50}%`},u=this.s._config?.settings?.recent_colours||[],g=m=>this._cSetCur({...Ct(m),rgb:m}),b=(m,f)=>{let v=m.clientX-f.left-f.width/2,x=m.clientY-f.top-f.height/2;this._cSetCur({h:(Math.atan2(x,v)*180/Math.PI+450)%360,s:Math.min(1,Math.hypot(v,x)/(f.width/2))})};return r`<lm-dialog heading=${e.title} @closed=${()=>this._cCancel()}>
      <div class="cshead"><div class="grow muted small">${e.sub}</div>
        <button class="btn small ${e.trying?"primary":""}" aria-pressed=${e.trying?"true":"false"} @click=${()=>this._cTry()}>
          <ha-icon icon=${e.trying?"mdi:eye-off-outline":"mdi:eye-outline"}></ha-icon>${e.trying?"Trying\u2026":"Try on lights"}</button></div>
      ${s?p:r`<div class="segc">
        <button class=${e.kind==="colour"?"sel":""} @click=${()=>this._cset({kind:"colour"})}><i class="dotc hue"></i>Colour</button>
        <button class=${i?"sel":""} @click=${()=>this._cset({kind:"white",kelvin:Math.min(l,Math.max(c,e.kelvin))})}><i class="dotc wht"></i>White</button></div>`}
      ${i?r`<div class="wpane">
          <div class="whitebar" role="slider" tabindex="0" aria-label="White" aria-valuemin=${c} aria-valuemax=${l} aria-valuenow=${e.kelvin}
            @keydown=${m=>this._cKey(m,f=>this._cset({kelvin:Math.min(l,Math.max(c,Math.round((e.kelvin+f*100)/50)*50))}))}
            @pointerdown=${m=>this._cDrag(m,(f,v)=>this._cset({kelvin:Math.round((c+Math.max(0,Math.min(1,(f.clientX-v.left)/v.width))*(l-c))/50)*50}))}>
            <span class="knob" style="left:${(e.kelvin-c)/(l-c||1)*100}%"></span></div>
          <div class="wlabels"><span>Candle ${c}K</span><b>${e.kelvin}K</b><span>Daylight ${l}K</span></div></div>`:r`<div class="wheel" role="slider" tabindex="0" aria-label="Colour wheel: Left and Right change the hue, Up and Down the saturation"
            aria-valuetext=${z(a).toUpperCase()} @keydown=${m=>this._cKey(m,f=>{let v=this._cCur(e),x=m.key==="ArrowUp"||m.key==="ArrowDown";this._cSetCur(x?{h:v.h,s:Math.min(1,Math.max(0,v.s+f*.05))}:{h:(v.h+Math.max(-1,Math.min(1,f))*5+360)%360,s:v.s})})}
            @pointerdown=${m=>this._cDrag(m,b)}>
          ${(s?e.palette:[e.hs]).map((m,f)=>r`<span class="whandle ${s&&f===e.active?"active":""}" style="${h(m)};background:${te(Q(m))}">${s?r`<span class="n">${f+1}</span>`:p}</span>`)}</div>`}
      ${s?r`<div class="sect" style="margin-top:0"><span class="grow">Palette colours</span><span class="sectval">${e.effect||""}</span></div>
        <div class="palrow">${e.palette.map((m,f)=>r`<button class="pdot ${f===e.active?"sel":""}" aria-label="Palette colour ${f+1}${e.palette.length>2?" (hold to remove)":""}" style="background:${te(Q(m))}"
            @pointerdown=${()=>{this._palHeld=!1,clearTimeout(this._palHold),e.palette.length>2&&(this._palHold=window.setTimeout(()=>{this._palHeld=!0;let v=this._colour.palette.filter((x,_)=>_!==f);this._cset({palette:v,active:Math.min(this._colour.active,v.length-1)})},600))}}
            @pointerup=${()=>clearTimeout(this._palHold)} @pointerleave=${()=>clearTimeout(this._palHold)} @contextmenu=${v=>v.preventDefault()}
            @click=${()=>{if(this._palHeld){this._palHeld=!1;return}this._cset({active:f})}}></button>`)}
          ${e.palette.length<6?r`<button class="addc" aria-label="Add a colour" @click=${()=>{let m=e.palette[e.palette.length-1];this._cset({palette:[...e.palette,{h:(m.h+40)%360,s:.7}],active:e.palette.length})}}>+</button>`:p}</div>
        <div class="muted small">Tap a dot to move its handle; hold a dot to remove it.</div>`:p}
      <div class="cbri" style="--cur:${te(a)}" role="slider" tabindex="0" aria-label="Brightness" aria-valuemin="1" aria-valuemax="100" aria-valuenow=${e.bri}
        @keydown=${m=>this._cKey(m,f=>this._cset({bri:Math.max(1,Math.min(100,e.bri+f*5))}))}
        @pointerdown=${m=>this._cDrag(m,(f,v)=>this._cset({bri:Math.max(1,Math.min(100,Math.round((f.clientX-v.left)/v.width*100)))}))}>
        <span class="lvl" style="width:${e.bri}%"></span><b>Brightness&nbsp;${e.bri}%</b></div>
      ${i?p:r`<div class="sect" style="margin-top:0">Quick picks</div>
        <div class="qsw">${vi.map(m=>r`<button class=${d(m,a)?"sel":""} aria-label=${z(m).toUpperCase()} style="background:${te(m)}" @click=${()=>g(m)}></button>`)}</div>
        ${u.length?r`<div class="sect" style="margin-top:0">Recent</div>
          <div class="qsw recent">${u.map(m=>r`<button aria-label=${z(m).toUpperCase()} style="background:${te(m)}" @click=${()=>g(m)}></button>`)}</div>`:p}`}
      <div slot="footer" class="row grow">
        <span class="cprev"><i style="background:${te(a)}"></i>${i?`${e.kelvin}K white`:z(a).toUpperCase()}</span>
        <span class="grow"></span>
        <button class="btn" @click=${()=>this._cCancel()}>Cancel</button>
        <button class="btn primary" @click=${()=>this._cDone()}>Done</button>
      </div>
    </lm-dialog>`}};M(ke,["_colour"]);function Pt(o){if(o==null)return"";if(o<100)return"under 0.1 s";let t=o/1e3;return`${t<10?Math.round(t*10)/10:Math.round(t)} s`}function Se(o){return String(o<1?Math.round(o*10)/10:Math.round(o))}function yi(o,t=new Date){if(!o)return"";let e=new Date(o);return Number.isNaN(e.getTime())?"":e.toDateString()===t.toDateString()?e.toLocaleTimeString(void 0,{hour:"2-digit",minute:"2-digit"}):e.toLocaleDateString(void 0,{day:"numeric",month:"short"})}var xs={healthy:"OK",strained:"Busy",overloaded:"Very busy"};function ys(o,t=new Date){let e=[];if(o.state==="healthy"&&!o.throttled)return o.typical_ms!=null&&e.push(`normally ${Pt(o.typical_ms)}`),o.peak_rate>=.5&&e.push(`up to ${Se(o.peak_rate)} commands a second lately`),e.length?e.join(" \xB7 "):"No commands measured yet";let s=[o.typical_ms!=null?`normally ${Pt(o.typical_ms)}`:"",o.current_ms!=null?`now ${Pt(o.current_ms)}`:""].filter(Boolean).join(", ");return s&&e.push(s),o.unconfirmed_pct>=1&&e.push(`${Math.round(o.unconfirmed_pct)}% unconfirmed in the last 5 min`),o.rate_limits?e.push(`asked to slow down ${o.rate_limits===1?"once":`${o.rate_limits} times`}`):o.errors&&e.push(`${o.errors} command${o.errors===1?"":"s"} not delivered`),o.dropouts&&e.push(`${o.dropouts} other device${o.dropouts===1?"":"s"} dropped out`),e.push(o.throttled?`changing scenes slowed since ${yi(o.throttled_since,t)}`:"the network is busy"),e.join("; ")}function nt(o,t=new Date){let e=o.date?new Date(o.date):void 0,s=e&&!Number.isNaN(e.getTime())?e.toDateString()===t.toDateString()?"today":`on ${e.toLocaleDateString(void 0,{day:"numeric",month:"short"})}`:"",i=o.room_name?` in ${o.room_name}`:"",n=[o.rate?`about ${Se(o.rate)} commands a second`:"",o.lights?`across ${o.lights} light${o.lights===1?"":"s"}`:""].filter(Boolean).join(" ");return`${o.network_name||"A light network"} was busy while this ran${i}${s?` ${s}`:""}${n?`: ${n}`:""}.`}function ws(o,t,e=new Date){let s=nt(o,e),i=s.slice(s.indexOf(" was busy while this ran")+24).replace(/\.$/,"");return`${t}${i}`}var $s="Network busy";function ks(o){switch(o.code){case"longer_interval":return`Change colours every ${o.interval} s or slower: about half the commands.`;case"together":return`"All together" sends one command per change to all the lights${o.rate!=null?` (about ${Se(o.rate)} a second)`:""}.`;case"flicker_fewer_lights":return`Flicker on fewer lights (about ${o.lights}), for example only the accent lights.`;case"flicker_slower":return`A ${o.speed} flicker sends fewer commands.`;default:return""}}var Ss=o=>Math.max(1,Math.min(100,Math.round(o)));function at(o,t,e){let s=t.real||(n=>Math.round(n));o.setAttribute("aria-valuemin",String(s(1))),o.setAttribute("aria-valuemax",String(s(100))),o.setAttribute("aria-valuenow",String(s(Math.max(1,Math.min(100,e)))));let i=o.querySelector("[data-pct]")?.textContent;i?o.setAttribute("aria-valuetext",i):o.removeAttribute("aria-valuetext")}var ot=5,Ts=400;function rt(o,t){let e=!o.__lmDrag;if(o.__lmDrag=t,o.dataset.dragging||(o.style.setProperty("--lvl",`${t.value()}%`),at(o,t,t.value())),t.label&&o.setAttribute("aria-label",t.label),!e)return;o.setAttribute("role","slider"),o.hasAttribute("tabindex")||(o.tabIndex=0);let s,i;o.addEventListener("keydown",h=>{if(h.target!==o)return;let u=s??Ss(o.__lmDrag.value()),g={ArrowLeft:u-ot,ArrowDown:u-ot,ArrowRight:u+ot,ArrowUp:u+ot,Home:1,End:100}[h.key];g!==void 0&&(h.preventDefault(),s=Ss(g),o.dataset.dragging="1",o.style.setProperty("--lvl",`${s}%`),o.__lmDrag.preview?.(s),at(o,o.__lmDrag,s),clearTimeout(i),i=window.setTimeout(()=>{let b=s;s=void 0,delete o.dataset.dragging,o.isConnected&&o.__lmDrag.commit(b)},Ts))});let n=null,a=!1,c=0,l=h=>{let u=o.getBoundingClientRect();return Math.max(1,Math.min(100,Math.round((h-u.left)/u.width*100)))};o.addEventListener("pointerdown",h=>{h.target.closest("button:not([data-drag-ok])")||h.pointerType==="touch"&&(h.clientX<24||h.clientX>window.innerWidth-24)||(n={x:h.clientX,y:h.clientY,id:h.pointerId},a=!1)}),o.addEventListener("pointermove",h=>{if(!n)return;let u=h.clientX-n.x,g=h.clientY-n.y;if(!a){if(Math.abs(g)>8&&Math.abs(g)>Math.abs(u)){n=null;return}if(Math.abs(u)<=8)return;a=!0,clearTimeout(i),s=void 0,o.dataset.dragging="1";try{o.setPointerCapture(n.id)}catch{}}h.preventDefault(),c=l(h.clientX),o.style.setProperty("--lvl",`${c}%`),o.__lmDrag.preview?.(c),at(o,o.__lmDrag,c)});let d=()=>{delete o.dataset.dragging,n=null,a=!1};o.addEventListener("pointerup",()=>{if(a){o.__lmDrag.commit(c);let h=u=>{u.stopPropagation(),u.preventDefault()};o.addEventListener("click",h,{capture:!0,once:!0}),setTimeout(()=>o.removeEventListener("click",h,{capture:!0}),50)}d()}),o.addEventListener("pointercancel",()=>{if(a){let h=o.__lmDrag;o.style.setProperty("--lvl",`${h.value()}%`),h.reset?h.reset():h.preview?.(h.value()),at(o,h,h.value())}d()})}function Rs(o,t){let e=!o.__lmRange;o.__lmRange=t;let s=()=>o.__lmRange.min??1,i=(b,m)=>{o.style.setProperty("--lo",`${b}%`),o.style.setProperty("--hi",`${m}%`),o.querySelectorAll("[data-end]").forEach(f=>f.setAttribute("aria-valuenow",String(f.dataset.end==="lo"?b:m)))};if(o.dataset.dragging||i(t.lo(),t.hi()),!e)return;let n=null,a=!1,c="hi",l={lo:0,hi:0},d=b=>{let m=o.getBoundingClientRect();return Math.max(s(),Math.min(100,Math.round((b-m.left)/m.width*100)))},h=b=>{l=c==="lo"?{lo:Math.min(b,l.hi),hi:l.hi}:{lo:l.lo,hi:Math.max(b,l.lo)},i(l.lo,l.hi),o.__lmRange.preview?.(l.lo,l.hi)},u;o.querySelectorAll("[data-end]").forEach(b=>{b.setAttribute("role","slider"),b.setAttribute("aria-valuemin",String(s())),b.setAttribute("aria-valuemax","100"),b.tabIndex=0,b.addEventListener("keydown",m=>{let f=o.__lmRange,v=b.dataset.end,x=u===void 0?{lo:f.lo(),hi:f.hi()}:l,_=x[v],$={ArrowLeft:_-5,ArrowDown:_-5,ArrowRight:_+5,ArrowUp:_+5}[m.key];$!==void 0&&(m.preventDefault(),l=x,c=v,o.dataset.dragging="1",h(Math.max(s(),Math.min(100,$))),clearTimeout(u),u=window.setTimeout(()=>{u=void 0,delete o.dataset.dragging,o.isConnected&&o.__lmRange.commit(l.lo,l.hi)},Ts))})}),o.addEventListener("pointerdown",b=>{b.pointerType==="touch"&&(b.clientX<24||b.clientX>window.innerWidth-24)||(n={x:b.clientX,y:b.clientY,id:b.pointerId},a=!1)}),o.addEventListener("pointermove",b=>{if(!n)return;let m=b.clientX-n.x,f=b.clientY-n.y;if(!a){if(Math.abs(f)>8&&Math.abs(f)>Math.abs(m)){n=null;return}if(Math.abs(m)<=8)return;a=!0,clearTimeout(u),u=void 0,o.dataset.dragging="1",l={lo:o.__lmRange.lo(),hi:o.__lmRange.hi()};let v=d(n.x);c=Math.abs(v-l.lo)<Math.abs(v-l.hi)||l.lo===l.hi&&m<0?"lo":"hi";try{o.setPointerCapture(n.id)}catch{}}b.preventDefault(),h(d(b.clientX))});let g=()=>{delete o.dataset.dragging,n=null,a=!1};o.addEventListener("pointerup",()=>{a&&o.__lmRange.commit(l.lo,l.hi),g()}),o.addEventListener("pointercancel",()=>{if(a){let b=o.__lmRange;i(b.lo(),b.hi()),b.preview?.(b.lo(),b.hi())}g()})}var N=.25,Ms=.35,Lt={main:1,acc:3},se=([o,t,e],s=1)=>`rgba(${o},${t},${e},${s})`,wi=o=>o.color_mode==="rgb"&&o.rgb_color?o.rgb_color:At(o.color_temp_kelvin||2700),Ot=o=>.18+.82*Math.pow(Math.max(1,o)/100,.6),Te=o=>o.type==="dynamic"&&!!o.palette?.length,lt=o=>Math.max(N,Number(o.interval??20)),$i=o=>Math.min(o.step_transition==null?lt(o)*.8:Number(o.step_transition),lt(o)),ki={slow:3,medium:1.5,fast:.8},Nt=o=>o.flicker?.on?{lo:Math.max(5,o.flicker.low??55),hi:Math.min(100,o.flicker.high??100),base:ki[o.flicker.speed||"medium"]??1.5}:void 0,Bt=o=>o.breathe?.on&&!o.flicker?.on?{to:Math.max(5,Math.min(95,o.breathe.to??45)),period:Math.max(2,Math.min(120,o.breathe.period_s??10))}:void 0,Es=o=>!!o&&Object.keys(o).length>0;function As(o){let t=Es(o.main_colour)?{...o,...o.main_colour}:o,e=Es(o.accent)?{...o,...o.accent}:t;return{main:t,acc:e}}var Re=class extends O{constructor(){super();this._timers=new Set;this._step={main:0,acc:0};this._low={main:!1,acc:!1};this._fade={main:0,acc:0};this._bfade={main:0,acc:0};this._rand={main:[],acc:[]};this._flick={main:[],acc:[]};this._key="";this._speed=10,this._tick=0}get _still(){return this._speed===0||!!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches}willUpdate(e){if(!this.scene||!(e.has("scene")||e.has("_speed")))return;let s=As(this.scene),i=JSON.stringify([this._speed,[s.main,s.acc].map(n=>[n.type,n.palette,n.effect,n.interval,n.step_transition,n.breathe,n.timing,n.flicker])]);if(i!==this._key){this._key=i,this._stop(),e.has("_speed")||(this._step={main:0,acc:0},this._low={main:!1,acc:!1}),this._fade={main:0,acc:0},this._bfade={main:0,acc:0};for(let n of["main","acc"])this._roll(n,s[n]),this._start(n,s[n])}}_roll(e,s){Te(s)&&s.effect==="random"&&(this._rand[e]=Array.from({length:Lt[e]},()=>s.palette[Math.floor(Math.random()*s.palette.length)]))}_start(e,s){if(this._still)return;let i=(c,l)=>{let d=()=>{l(),this._tick++,this._later(d,c*1e3/this._speed)};this._later(d,c*1e3/this._speed)};Te(s)&&i(lt(s),()=>{this._step[e]++,this._roll(e,s),this._fade[e]=$i(s)/this._speed});let n=Nt(s);if(this._flick[e]=[],n)for(let c=0;c<Lt[e];c++){this._flick[e][c]={lvl:1,fade:0};let l=()=>{let d=Math.max(N,n.base*(.5+Math.random()));this._flick[e][c]={lvl:(n.lo+Math.random()*(n.hi-n.lo))/100,fade:d*.6/this._speed},this._tick++,this._later(l,d*1e3/this._speed)};this._later(l,Math.random()*n.base*1e3/this._speed)}let a=Bt(s);a&&i(Math.max(N,a.period/2),()=>{this._low[e]=!this._low[e],this._bfade[e]=a.period/2/this._speed})}_later(e,s){let i=window.setTimeout(()=>{this._timers.delete(i),e()},s);this._timers.add(i)}_stop(){this._timers.forEach(clearTimeout),this._timers.clear()}connectedCallback(){super.connectedCallback(),this._key="",this.scene&&this.requestUpdate("scene")}disconnectedCallback(){super.disconnectedCallback(),this._stop()}_light(e,s,i){let n=Lt[e],a=wi(s);if(Te(s)){let v=s.palette,x=this._step[e];a=s.effect==="random"?this._rand[e][i]||v[0]:s.effect==="together"?v[x%v.length]:v[(i+x)%v.length]}let c=Bt(s),l=s.brightness??70,d=Nt(s)?this._flick[e][i]:void 0,h=d?Math.max(1,l*d.lvl):c&&this._low[e]?Math.max(1,Math.round(l*c.to/100)):l,u=s.timing==="turns"&&n>1,g=u&&Te(s)?i*lt(s)/n/Math.max(1,this._speed):0,b=u&&c?i*c.period/n/Math.max(1,this._speed):0,m=c||d?Math.max(1,l):h,f=`transition: background ${this._fade[e]}s linear ${g}s, box-shadow ${this._fade[e]}s linear ${g}s, opacity ${d?d.fade:this._bfade[e]}s ease-in-out ${d?0:b}s`;return{c:a,bri:m,op:c||d?Ot(h)/Ot(m):1,tr:f}}_jumpKey(e,s){(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),this._jump(s))}_jump(e){this.dispatchEvent(new CustomEvent("lm-jump",{detail:e,bubbles:!0,composed:!0}))}render(){if(!this.scene)return p;let e=this.scene,s=As(e),i=(h,u)=>`radial-gradient(closest-side, ${se(h,Ot(u))}, transparent)`,n=this._light("main",s.main,0),a=[0,1,2].map(h=>this._light("acc",s.acc,h)),c=[s.main,s.acc].some(h=>Te(h)||!!Bt(h)||!!Nt(h)),l=e.color_temp_kelvin||2700,d=we(e);return r`
      <div class="room" role="group" aria-label=${`${e.name||"Scene"} in a room at night`}>
        <div class="ceil" title="Main lights" role="button" tabindex="0" aria-label="Main lights: go to their settings"
          style="background:${i(n.c,n.bri)};opacity:${n.op};${n.tr}" @click=${()=>this._jump("main")} @keydown=${h=>this._jumpKey(h,"main")}></div>
        <div class="lamp l" title="Accent lights" role="button" tabindex="0" aria-label="Accent lights: go to their settings"
          style="background:${i(a[0].c,a[0].bri)};opacity:${a[0].op};${a[0].tr}" @click=${()=>this._jump("accent")} @keydown=${h=>this._jumpKey(h,"accent")}></div>
        <div class="lamp r" title="Accent lights" style="background:${i(a[1].c,a[1].bri)};opacity:${a[1].op};${a[1].tr}" @click=${()=>this._jump("accent")}></div>
        <div class="strip" title="Accent lights" style="background:${i(a[2].c,a[2].bri)};opacity:${a[2].op};${a[2].tr}" @click=${()=>this._jump("accent")}></div>
        <div class="bulb l" style="background:${se(a[0].c)};box-shadow:0 0 12px 4px ${se(a[0].c,.7)};opacity:${a[0].op};${a[0].tr}"></div>
        <div class="bulb r" style="background:${se(a[1].c)};box-shadow:0 0 12px 4px ${se(a[1].c,.7)};opacity:${a[1].op};${a[1].tr}"></div>
        <div class="floor"></div>
        <span class="tag c">Main lights · tap</span><span class="tag a">Accent lights · tap</span>
        <span class="tag w" title="What white-only lights get"><i style="background:${d==="off"?"#333":se(At(l))}"></i>White-only ${d==="off"?"off":d!==void 0?`${d}%`:`${l}K`}</span>
      </div>
      ${c?r`<div class="speed" role="radiogroup" aria-label="Picture speed">${[[1,"Real time"],[10,"10\xD7 faster"],[0,"Paused"]].map(([h,u])=>r`<button role="radio" aria-checked=${this._speed===h} class=${this._speed===h?"on":""} @click=${()=>this._speed=h}>${u}</button>`)}</div>`:p}`}};Re.properties={scene:{attribute:!1},_speed:{state:!0},_tick:{state:!0}},Re.styles=D`
    :host { display: block; }
    .room { position: relative; aspect-ratio: 16 / 9; width: 100%; border-radius: 18px; overflow: hidden; isolation: isolate;
      background: linear-gradient(#1b1d22, #121316 70%); }
    .ceil { position: absolute; left: 50%; top: -38%; width: 120%; height: 120%; transform: translateX(-50%); border-radius: 50%; cursor: pointer; }
    .floor { position: absolute; left: 0; right: 0; bottom: 0; height: 22%; background: linear-gradient(transparent, rgba(0, 0, 0, 0.45)); pointer-events: none; }
    .lamp { position: absolute; bottom: 14%; width: 46%; height: 70%; border-radius: 50%; filter: blur(2px); cursor: pointer; }
    .lamp.l { left: -12%; } .lamp.r { right: -12%; }
    .strip { position: absolute; left: 28%; right: 28%; bottom: 9%; height: 7%; border-radius: 20px; filter: blur(6px); cursor: pointer; }
    .ceil:focus-visible, .lamp:focus-visible { outline: 2px solid #fff; outline-offset: -4px; }
    .bulb { position: absolute; bottom: 14%; width: 10px; height: 10px; border-radius: 50%; pointer-events: none; }
    .bulb.l { left: 12%; } .bulb.r { right: 12%; }
    .tag { position: absolute; display: flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 999px; background: rgba(0, 0, 0, 0.5);
      color: #f1f1f1; font-size: 10.5px; font-weight: 600; line-height: 15px; pointer-events: none; white-space: nowrap; }
    .tag.c { left: 50%; top: 10px; transform: translateX(-50%); }
    .tag.a { left: 8px; bottom: 8px; }
    .tag.w { right: 8px; bottom: 8px; padding-left: 4px; }
    .tag i { width: 13px; height: 13px; border-radius: 50%; display: inline-block; }
    .speed { display: flex; gap: 3px; padding: 3px; margin: 8px auto 0; width: fit-content; border-radius: 11px; background: var(--a-offBg, rgba(127, 127, 127, 0.15)); }
    .speed button { border: 0; background: none; color: var(--a-sub, inherit); font: inherit; font-size: 11.5px; padding: 4px 9px; border-radius: 8px; cursor: pointer; white-space: nowrap; }
    .speed button.on { background: var(--a-selBg, #1f1f1f); color: var(--a-selText, #fff); font-weight: 600; }
    @media (prefers-reduced-motion: reduce) { .room * { transition: none !important; } }
  `;customElements.get("lm-scene-picture")||customElements.define("lm-scene-picture",Re);var Cs={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},Ps=o=>(...t)=>({_$litDirective$:o,values:t}),ct=class{constructor(t){}get _$AU(){return this._$AM._$AU}_$AT(t,e,s){this._$Ct=t,this._$AM=e,this._$Ci=s}_$AS(t,e){return this.update(t,e)}update(t,e){return this.render(...e)}};var{I:Si}=ls,Ls=o=>o;var Os=()=>document.createComment(""),ie=(o,t,e)=>{let s=o._$AA.parentNode,i=t===void 0?o._$AB:t._$AA;if(e===void 0){let n=s.insertBefore(Os(),i),a=s.insertBefore(Os(),i);e=new Si(n,a,o,o.options)}else{let n=e._$AB.nextSibling,a=e._$AM,c=a!==o;if(c){let l;e._$AQ?.(o),e._$AM=o,e._$AP!==void 0&&(l=o._$AU)!==a._$AU&&e._$AP(l)}if(n!==i||c){let l=e._$AA;for(;l!==n;){let d=Ls(l).nextSibling;Ls(s).insertBefore(l,i),l=d}}}return e},W=(o,t,e=o)=>(o._$AI(t,e),o),Ti={},Ns=(o,t=Ti)=>o._$AH=t,Bs=o=>o._$AH,dt=o=>{o._$AR(),o._$AA.remove()};var Ds=(o,t,e)=>{let s=new Map;for(let i=t;i<=e;i++)s.set(o[i],i);return s},ne=Ps(class extends ct{constructor(o){if(super(o),o.type!==Cs.CHILD)throw Error("repeat() can only be used in text expressions")}dt(o,t,e){let s;e===void 0?e=t:t!==void 0&&(s=t);let i=[],n=[],a=0;for(let c of o)i[a]=s?s(c,a):a,n[a]=e(c,a),a++;return{values:n,keys:i}}render(o,t,e){return this.dt(o,t,e).values}update(o,[t,e,s]){let i=Bs(o),{values:n,keys:a}=this.dt(t,e,s);if(!Array.isArray(i))return this.ut=a,n;let c=this.ut??=[],l=[],d,h,u=0,g=i.length-1,b=0,m=n.length-1;for(;u<=g&&b<=m;)if(i[u]===null)u++;else if(i[g]===null)g--;else if(c[u]===a[b])l[b]=W(i[u],n[b]),u++,b++;else if(c[g]===a[m])l[m]=W(i[g],n[m]),g--,m--;else if(c[u]===a[m])l[m]=W(i[u],n[m]),ie(o,l[m+1],i[u]),u++,m--;else if(c[g]===a[b])l[b]=W(i[g],n[b]),ie(o,i[u],i[g]),g--,b++;else if(d===void 0&&(d=Ds(a,b,m),h=Ds(c,u,g)),d.has(c[u]))if(d.has(c[g])){let f=h.get(a[b]),v=f!==void 0?i[f]:null;if(v===null){let x=ie(o,i[u]);W(x,n[b]),l[b]=x}else l[b]=W(v,n[b]),ie(o,i[u],v),i[f]=null;b++}else dt(i[g]),g--;else dt(i[u]),u++;for(;b<=m;){let f=ie(o,l[m+1]);W(f,n[b]),l[b++]=f}for(;u<=g;){let f=i[u++];f!==null&&dt(f)}return this.ut=a,Ns(o,l),I}});var zs="cubic-bezier(.2,.8,.2,1)",Hs=()=>window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,ae=o=>[...o.children].filter(t=>t instanceof HTMLElement&&!!t.dataset.key);function Ee(o,t,e){if(!Hs())for(let s of ae(o)){if(s===e)continue;let i=t.get(s.dataset.key);if(!i)continue;let n=s.getBoundingClientRect(),a=i.left-n.left,c=i.top-n.top;!a&&!c||(s.style.transition="none",s.style.transform=`translate(${a}px, ${c}px)`,s.offsetWidth,s.style.transition=`transform 180ms ${zs}`,s.style.transform="",s.addEventListener("transitionend",()=>{s.style.transition=""},{once:!0}))}}function Ri(o){let t=o.getBoundingClientRect(),e=getComputedStyle(o).transform;if(!e||e==="none")return t;let s=new DOMMatrixReadOnly(e);return{left:t.left-s.m41,right:t.right-s.m41,top:t.top-s.m42,bottom:t.bottom-s.m42}}var Ae=o=>new Map(ae(o).map(t=>[t.dataset.key,t.getBoundingClientRect()]));function oe(o,t,e){let i=(e||o.currentTarget).closest("[data-key]"),n=i?.parentElement;if(!i||!n)return;o.preventDefault();let a=ae(n).map(b=>[b,b.nextSibling]),c={x:o.clientX,y:o.clientY},l={x:o.clientX,y:o.clientY},d=0;i.classList.add("lifting"),i.style.zIndex="5";try{navigator.vibrate?.(8)}catch{}let h=()=>{i.style.transform=`translate(${l.x-c.x}px, ${l.y-c.y}px) scale(1.04)`},u=b=>{if(l={x:b.clientX,y:b.clientY},h(),performance.now()-d<200)return;let m=ae(n).find(_=>{if(_===i)return!1;let $=Ri(_);return b.clientX>=$.left&&b.clientX<=$.right&&b.clientY>=$.top&&b.clientY<=$.bottom});if(!m)return;let f=Ae(n),v={x:i.offsetLeft,y:i.offsetTop},x=ae(n);x.indexOf(m)>x.indexOf(i)?m.after(i):m.before(i),c={x:c.x+i.offsetLeft-v.x,y:c.y+i.offsetTop-v.y},h(),Ee(n,f,i),d=performance.now()},g=()=>{window.removeEventListener("pointermove",u),window.removeEventListener("pointerup",g),window.removeEventListener("pointercancel",g);let b=ae(n).map(f=>f.dataset.key),m=()=>{i.classList.remove("lifting"),i.style.transition=i.style.transform=i.style.zIndex="";for(let[f,v]of a)n.insertBefore(f,v);t.onDrop(b)};if(Hs()){m();return}i.style.transition=`transform 180ms ${zs}`,i.style.transform="translate(0, 0)",setTimeout(m,190)};window.addEventListener("pointermove",u),window.addEventListener("pointerup",g),window.addEventListener("pointercancel",g)}function re(o,t,e,s=1){let i={ArrowUp:-s,ArrowDown:s,ArrowLeft:s>1?-1:0,ArrowRight:s>1?1:0}[o.key];if(!i)return;let n=t.indexOf(e),a=n+i;if(n<0||a<0||a>=t.length)return;o.preventDefault();let c=[...t];return c.splice(n,1),c.splice(a,0,e),c}function Ei(o){let t=Math.max(1,o.n||1);return+Math.min(t*Math.max(1,o.interval??20),Math.max(5,t)).toFixed(2)}var js=[{name:"Sunset",colors:[[255,94,58],[255,154,68],[255,60,120],[190,70,200]]},{name:"Ocean",colors:[[0,120,255],[0,200,210],[40,80,220],[0,170,140]]},{name:"Aurora",colors:[[40,255,140],[0,200,255],[150,70,255],[255,80,200]]},{name:"Party",colors:[[255,0,80],[255,200,0],[0,220,255],[140,0,255],[0,255,100]]},{name:"Forest",colors:[[40,160,60],[120,200,40],[20,110,80],[200,180,60]]},{name:"Fire",colors:[[255,60,0],[255,120,0],[255,30,30],[255,170,40]]}],Ai={rotate:"Each light shows a different colour; they shift one light along each time.",random:"Each light picks its own colour each time.",together:"All lights show the same colour and change together."},Mi=[["rotate","Move along the lights"],["random","Random"],["together","All together"]],Us=[{name:"Slow drift",i:120,f:100},{name:"Gentle",i:60,f:50},{name:"Lively",i:15,f:8},{name:"Fast",i:4,f:2}],Fs=[{name:"Slow",s:20},{name:"Calm",s:10},{name:"Quick",s:4}],Me=[{id:"slow",name:"Slow",s:3},{id:"medium",name:"Medium",s:1.5},{id:"fast",name:"Fast",s:.8}],Ci={rotate:"Move along",random:"Random",together:"All together"},B=o=>!!o&&Object.keys(o).length>0,Dt=o=>o>=60&&o%60===0?`${o/60} min`:`${o} s`;function Pi(o){let t=s=>Math.max(N,s);if(o.flicker?.on)return t((Me.find(s=>s.id===o.flicker.speed)?.s??1.5)*.5);let e=1/0;return o.type==="dynamic"&&o.palette?.length&&(e=t(Number(o.interval??20))),o.breathe?.on&&(e=Math.min(e,t(Math.max(2,Math.min(120,o.breathe.period_s??10))/2))),e}function Is(o){let t=o.interval??20,e=o.step_transition??Math.round(t*.8*10)/10;return Us.find(s=>s.i===t&&s.f===e)}var Li=["mdi:lightbulb","mdi:weather-sunny","mdi:sofa","mdi:candle","mdi:weather-night","mdi:target","mdi:book-open-variant","mdi:silverware-fork-knife"],Oi=["Everyday","Unwind","Entertainment","Nature","Seasonal","Your scenes"],Ce=class extends E{constructor(...e){super(...e);this._woLevel=new Map;this._bars=new Map;this._fastCtx={rooms:[]};this._ranges=new Map;this._tilesSeen=new Set;this._customSpeed=new Set,this._customPace=new Set}editorOpened(){this._tryRoom=void 0,this._moreIcons=!1,this._load=void 0,this._loadWant=void 0,this._customSpeed=new Set,this._customPace=new Set}_watchTiles(){if(!(typeof IntersectionObserver>"u")){this._tileObs??=new IntersectionObserver(e=>e.forEach(s=>s.target.classList.toggle("onscreen",s.isIntersecting)));for(let e of this._tilesSeen)e.isConnected||(this._tileObs.unobserve(e),this._tilesSeen.delete(e));this.s.host.renderRoot.querySelectorAll(".tile").forEach(e=>{this._tilesSeen.has(e)||(this._tileObs.observe(e),this._tilesSeen.add(e))})}}updated(){this._watchTiles()}disconnected(){this._tileObs?.disconnect(),this._tileObs=void 0,this._tilesSeen.clear()}_renderScenes(){let e=this._sceneFilter||"all",s=n=>e==="all"?!0:e==="fav"?!!this._favWhere(n):this._roomFavIds(e).includes(n.id),i=Oi.map(n=>[n,this.s.scenes.filter(a=>(a.group||"Your scenes")===n&&s(a))]).filter(([,n])=>n.length);return r`
      <div class="muted small" style="padding:0 4px">Stars make a scene a favourite in all rooms, or in the rooms you pick. To choose favourites for one room, open that room's scenes on the <b>Rooms</b> page.</div>
      <div class="chips">${[["all","All"],["fav","Favourite scenes"],...this.s.enabledRooms.map(n=>[n.id,this.s._roomName(n.id)])].map(([n,a])=>r`<button class="achip plain ${e===n?"sel":"on-off"}" aria-pressed=${e===n?"true":"false"} @click=${()=>this._sceneFilter=n}>${a}</button>`)}</div>
      <div class="sect"><span class="grow">${this.s.scenes.length} scenes</span>
        <button class="add" @click=${()=>this.s._open("scenes",{name:"",icon:"mdi:lightbulb",brightness:70,color_mode:"color_temp",color_temp_kelvin:3e3,transition:1},!0)}>
          <ha-icon icon="mdi:plus"></ha-icon>New scene</button></div>
      ${i.map(([n,a])=>r`<div class="sect">${n==="Everyday"?"Everyday whites":n}</div>
          <div class="grid2">${a.map(c=>this._sceneTile(c))}</div>`)}
      ${i.length?p:r`<div class="muted small" style="padding:8px 4px">${e==="fav"?"No favourites yet.":`No favourites in ${this.s._roomName(e)} yet.`}</div>`}
      ${this._favSheet?this._renderFavSheet():p}`}_playable(e){return this.s.enabledRooms.filter(s=>!this.s._isColor(e)||this.s._rs(s.id)?.color_capable).map(s=>s.id)}_roomFavIds(e){let s=this.s._rs(e);return s?.favourites_suggested?[]:s?.favourites||[]}_favWhere(e){let s=this._playable(e).filter(i=>this._roomFavIds(i).includes(e.id));if(e.favourite){let i=this._playable(e).filter(n=>!s.includes(n));return i.length?i.length===1?`All but ${this.s._roomName(i[0])}`:s.length?`${s.length} rooms`:"":"All rooms"}return s.length===1?this.s._roomName(s[0]):s.length?`${s.length} rooms`:""}_roomFavLabel(e,s){if(e.ext)return`${e.ext.source==="hue"?"Hue":"HA"} \xB7 ${e.ext.available===!1?"Unavailable":"This room"}`;let i=this.s.room(s);if(e.favourite)return i?.favorites_hide?.includes(e.id)?"Hidden here":"All rooms";let n=this.s.rooms.filter(a=>a.favorites_add?.includes(e.id)).length;return n>1?`${n} rooms`:"This room"}async _favRoom(e,s,i){let n=(l,d)=>this.s._ws({type:"light_manager/favourite",scene_id:e.id,room_id:s,on:l},d);if(!await n(i,"Favourite not saved"))return;let a=this.s._roomName(s);e.ext&&(this.v.rooms._extList=void 0);let c=async()=>await n(!i,"Couldn't undo")!==void 0;i?this.s._showToast(e.ext?`${e.name} added to ${a}`:`${e.name} is a favourite in ${a}`,c):this.s._showToast(e.favourite?`${e.name} hidden in ${a}. Still a favourite in other rooms.`:`${e.name} removed from ${a}`,c)}_favScene(e,s,i){return this.s._ws({type:"light_manager/favourite",scene_id:e.id,all:s,...i?{rooms:i}:{}},"Favourite not saved")}_renderFavSheet(){let e=this.s.scene(this._favSheet);if(!e)return p;let s=()=>this._favSheet=void 0,i=this._playable(e),n=!!e.favourite,a=l=>this._roomFavIds(l).includes(e.id),c=l=>{let d=new Set(i.filter(a));d.has(l)?d.delete(l):d.add(l);let h=[...d];n?this._favScene(e,!0,h):h.length===i.length&&i.length?this._favScene(e,!0):this._favScene(e,!1,h)};return r`<lm-dialog heading="${e.name}: favourite in…" @closed=${s}>
      <div class="glist">
        <div class="rowi"><div class="txt"><div class="name">All rooms</div><div class="sub">${n?"Untick a room below to leave it out there":"Or tick just the rooms you want"}</div></div>
          <button class="sw" aria-pressed=${n?"true":"false"} aria-label="All rooms" @click=${()=>this._favScene(e,!n)}><span></span></button></div>
        ${this.s.enabledRooms.map(l=>{let d=i.includes(l.id);return r`<label class="rowi ${d?"":"off"}">
          <input type="checkbox" .checked=${d&&a(l.id)} ?disabled=${!d} @change=${()=>c(l.id)} />
          <div class="txt"><div class="name">${this.s._roomName(l.id)}</div>${d?p:r`<div class="sub">White lights only</div>`}</div></label>`})}
      </div>
      <div slot="footer" class="row grow"><span class="grow"></span><button class="btn primary" @click=${s}>Done</button></div>
    </lm-dialog>`}_tileMeta(e){if(e.ext)return e.ext.available===!1?"Unavailable":e.ext.look?.colours?.length?[e.ext.smart?"Smart":e.ext.dynamic?"Dynamic":"Scene",e.ext.zone?"Zone":""].filter(Boolean).join(" \xB7 "):"Colours show after it's used once";let s=e.kind==="colour"&&e.accent?{...e,...e.accent}:e;return s.type==="dynamic"?`${Ci[s.effect||"rotate"]||P(s.effect||"rotate")} every ${s.interval??20}s`:s.color_mode==="color_temp"?`${s.color_temp_kelvin}K \xB7 ${s.brightness}%`:s.color_mode==="rgb"?`${z(s.rgb_color).toUpperCase()} \xB7 ${s.brightness}%`:`${s.brightness}%`}_sceneUsedIn(e){return this.s.enabledRooms.filter(s=>this.s._schedFor(s.id)?.periods.some(i=>i.scene_id===e.id)||this.s._rs(s.id)?.favourites?.includes(e.id)).map(s=>s.id)}_tileBri(e){let s=e.kind==="colour"&&e.accent?{...e,...e.accent}:e;return Math.max(2,Math.min(100,s.brightness??70))}_tileShell(e,s,i,n,a="",c=!0){let l=e.ext&&!e.ext.look?.colours?.length?void 0:_s(e,c),d=(g,b)=>r`<span class="tlayer ${b} ${g.dyn?"dyn":""}" style="background:${g.bg};--dur:${Ei(g)}s"></span>`,h=l?`--scrL:${l.text.scrL};--scrD:${l.text.scrD}`:"",u=l?`Main ${l.top.brightness}% \xB7 Accent ${l.bottom.brightness}%`:`Brightness ${this._tileBri(e)}%`;return r`<div class="tile ${l&&!l.text.dark?"txw":"txd"} ${a}" role="button" tabindex="0" style="--sc:${T(e)};${h}"
        @click=${n} @keydown=${g=>g.key==="Enter"&&g.target===g.currentTarget&&n()}>
      ${l?r`${d(l.bottom,"bot")}${d(l.top,"topl")}`:p}
      <div class="top"><span class="badge lit"><ha-icon icon=${e.icon||"mdi:lightbulb"}></ha-icon></span>${s}</div>
      <div class="name">${e.name}</div>
      <div class="meta">${this._tileMeta(e)}</div>
      ${this._flagTag(e)}
      ${i}
      ${l?r`<span class="bbars" role="img" aria-label=${u} title=${u}><i style="--b:${l.top.brightness}%"></i><i style="--b:${l.bottom.brightness}%"></i></span>`:e.ext&&!e.ext.brightness?p:r`<span class="bbar" role="img" aria-label=${u} title=${u} style="--b:${this._tileBri(e)}%"></span>`}
    </div>`}_flagOf(e){return e?this.s._config?.status.scene_flags?.find(s=>s.scene_id===e):void 0}_flagTag(e){let s=e.ext?void 0:this._flagOf(e.id);if(!s)return p;let i=nt(s);return r`<span class="flagtag" data-flag role="img" aria-label=${i} title=${i}><ha-icon icon="mdi:speedometer-slow"></ha-icon>${$s}</span>`}_sceneTile(e){let s=this._favWhere(e),i=r`<button class="starpill ${s?"on":""}" aria-label=${s?`Favourite: ${s}`:"Make a favourite"}
        @click=${n=>{n.stopPropagation(),this._favSheet=e.id}}>
      <ha-icon icon=${s?"mdi:star":"mdi:star-outline"}></ha-icon>${s?r`<span>${s}</span>`:p}</button>`;return this._tileShell(e,i,p,()=>this.s._open("scenes",e))}_bindSceneSliders(){this.s.host.renderRoot.querySelectorAll("[data-bar]").forEach(e=>{let s=this._bars.get(e.dataset.bar);if(!s)return;let i=e.querySelector("[data-pct]");rt(e,{label:s.label,value:s.value,real:s.real,preview:n=>{i&&(i.textContent=s.text(n))},reset:()=>{i&&(i.textContent=s.text(s.value()))},commit:s.commit})}),this.s.host.renderRoot.querySelectorAll("[data-range]").forEach(e=>{let s=this._ranges.get(e.dataset.range);if(!s)return;let i=e.querySelector("[data-pct]");Rs(e,{label:s.label,lo:()=>s.lo,hi:()=>s.hi,min:s.min,commit:s.commit,preview:(n,a)=>{i&&(i.textContent=s.text(n,a))}})})}_sceneRooms(e){return this.s.enabledRooms.filter(s=>!this.s._isColor(e)||this.s._rs(s.id)?.color_capable)}_renderApply(){let{scene:e,rooms:s}=this._applyFor,i=this._sceneRooms(e),n=a=>this._applyFor={scene:e,rooms:s.includes(a)?s.filter(c=>c!==a):[...s,a]};return r`<lm-dialog heading="Apply ${e.name}" @closed=${()=>this._applyFor=void 0}>
      <div class="muted small">Pick the rooms. Rooms that are off will be turned on. You can undo this afterwards.</div>
      <div class="lightlist">${i.map(a=>r`<label class="row lightrow">
        <input type="checkbox" .checked=${s.includes(a.id)} @change=${()=>n(a.id)} />
        <span class="grow">${this.s._roomName(a.id)}</span><small class="muted">${this.s._rs(a.id)?.on?"on":"off"}</small></label>`)}</div>
      <button class="btn small" @click=${()=>this._applyFor={scene:e,rooms:s.length===i.length?[]:i.map(a=>a.id)}}>
        ${s.length===i.length?"Select none":"Select all"}</button>
      <div slot="footer" class="row grow">
        <span class="grow"></span>
        <button class="btn" @click=${()=>this._applyFor=void 0}>Cancel</button>
        <button class="btn primary" ?disabled=${!s.length} @click=${async()=>{this._applyFor=void 0;let a=await this.s._ws({type:"light_manager/snapshot",rooms:s},`${e.name} not applied`);a&&await this.s._run(s,{type:"scene",scene_id:e.id})&&this.s._showToast(`${e.name} applied to ${s.length} room${s.length>1?"s":""}`,async()=>{let c=await this.s._ws({type:"light_manager/undo",revision:a.revision},"Couldn't undo");return c&&!c.undone&&this.s._showToast("This change can no longer be undone"),!!c?.undone})}}>Apply to ${s.length||""} room${s.length===1?"":"s"}</button>
      </div>
    </lm-dialog>`}_defaultTryRoom(e){let s=this._sceneRooms(e).map(i=>i.id);for(let i of[this._tryRoom,this.s.lastPreview()])if(i&&s.includes(i))return i;return s.find(i=>!this.v.rooms._roomOn(i))||s[0]}_sceneEditor(e){this._bars.clear(),this._ranges.clear();let s=this._sceneRooms(e),i=e.id?this._sceneUsedIn(e):[],n=this.s.schedules.filter(_=>_.periods.some($=>$.scene_id===e.id)),a=this._defaultTryRoom(e),c=this.s._previewRoom||(this._tryRoom&&s.some(_=>_.id===this._tryRoom)?this._tryRoom:void 0);this._fastCtx={picked:c,rooms:c?[c]:i};let l=e.icon||"mdi:lightbulb",d=e.transition??1,h=e.type!=="dynamic"&&e.color_mode==="brightness",u=_=>({brightness:e.brightness,color_temp_kelvin:e.color_temp_kelvin,..._||{}}),g=_=>$=>this.s._patch({[_]:{...this.s._edit.item[_]||{},...$}}),b=(_,$,R,w)=>r`
      <button class="rowi ${this.s._scenePart===_?"open":""}" aria-expanded=${this.s._scenePart===_?"true":"false"}
        @click=${()=>this.s._scenePart=this.s._scenePart===_?void 0:_}>
        <div class="txt"><div class="name">${$}</div></div><span class="val">${R}</span><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>
      ${this.s._scenePart===_?r`<div class="rowbody">${w()}</div>`:p}`,m=_=>{let $=_.detail==="main"?B(e.main_colour)?"main_colour":"main":"accent",R=this.s.host.renderRoot.querySelector(`#sec-${$}`);R&&(R.scrollIntoView({block:"start",behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}),R.classList.add("flash"),window.setTimeout(()=>R.classList.remove("flash"),900))},f=()=>{this.s._previewRoom=void 0,this.s._ws({type:"light_manager/preview_end",restore:!0})},v=this.s._previewRoom?this.s._rs(this.s._previewRoom):void 0,x=it(e);return r`
      <lm-scene-picture class="scenepic" .scene=${e} @lm-jump=${m}></lm-scene-picture>
      <input class="fieldbig" type="text" placeholder="Scene name" aria-label="Name" .value=${e.name} @input=${_=>this.s._patch({name:_.target.value})} />
      ${this.s._edit?.isNew?p:r`<div class="muted small hintline">Automations that pick this scene by name need updating if you rename it.</div>`}
      ${(()=>{let _=this._flagOf(e.id);return _?r`<div class="flagnote" role="note" data-flagnote><ha-icon icon="mdi:speedometer-slow"></ha-icon>
        <div>${nt(_)} Light Manager slowed its changes on that network for a while. Light Manager only counts its own commands, so other things may have kept it busy too. This note goes once the scene has run smoothly for a while.</div></div>`:p})()}
      ${s.length?r`<div class="row tryrow">
        <button class="btn ${this.s._previewRoom?"primary":""}" @click=${()=>{if(this.s._previewRoom){f();return}a&&(this.s._startPreview(a),this.s._sendPreview())}}><ha-icon icon=${this.s._previewRoom?"mdi:eye-off-outline":"mdi:eye-outline"}></ha-icon>${this.s._previewRoom?"Stop preview":"Preview in"}</button>
        <select class="grow" aria-label="Room to preview in" ?disabled=${!!this.s._previewRoom} @change=${_=>this._tryRoom=_.target.value}>
          ${s.map(_=>r`<option value=${_.id} ?selected=${a===_.id}>${this.s._roomName(_.id)}</option>`)}
        </select>
        ${e.id?r`<button class="btn" title="Apply to rooms now" @click=${()=>this._applyFor={scene:e,rooms:[]}}>Apply to…</button>`:p}</div>`:p}
      ${this._partCard("main",e,e,_=>this.s._patch(_))}
      ${h?p:this._partCard("main_colour",e,u(e.main_colour),g("main_colour"))}
      ${this._partCard("accent",e,u(e.accent),g("accent"))}
      <div class="sect">Icon</div>
      <div class="chips">
        ${[...new Set([l,...Li])].slice(0,6).map(_=>r`<button class="icchip ${_===l?"sel":""}" title=${_} aria-label=${_} @click=${()=>this.s._patch({icon:_})}><ha-icon icon=${_}></ha-icon></button>`)}
        <button class="achip plain on-off morechip" @click=${()=>this._moreIcons=!this._moreIcons}>More…</button>
      </div>
      ${this._moreIcons?this.s._iconField(e.icon,"mdi:lightbulb",_=>this.s._patch({icon:_})):p}
      <div class="glist">
        ${e.id&&this.s.scene(e.id)?r`<button class="rowi" @click=${()=>this._favSheet=e.id}><div class="txt"><div class="name">Favourite</div><div class="sub">Shown on dashboard cards</div></div>
            <span class="val">${this._favWhere(this.s.scene(e.id))||"No"}</span><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>`:r`<div class="rowi"><div class="txt"><div class="name">Favourite</div><div class="sub">Save the scene first, then choose where it's a favourite</div></div></div>`}
        <div class="rowi"><div class="txt"><div class="name">Used in</div>
          <div class="sub wraps usedin">${n.length||i.length?r`${n.map(_=>r`<button class="link" @click=${()=>this._goFromScene(()=>this.s._open("schedules",_))}>${_.name} plan</button>`)}${i.map(_=>r`<button class="link" @click=${()=>this._goFromScene(()=>{this.s._tab="rooms",this.s._roomId=_})}>${this.s._roomName(_)}</button>`)}`:"Not used yet"}</div></div></div>
      </div>
      ${this._favSheet?this._renderFavSheet():p}
      <div class="sect">More options</div>
      <div class="glist">
        ${b("daylight","Daylight adjustment",e.daylight?`${e.daylight>0?"+":""}${e.daylight} points`:"Off",()=>r`
          <div class="muted small">Change this scene’s brightness in daylight. The extra points fade out at dusk, before each light’s trim.</div>
          ${this.s._slider("Daylight adjustment",e.daylight??0,-50,50,_=>this.s._patch({daylight:_||void 0})," points")}`)}
        ${b("trans","Fade in",`${d} s`,()=>r`<div class="muted small">How quickly the lights change when this scene is picked.</div>
          ${this.s._slider("Fade in",d,0,30,_=>this.s._patch({transition:_}),"s")}`)}
        <div class="rowi wrapi"><div class="txt"><div class="name">Brightness only</div><div class="sub">Keeps each light's own colour; only sets brightness</div></div>
          <button class="sw" aria-pressed=${h?"true":"false"} aria-label="Brightness only"
            @click=${()=>this.s._patch(h?{color_mode:"color_temp",color_temp_kelvin:e.color_temp_kelvin||3e3}:{type:"static",color_mode:"brightness",main_colour:void 0})}><span></span></button></div>
        ${b("pic","Picture",e.photo?"Photo":"From scene colours",()=>e.id?r`<div class="row picture">
            <img src=${this.s._config?.pictures?.[e.id]||`/api/light_manager/scene_image/${encodeURIComponent(e.id)}?v=${e.photo||""}${e.brightness}`} alt="" />
            <div class="grow muted small">Shown on dashboard cards. Made from the scene's colours unless you add a photo.</div></div>
          <div class="row"><label class="btn"><ha-icon icon="mdi:image-plus"></ha-icon>${e.photo?"Replace photo":"Add photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden @change=${_=>this._uploadPhoto(e.id,_)} /></label>
            ${e.photo?r`<button class="btn" @click=${()=>this._removePhoto(e.id)}>Remove</button>`:p}</div>`:r`<div class="muted small">Save the scene first, then you can add a photo.</div>`)}
      </div>
      ${this.s._previewRoom?r`<div class="trybar" role="status"><span>Previewing in ${this.s._roomName(this.s._previewRoom)}. The lights follow your changes.${v&&!v.color_capable&&x?r`<br /><small>This room has no colour lights, so only the white shows.</small>`:p}</span>
        <button class="btn" @click=${f}>Stop</button></div>`:p}
`}async _goFromScene(e){this.s._dirty&&!await this.s._ask({title:"Discard changes?",text:"Your changes to this scene haven't been saved.",ok:"Discard",cancel:"Keep editing",danger:!0})||(this.s._closeEditor(),e())}_partCard(e,s,i,n){let a=e==="main"||B(e==="main_colour"?s.main_colour:s.accent),c=i.type==="dynamic",l=e==="main"&&!c&&i.color_mode==="brightness",d={main:"Main lights",main_colour:"Colour main lights",accent:"Accent lights"}[e],h=`${s.name||"Scene"} \xB7 ${d.toLowerCase()}`,u=a?c&&i.palette?.length?`linear-gradient(135deg, ${i.palette.map(x=>`rgb(${x})`).join(", ")})`:i.color_mode==="rgb"?`rgb(${i.rgb_color||[255,180,105]})`:be(i.color_temp_kelvin||2700):"var(--a-offBg)",g=e==="main"?p:r`<button class="sw" aria-pressed=${a?"true":"false"}
      aria-label=${e==="accent"?"Own settings for accent lights":"Colour on main lights that can show colour"}
      @click=${()=>this.s._patch(e==="accent"?{accent:a?void 0:this._seedAccent(s)}:{main_colour:a?void 0:{type:"static",brightness:s.brightness,color_mode:"rgb",rgb_color:[255,170,110],color_temp_kelvin:s.color_temp_kelvin}})}><span></span></button>`,b=e==="main"?"Ceiling lights and downlights. White-only lights always use this.":e==="main_colour"?a?"Main lights that can show colour (like a Hue ceiling light) use these instead of the white.":"":a?"Lamps, strips and colour bulbs.":"Lamps, strips and colour bulbs look the same as the main lights (with their colour, if Colour main lights is on). Switch on to give them their own look.",m=e==="main_colour",f=x=>n(x?{type:"dynamic",palette:i.palette?.length?i.palette:js[0].colors,effect:i.effect&&i.effect!=="breathe"?i.effect:"rotate",interval:i.type==="dynamic"?i.interval??60:60,step_transition:i.type==="dynamic"?i.step_transition:50,color_temp_kelvin:i.color_temp_kelvin||s.color_temp_kelvin||2700}:{type:"static",color_mode:m||i.color_mode==="rgb"?"rgb":i.color_mode==="brightness"?"brightness":"color_temp",rgb_color:i.rgb_color||i.palette?.[0]||[255,170,110],color_temp_kelvin:i.color_temp_kelvin||2700}),v=c&&i.palette?.length?`rgb(${i.palette[0]})`:T(i);return r`<section class="psec" id="sec-${e}">
      <div class="sh"><span class="dot" style="background:${u}"></span>
        <div class="t"><b>${d}</b><small>${this._partSummary(e,s,i,a)}</small></div>${g}</div>
      ${b?r`<div class="muted small">${b}</div>`:p}
      ${a?r`
        ${l?r`<div class="muted small">Brightness only: keeps each light's own colour.</div>`:r`
          <div class="seg">${[[!1,"One colour"],[!0,"Changing colours"]].map(([x,_])=>r`<button class=${c===x?"on":""} @click=${()=>c!==x&&f(x)}>${_}</button>`)}</div>
          ${!c&&!m?r`<div class="seg">${[["color_temp","White"],["rgb","Colour"]].map(([x,_])=>r`<button class=${i.color_mode===x?"on":""} @click=${()=>n({color_mode:x,...x==="rgb"&&!i.rgb_color?{rgb_color:[255,140,60]}:{},...x==="color_temp"&&!i.color_temp_kelvin?{color_temp_kelvin:3e3}:{}})}>${_}</button>`)}</div>`:p}`}
        ${this._bar(`${e}.bri`,"Brightness",v,i.brightness??70,x=>`${x}%`,x=>n({brightness:x}))}
        ${e==="main"&&B(s.main_colour)&&!l?r`<div class="muted small" data-wo-hint>Only white-only bulbs use this; colour main lights follow the colour part.</div>`:p}
        ${!c&&i.color_mode==="color_temp"&&!l?this._warmth(`${e}.k`,"Warmth",i.color_temp_kelvin||3e3,x=>n({color_temp_kelvin:x})):p}
        ${!c&&i.color_mode==="rgb"?r`<div class="swgrid"><button class="bigsw one" style="background:rgb(${i.rgb_color||[255,180,105]})"
            aria-label="Colour ${z(i.rgb_color).toUpperCase()}. Tap to change" @click=${()=>this.v.colour._openColour(i,n,h)}></button></div>
          <div class="muted small">Tap the colour to change it.</div>`:p}
        ${c?r`${this._swatches(i,n,h)}${this._pattern(i,n)}${this._speedChips(`${e}`,i,n)}
        `:p}
        ${!m&&(c||i.color_mode==="rgb"&&i.color_temp_kelvin)?this._warmth(`${e}.k`,"White-only lights",i.color_temp_kelvin||2700,x=>n({color_temp_kelvin:x})):p}
        ${e==="main"&&!l&&it(s)?this._whiteOnlyRow(s):p}
        ${l?p:r`${this._breathe(e,i,n)}${this._flicker(e,i,n)}`}
        ${c||i.breathe?.on?r`<div class="lbl">Across the lights</div>
          <div class="seg">${[["sync","In sync"],["turns","Take turns"]].map(([x,_])=>r`<button class=${(i.timing||"sync")===x?"on":""} @click=${()=>n({timing:x})}>${_}</button>`)}</div>
          <div class="muted small">${(i.timing||"sync")==="sync"?"Every light changes and breathes at the same moment.":"The lights change and breathe one after another, so it ripples across the room."}</div>`:p}`:p}
    </section>`}_whiteOnlyRow(e){let s=e.white_only?.mode||"same",i=e.id||"new";e.white_only?.brightness&&this._woLevel.set(i,e.white_only.brightness);let n=l=>{let d={...e.white_only||{},...l};this.s._patch({white_only:d.mode==="same"?void 0:d})},a=l=>{s!==l&&n(l==="dim"?{mode:"dim",brightness:e.white_only?.brightness||this._woLevel.get(i)||Math.max(1,Math.round(e.brightness/2))}:{mode:l})},c=B(e.main_colour)&&s!=="dim"?[["same","Same"],["off","Off"]]:[["same","Same"],["dim","Dim"],["off","Off"]];return r`<div class="lbl">White-only bulbs</div>
      <div class="seg ${c.length===3?"three":""}" data-wo>${c.map(([l,d])=>r`<button class=${s===l?"on":""}
        aria-pressed=${s===l?"true":"false"} @click=${()=>a(l)}>${d}</button>`)}</div>
      ${s==="dim"?this._bar("main.wo","White-only bulbs","#ffd9a8",e.white_only?.brightness??e.brightness,l=>`${l}%`,l=>n({brightness:l})):p}
      <div class="muted small">Bulbs that can't show colour, like plain white downlights. ${s==="off"?"They switch off while this scene is on.":s==="dim"?"They get their own level, so the colour lights lead.":B(e.main_colour)?"They use the main lights' white and brightness above.":"They use the main lights' white."}</div>`}_partSummary(e,s,i,n){if(!n)return e==="accent"?"Off: accent lights follow the main lights":"Off: colour main lights show the white";let a=e==="main"?we(s):void 0,c=(i.flicker?.on?" \xB7 flickers":i.breathe?.on?" \xB7 breathes":"")+(a==="off"?" \xB7 white-only off":a!==void 0?` \xB7 white-only ${a}%`:"");return i.type==="dynamic"?`Changing colours \xB7 ${i.palette?.length||0} colours \xB7 ${Is(i)?.name||"Custom"}${c}`:i.color_mode==="brightness"?`Brightness only \xB7 ${i.brightness}%`:i.color_mode==="rgb"?`One colour \xB7 ${i.brightness}%${c}`:`White ${i.color_temp_kelvin||3e3}K \xB7 ${i.brightness}%${c}`}_seedAccent(e){let s=B(e.main_colour)?{...e,...e.main_colour}:e;return{type:s.type||"static",brightness:s.brightness,color_mode:s.color_mode==="brightness"?"rgb":s.color_mode,color_temp_kelvin:s.color_temp_kelvin,rgb_color:s.rgb_color||[255,170,110],palette:s.palette,effect:s.effect,interval:s.interval,step_transition:s.step_transition}}_bar(e,s,i,n,a,c,l=u=>u,d=u=>u,h=""){return this._bars.set(e,{label:s,value:()=>l(n),text:u=>a(d(u)),commit:u=>c(d(u)),real:d}),r`<div class="slider lightbar drag ${h}" data-bar=${e} style="--sc:${i}"><span class="lvl"></span><b>${s}&nbsp;<span data-pct .textContent=${a(n)}></span></b></div>`}_warmth(e,s,i,n){let a=c=>Math.round((2e3+c/100*4500)/50)*50;return this._bars.set(e,{label:s,value:()=>Math.round((i-2e3)/45),text:c=>`${a(c)}K`,commit:c=>n(a(c)),real:a}),r`<div class="slider warmth drag" data-bar=${e}><span class="knob"></span><b>${s}&nbsp;<span data-pct .textContent=${`${i}K`}></span></b></div>`}_swatches(e,s,i){let n=e.palette||[],a=g=>{if(n.length<=2){this.s._showToast("A changing scene needs at least 2 colours");return}let b=n;s({palette:n.filter((m,f)=>f!==g)}),this.s._showToast(`Colour ${g+1} removed`,()=>s({palette:b}))},c=g=>s({palette:g.map(b=>n[Number(b.slice(1))])}),l=(g,b)=>{if(g.button)return;let m=g.currentTarget,f=g.clientX,v=g.clientY,x=!1,_=window.setTimeout(()=>{x=!0,w();try{navigator.vibrate?.(12)}catch{}a(b)},550),$=C=>{if(Math.abs(C.clientY-v)>10&&Math.abs(C.clientY-v)>Math.abs(C.clientX-f)){x=!0,w();return}(Math.abs(C.clientX-f)>8||Math.abs(C.clientY-v)>8)&&(x=!0,w(),oe(C,{onDrop:c},m))},R=()=>{w(),x||this.v.colour._openPalette(e,s,i,b)},w=()=>{clearTimeout(_),m.removeEventListener("pointermove",$),m.removeEventListener("pointerup",R),m.removeEventListener("pointercancel",w)};m.addEventListener("pointermove",$),m.addEventListener("pointerup",R),m.addEventListener("pointercancel",w)},d=(g,b)=>{if(g.key==="Enter"||g.key===" "){g.preventDefault(),this.v.colour._openPalette(e,s,i,b);return}if(g.key==="Delete"||g.key==="Backspace"){g.preventDefault(),a(b);return}let m=n.map((v,x)=>`c${x}`),f=re(g,m,`c${b}`,1);f&&c(f)},h=()=>{let g=n[n.length-1]||[255,140,60],b=[...n,[g[1],g[2],g[0]]];s({palette:b}),this.v.colour._openPalette({...e,palette:b},s,i,b.length-1)},u=(g,b)=>JSON.stringify(g)===JSON.stringify(b);return r`
      <div class="lbl">Colours</div>
      <div class="muted small">Colour lights cycle through these, in this order.</div>
      <div class="swgrid">${ne(n.map((g,b)=>({c:g,i:b})),g=>`c${g.i}`,({c:g,i:b})=>r`<button class="bigsw" data-key="c${b}" style="background:rgb(${g})"
          aria-label="Colour ${b+1}, ${z(g).toUpperCase()}. Tap to change" @pointerdown=${m=>l(m,b)} @keydown=${m=>d(m,b)}
          @contextmenu=${m=>m.preventDefault()}><em>${b+1}</em></button>`)}
        <button class="bigsw addsw" aria-label="Add a colour" @click=${h}><ha-icon icon="mdi:plus"></ha-icon></button></div>
      <div class="muted small">Tap a colour to change it, hold to remove it.</div>
      <div class="lbl">Presets · tap to use</div>
      <div class="presets">${js.map(g=>r`<button class="preset ${u(g.colors,n)?"on":""}" aria-pressed=${u(g.colors,n)?"true":"false"}
          @click=${()=>{if(u(g.colors,n))return;let b=n;s({palette:g.colors}),this.s._showToast(`${g.name} colours used`,()=>s({palette:b}))}}>
          <span class="pbar" style="background:linear-gradient(90deg, ${g.colors.map(b=>`rgb(${b})`).join(", ")})"></span><span>${g.name}</span></button>`)}</div>`}_pattern(e,s){let i=e.effect==="random"||e.effect==="together"?e.effect:"rotate";return r`<div class="lbl">Pattern</div>
      <div class="pchips">${Mi.map(([n,a])=>r`<button class=${i===n?"on":""} @click=${()=>s({effect:n})}>${a}</button>`)}</div>
      <div class="muted small">${Ai[i]}</div>`}_speedChips(e,s,i){let n=Is(s),a=!n||this._customSpeed.has(e),c=s.interval??20,l=s.step_transition??Math.round(c*.8*10)/10;return r`<div class="lbl">How fast it changes</div>
      <div class="pchips">${Us.map(d=>r`<button class=${!a&&n===d?"on":""}
          @click=${()=>{this._customSpeed=new Set([...this._customSpeed].filter(h=>h!==e)),i({interval:d.i,step_transition:d.f})}}>${d.name}</button>`)}
        <button class=${a?"on":""} @click=${()=>this._customSpeed=new Set([...this._customSpeed,e])}>Custom</button></div>
      ${a?r`<div class="pairrow">
          <label class="field">Change every<div class="row"><input type="number" min=${N} step="0.05" .value=${String(c)} aria-label="Change every (seconds)"
            @change=${d=>{let h=Math.max(N,Number(d.target.value)||N);d.target.value=String(h),i({interval:h,step_transition:Math.min(l,h)})}} /><span class="muted small">s</span></div>
            <small class="muted">At least ${N} s</small></label>
          <label class="field">Fade<div class="row"><input type="number" min="0" step="0.5" .value=${String(l)} aria-label="Fade (seconds)"
            @change=${d=>{let h=Math.min(c,Math.max(0,Number(d.target.value)||0));d.target.value=String(h),i({step_transition:h})}} /><span class="muted small">s</span></div>
            <small class="muted">Up to the change time</small></label></div>`:r`<div class="muted small">A new colour every ${Dt(c)}, fading over ${Dt(l)}.</div>`}
      ${c<=3?this._fastNote(e,s):p}`}_breathe(e,s,i){let n={on:!1,to:45,period_s:10,...s.breathe||{}},a=d=>i({breathe:{...n,...d},...d.on&&s.flicker?.on?{flicker:{...s.flicker,on:!1}}:{}}),c=Fs.find(d=>d.s===n.period_s),l=!c||this._customPace.has(e);return r`<div class="sh"><div class="t"><b class="small">Breathe</b><small>${n.on?`Dims to ${n.to}% and back, every ${Dt(n.period_s)}`:"A slow swell in brightness, on top of the colours"}</small></div>
        <button class="sw" aria-pressed=${n.on?"true":"false"} aria-label="Breathe" @click=${()=>a({on:!n.on})}><span></span></button></div>
      ${n.on?r`<div class="lbl">How deep</div>
        ${this._bar(`${e}.depth`,"Dims to","#ffb469",n.to,d=>`${d}%`,d=>a({to:d}),d=>d,d=>Math.max(5,Math.min(95,Math.round(d/5)*5)))}
        <div class="muted small">Drag left for a deeper breath, right for a gentler one.</div>
        <div class="lbl">How fast</div>
        <div class="pchips">${Fs.map(d=>r`<button class=${!l&&c===d?"on":""}
            @click=${()=>{this._customPace=new Set([...this._customPace].filter(h=>h!==e)),a({period_s:d.s})}}>${d.name} · ${d.s} s</button>`)}
          <button class=${l?"on":""} @click=${()=>this._customPace=new Set([...this._customPace,e])}>Custom</button></div>
        ${l?r`<label class="field">One breath, down and up<div class="row"><input type="number" min="2" max="120" step="1" .value=${String(n.period_s)} aria-label="Seconds per breath"
            @change=${d=>{let h=Math.max(2,Math.min(120,Math.round(Number(d.target.value)||10)));d.target.value=String(h),a({period_s:h})}} /><span class="muted small">s</span></div></label>`:p}
        <div class="muted small">Works with one colour too, for a candle-like glow.</div>
        ${n.period_s<=6?this._fastNote(e,s):p}`:p}`}_flicker(e,s,i){let n={on:!1,low:55,high:100,speed:"medium",...s.flicker||{}},a=d=>i({flicker:{...n,...d},...d.on&&s.breathe?.on?{breathe:{...s.breathe,on:!1}}:{}}),c=Me.find(d=>d.id===n.speed)||Me[1],l=(d,h)=>`${d}\u2013${h}%`;return this._ranges.set(`${e}.flicker`,{label:"Flicker range",lo:n.low,hi:n.high,min:5,text:l,commit:(d,h)=>a({low:Math.max(5,d),high:Math.max(5,h)})}),r`<div class="sh"><div class="t"><b class="small">Flicker</b><small>${n.on?`Flickers between ${n.low} and ${n.high}%, ${c.name.toLowerCase()}`:"Candle and fire: each light flickers on its own"}</small></div>
        <button class="sw" aria-pressed=${n.on?"true":"false"} aria-label="Flicker" @click=${()=>a({on:!n.on})}><span></span></button></div>
      ${n.on?r`<div class="lbl">Brightness range</div>
        <div class="slider lightbar range drag" data-range="${e}.flicker" style="--sc:#ffb469"><span class="rfill"></span>
          <span class="rknob" data-end="lo" aria-label="Lowest"></span><span class="rknob" data-end="hi" aria-label="Highest"></span>
          <b>Between&nbsp;<span data-pct .textContent=${l(n.low,n.high)}></span></b></div>
        <div class="muted small">Each light picks a level in this range. Drag either end.</div>
        <div class="lbl">How fast</div>
        <div class="pchips">${Me.map(d=>r`<button class=${n.speed===d.id?"on":""} @click=${()=>a({speed:d.id})}>${d.name}</button>`)}</div>
        <div class="muted small">Each light changes about every ${c.s} s, never in step. Lights with their own candle or fire effect use it instead.</div>
        ${this._fastNote(e,s)}`:p}`}_cmdRate(e,s){let i=this.s.room(e),n=(this.s._rs(e)?.lights||[]).filter(d=>d.startsWith("light.")),a=d=>this.s._isColorLight(d),c=d=>{let h=i?.roles?.[d]||(a(d)?"accent":"main");return B(s.main_colour)&&a(d)&&(h==="main"||!B(s.accent))?"main_colour":h==="accent"&&B(s.accent)?"accent":"main"},l=0;for(let d of["main","main_colour","accent"]){let h=d==="main"?s:{...s,...s[d]},u=n.filter(b=>c(b)===d&&!(d==="main"&&!a(b)&&we(s)!==void 0));if(!u.length)continue;if(h.flicker?.on){l+=u.length/Math.max(N,Me.find(b=>b.id===h.flicker.speed)?.s??1.5);continue}let g=0;h.type==="dynamic"&&h.palette?.length&&(g+=u.filter(a).length/Math.max(N,h.interval??20)),h.breathe?.on&&(g+=u.length/Math.max(N,Math.max(2,h.breathe.period_s??10)/2)),l+=h.timing==="turns"?g*2:g}return l}_sceneLoad(e,s){let i=`${e}|${JSON.stringify(s)}`;return this._load?.key===i?this._load.res:(this._loadWant!==i&&(this._loadWant=i,window.clearTimeout(this._loadTimer),this._loadTimer=window.setTimeout(async()=>{let n=null;try{n=await this.hass.callWS({type:"light_manager/scene_load",room_id:e,scene:s})}catch{n=null}this._loadWant===i&&(this._load={key:i,res:n&&typeof n.rate=="number"?n:null})},300)),this._load?.key.startsWith(`${e}|`)?this._load.res:void 0)}_fastNote(e,s){let{picked:i,rooms:n}=this._fastCtx,a=!!s&&Pi(s)<Ms,c=n.filter(f=>this.s._rs(f)?.hue_lights?.length),l=i?c.includes(i)?i:void 0:c[0],d=this.s._edit?.item,h=i&&d?this._sceneLoad(i,d):void 0,u=h?h.rate:h===null&&i&&d?this._cmdRate(i,d):0,g=f=>f==="main"||f==="accent"&&!B(d?.accent)||f==="main_colour"&&!B(d?.main_colour)?"main":f,b=(h?.suggestions||[]).filter(f=>!e||g(f.role)===e).map(ks).filter(Boolean),m=f=>this._goFromScene(()=>this.v.rooms._openRoomScenes(f));return r`<div class="muted small fastnote" role="note"><ha-icon icon="mdi:information-outline" class="i16"></ha-icon><div>
      ${a?r`<p class="seizure" data-seizure role="alert"><b>Changes faster than 3 times a second can trigger seizures in people with photosensitive epilepsy.</b></p>`:p}
      Fast changes send a lot of commands. Lights may lag behind the changes, especially when a room has several of them.${u>=1?r` In ${this.s._roomName(i)}: about <span data-rate>${Se(u)}</span> commands a second.`:""}
      ${b.length?r`<ul class="tips" data-tips>${b.map(f=>r`<li>${f}</li>`)}</ul>`:p}
      ${c.length?r`<p>Hue bridges handle about 10 light commands a second in total. For fast effects, a Hue dynamic scene runs on the
        bridge itself and is usually smoother. You can add one from ${l?r`<button class="link" @click=${()=>m(l)}>the room's scene list</button>`:"the room's scene list"}.</p>`:p}</div></div>`}async _uploadPhoto(e,s){let i=s.target.files?.[0];if(s.target.value="",!i)return;let n=new Uint8Array(await i.arrayBuffer()),a="";for(let c=0;c<n.length;c+=32768)a+=String.fromCharCode(...n.subarray(c,c+32768));try{let c=await this.hass.callWS({type:"light_manager/scene_image",scene_id:e,content_type:i.type,data:btoa(a)});this.s._edit?.item?.id===e&&(this.s._edit={...this.s._edit,item:{...this.s._edit.item,photo:c.photo?Date.now()/1e3:void 0}}),this.s._showToast("Photo saved")}catch(c){this.s._saveError=L(c)}}async _removePhoto(e){if(await this.s._ws({type:"light_manager/scene_image",scene_id:e},"Photo not removed")){if(this.s._edit?.item?.id===e){let{photo:s,...i}=this.s._edit.item;this.s._edit={...this.s._edit,item:i}}this.s._showToast("Photo removed")}}};M(Ce,["_customSpeed","_customPace","_moreIcons","_tryRoom","_applyFor","_favSheet","_sceneFilter","_load"]);function Ws(o,t){return!!t&&o.id===t.id&&o.scene_id===t.scene_id&&o.trigger===t.trigger&&o.time===t.time&&(o.offset||0)===(t.offset||0)}var Pe=class extends E{editorOpened(){this._period=void 0}_periodMinutes(t,e){let s=e?this.s._config.status.schedules[e]?.period_starts?.[t.id]:void 0;if(s===null)return null;if(s){let c=new Date(s);return c.getHours()*60+c.getMinutes()}let i=null;if(t.trigger==="time"){let[c,l]=(t.time||"00:00").split(":").map(Number);return c*60+l}let n=this.hass.states["sun.sun"]?.attributes||{},a={sunrise:"next_rising",sunset:"next_setting",dawn:"next_dawn",dusk:"next_dusk"}[t.trigger];if(a&&n[a]){let c=new Date(n[a]);i=c.getHours()*60+c.getMinutes()}return i===null?null:(i+(t.offset||0)+1440)%1440}_sortedPeriods(t){return t.periods.filter(e=>!this._skippedToday(e,t.id)).sort((e,s)=>(this._periodMinutes(e,t.id)??0)-(this._periodMinutes(s,t.id)??0))}_timeline(t,e=!1){let s=t.periods.map(l=>({p:l,m:this._periodMinutes(l,e?void 0:t.id)})).filter(l=>l.m!==null&&l.p.scene_id).sort((l,d)=>l.m-d.m);if(!s.length)return r`<div class="tl empty">Add steps to build the day</div>`;let i=new Date,n=i.getHours()*60+i.getMinutes(),a=s[s.length-1],c=[];return s[0].m>0&&c.push([0,s[0].m,a.p]),s.forEach((l,d)=>c.push([l.m,d+1<s.length?s[d+1].m:1440,l.p])),r`<div class="tl">
      ${c.map(([l,d,h])=>{let u=this.s.scene(h.scene_id);return r`<span style="width:${(d-l)/1440*100}%;background:${u?ye(u)||T(u):"var(--a-offBg)"}" title="${this._periodLabel(h)} ${u?.name||"?"}"></span>`})}
      <i class="now" style="left:${n/1440*100}%"></i>
    </div>
    <div class="tticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>`}_stepChips(t){let e=this.s._config.status.schedules[t.id];return r`<div class="chips wrap stepchips">${this._sortedPeriods(t).map(s=>{let i=this.s.scene(s.scene_id);return r`<button class="achip small ${t.enabled!==!1&&e?.active_period_id===s.id?"sel":""}" style="--sc:${T(i)}"
        @click=${()=>this.s._open("schedules",t)}><span class="orb"></span>${this._periodLabel(s,!0)} ${i?.name||"?"}</button>`})}</div>`}_periodLabel(t,e=!1){if(t.trigger==="time")return t.time||"00:00";let s=t.offset||0;return e?`${P(t.trigger)}${s?` ${s<0?"\u2212":"+"}${Math.abs(s)}m`:""}`:s?`${Math.abs(s)} min ${s<0?"before":"after"} ${t.trigger}`:P(t.trigger)}_renderSchedules(){return r`
      <div class="sect"><span class="grow">Daily plans</span>
        <button class="add" @click=${()=>this.s._open("schedules",{name:this.s.schedules.some(t=>t.name==="Everyday")?"":"Everyday",enabled:!0,rooms:[],transition:60,periods:[{id:J(),trigger:"time",time:"07:00",scene_id:this.s.scenes[0]?.id||""},{id:J(),trigger:"sunset",offset:-30,scene_id:this.s.scenes[2]?.id||""},{id:J(),trigger:"time",time:"22:30",scene_id:this.s.scenes[3]?.id||""}]},!0)}><ha-icon icon="mdi:plus"></ha-icon>New plan</button></div>
      ${this.s.schedules.length===0?this.s._empty("mdi:clock-outline","No daily plans yet. A plan picks the scene rooms use at each time of day."):p}
      ${this.s.schedules.map(t=>this._scheduleCard(t))}`}_scheduleCard(t){let e=this.s._config.status.schedules[t.id],s=t.enabled===!1;return r`<div class="glist planblock">
      <div class="row" style="gap:10px">
        <button class="txt" style="text-align:left" @click=${()=>this.s._open("schedules",t)}><div class="name">${t.name}</div>
          <div class="sub muted">${s?"Off":`Next change ${xe(e?.next_change)}`}</div></button>
        <button class="sw" aria-pressed=${s?"false":"true"} aria-label=${t.name} @click=${()=>this.s._save("schedules",{...t,enabled:s})}><span></span></button>
      </div>
      <div style=${s?"opacity:.5":""}>${this._timeline(t)}</div>
      ${this._stepChips(t)}
      <div class="chips wrap">${t.rooms.length?t.rooms.map(i=>r`<button class="achip small plain on-off" @click=${()=>{this.s._tab="rooms",this.v.rooms._openRoom(i)}}>${this.s._roomName(i)}</button>`):r`<button class="achip small plain on-off" @click=${()=>this.s._open("schedules",t)}><ha-icon icon="mdi:plus"></ha-icon>Add rooms</button>`}</div>
    </div>`}_clock(t){return t=(t%1440+1440)%1440,new Date(2e3,0,1,Math.floor(t/60),t%60).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}_whenText(t){if(t.trigger==="time"){let[s,i]=(t.time||"00:00").split(":").map(Number);return this._clock(s*60+i)}let e=t.offset||0;return`${P(t.trigger)}${e?` ${e<0?"\u2212":"+"}${Math.abs(e)} min`:""}`}_planScenes(t){let e=!t.rooms.length||t.rooms.some(s=>this.s._rs(s)?.color_capable);return this.s.scenes.filter(s=>e||!this.s._isColor(s))}_savedPlanId(t){let e=this.s._config.schedules[t.id];if(!(!e||e.periods.length!==t.periods.length))return t.periods.every((s,i)=>Ws(s,e.periods[i]))?t.id:void 0}_skippedToday(t,e){return!!e&&this.s._config.status.schedules[e]?.period_starts?.[t.id]===null}_sameTime(t,e,s,i){return e===null?[]:t.periods.filter((n,a)=>a!==s&&this._periodMinutes(n,i)===e)}_sameTimeText(t){return`Same time as ${t.map(s=>this.s.scene(s.scene_id)?.name||"another period").join(" and ")} today, only one will run`}_scheduleEditor(t){let e=this._savedPlanId(t),s=t.periods.map((f,v)=>({p:f,i:v,m:this._periodMinutes(f,e)})).sort((f,v)=>(f.m??1440)-(v.m??1440)),i=new Date,n=i.getHours()*60+i.getMinutes(),a=s.filter(f=>f.m!==null&&f.p.scene_id),c=a.length?([...a].reverse().find(f=>f.m<=n)||a[a.length-1]).i:-1,l=this.hass.states["sun.sun"]?.attributes||{},d=f=>l[f]?this._clock(new Date(l[f]).getHours()*60+new Date(l[f]).getMinutes()):"",h=t.periods.some(f=>f.trigger==="sunrise"||f.trigger==="dawn"),u=t.periods.some(f=>f.trigger==="sunset"||f.trigger==="dusk")?d("next_setting")?`Sunset ${d("next_setting")}`:"":h&&d("next_rising")?`Sunrise ${d("next_rising")}`:"",g=f=>this.s.schedules.find(v=>v.id!==t.id&&v.rooms.includes(f)),b=t.enabled===!1,m=[];if(a.length){let f=a[a.length-1];a[0].m>0&&m.push({i:f.i,w:a[0].m,sc:this.s.scene(f.p.scene_id)}),a.forEach((v,x)=>m.push({i:v.i,w:(x+1<a.length?a[x+1].m:1440)-v.m,sc:this.s.scene(v.p.scene_id)}))}return r`
      <input class="fieldbig" type="text" aria-label="Plan name" placeholder="Plan name" .value=${t.name} @input=${f=>this.s._patch({name:f.target.value})} />
      <div class="sect"><span class="grow">Today</span>${u?r`<span class="sectval">${u}</span>`:p}</div>
      ${m.length?r`<div class="tl">${m.map(f=>r`<span role="button" tabindex="0" aria-label="Edit ${f.sc?.name||"period"}" style="width:${f.w/1440*100}%;background:${f.sc?ye(f.sc)||T(f.sc):"var(--a-offBg)"};cursor:pointer"
          @click=${()=>this._openPeriod(f.i)} @keydown=${v=>v.key==="Enter"&&this._openPeriod(f.i)}></span>`)}
          <i class="now" style="left:${n/1440*100}%"></i></div>
        <div class="tticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>`:r`<div class="tl empty">Add periods to build the day</div>`}
      <div class="sect">Periods</div>
      <div class="glist">
        ${s.map(({p:f,i:v,m:x})=>{let _=this.s.scene(f.scene_id),$=this._sameTime(t,x,v,e);return r`<button class="period" @click=${()=>this._openPeriod(v)}>
          <span class="orb big" style="--sc:${T(_)}"></span>
          <span class="txt"><span class="when">${this._whenText(f)}${this._skippedToday(f,e)?r`<small>Skipped today</small>`:f.trigger!=="time"&&x!==null?r`<small>≈ ${this._clock(x)} today</small>`:p}${v===c&&!b?r`<span class="nowtag">Now</span>`:p}</span>
            <span class="scn"><b>${_?.name||"Pick a scene"}</b>${_?` \xB7 ${st(_)?"Dynamic":this.s._isColor(_)?"Colour":_.color_mode==="color_temp"?`${_.color_temp_kelvin}K`:`${_.brightness}%`}`:""}</span>${$.length?r`<span class="dupwarn"><ha-icon icon="mdi:alert-outline"></ha-icon>${this._sameTimeText($)}</span>`:p}</span>
          <ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>`})}
        <button class="period addrow" @click=${()=>this._openPeriod(-1)}><ha-icon icon="mdi:plus"></ha-icon>Add period</button>
      </div>
      <div class="sect">Settings</div>
      <div class="glist">
        <div class="rowi"><div class="txt"><div class="name">Plan on</div><div class="sub">Off: its rooms stay as they are until you change them</div></div>
          <button class="sw" aria-pressed=${b?"false":"true"} aria-label="Plan on" @click=${()=>this.s._patch({enabled:b})}><span></span></button></div>
        <div class="rowi"><div class="txt"><div class="name">Fade at each change</div><div class="sub">Lights that are on fade to the new scene</div></div>
          <input class="rowin" type="number" min="0" step="1" aria-label="Fade seconds" .value=${String(t.transition??60)}
            @change=${f=>{let v=Math.max(0,Number(f.target.value)||0);f.target.value=String(v),this.s._patch({transition:v})}} /><span class="val">s</span></div>
        <div class="rowi" style="flex-wrap:wrap"><div class="txt" style="flex-basis:100%"><div class="name">Rooms on this plan</div><div class="sub">A room runs one plan or a default scene; picking it here moves it</div></div>
          <div class="chips wrap" style="padding:4px 0 2px">${this.s.enabledRooms.map(f=>{let v=g(f.id),x=t.rooms.includes(f.id),_=!v&&f.default_scene?this.s.scene(f.default_scene):void 0,$=v?.name||(_?`Default ${_.name}`:"");return r`<button class="achip plain ${x?"sel":"on-off"}" aria-pressed=${x?"true":"false"} title=${$?`Uses "${$}" now`:""}
              @click=${()=>this.s._patch({rooms:x?t.rooms.filter(R=>R!==f.id):[...t.rooms,f.id]})}>${this.s._roomName(f.id)}${$&&!x?r`<small class="muted">&nbsp;· ${$}</small>`:p}</button>`})}${this.s.enabledRooms.length===0?r`<span class="muted small">Set up a room first</span>`:p}</div></div>
      </div>`}_openPeriod(t){let e=this.s._edit.item,s=this._planScenes(e);this._period={index:t,draft:t<0?{id:J(),trigger:"time",time:"12:00",scene_id:s[0]?.id||""}:{...e.periods[t]}}}_renderPeriodSheet(){let{index:t,draft:e}=this._period,s=this.s._edit.item,i=w=>this._period={index:t,draft:{...e,...w}},n=()=>this._period=void 0,a=w=>{let[C,ut]=(w||"00:00").split(":").map(Number);return C*60+ut},c=w=>(w=(w%1440+1440)%1440,`${String(Math.floor(w/60)).padStart(2,"0")}:${String(w%60).padStart(2,"0")}`),l=["time","sunrise","sunset",...["dawn","dusk"].includes(e.trigger)?[e.trigger]:[]],d=e.offset||0,h=Math.sign(d),u=Math.abs(d),g=Ws(e,s.periods[t])?this._savedPlanId(s):void 0,b=this._periodMinutes(e,g),m=this._sameTime(s,b,t,g),f=this._planScenes(s),v=s.rooms.filter(w=>!this.s._rs(w)?.color_capable),x=f.filter(w=>this.s._isColor(w)),_=f.filter(w=>!this.s._isColor(w)),$=v.length>0&&v.length<s.rooms.length&&x.length>0,R=w=>r`<button class="sopt ${w.id===e.scene_id?"sel":""}" aria-pressed=${w.id===e.scene_id?"true":"false"}
      style="--sc:${T(w)}" @click=${()=>i({scene_id:w.id})}><span class="orb"></span><span class="nm">${w.name}</span></button>`;return r`<lm-dialog heading=${t<0?"New period":"Edit period"} @closed=${n}>
      <div class="sect" style="margin-top:0">When</div>
      <div class="segc">${l.map(w=>r`<button class=${e.trigger===w?"sel":""} @click=${()=>e.trigger!==w&&i(w==="time"?{trigger:"time",time:b!==null?c(Math.round(b/15)*15):"12:00",offset:0}:{trigger:w,offset:e.trigger==="time"?0:d})}>${P(w)}</button>`)}</div>
      ${e.trigger==="time"?r`
        <div class="timebox"><button aria-label="15 minutes earlier" @click=${()=>i({time:c(a(e.time)-15)})}>−</button>
          <input type="time" aria-label="Time" .value=${e.time||"12:00"} @change=${w=>w.target.value&&i({time:w.target.value})} />
          <button aria-label="15 minutes later" @click=${()=>i({time:c(a(e.time)+15)})}>+</button></div>
        <div class="muted small" style="text-align:center">Steps of 15 minutes; tap the time to type it</div>`:r`
        <div class="stepper"><button aria-label="15 minutes less" @click=${()=>i({offset:(h||-1)*Math.max(0,u-15)})}>−</button>
          <div class="v">${u} min</div>
          <button aria-label="15 minutes more" @click=${()=>i({offset:(h||-1)*(u+15)})}>+</button></div>
        <div class="segc">${[[-1,"Before"],[0,"At"],[1,"After"]].map(([w,C])=>r`<button class=${h===w?"sel":""}
          @click=${()=>i({offset:w*(w?u||30:0)})}>${C}</button>`)}</div>
        ${b!==null?r`<div class="muted small" style="text-align:center">Today that's ${this._clock(b)}</div>`:this._skippedToday(e,g)?r`<div class="muted small">Skipped today</div>`:p}`}
      ${m.length?r`<div class="dupbox"><ha-icon icon="mdi:alert-outline"></ha-icon><span class="grow">${this._sameTimeText(m)}.</span>
        <button class="btn small" @click=${()=>e.trigger==="time"?i({time:c(a(e.time)+15)}):i({offset:d+15})}>15 min later</button></div>`:p}
      <div class="sect">Scene</div>
      ${$?r`<div class="slist">${_.map(R)}</div>
        <div class="sect">Colour rooms only</div>
        <div class="muted small" style="padding:0 4px;margin-top:-6px">White-only rooms (${v.map(w=>this.s._roomName(w)).join(", ")}) get the scene's white instead.</div>
        <div class="slist">${x.map(R)}</div>`:r`<div class="slist">${f.map(R)}</div>`}
      <div slot="footer" class="row grow">
        ${t>=0?r`<button class="btn danger" @click=${()=>{this.s._patch({periods:s.periods.filter((w,C)=>C!==t)}),n()}}>Remove</button>`:p}
        <span class="grow"></span>
        <button class="btn" @click=${n}>Cancel</button>
        <button class="btn primary" ?disabled=${!e.scene_id} @click=${()=>{let w=[...s.periods];t<0?w.push(e):w[t]=e,this.s._patch({periods:w}),n()}}>Done</button>
      </div>
    </lm-dialog>`}async _saveSchedule(t){for(let e of this.s.schedules){if(e.id===t.id)continue;let s=e.rooms.filter(i=>!t.rooms.includes(i));s.length!==e.rooms.length&&await this.hass.callWS({type:"light_manager/save",collection:"schedules",item:{...e,rooms:s}})}await this.s._save("schedules",t)}};M(Pe,["_period"]);var zt=[{id:"toggle",label:"Toggle",icon:"mdi:toggle-switch-outline",hint:"On with the current scene, or off"},{id:"on",label:"On",icon:"mdi:lightbulb-on-outline",hint:"On with current scene (or a fixed one)"},{id:"off",label:"Off",icon:"mdi:lightbulb-off-outline",hint:"Turn rooms off"},{id:"scene",label:"Set scene",icon:"mdi:palette",hint:"Apply a scene (stays until lights go off)"},{id:"cycle",label:"Cycle scenes",icon:"mdi:sync",hint:"Step through a list of scenes"},{id:"dim_up",label:"Brighter",icon:"mdi:brightness-7",hint:"Step brightness up"},{id:"dim_down",label:"Dimmer",icon:"mdi:brightness-5",hint:"Step brightness down"},{id:"auto",label:"Auto",icon:"mdi:calendar-clock",hint:"Go back to Auto: the room's daily plan or default scene"}],Vs=[{id:"device",label:"Button / remote",icon:"mdi:remote",hint:"Any device trigger HA knows (Hue, ZHA, Z2M, Z-Wave\u2026)"},{id:"event",label:"Event entity",icon:"mdi:gesture-double-tap",hint:"event.* entities, filtered by press type"},{id:"state",label:"Switch / entity",icon:"mdi:light-switch",hint:"React when an entity changes state"},{id:"motion",label:"Motion / door",icon:"mdi:motion-sensor",hint:"On when motion/presence/door opens, off after a delay"},{id:"media",label:"TV / media player",icon:"mdi:television-play",hint:"Change scenes when playing, paused or idle"},{id:"trigger",label:"Advanced",icon:"mdi:code-json",hint:"Raw Home Assistant triggers (JSON)"}],Ht=[{id:"playing",label:"Playing",icon:"mdi:play"},{id:"paused",label:"Paused",icon:"mdi:pause"},{id:"idle",label:"Idle / stopped",icon:"mdi:stop"},{id:"off",label:"Off / standby",icon:"mdi:power"}],Ni=["light","media_player","cover","climate","lock","fan","vacuum","valve","water_heater","camera","alarm_control_panel","humidifier","lawn_mower","siren"],Le=class extends E{constructor(...e){super(...e);this._hiddenCat=new Set;this._devEnts=new Map;this._devTriggers={},this._devQuery=""}editorOpened(e,s){this._stopDetect(),this._detect=void 0,this._advKinds=["event","trigger"].includes(s?.kind),this._moreTrig=!1,this._autoNameVal=void 0}editorClosed(){this._stopDetect()}disconnected(){this._stopDetect()}_stopDetect(){this._detectUnsub?.(),this._detectUnsub=void 0,this._detect&&(this._detect={...this._detect,until:0})}_renderControls(){return r`
      <div class="sect"><span class="grow">Controls</span>
        <button class="add" @click=${()=>this._newBinding([])}><ha-icon icon="mdi:plus"></ha-icon>Add control</button></div>
      ${this.s.bindings.length===0?this.s._empty("mdi:gesture-tap-button","No controls yet. Add a wall switch, remote, motion or door sensor, or TV."):p}
      ${this.s.bindings.map(e=>this._bindingPill(e))}`}_bindingPill(e,s=!0){let i=Vs.find(d=>d.id===e.kind),n=e.kind==="motion"&&(e.config?.entities||[]).some(d=>["door","opening","garage_door"].includes(this.hass.states[d]?.attributes?.device_class)),a=e.kind==="motion"?n?"mdi:door-open":"mdi:motion-sensor":e.kind==="media"?"mdi:television":i?.icon||"mdi:remote",c=e.enabled===!1,l=e.kind==="device"?this._triggerLabel(e.config?.trigger||{}):this._sourceLabel(e);return r`<div class="pill tall bindrow ${c?"off":""}" style="padding-right:12px">
      <span class="badge"><ha-icon icon=${a}></ha-icon></span>
      <button class="txt" style="text-align:left" @click=${()=>this.s._open("bindings",e)}>
        <div class="name">${e.name||"Untitled"}</div>
        <div class="flowl"><span>${l}</span>→<span class="step">${this._actionLabel(e)}</span>${s?r`→<span class="step">${e.rooms.length?e.rooms.map(d=>this.s._roomName(d)).join(", "):"No rooms"}</span>`:p}</div>
      </button>
      <button class="sw lite" aria-pressed=${c?"false":"true"} aria-label=${e.name||"Switch"} @click=${()=>this.s._save("bindings",{...e,enabled:c})}><span></span></button>
    </div>`}_sourceLabel(e){let s=e.config||{};switch(e.kind){case"device":{let i=s.trigger||{},n=this.hass.devices?.[i.device_id];return`${n?.name_by_user||n?.name||"Device"} \xB7 ${this._triggerLabel(i)}`}case"event":return`${k(this.hass,s.entity_id)}${s.event_types?.length?` \xB7 ${s.event_types.map(P).join(", ")}`:""}`;case"state":return`${k(this.hass,s.entity_id)}${s.to?` \u2192 ${s.to}`:" changes"}`;case"motion":return`${(s.entities||[]).map(i=>k(this.hass,i)).join(", ")||"Sensor"} \xB7 off after ${s.off_delay??120}s`;case"media":return k(this.hass,s.entity_id||"")||"Media player";default:return`${(s.triggers||[]).length} trigger(s)`}}_actionLabel(e){if(e.kind==="media"){let i=e.config?.states||{};return Ht.filter(a=>i[a.id]&&i[a.id].type!=="none").map(a=>`${a.label.split(" ")[0]} \u2192 ${this._mediaActLabel(i[a.id])}`).join(", ")||"No actions"}if(e.kind==="motion")return`On${e.action.scene_id?` \xB7 ${this.s.scene(e.action.scene_id)?.name}`:" \xB7 current scene"}`;let s=zt.find(i=>i.id===e.action.type)?.label||e.action.type;return(e.action.type==="scene"||e.action.type==="on")&&e.action.scene_id?`${s} \xB7 ${this.s.scene(e.action.scene_id)?.name||"?"}`:e.action.type==="cycle"?`${s} (${e.action.scenes?.length||this.s.scenes.length})`:s}_mediaActLabel(e){return!e||e.type==="none"?"nothing":e.type==="scene"?this.s.scene(e.scene_id)?.name||"?":e.type==="auto"?"Auto":P(e.type)}_triggerLabel(e){if(!e)return"";let s=[P(e.type)];if(e.subtype!=null&&e.subtype!==""&&e.subtype!==e.type&&s.push(typeof e.subtype=="number"||/^\d+$/.test(String(e.subtype))?`Button ${e.subtype}`:P(e.subtype)),e.entity_id){let i=this.hass.states[e.entity_id]?e.entity_id:this.s._regIds?.[e.entity_id];i&&s.push(k(this.hass,i))}return s.filter(Boolean).join(" \xB7 ")}_sameTrigger(e,s){return!e||!s?!1:["device_id","domain","type","subtype","entity_id","discovery_id"].every(i=>(e[i]??null)===(s[i]??null))}async _loadTriggers(e){if(!this._devTriggers[e]){if(this._devTriggers={...this._devTriggers,[e]:[]},!this.s._regIds)try{let s=await this.hass.callWS({type:"config/entity_registry/list"});this.s._regIds=Object.fromEntries(s.map(i=>[i.id,i.entity_id])),this._hiddenCat=new Set(s.filter(i=>i.entity_category).flatMap(i=>[i.id,i.entity_id]))}catch{this.s._regIds={}}try{let s=await this.hass.callWS({type:"device_automation/trigger/list",device_id:e});this._devTriggers={...this._devTriggers,[e]:Array.isArray(s)?s:[]},this._autoPress(e)}catch{this._devTriggers={...this._devTriggers,[e]:[]}}}}_summaryParts(e){let s=e.config||{},i;if(e.kind==="device"){let l=this.hass.devices?.[s.trigger?.device_id||s._device_id];i=l?s.trigger?[`${l.name_by_user||l.name} \xB7 ${this._triggerLabel(s.trigger)}`,!1,"source"]:["Pick which press",!0,"press"]:["Pick a button",!0,"source"]}else e.kind==="motion"?i=(s.entities||[]).length?[this._sourceLabel(e),!1,"source"]:["Pick a sensor",!0,"source"]:e.kind==="trigger"?i=[this._sourceLabel(e),!1,"source"]:i=s.entity_id?[this._sourceLabel(e),!1,"source"]:["Pick an entity",!0,"source"];let a=e.action.type==="scene"&&!e.action.scene_id&&e.kind!=="motion"&&e.kind!=="media"?["Pick a scene",!0,"action"]:[this._actionLabel(e),!1,"action"],c=e.rooms.length?[e.rooms.map(l=>this.s._roomName(l)).join(", "),!1,"rooms"]:["Pick a room",!0,"rooms"];return[i,a,c]}_scrollToStep(e){this.s.host.renderRoot.querySelector(`[data-step="${e}"]`)?.scrollIntoView({behavior:"smooth",block:"center"})}_bindingEditor(e){let s=l=>this.s._patch({config:{...e.config,...l}}),i=l=>this.s._patch({action:{...e.action,...l}}),n=this._summaryParts(e),a=Vs.filter(l=>this._advKinds||["device","motion","media","state"].includes(l.id)||e.kind===l.id),c=l=>l==="motion"?{entities:[],off_delay:120}:l==="media"?this._mediaDefaults():{};return r`
      <input class="fieldbig" type="text" aria-label="Name" placeholder=${this.s._edit?.isNew?"Name (filled in from the device)":"Name"} .value=${e.name}
        @input=${l=>this.s._patch({name:l.target.value})} />
      <div class="summary">${n.map(([l,d,h],u)=>r`${u?r`<span class="ar">→</span>`:p}<button class="sc ${d?"miss":""}"
        @click=${()=>this._scrollToStep(h)}>${l}</button>`)}</div>
      <div class="stephead" data-step="source">1 · Source</div>
      <div class="kinds">${a.map(l=>r`<button class="kind ${e.kind===l.id?"on":""}"
          @click=${()=>e.kind!==l.id&&this.s._patch({kind:l.id,config:c(l.id)})}>
        <ha-icon icon=${l.icon}></ha-icon><b>${l.label}</b><small>${l.hint}</small></button>`)}</div>
      ${!this._advKinds&&!["event","trigger"].includes(e.kind)?r`<button class="linkbtn small" @click=${()=>this._advKinds=!0}>Advanced sources (event entities, raw triggers)…</button>`:p}
      ${this._sourceEditor(e,s)}
      <div class="stephead" data-step="action">2 · ${e.kind==="motion"||e.kind==="media"?"Behaviour":"Action"}</div>
      ${e.kind==="motion"?this._motionEditor(e,s,i):e.kind==="media"?this._mediaEditor(e,s):this._actionEditor(e,i)}
      <div class="stephead" data-step="rooms">3 · Rooms</div>
      <div class="chips wrap">${this.s.enabledRooms.map(l=>{let d=e.rooms.includes(l.id);return r`<button class="achip plain ${d?"sel":"on-off"}" aria-pressed=${d?"true":"false"} @click=${()=>this.s._patch({rooms:d?e.rooms.filter(h=>h!==l.id):[...e.rooms,l.id]})}>${this.s._roomName(l.id)}</button>`})}${this.s.enabledRooms.length===0?r`<span class="muted small">Create a room first</span>`:p}</div>`}_sourceEditor(e,s){let i=e.config||{};switch(e.kind){case"device":{let n=i.trigger?.device_id||i._device_id,a=n?this.hass.devices?.[n]:void 0,c=new Set(e.rooms.map(u=>this.s.room(u)?.area_id).filter(Boolean)),l=this._devQuery.toLowerCase(),d=Object.values(this.hass.devices||{}).filter(u=>this._isButtonDevice(u.id)).map(u=>({id:u.id,name:u.name_by_user||u.name||u.id,area:_e(this.hass,u.area_id),near:c.has(u.area_id)})).filter(u=>!l||`${u.name} ${u.area}`.toLowerCase().includes(l)).sort((u,g)=>Number(g.near)-Number(u.near)||u.name.localeCompare(g.name)),h=!!this._detect&&Date.now()<this._detect.until;return r`
          ${a?r`<div class="glist"><div class="rowi"><span class="ic"><ha-icon icon="mdi:remote"></ha-icon></span>
              <div class="txt"><div class="name">${a.name_by_user||a.name}</div><div class="sub">${_e(this.hass,a.area_id)}</div></div>
              <button class="btn small" @click=${()=>{e.name&&e.name===(a.name_by_user||a.name)&&(this._autoNameVal=e.name),s({trigger:void 0,_device_id:void 0})}}>Change</button></div></div>`:r`
              <button class="btn primary detect ${h?"pulse":""}" @click=${()=>h?this._stopDetect():this._startDetect()}>
                <ha-icon icon=${h?"mdi:radar":"mdi:gesture-tap"}></ha-icon>${h?"Press the button now\u2026 (tap to stop)":"Press-to-detect: press the button you want to use"}</button>
              <div class="muted small">…or pick it from the list${c.size?" (devices in this room first)":""}:</div>
              <input type="text" placeholder="Search buttons and remotes…" .value=${this._devQuery} @input=${u=>this._devQuery=u.target.value} />
              <div class="devlist">${d.slice(0,60).map(u=>r`<button class="item" @click=${()=>this._pickDevice(e,u.id)}>
                <span class="grow">${u.name}${u.near?r` <span class="chip tiny">this room</span>`:p}</span><small class="muted">${u.area}</small></button>`)}
                ${d.length===0?r`<div class="muted small pad">No buttons or remotes found. Use "Advanced sources" for other devices.</div>`:p}</div>`}
          ${n?this._pressPicker(n,i,s):p}`}case"event":{let n=this.hass.states[i.entity_id]?.attributes?.event_types||[],a=i.event_types||[];return r`<lm-entity-picker .hass=${this.hass} .domains=${["event"]} .value=${i.entity_id}
            @value-changed=${c=>s({entity_id:c.detail.value,event_types:[]})}></lm-entity-picker>
          ${n.length?r`<div class="muted small">Press types (none selected = any)</div>
            <div class="row wrap">${n.map(c=>r`<button class="chip click ${a.includes(c)?"sel":""}"
              @click=${()=>s({event_types:a.includes(c)?a.filter(l=>l!==c):[...a,c]})}>${P(c)}</button>`)}</div>`:p}`}case"state":return r`<lm-entity-picker .hass=${this.hass} .domains=${["switch","input_boolean","binary_sensor","input_button","button","sensor","input_select","select","media_player","person","device_tracker"]}
            .value=${i.entity_id} @value-changed=${n=>s({entity_id:n.detail.value})}></lm-entity-picker>
          <div class="glist"><div class="rowi"><div class="txt"><div class="name">When it changes to</div><div class="sub">Blank = any change</div></div>
            <input class="rowin wide" type="text" placeholder="on / off / home…" aria-label="When it changes to" .value=${i.to||""} @input=${n=>s({to:n.target.value||void 0})} /></div></div>`;case"media":return r`<lm-entity-picker .hass=${this.hass} .domains=${["media_player"]} .value=${i.entity_id}
          @value-changed=${n=>s({entity_id:n.detail.value})}></lm-entity-picker>`;case"motion":return r`<lm-entity-picker multiple .hass=${this.hass} .domains=${["binary_sensor"]}
            .filter=${n=>["motion","occupancy","presence","moving","door","opening","garage_door","window",void 0].includes(this.hass.states[n]?.attributes?.device_class)||(i.entities||[]).includes(n)}
            .value=${i.entities||[]} @value-changed=${n=>s({entities:n.detail.value})}></lm-entity-picker>`;default:return r`<label class="field">Triggers (JSON list, same format as automation triggers)
          <textarea .value=${JSON.stringify(i.triggers||[{trigger:"state",entity_id:"",to:"on"}],null,2)}
            @change=${n=>{try{s({triggers:JSON.parse(n.target.value)})}catch{this.s._saveError="Triggers: invalid JSON"}}}></textarea></label>`}}_pressGroups(e){let s=(this._devTriggers[e]||[]).filter(n=>!n.entity_id||!this._hiddenCat.has(n.entity_id)),i=n=>!!n.entity_id||/offline|unavailable/i.test(`${n.type??""} ${n.subtype??""}`);return{presses:s.filter(n=>!i(n)),more:s.filter(i)}}_autoPress(e){let s=this.s._edit?.coll==="bindings"?this.s._edit.item:void 0;if(!s||s.kind!=="device"||s.config?.trigger||s.config?._device_id!==e)return;let i=this._bestPress(this._pressGroups(e).presses);i&&this.s._patch({config:{...s.config,trigger:i}})}_bestPress(e){let s=i=>{let n=`${i.type??""} ${i.subtype??""}`.toLowerCase(),a=/short|single|click|press_release|remote_button_short/.test(n)&&!/long|hold|double|triple|initial/.test(n)?0:1,c=Number((String(i.subtype??"").match(/\d+/)||[])[0]??99);return a*1e3+(Number.isFinite(c)?c:99)};return[...e].sort((i,n)=>s(i)-s(n))[0]}_pressPicker(e,s,i){let{presses:n,more:a}=this._pressGroups(e),c=!!s.trigger,l=this._moreTrig||a.some(u=>this._sameTrigger(u,s.trigger)),d=u=>r`<button class="chip click ${this._sameTrigger(u,s.trigger)?"sel":""}" aria-pressed=${this._sameTrigger(u,s.trigger)?"true":"false"}
      @click=${()=>i({trigger:u,_device_id:e})}>${this._triggerLabel(u)}</button>`,h=this._devTriggers[e];return r`<div class="presspick ${c?"":"pending"}" data-press>
      <div class="presshead">${this._detect?.found?r`<b class="found">Detected!</b> `:p}Which press?</div>
      ${c?p:r`<div class="muted small">Pick the button press that should control the lights</div>`}
      <div class="row wrap presschips">${n.map(d)}
        ${l?a.map(d):p}
        ${h?.length===0?r`<span class="muted small">This device has no triggers.</span>`:p}</div>
      ${a.length&&!l?r`<button class="linkbtn small" @click=${()=>this._moreTrig=!0}>More triggers…</button>`:p}
    </div>`}_pickDevice(e,s,i){let n=this.hass.devices?.[s],a=this.s.enabledRooms.find(d=>d.area_id&&d.area_id===n?.area_id),c=n?.name_by_user||n?.name||"",l=!e.name||e.name===this._autoNameVal;l&&(this._autoNameVal=c),this._devQuery="",this.s._patch({config:{...e.config,_device_id:s,...i?{trigger:i}:{}},...l?{name:c}:{},...e.rooms.length||!a?{}:{rooms:[a.id]}}),i||this._loadTriggers(s).then(()=>this._autoPress(s))}willUpdate(){let e=this.s._edit?.coll==="bindings"?this.s._edit.item:void 0,s=e?.kind==="device"?e.config?.trigger?.device_id||e.config?._device_id:void 0;s&&!this._devTriggers[s]&&this._loadTriggers(s)}async _startDetect(){this._stopDetect(),this._detect={until:Date.now()+3e4};let e=!1,s=window.setTimeout(()=>this._stopDetect(),3e4);this._detectUnsub=()=>{e=!0,clearTimeout(s)};let i;try{i=await this.hass.connection.subscribeEvents(a=>{if(e)return;let c=a.data||{},l,d,h;if(a.event_type==="state_changed"){let g=c.entity_id||"";if(g.startsWith("event.")&&c.old_state&&c.old_state.state!=="unavailable"&&c.new_state?.state!=="unavailable")d=g,h=c.new_state?.attributes?.event_type;else if(g.startsWith("sensor.")&&/action|click/.test(g)&&c.new_state?.state&&c.new_state.state!==c.old_state?.state)l=this.hass.entities?.[g]?.device_id;else return}else if(c.device_id&&/_event$|value_notification|button/.test(a.event_type))l=c.device_id;else return;if(!l&&!d)return;this._stopDetect();let u=this.s._edit?.coll==="bindings"?this.s._edit.item:void 0;if(u){if(d){let g=this.s.enabledRooms.find(b=>b.area_id&&b.area_id===ve(this.hass,d));this.s._patch({kind:"event",config:{entity_id:d,event_types:h?[h]:[]},...u.name?{}:{name:k(this.hass,d)},...u.rooms.length||!g?{}:{rooms:[g.id]}}),this._advKinds=!0,this._detect={until:0,found:d};return}this._loadTriggers(l).then(()=>{if(this.s._edit?.coll!=="bindings")return;let b=(this._devTriggers[l]||[]).find(m=>!m.entity_id&&(m.type===c.type||m.type===c.command)&&(m.subtype==null||String(m.subtype)===String(c.subtype??"")));this._pickDevice(this.s._edit.item,l,b),this._detect={until:0,found:l}})}})}catch(a){clearTimeout(s),e||(this._detectUnsub=void 0,this._detect=void 0,this.s._showToast(`Press-to-detect didn't start: ${L(a)}`));return}let n=i;if(e){n();return}this._detectUnsub=()=>{e=!0,clearTimeout(s),n()}}_actionEditor(e,s){let i=e.action,n=["toggle","on","off","scene","cycle"].includes(i.type)?r`<div class="rowi"><div class="txt"><div class="name">Fade</div><div class="sub">Overrides the room and the default</div></div>
      <input class="rowin" type="number" min="0" step="0.5" placeholder="Default" aria-label="Fade seconds" .value=${i.fade==null?"":String(i.fade)}
        @change=${a=>s({fade:a.target.value===""?void 0:Math.max(0,Number(a.target.value))})} /><span class="val">s</span></div>`:p;return r`
      <div class="actions">${zt.map(a=>r`<button class="kind small ${i.type===a.id?"on":""}" title=${a.hint} @click=${()=>s({type:a.id})}>
        <ha-icon icon=${a.icon}></ha-icon><b>${a.label}</b></button>`)}</div>
      <div class="muted small">${zt.find(a=>a.id===i.type)?.hint}</div>
      ${i.type==="cycle"?r`<div class="muted small">Scenes to cycle (none = all, in order)</div>
        <div class="row wrap" data-cycle>${[...this.s.scenes,...this.s._extForRooms(e.rooms).map(a=>this.s._extScene(a))].map(a=>{let c=i.scenes||[],l=c.includes(a.id);return r`<button class="chip click ${l?"sel":""}" @click=${()=>s({scenes:l?c.filter(d=>d!==a.id):[...c,a.id]})}>
            <span class="dot" style="background:${vs(a)}"></span>${l?`${c.indexOf(a.id)+1}. `:""}${a.ext?this.s._extLabel(a.ext):a.name}</button>`})}</div>`:p}
      ${i.type==="dim_up"||i.type==="dim_down"?this.s._slider("Step",i.step??20,5,50,a=>s({step:a}),"%"):p}
      ${["on","toggle","scene"].includes(i.type)||n!==p?r`<div class="glist">
        ${i.type==="on"||i.type==="toggle"?r`<div class="rowi"><div class="txt"><div class="name">Scene</div></div>
          <div class="rowsel">${this.s._sceneSelect(i.scene_id,a=>s({scene_id:a}),"Auto",e.rooms)}</div></div>`:p}
        ${i.type==="scene"?r`<div class="rowi"><div class="txt"><div class="name">Scene</div></div>
          <div class="rowsel">${this.s._sceneSelect(i.scene_id,a=>s({scene_id:a}),"Choose\u2026",e.rooms)}</div></div>
          <div class="rowi"><div class="txt"><div class="name">Keep this scene</div></div><div class="rowsel">
            <select aria-label="Keep this scene" @change=${a=>s({hold:a.target.value})}>
              ${[["until_off","Until the lights go off"],["until_next_period","Until the next plan change"],["until_released","Until handed back"]].map(([a,c])=>r`<option value=${a} ?selected=${(i.hold||"until_off")===a}>${c}</option>`)}
            </select></div></div>`:p}
        ${n}
      </div>`:p}
      ${["on","toggle","scene","cycle"].includes(i.type)?this._extNote(e):p}`}_extNote(e){return r`<div class="muted small">${e.rooms.length>1?"Hue and Home Assistant scenes are listed when they're starred in every room of this control.":"Hue and Home Assistant scenes are listed once they're starred in the room's scene list."}</div>`}_mediaDefaults(){return{only_if_on:!0,priority:"tv",delays:{playing:0,paused:1,idle:3,off:3},states:{playing:{type:"none"},paused:{type:"none"},idle:{type:"auto"},off:{type:"auto"}}}}_mediaEditor(e,s){let i=e.config,n=i.states||{},a=this.hass.states[i.entity_id]?.attributes?.source_list,c=(d,h)=>{let u=h.startsWith("scene:")?{type:"scene",scene_id:h.slice(6)}:{type:h};s({states:{...n,[d]:u}})},l=d=>d?d.type==="scene"?`scene:${d.scene_id}`:d.type:"none";return r`<div class="glist">
      <div class="rowi"><div class="txt"><div class="name">Player priority</div>
        <div class="sub">TV takes over from music. Manual changes come first.</div></div>
        <div class="rowsel"><select aria-label="Player priority" @change=${d=>s({priority:d.target.value})}>
          <option value="tv" ?selected=${i.priority==="tv"}>TV</option>
          <option value="music" ?selected=${i.priority!=="tv"}>Music</option>
        </select></div></div>
      <div class="rowbody">
        <label class="small">Only on these inputs
          <input type="text" class="field" placeholder="Any input" .value=${(i.sources||[]).join(", ")}
            @change=${d=>s({sources:d.target.value.split(",").map(h=>h.trim()).filter(Boolean)})} /></label>
        <div class="muted small">Separate input names with commas. ${Array.isArray(a)?a.join(", "):""}</div>
      </div>
      ${Ht.map(d=>r`<div class="rowi"><span class="ic"><ha-icon icon=${d.icon}></ha-icon></span><div class="txt"><div class="name">${d.label}</div></div>
        <div class="rowsel"><select aria-label=${d.label} @change=${h=>c(d.id,h.target.value)}>
          <option value="none" ?selected=${l(n[d.id])==="none"}>Do nothing</option>
          <option value="auto" ?selected=${l(n[d.id])==="auto"}>Auto</option>
          <option value="off" ?selected=${l(n[d.id])==="off"}>Turn off</option>
          <optgroup label="Scene">${this.s.scenes.map(h=>r`<option value="scene:${h.id}" ?selected=${l(n[d.id])===`scene:${h.id}`}>${h.name}${h.type==="dynamic"?" \u2726":""}</option>`)}</optgroup>
          ${this.s._extOptions(this.s._extForRooms(e.rooms),l(n[d.id]),"scene:")}
        </select></div></div>`)}
      <details class="rowbody"><summary>Wait for a steady player state</summary>
        <div class="muted small">Skip brief pauses or stops. Zero acts straight away.</div>
        ${Ht.map(d=>r`<label class="rowi"><span class="txt">${d.label}</span>
          <input class="rowin" type="number" min="0" max="3600" step="0.5" aria-label="${d.label} delay"
            .value=${String(i.delays?.[d.id]??0)} @change=${h=>s({delays:{...i.delays,[d.id]:Math.min(3600,Math.max(0,Number(h.target.value)))}})} /> s</label>`)}
      </details>
      <details class="rowbody" ?open=${!!i.power_entity}><summary>TV power sensor (optional)</summary>
        <div class="muted small">An off reading can confirm the TV stopped if the player is idle or disconnected. Power on alone won’t start a scene.</div>
        <lm-entity-picker .hass=${this.hass} .domains=${["binary_sensor","switch","input_boolean","media_player"]}
          .value=${i.power_entity} @value-changed=${d=>s({power_entity:d.detail.value||void 0})}></lm-entity-picker>
      </details>
      <div class="rowi"><div class="txt"><div class="name">Only when the lights are on</div><div class="sub">Leaves the room alone while it's off</div></div>
        <button class="sw" aria-pressed=${i.only_if_on!==!1?"true":"false"} aria-label="Only when the lights are on" @click=${()=>s({only_if_on:i.only_if_on===!1})}><span></span></button></div>
      <div class="rowi"><div class="txt"><div class="name">Back to Auto after it stops for</div><div class="sub">Lights you've changed by hand are left alone</div></div>
        <input class="rowin" type="number" min="0" step="1" placeholder="Never" aria-label="Minutes" .value=${i.return_after==null?"":String(i.return_after)}
          @change=${d=>s({return_after:d.target.value===""?void 0:Math.max(0,Number(d.target.value))})} /><span class="val">min</span></div>
    </div>`}_motionEditor(e,s,i){let n=e.config,a=!!n.lux_entity||this.s._scenePart==="lux";return r`<div class="glist">
      <div class="rowi"><div class="txt"><div class="name">Scene when the sensor turns lights on</div></div>
        <div class="rowsel">${this.s._sceneSelect(e.action.scene_id,c=>i({type:"on",scene_id:c}),"Auto",e.rooms)}</div></div>
      <div class="rowi"><div class="txt"><div class="name">Turn on when a door closes</div>
        <div class="sub">Start the off delay when it opens again</div></div>
        <button class="sw" aria-pressed=${String(!!n.inverted)} aria-label="Turn on when a door closes"
          @click=${()=>s({inverted:!n.inverted})}><span></span></button></div>
      <div class="rowi"><div class="txt"><div class="name">${n.inverted?"Turn off after open for":"Turn off after clear for"}</div><div class="sub">Lights switched on by hand are never turned off by this sensor</div></div>
        <input class="rowin" type="number" min="0" step="1" aria-label="Seconds" .value=${String(n.off_delay??120)}
          @change=${c=>{let l=Math.max(0,Number(c.target.value)||0);c.target.value=String(l),s({off_delay:l})}} /><span class="val">s</span></div>
      <div class="rowi"><div class="txt"><div class="name">Maximum on-time</div><div class="sub">Even if the sensor stays active</div></div>
        <input class="rowin" type="number" min="0" max="10080" placeholder="None" aria-label="Maximum on-time"
          .value=${n.max_minutes?String(n.max_minutes):""} @change=${c=>s({max_minutes:Math.min(10080,Math.max(0,Number(c.target.value)))||void 0})} /> min</div>
      <div class="rowi"><div class="txt"><div class="name">Sunset to sunrise only</div>
        <div class="sub">If you also set a lux limit, both must match to turn on</div></div>
        <button class="sw" aria-pressed=${String(!!n.night_only)} aria-label="Sunset to sunrise only"
          @click=${()=>s({night_only:!n.night_only})}><span></span></button></div>
      <div class="rowi"><div class="txt"><div class="name">Only below a lux limit</div><div class="sub">Uses an illuminance sensor</div></div>
        <button class="sw" aria-pressed=${a?"true":"false"} aria-label="Only below a lux limit"
          @click=${()=>{a?(this.s._scenePart=void 0,s({lux_entity:void 0,lux_below:void 0})):this.s._scenePart="lux"}}><span></span></button></div>
      ${a?r`<div class="rowbody">
        <lm-entity-picker .hass=${this.hass} .domains=${["sensor"]} .filter=${c=>this.hass.states[c]?.attributes?.device_class==="illuminance"}
          .value=${n.lux_entity} @value-changed=${c=>s({lux_entity:c.detail.value})}></lm-entity-picker>
        <label class="row small">Below <input class="rowin" type="number" aria-label="Lux" .value=${n.lux_below??""} @input=${c=>s({lux_below:c.target.value===""?void 0:Number(c.target.value)})} /> lx</label></div>`:p}
      <div class="rowi"><div class="txt"><div class="name">Fade on</div><div class="sub">Overrides the room and the default</div></div>
        <input class="rowin" type="number" min="0" step="0.5" placeholder="Default" aria-label="Fade seconds" .value=${e.action.fade==null?"":String(e.action.fade)}
          @change=${c=>i({fade:c.target.value===""?void 0:Math.max(0,Number(c.target.value))})} /><span class="val">s</span></div>
    </div>`}_autoName(e){return e.name||this._sourceLabel(e)}_validBinding(e){let s=e.config||{};return e.kind==="device"&&!s.trigger?s._device_id?"Pick which button press to use":"Pick a device and press type":e.rooms.length?(e.kind==="event"||e.kind==="state"||e.kind==="media")&&!s.entity_id?"Pick an entity":e.kind==="motion"&&(s.lux_entity||this.s._scenePart==="lux")&&(!s.lux_entity||s.lux_below==null||s.lux_below<0)?"Pick an illuminance sensor and set a lux limit":e.kind==="motion"&&!(s.entities||[]).length?"Pick a motion sensor":e.action.type==="scene"&&!e.action.scene_id&&e.kind!=="motion"&&e.kind!=="media"?"Pick a scene":null:"Pick at least one room"}_isButtonDevice(e){let s=this.hass.devices?.[e];if(!s||s.disabled_by||s.entry_type==="service")return!1;let i=this.s._config?.button_devices;if(Array.isArray(i))return i.includes(e);let n=(this._deviceEntities().get(e)||[]).filter(c=>!c.entity_category);if(n.some(c=>c.entity_id.startsWith("event.")))return!0;if(n.some(c=>Ni.includes(c.entity_id.split(".")[0]))||/bridge|coordinator|router|gateway|hub/i.test(`${s.model||""} ${s.name||""}`))return!1;let a=new Set(n.map(c=>c.platform));return["zha","hue","deconz","zwave_js","mqtt","matter","lutron_caseta","homekit_controller","shelly"].some(c=>a.has(c))&&n.some(c=>c.entity_id.startsWith("switch.")||c.entity_id.startsWith("sensor.")&&/action|button|click/.test(c.entity_id))}_newBinding(e,s={}){this.s._open("bindings",{name:"",enabled:!0,kind:"device",rooms:e,config:{},action:{type:"toggle"},...s},!0);let i=s.config?._device_id;i&&!s.config?.trigger&&this._loadTriggers(i).then(()=>this._autoPress(i))}_deviceEntities(){if(this._devEntsFor===this.hass.entities)return this._devEnts;let e=new Map;for(let s of Object.values(this.hass.entities||{}))s.device_id&&(e.has(s.device_id)||e.set(s.device_id,[]),e.get(s.device_id).push(s));return this._devEntsFor=this.hass.entities,this._devEnts=e,e}_areaOf(e){return ve(this.hass,e)}};M(Le,["_devTriggers","_devQuery","_detect","_advKinds","_moreTrig"]);var Bi="Added to every scene's brightness in this room: with +10, a scene at 25% gives 35%. Use it to balance rooms against each other.",Di=o=>1+(o+50)/100*99,zi=o=>Math.max(-50,Math.min(50,Math.round(-50+(o-1)/99*100))),jt=o=>o>0?`+${o}`:`${o}`,Hi=(o,t,e)=>1+(o-t)/(e-t)*99,ji=(o,t,e)=>Math.max(t,Math.min(e,Math.round((t+(o-1)/99*(e-t))/5)*5)),Fi=o=>o===100?"Normal":`${o}%`,Oe=class extends E{_sharesDeviceWithLight(t){let e=this.hass.entities?.[t]?.device_id;return e?Object.values(this.hass.entities||{}).some(s=>s.device_id===e&&s.entity_id.startsWith("light.")):!1}_relayLabel(t){let e=k(this.hass,t),s=this.hass.devices?.[this.hass.entities?.[t]?.device_id],i=s?.name_by_user||s?.name;return i&&e.startsWith(i)&&e.length>i.length?`${i} \xB7 ${e.slice(i.length).trim()}`:e}_relayEditor(t,e=s=>this.s._patch(s)){let s=this.s._rs(t.id),i=t.relays||[],n=(h,u)=>{let g=[...i];g[h]={...g[h],...u},e({relays:g})},a=(s?.relay_candidates||[]).filter(h=>!i.some(u=>u.entity_id===h.entity_id)),c=h=>s?.relay_labels?.[h]||(s?.relay_candidates||[]).find(u=>u.entity_id===h)?.label||this._relayLabel(h),l=new Set,d=h=>!h.gangs||h.gangs<2||!h.device_id||l.has(h.device_id)?p:(l.add(h.device_id),r`<div class="muted small" data-ganghint>This switch has ${h.gangs} gangs. Add the one that powers these lights.</div>`);return r`<div class="section">
      <div><h3>Wall switch power</h3><div class="muted small">If a wall switch cuts power to these smart bulbs, Light Manager turns it back on before turning the lights on.</div></div>
      ${a.map(h=>r`${d(h)}<div class="row suggest">
        <ha-icon icon="mdi:lightbulb-auto-outline"></ha-icon>
        <span class="grow small">Found <b>${c(h.entity_id)}</b></span>
        <button class="btn small primary" @click=${()=>e({relays:[...i,{entity_id:h.entity_id,detach_entity:h.detach_entity,mode:"ensure_on",keep_detached:!0}]})}>Add</button>
      </div>`)}
      ${i.map((h,u)=>r`<div class="relay">
        <div class="row"><ha-icon icon="mdi:electric-switch"></ha-icon><b class="grow">${c(h.entity_id)}</b>
          <span class="chip">${this.hass.states[h.entity_id]?.state||"?"}</span>
          <button class="icon-btn" aria-label="Remove ${c(h.entity_id)}" title="Remove"
            @click=${()=>e({relays:i.filter((g,b)=>b!==u)})}><ha-icon icon="mdi:delete-outline"></ha-icon></button></div>
        <select @change=${g=>n(u,{mode:g.target.value})}>
          <option value="ensure_on" ?selected=${h.mode!=="keep_on"}>Turn power on before turning lights on</option>
          <option value="keep_on" ?selected=${h.mode==="keep_on"}>Keep power always on</option>
        </select>
        ${this.s._number("Wait after power comes on",h.settle??3,g=>n(u,{settle:g}),"seconds (bulb start-up time)",0,.5)}
        ${h.detach_entity?r`<label class="row small"><input type="checkbox" .checked=${!!h.keep_detached} @change=${g=>n(u,{keep_detached:g.target.checked})} />
          Keep the switch in smart mode (${k(this.hass,h.detach_entity)})</label>`:p}
      </div>`)}
      <details><summary class="muted small">Add another switch manually</summary>
        <lm-entity-picker .hass=${this.hass} .domains=${["switch"]} .filter=${h=>!this.hass.entities?.[h]?.entity_category}
          @value-changed=${h=>h.detail.value&&e({relays:[...i,{entity_id:h.detail.value,mode:"ensure_on"}]})}></lm-entity-picker>
      </details>
    </div>`}_pctBar(t,e,s,i,n,a){return this.v.scenes._bar(t,e,"#ffc982",s,Fi,a,c=>Hi(c,i,n),c=>ji(c,i,n))}_twilightHint(){let t=this.s._config?.status?.daylight?.twilight_minutes;return`Lights blend between the two through dusk and dawn${t?` (about ${t} minutes here)`:""}.`}_adjustBar(t,e,s,i){return this.v.scenes._bar(t,e,"#ffc982",s,jt,i,Di,zi,"centred")}_dayNight(t,e){let s=t.id||"new";return r`<div class="adjbars">
      ${this._adjustBar(`day.${s}`,"Brightness adjustment - Day",t.adjust_day??0,i=>e({adjust_day:i}))}
      ${this._adjustBar(`night.${s}`,"Brightness adjustment - Night",t.adjust_night??0,i=>e({adjust_night:i}))}
      <div class="muted small">${Bi} ${this._twilightHint()}</div></div>`}_trimChip(t,e){let s=e.light_trims?.[t]??100;return r`<button class="chip trimchip ${this._trimOpen===t?"on":""}" aria-expanded=${this._trimOpen===t?"true":"false"}
      title="Brightness trim" @click=${()=>this._trimOpen=this._trimOpen===t?void 0:t}>${s===100?"Trim":`Trim ${s}%`}</button>`}_trimBar(t,e,s){if(this._trimOpen!==t)return p;let i=e.light_trims?.[t]??100;return r`<div class="trimrow">${this._pctBar(`trim.${t}`,"Brightness trim",i,25,150,n=>{let a={...e.light_trims||{}};n===100?delete a[t]:a[t]=n,s({light_trims:a})})}<div class="muted small">Makes this light brighter or dimmer than the others in every scene, e.g. a bright downlight next to dim lamps.</div></div>`}_roomEditor(t){let s=this.s._rs(t.id)?.area_lights||[],i=t.exclude||[],n=t.area_id?this.hass.areas?.[t.area_id]?.name:void 0,a=d=>(this.hass.states[d]?.attributes?.supported_color_modes||[]).some(h=>["hs","xy","rgb","rgbw","rgbww"].includes(h)),c=d=>t.roles?.[d]||(a(d)?"accent":"main"),l=(d,h,u,g=!1)=>{let b=this.hass.states[d];return r`<div class="row lightrow ${h?"":"off"}">
        ${g?p:r`<input type="checkbox" .checked=${h} @change=${m=>u(m.target.checked)} />`}
        <ha-state-icon .hass=${this.hass} .stateObj=${b}></ha-state-icon>
        <span class="grow">${k(this.hass,d)}
          ${b?.state==="unavailable"?r`<br /><small class="warntext">Offline — check power or Wi-Fi</small>`:p}</span>
        ${h&&d.startsWith("light.")?r`<div class="seg mini" title="Main: ceiling and general lights. Accent: lamps, strips, colour.">${["main","accent"].map(m=>r`<button class=${c(d)===m?"on":""}
          @click=${()=>this.s._patch({roles:{...t.roles||{},[d]:m}})}>${m==="main"?"Main":"Accent"}</button>`)}</div>`:p}
        ${h&&d.startsWith("light.")?this._trimChip(d,t):p}
        ${g?r`<button class="icon-btn" aria-label="Remove ${k(this.hass,d)}" title="Remove" @click=${()=>u(!1)}><ha-icon icon="mdi:close"></ha-icon></button>`:p}
      </div>${h?this._trimBar(d,t,m=>this.s._patch(m)):p}`};return r`
      <div class="row">
        <label class="field grow">Name<input type="text" .value=${t.name||n||""} @input=${d=>this.s._patch({name:d.target.value===n?"":d.target.value})} /></label>
        ${t.area_id?p:r`<div style="width:200px">${this.s._iconField(t.icon,"mdi:sofa",d=>this.s._patch({icon:d}))}</div>`}
      </div>
      <div class="row between">
        <div><h3>Light Manager controls this room</h3><div class="muted small">${t.area_id?`Uses the lights in your "${n||"?"}" area`:"Custom room (not tied to an area)"}</div></div>
        <label class="switch"><input type="checkbox" .checked=${t.enabled!==!1} @change=${d=>this.s._patch({enabled:d.target.checked})} /><span></span></label>
      </div>
      <div class="section">
        <div><h3>Lights</h3><div class="muted small">${t.area_id?"New lights added to the area are included automatically. ":""}Main lights: ceiling and general. Accent: lamps, strips and colour lights.</div></div>
        <div class="lightlist">
          ${s.map(d=>l(d,!i.includes(d),h=>this.s._patch({exclude:h?i.filter(u=>u!==d):[...i,d]})))}
          ${(t.lights||[]).filter(d=>!s.includes(d)).map(d=>l(d,!0,()=>this.s._patch({lights:t.lights.filter(h=>h!==d)}),!0))}
          ${!s.length&&!t.lights?.length?r`<div class="muted small pad">No lights yet — add some under "More options".</div>`:p}
        </div>
      </div>
      ${this._dayNight(t,d=>this.s._patch(d))}
      <details class="section advanced">
        <summary><b>More options</b> <span class="muted small">— lights from other areas, wall switch power, fades</span></summary>
        ${this._roomAdvanced(t)}
      </details>`}_roomAdvanced(t,e=i=>this.s._patch(i),s=!0){let n=this.s._rs(t.id)?.area_lights||[];return r`
        <label class="field">${t.area_id?"Add lights from other areas":"Add lights"}
          <lm-entity-picker multiple .hass=${this.hass} .domains=${this._relays||t.lights.some(a=>a.startsWith("switch."))?["light","switch"]:["light"]} .value=${t.lights}
            .filter=${a=>!n.includes(a)&&(!a.startsWith("switch.")||!this._sharesDeviceWithLight(a)&&!this.hass.entities?.[a]?.entity_category)}
            @value-changed=${a=>e({lights:a.detail.value})}></lm-entity-picker>
          <label class="row small"><input type="checkbox" .checked=${!!this._relays} @change=${a=>this._relays=a.target.checked} />
            Include switches (for lamps on a smart plug or relay — not switches that power a smart bulb)</label>
        </label>
        ${s?this._relayEditor(t,e):p}
        <div class="section">
          <div><h3>Fade</h3><div class="muted small">Leave blank to use the default from Settings (${this.s._config.settings?.fade_on??1}s on / ${this.s._config.settings?.fade_off??1}s off).</div></div>
          <div class="row wrap">
            ${this.s._optNumber("Fade on",t.fade_on,a=>e({fade_on:a}),"default")}
            ${this.s._optNumber("Fade off",t.fade_off,a=>e({fade_off:a}),"default")}
          </div>
        </div>
    `}};M(Oe,["_relays","_trimOpen"]);var ht=class extends E{async _scanConflicts(t){let e=this.s._rs(t),s=this.s.room(t);if(!e||!s)return;this.s._conflicts={...this.s._conflicts,[t]:{loading:!0,items:[]}};let i=e.lights,n=(s.relays||[]).flatMap(y=>[y.entity_id,y.detach_entity].filter(Boolean)),a=this.s.bindings.filter(y=>y.rooms.includes(t)),c=a.flatMap(y=>[y.config?.entity_id,...y.config?.entities||[]].filter(Boolean)),l=a.map(y=>y.config?.trigger?.device_id).filter(Boolean),d=n.length?[]:(e.relay_candidates||[]).flatMap(y=>[y.entity_id,y.detach_entity]).filter(y=>!!y),h=new Set([...i,...n]);if(!this.s._regIds)try{let y=await this.hass.callWS({type:"config/entity_registry/list"});this.s._regIds=Object.fromEntries(y.map(S=>[S.id,S.entity_id]))}catch{this.s._regIds={}}let u=Object.fromEntries(Object.entries(this.s._regIds||{}).map(([y,S])=>[S,y])),g=[...h].map(y=>this.hass.entities?.[y]?.device_id).filter(Boolean),b=s.area_id||void 0,m=b?this.hass.areas?.[b]?.floor_id:void 0,f=[...h,...[...h].map(y=>u[y]).filter(Boolean),b,m].filter(Boolean),v=g,x=[...d,...d.map(y=>u[y]).filter(Boolean)],_=new Map,$=(y,S,A)=>{let Z={turns:0,control:1,mentions:2},H=_.get(y);(!H||Z[S]<Z[H.group])&&_.set(y,{entity:y,group:S,note:A})},R=async(y,S)=>{try{return await this.hass.callWS({type:"search/related",item_type:y,item_id:S})}catch{return{}}},w=[];for(let y of[...h,...d]){let S=await R("entity",y);for(let A of["automation","script","scene"])w.push(...S[A]||[])}if(b){let y=await R("area",b);for(let S of["automation","script","scene"])w.push(...y[S]||[])}for(let y of g){let S=await R("device",y);for(let A of["automation","script","scene"])w.push(...S[A]||[])}let C=new Set(w),ut=m?Object.keys(this.hass.states).filter(y=>y.startsWith("automation.")||y.startsWith("script.")):[];for(let y of c){let S=await R("entity",y);for(let A of[...S.automation||[],...S.script||[]])$(A,"control")}for(let y of l){let S=await R("device",y);for(let A of[...S.automation||[],...S.script||[]])$(A,"control")}let Wt=y=>this.hass.entities?.[y]?.platform==="light_manager";for(let y of new Set([...w,...ut])){if(Wt(y))continue;let S=this.hass.states[y];if(y.startsWith("scene.")){$(y,"turns");continue}let A="";try{if(y.startsWith("automation.")&&S?.attributes?.id){let H=(await this.hass.callWS({type:"automation/config",entity_id:y})).config||{};A=JSON.stringify(H.actions||H.action||[])}else if(y.startsWith("script.")){let H=(await this.hass.callWS({type:"script/config",entity_id:y})).config||{};A=JSON.stringify(H.sequence||[])}}catch{A="?"}let Z=H=>A.includes(`"${H}"`);f.some(Z)||A==="?"&&C.has(y)?$(y,"turns"):x.some(Z)?$(y,"mentions","uses a switch channel that might power these lights"):(C.has(y)||v.some(Z))&&$(y,"mentions")}let ti=[this.s._roomName(t),b?this.hass.areas?.[b]?.name:""].filter(Boolean).map(y=>y.toLowerCase());for(let[y,S]of Object.entries(this.hass.states))y.startsWith("scene.")&&!Wt(y)&&ti.includes(String(S.attributes?.group_name||"").toLowerCase())&&$(y,"turns");for(let[y,S]of Object.entries(this.hass.states))y.startsWith("switch.adaptive_lighting_")&&!/sleep_mode|adapt_|_brightness|_color/.test(y.replace("switch.adaptive_lighting_","x_"))&&(S.attributes?.configured_lights||[]).some(A=>i.includes(A))&&$(y,"turns");this.s._conflicts={...this.s._conflicts,[t]:{loading:!1,items:[..._.values()]}}}_conflictCount(t,e=["turns","control"]){let s=this.s._conflicts?.[t]?.items||[];return this._groupHueScenes(s.filter(i=>e.includes(i.group))).length}_groupHueScenes(t){let e=new Map,s=[];for(let i of t){let n=this.hass.states[i.entity]?.attributes?.group_name;i.entity.startsWith("scene.")&&n?e.set(n,[...e.get(n)||[],i.entity]):s.push(i)}return[...s,...[...e].map(([i,n])=>({entity:n[0],hue:{room:i,items:n}}))]}_conflictLink(t){let e=this.hass.states[t];if(t.startsWith("automation.")&&e?.attributes?.id)return`/config/automation/edit/${e.attributes.id}`;if(t.startsWith("script."))return`/config/script/edit/${t.slice(7)}`;if(t.startsWith("scene.")&&e?.attributes?.id)return`/config/scene/edit/${e.attributes.id}`}async _toggleConflict(t){let e=this.hass.states[t]?.state==="on",s=t.split(".")[0];await this.hass.callService(s,e?"turn_off":"turn_on",{entity_id:t}),this.s._showToast(`${k(this.hass,t)} ${e?"disabled":"enabled"}`,()=>this.hass.callService(s,e?"turn_on":"turn_off",{entity_id:t}))}_renderConflicts(t,e=!1){let s=this.s._conflicts?.[t];return s?s.loading?r`<div class="muted small">Checking automations, scripts and scenes…</div>`:s.items.length?r`${[["turns","Turns these lights on or off",!0],["control","Uses a switch or sensor that is now a Light Manager control",!0],["mentions","Only mentions them",!1]].map(([n,a,c])=>{let l=s.items.filter(d=>d.group===n);return l.length?r`<details class="conflicts" ?open=${c&&!e}>
        <summary><b>${a}</b> <span class="muted small">(${this._groupHueScenes(l).length})</span></summary>
        <div class="card list">${this._groupHueScenes(l).map(({entity:d,hue:h,note:u})=>{if(h)return r`<details class="huegroup"><summary class="row listrow"><ha-icon icon="mdi:palette-outline" class="muted"></ha-icon>
            <span class="grow">Hue scenes for ${h.room} (${h.items.length})<br /><small class="muted">Hue room scenes set these lights when activated</small></span></summary>
            ${h.items.map(v=>r`<div class="row listrow sub"><span class="grow">${k(this.hass,v)}</span></div>`)}</details>`;let g=this.hass.states[d],b=this._conflictLink(d),m=d.startsWith("automation.")||d.startsWith("switch."),f=g?.attributes?.last_triggered;return r`<div class="row listrow">
            <ha-icon icon=${d.startsWith("automation.")?"mdi:robot-outline":d.startsWith("script.")?"mdi:script-text-outline":d.startsWith("scene.")?"mdi:palette-outline":"mdi:theme-light-dark"} class="muted"></ha-icon>
            <span class="grow">${k(this.hass,d)}<br /><small class="muted">${u?`${u} \xB7 `:""}${d.startsWith("switch.adaptive")?"Adaptive Lighting":d.split(".")[0]}${f?` \xB7 last ran ${new Date(f).toLocaleString([],{dateStyle:"short",timeStyle:"short"})}`:""}</small></span>
            ${m?r`<span class="chip ${g?.state==="on"?"":"warn"}">${g?.state==="on"?"enabled":"disabled"}</span>`:p}
            ${b?r`<a class="btn small" href=${b} target="_blank" rel="noopener">Open</a>`:p}
            ${m?r`<button class="btn small" @click=${()=>this._toggleConflict(d)}>${g?.state==="on"?"Disable":"Enable"}</button>`:p}
          </div>`})}</div></details>`:p})}
    <button class="linkbtn small" @click=${()=>this._scanConflicts(t)}>Check again</button>`:r`<div class="muted small">No automations, scripts or scenes found that switch these lights. ✓</div>`:r`<div class="row"><span class="grow muted small">Older automations, scripts or scenes may still switch these lights. Light Manager then backs off.</span>
      <button class="btn small" @click=${()=>this._scanConflicts(t)}><ha-icon icon="mdi:magnify"></ha-icon>Check</button></div>`}_renderDashboardTip(t,e=!1){let s=this.s._rs(t);if(!s?.select_entity)return p;let i=`type: tile
entity: ${s.select_entity}
features:
  - type: select-options`,n=c=>{navigator.clipboard?.writeText(c),this.s._showToast("Copied")},a=r`
      <div class="muted small">Light Manager cards (room button, slider, toggle, full and compact controls) are in the card picker: search "Light Manager" and pick this room. For other cards:</div>
      <div class="row wrap"><span class="muted small">Scene picker:</span><code>${s.select_entity}</code>
        <button class="btn small" @click=${()=>n(s.select_entity)}>Copy</button></div>
      ${s.scene_entities?.length?r`<div class="row wrap"><span class="muted small">Scene buttons (starred scenes):</span>
        ${s.scene_entities.map(c=>r`<code>${c}</code>`)}</div>`:p}
      <div class="muted small">Tile card with a scene drop-down:</div>
      <pre>${i}</pre>
      <div><button class="btn small" @click=${()=>n(i)}><ha-icon icon="mdi:content-copy"></ha-icon>Copy card YAML</button>
        <span class="muted small">Dashboard → Edit → Add card → Manual. More examples (Hue-Like, Bubble, Mushroom) are in the README.</span></div>`;return e?r`<div class="tip section">${a}</div>`:r`<details class="section tip">
      <summary><b>Add this room to a dashboard</b> <span class="muted small">— scene picker and scene buttons for any card</span></summary>${a}</details>`}};var Ne=class extends E{liveHass(){return!!this._guide}_openRoom(t){this.s._roomId=t,this.s._tab="rooms",this._roomRow=void 0,window.scrollTo(0,0)}_openRoomScenes(t){this._extList=void 0,this._extOpen=t,this._openRoom(t),this.s._sheet={kind:"scenes",roomId:t}}_nextChange(t){let e=this.s._schedFor(t);if(!e)return"";let s=this.s._config.status.schedules[e.id];if(!s?.next_change)return"";let n=(l=>{let d=new Date(l);return d.getHours()*60+d.getMinutes()})(s.next_change),a=e.periods.find(l=>this.v.plans._periodMinutes(l,e.id)===n),c=this.s.scene(a?.scene_id)?.name;return c?`${c} at ${xe(s.next_change)}`:`change at ${xe(s.next_change)}`}_stateLine(t){let e=this.s._rs(t.id),s=e?.lights||[],i=s.filter(a=>this.hass.states[a]?.state==="on").length,n=this.s.scene(e?.current_scene_id);if(!this._roomOn(t.id)){let a=this._nextChange(t.id);return`Off${a?` \xB7 next: ${a}`:""}`}return`${n?n.name:"On"}${e.override_scene_id?` (${this.s._holdLabel(e)})`:""} \xB7 ${i} of ${s.length} on`}_nowAndNext(t){let e=this.s._rs(t.id),s=this.s.scene(e?.current_scene_id),i=this.s._schedFor(t.id),n=this._nextChange(t.id);if(!s)return i?`Nothing scheduled right now${n?` \xB7 next ${n}`:""}`:"No daily plan \u2014 lights stay as you set them";let a=e?.override_scene_id?this.s._holdLabel(e):`from ${i?.name||"plan"}`;return`${s.name} \xB7 ${a}${n&&!e?.override_scene_id?` \xB7 next ${n}`:""}`}_hints(){let t=[];for(let s of this.s.enabledRooms){let i=this.s._rs(s.id);if(!this.s._schedFor(s.id)&&!this.s._defaultFor(s.id)){let a=this._suggestedPlan(s);t.push({key:`noplan:${s.id}`,icon:"mdi:calendar-alert",text:`${this.s._roomName(s.id)} has no daily plan, so it won't change by itself.`,action:a?[`Use ${a.name}`,()=>this._joinPlan(s.id,a.id)]:["Add plan",()=>this._openRoom(s.id)]})}let n=(i?.lights||[]).filter(a=>this.hass.states[a]?.state==="unavailable");if(n.length&&t.push({key:`offline:${n.join()}`,icon:"mdi:lan-disconnect",text:`${n.map(a=>k(this.hass,a)).join(", ")} ${n.length>1?"are":"is"} offline \u2014 check power or Wi-Fi.`}),i?.external.length){let a=i.external.map(c=>k(this.hass,c)).join(", ");t.push({key:`ext:${s.id}:${i.external.join()}`,icon:"mdi:hand-back-right-outline",text:`${a} in ${this.s._roomName(s.id)} ${i.external.length>1?"were":"was"} changed outside Light Manager.`,action:["Take back",()=>this.s._run([s.id],{type:"auto"})]})}}for(let s of this.s.bindings.filter(i=>i.enabled!==!1)){let i=s.config||{};s.kind==="device"&&i.trigger?.device_id&&!this.hass.devices?.[i.trigger.device_id]||(s.kind==="event"||s.kind==="state"||s.kind==="media")&&i.entity_id&&!this.hass.states[i.entity_id]||s.kind==="motion"&&(i.entities||[]).some(a=>!this.hass.states[a])?t.push({key:`missing:${s.id}`,icon:"mdi:help-circle-outline",text:`"${s.name}" uses a device that no longer exists.`,action:["Fix",()=>this.s._open("bindings",s)]}):this.s._bindingLostScene(s)&&t.push({key:`lostscene:${s.id}`,icon:"mdi:help-circle-outline",text:`"${s.name}" uses a scene that no longer exists.`,action:["Fix",()=>this.s._open("bindings",s)]})}let e=this._dismissed();return t.filter(s=>!e.includes(s.key))}_dismissed(){try{return JSON.parse(localStorage.getItem("lm-hints")||"[]")}catch{return[]}}_dismiss(t){try{localStorage.setItem("lm-hints",JSON.stringify([...this._dismissed(),t].slice(-100)))}catch{}this.requestUpdate()}_roomsOnFirst(){let t=this.s.enabledRooms.filter(e=>this._roomOn(e.id));return[...t,...this.s.enabledRooms.filter(e=>!t.includes(e))]}_renderRooms(){let t=this.s.rooms.filter(i=>!this.s._rs(i.id)?.enabled).sort((i,n)=>this.s._roomName(i.id).localeCompare(this.s._roomName(n.id))),e=this._hints(),s=this._showUnmanaged||!this.s.enabledRooms.length;return r`
      ${e.length?r`${e.slice(0,this._allHints?20:2).map(i=>r`<div class="hint row">
        <ha-icon icon=${i.icon}></ha-icon><span class="grow small">${i.text}</span>
        ${i.action?r`<button class="btn small" @click=${i.action[1]}>${i.action[0]}</button>`:p}
        <button class="icon-btn" title="Dismiss" @click=${()=>this._dismiss(i.key)}><ha-icon icon="mdi:close"></ha-icon></button>
      </div>`)}
        ${e.length>2?r`<button class="linkbtn small" @click=${()=>this._allHints=!this._allHints}>${this._allHints?"Show fewer":`Show ${e.length-2} more`}</button>`:p}`:p}
      ${this.s.enabledRooms.length===0?r`<div class="empty welcome">
          <ha-icon icon="mdi:lightbulb-group-outline"></ha-icon>
          <h2>Let's set up your first room</h2>
          <p>Light Manager uses your Home Assistant areas. Pick a room below and it will be working in about a minute.</p>
          <button class="btn" style="margin-top:12px" @click=${()=>this.v.settings._openHelp()}><ha-icon icon="mdi:help-circle-outline"></ha-icon>Getting started</button>
        </div>`:p}
      ${this.s.enabledRooms.length?r`<div class="roomlist">${this._roomsOnFirst().map(i=>this._roomPill(i))}</div>`:p}
      ${t.length?r`
        <button class="pill center" @click=${()=>this._showUnmanaged=!this._showUnmanaged}>
          <ha-icon icon=${s?"mdi:chevron-up":"mdi:plus"}></ha-icon>
          ${this.s.enabledRooms.length?`Set up more rooms (${t.length})`:`Your areas (${t.length})`}</button>
        ${s?r`<div class="glist">${t.map(i=>{let n=this.s._rs(i.id);return r`<div class="rowi">
            <span class="ic"><ha-icon icon=${this.s._roomIcon(i)}></ha-icon></span>
            <div class="txt"><div class="name">${this.s._roomName(i.id)}${i.area_missing?r` <span class="chip warn">area deleted</span>`:p}</div>
              <div class="sub">${n?.lights.length||0} light${n?.lights.length===1?"":"s"}</div></div>
            <button class="btn small primary" ?disabled=${!n?.lights.length} @click=${()=>this._startGuide(i)}>Set up</button>
          </div>`})}
          <div class="rowi"><span class="ic"><ha-icon icon="mdi:shape-rectangle-plus"></ha-icon></span><div class="txt"><div class="sub">A room that isn't an HA area</div></div>
            <button class="btn small" @click=${()=>this.s._open("rooms",{name:"",lights:[],exclude:[],relays:[],enabled:!0,adjust_day:0,adjust_night:0},!0)}>Custom room</button></div>
        </div>`:p}`:p}`}_foundSwitches(t){let e=new Set(t.map(s=>s.device_id||s.entity_id)).size;return`Found ${e} switch${e===1?"":"es"}`}_roomOn(t){let e=this.s._rs(t);if(!e?.on)return!1;let s=(e.lights||[]).filter(i=>i.startsWith("light."));return!s.length||s.some(i=>{let n=this.hass.states[i];return n?.state==="on"&&(n.attributes.brightness==null||n.attributes.brightness>0)})}_roomLevel(t){let e=(this.s._rs(t)?.lights||[]).filter(s=>s.startsWith("light.")).map(s=>this.hass.states[s]).filter(s=>s?.state==="on");return e.length?Math.max(1,Math.round(e.reduce((s,i)=>s+(i.attributes.brightness??255),0)/e.length/2.55)):0}_setRoomLevel(t,e){this.s._run([t],{type:"brightness",level:e})}_bindLevels(){this.s.host.renderRoot.querySelectorAll("[data-room-level]").forEach(t=>{let e=t.dataset.roomLevel;rt(t,{label:`${this.s._roomName(e)} brightness`,value:()=>this._roomLevel(e)||60,preview:s=>{let i=t.querySelector("[data-pct]");i&&(i.textContent=`${s}%`),t.classList.remove("is-off")},reset:()=>{let s=this._roomOn(e),i=t.querySelector("[data-pct]");t.classList.toggle("is-off",!s),i&&(i.textContent=s?`${this._roomLevel(e)}%`:"Off \xB7 drag to turn on")},commit:s=>this._setRoomLevel(e,s)})})}updated(){this._bindLevels(),this.v.scenes._bindSceneSliders()}willUpdate(){let t=this.s._sheet?.kind==="scenes"||this.s._sheet?.kind==="plan"?this.s._sheet.roomId:this._guide?.step===1?this._guide.roomId:void 0;!t||this._extList?.room===t||(this._extList={room:t,open:this._extOpen===t,q:""},this._extOpen=void 0,this.hass.callWS({type:"light_manager/external_scenes",room_id:t}).then(e=>{this._extList?.room===t&&(this._extList={...this._extList,items:e})}).catch(()=>{}))}_planLine(t){let e=this.s._schedFor(t),s=this.s._defaultFor(t);if(!e)return s?`Default scene \xB7 ${s.name}`:"No daily plan";let i=this._nextChange(t).replace(" at "," ");return i?`${e.name} \xB7 next ${i}`:e.name}_roomPill(t){let e=this.s._rs(t.id),s=this.s.scene(e?.current_scene_id),i=this._roomLevel(t.id),n=this._roomOn(t.id),a=(c,l,d,h="act")=>r`<button class=${h} aria-label=${l} title=${l}
      @click=${u=>{u.stopPropagation(),d()}}><ha-icon icon=${c}></ha-icon></button>`;return r`<div class="pill tall drag roompill ontint ${n?"":"is-off"}" data-room-level=${t.id} style="--sc:${T(s)};${Rt(tt(s))}" @click=${()=>this._openRoom(t.id)}>
      <span class="fill"></span>
      <span class="badge lit"><ha-icon icon=${this.s._roomIcon(t)}></ha-icon></span>
      <div class="txt">
        <div class="name">${this.s._roomName(t.id)}${e?.external.length?r` <ha-icon icon="mdi:hand-back-right-outline" class="i16"></ha-icon>`:p}</div>
        <div class="sub">${n?r`${s?.name||"On"} · <span data-pct .textContent=${`${i}%`}></span>`:"Off"}</div>
        <div class="sub planline">${this._planLine(t.id)}</div>
      </div>
      ${a("mdi:palette","Scenes",()=>this.s._sheet={kind:"scenes",roomId:t.id})}
      ${a("mdi:cog","Room settings",()=>this._openRoom(t.id))}
      ${a("mdi:power",n?"Turn off":"Turn on",()=>this.s._run([t.id],{type:"toggle"}),"pwr")}
    </div>`}_roomTitle(t){return this._renaming?r`<input class="rename grow" type="text" .value=${this.s._roomName(t.id)}
      @keydown=${e=>{e.key==="Enter"&&e.target.blur(),e.key==="Escape"&&(this._renaming=!1)}}
      @blur=${e=>{this._renaming=!1;let s=e.target.value.trim(),i=this.hass.areas?.[t.area_id||""]?.name;s&&s!==this.s._roomName(t.id)&&this._saveRoomNow(t,{name:s===i?"":s},"Name")}} />`:r`<div class="t editable" title="Tap to rename" @click=${()=>this._renaming=!0}>${this.s._roomName(t.id)}</div>`}_showRoomRow(t){this._roomRow=t,t==="conflicts"&&this.s._roomId&&!this.s._conflicts?.[this.s._roomId]&&this.v.conflicts._scanConflicts(this.s._roomId),this.s.host.updateComplete.then(()=>this.s.host.renderRoot.querySelector(`[data-row="${t}"]`)?.scrollIntoView({behavior:"smooth",block:"start"}))}_statusLine(t){let e=this.s._rs(t.id),s=this.s.scene(e?.current_scene_id);if(!this._roomOn(t.id))return"Off";let i=e.adjust?` \xB7 brightness ${jt(e.adjust)}`:"";if(e.override_scene_id)return`${s?.name||"On"} \xB7 ${this.s._holdLabel(e)}${i}`;let n=this.s._schedFor(t.id);return(n?`Auto \xB7 ${n.name}${s?` \xB7 ${s.name}`:""}`:this.s._defaultFor(t.id)&&s?`Auto \xB7 ${s.name}`:s?.name||"On")+i}_favIds(t){let e=this.s._rs(t.id)?.favourites;return e?.length?e:this.s._favourites(t).map(s=>s.id)}_renderRoomPage(t){let e=this.s._rs(t.id),s=this.s.scene(e?.current_scene_id),i=this._roomOn(t.id),n=this.s._schedFor(t.id),a=this.s._defaultFor(t.id),c=this.s.bindings.filter(m=>m.rooms.includes(t.id)),l=this._roomLevel(t.id),d=e?.lights||[],h=t.relays||[],u=this.s._conflicts?.[t.id],g=this._suggestions(t),b=[["favs","mdi:star-outline","Favourite scenes",e?.favourites_suggested?"Suggested":`${e?.favourites?.length||0}`,()=>r`
        <div class="muted small">The scenes on this room's dashboard cards and pop-up, in this order. Star scenes for this room and drag them into order in its scene list.</div>
        <div class="chips wrap">${this.s._favourites(t).map(m=>r`<span class="achip small" style="--sc:${T(m)}"><span class="orb"></span>${m.name}</span>`)}</div>
        <div><button class="btn" @click=${()=>this.s._sheet={kind:"scenes",roomId:t.id}}><ha-icon icon="mdi:star-outline"></ha-icon>Edit favourites</button></div>`],["lights","mdi:lightbulb-group-outline","Lights",`${d.length} light${d.length===1?"":"s"}`,()=>this._inlineLights(t)],["relays","mdi:power-socket","Wall switch power",h.length?h.some(m=>m.mode==="keep_on")?"Keep on":"Turn on first":e?.relay_candidates?.length?this._foundSwitches(e.relay_candidates):"None",()=>this.v.roomEditor._relayEditor(t,m=>this._saveRoomNow(t,m,"Wall switch power"))],["conflicts","mdi:shield-outline","Possible conflicts",u?u.loading?"Checking\u2026":this.v.conflicts._conflictCount(t.id)?`${this.v.conflicts._conflictCount(t.id)} found`:"None found":"Check",()=>this.v.conflicts._renderConflicts(t.id)],["dash","mdi:view-dashboard-outline","Add to a dashboard","",()=>this.v.conflicts._renderDashboardTip(t.id,!0)],["fine","mdi:tune-variant","Additional room settings","",()=>r`
        ${this.v.roomEditor._dayNight(t,m=>this._saveRoomNow(t,m,"Brightness adjustment"))}
        ${a?.ext?r`<div class="muted small">Auto shows ${a.name}, a ${a.ext.source==="hue"?"Hue":"Home Assistant"} scene: it sets its own brightness, so these adjustments don't apply to it.</div>`:p}
        <div class="row between">
          <div><b>Light Manager controls this room</b><div class="muted small">Turn off to hand the whole room back to Home Assistant.</div></div>
          <label class="switch"><input type="checkbox" .checked=${t.enabled!==!1} @change=${m=>{m.target.checked||(this.s._roomId=void 0),this._saveRoomNow(t,{enabled:m.target.checked},m.target.checked?"Room enabled":"Room handed back")}} /><span></span></label>
        </div>
        ${t.area_id?p:r`<div style="max-width:280px">${this.s._iconField(t.icon,"mdi:sofa",m=>this._saveRoomNow(t,{icon:m},"Icon"))}</div>`}
        ${this.v.roomEditor._roomAdvanced(t,m=>this._saveRoomNow(t,m,"Room settings"),!1)}`]];return r`
      <div class="big ontint ${i?"tinted":"offstate"}" style="--sc:${T(s)};${Rt(tt(s))}">
        <div class="row" style="gap:12px">
          <button class="badge ${i?"lit":""}" title="All scenes" @click=${()=>this.s._sheet={kind:"scenes",roomId:t.id}}><ha-icon icon=${this.s._roomIcon(t)}></ha-icon></button>
          <div class="txt"><div class="name">${this.s._roomName(t.id)}</div><div class="sub">${this._statusLine(t)}</div></div>
          <button class="sw" aria-pressed=${i?"true":"false"} aria-label="${this.s._roomName(t.id)} light" @click=${()=>this.s._run([t.id],{type:"toggle"})}><span></span></button>
        </div>
        <div class="chips">
          <button class="achip plain scenechip ${e?.override_scene_id?"":"sel"}" style="--sc:${T(this.s.scene(e?.scheduled_scene_id)||s)}" title="Auto: the daily plan or default scene" @click=${()=>this.s._run([t.id],{type:"auto"})}>Auto</button>
          ${this._favIds(t).map(m=>this.s.scene(m)).filter(Boolean).map(m=>r`<button class="achip scenechip ${e?.override_scene_id===m.id?"sel":""}" style="--sc:${T(m)}"
            @click=${()=>this.s._run([t.id],{type:"scene",scene_id:m.id})}><span class="orb"></span>${m.name}</button>`)}
          <button class="achip plain" @click=${()=>this.s._sheet={kind:"scenes",roomId:t.id}}>All scenes…</button>
        </div>
        <div class="bri drag ${i?"":"is-off"}" data-room-level=${t.id}><span class="lvl"></span><b><span class="bl">Brightness&nbsp;</span><span data-pct .textContent=${i?`${l}%`:"Off \xB7 drag to turn on"}></span></b></div>
      </div>
      ${e?.external.length?r`<div class="row extbar">
        <ha-icon icon="mdi:hand-back-right-outline" class="i16"></ha-icon>
        <span class="grow small">${e.external.map(m=>k(this.hass,m)).join(", ")} changed outside Light Manager${Object.values(e.external_causes||{}).length?r` by <b>${[...new Set(Object.values(e.external_causes||{}))].join(", ")}</b>`:""}; left alone until off</span>
        <button class="btn small" @click=${()=>this.s._run([t.id],{type:"auto"})}>Take back</button></div>`:p}

      <div class="sect"><span class="grow">${n?`Today \xB7 ${n.name}`:a?"Default scene":"Daily plan"}</span>
        <button class="add plain" @click=${()=>this.s._sheet={kind:"plan",roomId:t.id}}>${n||a?"Change":"Pick a plan or scene"}</button></div>
      ${n?r`${this.v.plans._timeline(n)}${this.v.plans._stepChips(n)}
          ${n.rooms.length>1?r`<div class="muted small" style="padding:0 4px">Changes to this plan also apply to ${n.rooms.filter(m=>m!==t.id).map(m=>this.s._roomName(m)).join(", ")}.</div>`:p}`:a?r`<div class="chips defscene"><button class="achip scenechip" style="--sc:${T(a)}" @click=${()=>this.s._run([t.id],{type:"auto"})}><span class="orb"></span>${a.name}</button>
            <span class="muted small">${a.ext?.smart?"A Hue smart scene: Hue changes it through the day.":"Shown whenever the room comes on in Auto."}</span></div>`:r`<div class="hint row"><span class="grow small">No daily plan: this room only changes when you or a switch tell it to.</span>
            ${this._suggestedPlan(t)||this._starterPeriods().length?r`<button class="btn small primary" @click=${()=>this._joinPlan(t.id,this._suggestedPlan(t)?.id)}>Use ${this._suggestedPlan(t)?.name||"Everyday"}</button>`:p}</div>`}

      <div class="sect"><span class="grow">Controls</span>
        <button class="add" @click=${()=>this.v.controls._newBinding([t.id])}><ha-icon icon="mdi:plus"></ha-icon>Add</button></div>
      ${c.map(m=>this.v.controls._bindingPill(m,!1))}
      ${!c.length&&!g.length?r`<div class="muted small" style="padding:0 4px">Nothing linked yet.</div>`:p}
      ${g.length?r`<div class="chips wrap">${g.map(m=>r`<button class="achip plain on-off" @click=${()=>m.use()}>
            <ha-icon icon=${m.icon}></ha-icon>${m.label}<ha-icon icon="mdi:plus"></ha-icon></button>`)}</div>`:p}

      <div class="sect">Room settings</div>
      <div class="glist">${b.map(([m,f,v,x,_])=>r`<div data-row=${m}>
        <button class="rowi ${this._roomRow===m?"open":""}" @click=${()=>this._roomRow===m?this._roomRow=void 0:this._showRoomRow(m)}>
          <span class="ic"><ha-icon icon=${f}></ha-icon></span>
          <div class="txt"><div class="name">${v}</div></div>
          ${x?r`<span class="val">${x}</span>`:p}<ha-icon class="chev" icon="mdi:chevron-right"></ha-icon>
        </button>
        ${this._roomRow===m?r`<div class="rowbody">${_()}</div>`:p}
      </div>`)}</div>`}_renderSheet(){let{kind:t,roomId:e}=this.s._sheet,s=this.s.room(e);if(!s)return p;let i=()=>{let n=this.s._sheet?.back;this.s._sheet=void 0,n&&history.back()};return t==="plan"?this._autoSheet(s,i):this._roomSceneList(s,i)}_defaultChoices(t){let e=this._extList?.room===t&&this._extList.items?this._extList.items:Object.values(this.s._rs(t)?.external_favs||{}),s=(n,a)=>n.name.localeCompare(a.name),i=n=>e.filter(a=>a.available!==!1&&n(a)).sort(s).map(a=>this.s._extScene(a));return[["Hue smart scenes",i(n=>n.source==="hue"&&!!n.smart)],["Hue scenes",i(n=>n.source==="hue"&&!n.smart)],["Light Manager scenes",this.s._roomScenes(t)],["Home Assistant scenes",i(n=>n.source!=="hue")]].filter(([,n])=>n.length)}_autoSheet(t,e){let s=t.id,i=this.s._schedFor(s),n=t.default_scene&&!i?t.default_scene:void 0,a=this._autoMode??(n?"scene":"plan"),c=()=>{this._autoMode=void 0,e()},l=async g=>{c(),g==="none"?(i&&await this.v.plans._saveSchedule({...i,rooms:i.rooms.filter(b=>b!==s)}),t.default_scene&&await this._saveRoomNow(t,{default_scene:null},"Auto")):g!==i?.id&&await this._joinPlan(s,g)},d=async g=>{c(),g!==n&&await this._saveRoomNow(t,{default_scene:g},"Default scene")},h=g=>!!g&&g.startsWith("entity:"),u=r`<ha-icon icon="mdi:check"></ha-icon>`;return r`<lm-dialog heading="Auto for ${this.s._roomName(s)}" @closed=${c}>
      <div class="seg" data-automode>${[["plan","Daily plan"],["scene","Default scene"]].map(([g,b])=>r`<button class=${a===g?"on":""}
        aria-pressed=${a===g?"true":"false"} @click=${()=>this._autoMode=g}>${b}</button>`)}</div>
      <div class="muted small autonote">This is what Auto uses: on dashboard cards, switches and other controls.</div>
      ${a==="plan"?r`<div class="glist">${this.s.schedules.map(g=>r`<button class="rowi" @click=${()=>l(g.id)}>
          <div class="txt"><div class="name">${g.name}${g.id===this._suggestedPlan(t)?.id?r` <span class="chip tiny">suggested</span>`:p}</div>
            <div class="sub">${this.v.plans._sortedPeriods(g).map(b=>this.s.scene(b.scene_id)?.name).filter(Boolean).join(" \xB7 ")}</div></div>
          ${g.id===i?.id?u:p}</button>`)}
          <button class="rowi" @click=${()=>l("none")}><div class="txt"><div class="name">Nothing</div><div class="sub">Lights only change when you or a switch tell them to.</div></div>
            ${!i&&!n?u:p}</button></div>`:r`<div class="muted small">The room shows this scene whenever it comes on in Auto, with no timed changes.${this.s._rs(s)?.hue_lights?.length?" Hue smart scenes change through the day by themselves.":""}</div>
          ${this._defaultChoices(s).map(([g,b])=>r`<div class="sect">${g}</div>
            <div class="glist">${b.map(m=>r`<button class="rowi" data-default=${m.id} @click=${()=>d(m.id)}>
              <span class="dot defdot" style="background:${ye(m)||T(m)}"></span><div class="txt"><div class="name">${m.name}</div></div>${m.id===n?u:p}</button>`)}</div>`)}
          ${h(n)?r`<div class="muted small">Hue and Home Assistant scenes set their own brightness, so this room's Day and Night brightness adjustment doesn't apply to them.</div>`:p}`}
      <div slot="footer" class="row grow">${i&&a==="plan"?r`<button class="btn" @click=${()=>{c(),this.s._open("schedules",i)}}><ha-icon icon="mdi:pencil"></ha-icon>Edit ${i.name}</button>`:p}
        <span class="grow"></span><button class="btn primary" @click=${c}>Done</button></div>
    </lm-dialog>`}_roomSceneList(t,e){let s=t.id,i=this.s._rs(s),n=!!i?.favourites_suggested,a=this.s._favourites(t),c=a.map(f=>f.id),l=this.s._roomScenes(s).filter(f=>!c.includes(f.id)),d=f=>!!f.favourite&&!!t.favorites_hide?.includes(f.id),h=f=>{e(),this.s._run([s],f?{type:"scene",scene_id:f.id}:{type:"auto"})},u=this.s.scene(i?.scheduled_scene_id),g=f=>this.s._ws({type:"light_manager/save",collection:"rooms",item:{...this.s.room(s),favorites_order:f}},"Couldn't save the order"),b=async(f,v)=>{let x=re(f,c,v,2);if(!x)return;let _=this.s.host.renderRoot.querySelector("lm-dialog .favgrid"),$=_?Ae(_):new Map;await g(x),await this.s.host.updateComplete,_&&Ee(_,$),this.s.host.renderRoot.querySelector(`lm-dialog .favgrid [data-key="${v}"] .grip`)?.focus()},m=(f,v)=>{let x=v==="fav",_=x?this.v.scenes._roomFavLabel(f,s):d(f)?"Hidden here":"",$=r`<button class="star" aria-label=${x?`Remove ${f.name} from ${this.s._roomName(s)}`:`Make ${f.name} a favourite in ${this.s._roomName(s)}`}
        @click=${w=>{w.stopPropagation(),this.v.scenes._favRoom(f,s,!x)}}><ha-icon icon=${x?"mdi:star":"mdi:star-outline"}></ha-icon></button>`,R=r`${_||v==="sug"?r`<span class="favtag ${v==="sug"?"sug":""}">${v==="sug"?"Suggested":_}</span>`:p}
        ${x?r`<button class="grip" aria-label="Move ${f.name} (drag, or arrow keys)" @click=${w=>w.stopPropagation()}
          @pointerdown=${w=>{w.stopPropagation(),oe(w,{onDrop:g})}} @keydown=${w=>{w.stopPropagation(),b(w,f.id)}}>
          <ha-icon icon="mdi:drag"></ha-icon></button>`:p}`;return r`<div class="tilewrap" data-key=${f.id}>${this.v.scenes._tileShell(f,$,R,()=>h(f),`${i?.override_scene_id===f.id?"cur":""} ${x?"hasgrip":""}`,!!i?.color_capable)}</div>`};return r`<lm-dialog heading="Scenes · ${this.s._roomName(s)}" @closed=${e}>
      <div class="muted small">Favourite scenes for this room. Drag to set their order; it's the order on dashboard cards. If you want a scene to be a favourite in all rooms, you can do this on the <b>Scenes</b> page.</div>
      <button class="autorow ${i?.override_scene_id?"":"cur"}" @click=${()=>h()}>
        <span class="badge"><ha-icon icon="mdi:calendar-clock"></ha-icon></span><div class="txt"><div class="name">Auto</div><div class="sub">${this.s._schedFor(s)?`Daily plan${u?` \xB7 ${u.name} now`:""}`:u?`Default scene \xB7 ${u.name}`:"No daily plan or default scene"}</div></div></button>
      ${n?r`<div class="sect">Suggested · no favourites yet</div>
          <div class="grid2">${a.map(f=>m(f,"sug"))}</div>`:r`<div class="sect">Favourite scenes</div>
          <div class="grid2 favgrid">${ne(a,f=>f.id,f=>m(f,"fav"))}</div>`}
      ${l.length?r`<div class="sect">Other scenes</div>
        <div class="grid2">${l.filter(f=>!n||!c.includes(f.id)).map(f=>m(f,"other"))}</div>`:p}
      ${this._extSection(t)}
      <div slot="footer" class="row grow"><span class="grow"></span><button class="btn primary" @click=${e}>Done</button></div>
    </lm-dialog>`}_extSection(t){let e=this._extList?.room===t.id?this._extList:void 0;if(!e)return p;let s=(e.items||[]).filter(c=>!c.starred);if(!s.length)return p;let i=e.q.trim().toLowerCase(),n=i?s.filter(c=>c.name.toLowerCase().includes(i)):s,a=c=>this.v.scenes._favRoom(this.s._extScene(c),t.id,!0);return r`<button class="sect extsect" aria-expanded=${e.open?"true":"false"} @click=${()=>this._extList={...e,open:!e.open}}>
        <span class="grow">From Hue and Home Assistant</span><span class="sectval">${s.length} scene${s.length===1?"":"s"}</span>
        <ha-icon icon=${e.open?"mdi:chevron-up":"mdi:chevron-down"}></ha-icon></button>
      ${e.open?r`<div class="muted small">Star a scene to add it to this room. Then you can use it from the room, its cards and automations.</div>
        ${s.length>12?r`<input type="text" placeholder="Search ${s.length} scenes…" aria-label="Search Hue and HA scenes" .value=${e.q}
          @input=${c=>this._extList={...e,q:c.target.value}} />`:p}
        <div class="grid2">${n.map(c=>{let l=this.s._extScene(c);return r`<div class="tilewrap">${this.v.scenes._tileShell(l,r`<button class="star" aria-label="Add ${c.name} to ${this.s._roomName(t.id)}" @click=${d=>{d.stopPropagation(),a(c)}}><ha-icon icon="mdi:star-outline"></ha-icon></button>`,r`<span class="favtag src">${c.source==="hue"?"Hue":"HA"}</span>${c.outside?r`<span class="favtag warn">Also changes ${c.outside} light${c.outside>1?"s":""} outside ${this.s._roomName(t.id)}</span>`:p}`,()=>a(c),"ext")}</div>`})}</div>
        ${n.length?p:r`<div class="muted small">No scenes match.</div>`}`:p}`}_inlineLights(t){let e=this.s._rs(t.id),s=e?.area_lights||[],i=t.exclude||[],n=(t.lights||[]).filter(l=>!s.includes(l)),a=l=>t.roles?.[l]||(this.s._isColorLight(l)?"accent":"main"),c=(l,d)=>{let h=this.hass.states[l],u=d||!i.includes(l);return r`<div class="row listrow ${u?"":"off"}">
        ${d?r`<ha-icon icon="mdi:link-variant" class="muted" title="Added from another area"></ha-icon>`:r`<input type="checkbox" .checked=${u} title="Light Manager controls this light"
              @change=${g=>this._saveRoomNow(t,{exclude:g.target.checked?i.filter(b=>b!==l):[...i,l]},k(this.hass,l))} />`}
        <ha-state-icon .hass=${this.hass} .stateObj=${h}></ha-state-icon>
        <span class="grow lname"><span class="n" title=${k(this.hass,l)}>${k(this.hass,l)}</span>
          <small class="muted" data-lstate>${h?.state==="on"&&h.attributes.brightness?`${Math.round(h.attributes.brightness/2.55)}%`:h?.state||"?"}</small>
          ${h?.state==="unavailable"?r`<span class="chip warn">offline — check power or Wi-Fi</span>`:p}
          ${e?.external.includes(l)?r`<span class="chip warn">changed by hand</span>`:p}</span>
        ${u&&l.startsWith("light.")?r`<div class="seg mini">${["main","accent"].map(g=>r`<button class=${a(l)===g?"on":""}
          @click=${()=>a(l)!==g&&this._saveRoomNow(t,{roles:{...t.roles||{},[l]:g}},`${k(this.hass,l)} role`)}>${g==="main"?"Main":"Accent"}</button>`)}</div>
          ${this.v.roomEditor._trimChip(l,t)}`:p}
      </div>${u?this.v.roomEditor._trimBar(l,t,g=>this._saveRoomNow(t,g,`${k(this.hass,l)} trim`)):p}`};return r`<div class="card list">${s.map(l=>c(l,!1))}${n.map(l=>c(l,!0))}
      ${!s.length&&!n.length?r`<div class="muted small pad">No lights yet — add some below under "Add lights from other areas".</div>`:p}</div>`}_planPicker(t,e){return r`<select class="planpick" title="Change plan" @change=${async s=>{let i=s.target.value;i!==e.id&&(i==="none"?await this.v.plans._saveSchedule({...e,rooms:e.rooms.filter(n=>n!==t.id)}):await this._joinPlan(t.id,i))}}>
      ${this.s.schedules.map(s=>r`<option value=${s.id} ?selected=${s.id===e.id}>${s.name}</option>`)}
      <option value="none">No plan</option>
    </select>`}_planOptions(t){let e=this.s.schedules.filter(s=>s.enabled!==!1);return r`
      ${this._suggestedPlan(t)||this._starterPeriods().length?r`<button class="btn small primary" @click=${()=>this._joinPlan(t.id,this._suggestedPlan(t)?.id)}><ha-icon icon="mdi:weather-sunset"></ha-icon>Use the ${this._suggestedPlan(t)?.name||"Everyday"} plan</button>`:p}
      ${e.length?r`<select @change=${s=>{let i=this.s._config.schedules[s.target.value];i&&this.v.plans._saveSchedule({...i,rooms:[...i.rooms,t.id]})}}>
        <option value="">Join another plan…</option>${e.map(s=>r`<option value=${s.id}>${s.name}</option>`)}</select>`:p}`}_planFor(t){let e=this.s.schedules.filter(s=>s.enabled!==!1);return e.find(s=>s.default===t)||e.find(s=>!s.default&&s.name.toLowerCase()===t.toLowerCase())}_suggestedPlan(t){let e=this.s._roomName(t.id).toLowerCase(),s=/bath|en[ -]?suite|toilet|\bwc\b|powder|shower/.test(e)?"Bathroom":/kitchen|pantry/.test(e)?"Kitchen":/study|office|desk|work/.test(e)?"Study":/kid|child|nursery|playroom/.test(e)?"Kids' room":/bed|guest/.test(e)?"Bedroom":/lounge|living|family|dining|media|tv|theatre|rumpus/.test(e)?"Living areas":"Everyday",i=s==="Bathroom"||s==="Kitchen"?"Kitchen & bathroom":s==="Study"?"Study & office":"";return this._planFor(s)||i&&this._planFor(i)||this._planFor("Everyday")}async _saveRoomNow(t,e,s){let i=et(t);await this.s._ws({type:"light_manager/save",collection:"rooms",item:{...t,...e}},`${s} not saved`)&&this.s._showToast(`${s} saved`,async()=>await this.s._ws({type:"light_manager/save",collection:"rooms",item:i},"Couldn't undo")!==void 0)}async _joinPlan(t,e){let s=e?this.s._config.schedules[e]:void 0;if(!s)return this._addStarterPlan(t);await this.v.plans._saveSchedule({...s,enabled:!0,rooms:[...new Set([...s.rooms,t])]})}_starterPeriods(){if(this.s.schedules.some(n=>n.default==="Everyday"||n.name.toLowerCase()==="everyday"))return[];let t=n=>this.s.scenes.find(a=>a.default===n&&!a.edited),e=t("Bright"),s=t("Evening"),i=t("Night");if(!e||!s||!i)return[];for(let n of[e,s,i]){if(this.s._isColor(n)||st(n)||n.main_colour||n.white_only)return[];let a=n===i?35:100;if(![n.brightness,...n.accent?[n.accent.brightness]:[]].every(l=>l!=null&&l>=25&&l<=a))return[]}return[{id:"day",trigger:"time",time:"07:00",scene_id:e.id},{id:"evening",trigger:"sunset",offset:-30,scene_id:s.id},{id:"night",trigger:"time",time:"22:30",scene_id:i.id}]}async _addStarterPlan(t){let e=this._starterPeriods();if(!e.length)return this.s._showToast("Choose a plan in the Plans tab");await this.v.plans._saveSchedule({id:"",name:"Everyday",enabled:!0,rooms:[t],transition:60,periods:e.map(s=>({...s,id:J()}))})}_suggestions(t){if(!t.area_id)return[];let e=new Set(this.s.bindings.flatMap(a=>[a.config?.trigger?.device_id,a.config?.entity_id,...a.config?.entities||[]].filter(Boolean))),s=[],i=t.area_id,n=this.v.controls._deviceEntities();for(let a of Object.values(this.hass.devices||{}))!(a.area_id===i||(n.get(a.id)||[]).some(l=>l.area_id===i))||e.has(a.id)||!this.v.controls._isButtonDevice(a.id)||s.push({icon:"mdi:light-switch",label:a.name_by_user||a.name,use:()=>this.v.controls._newBinding([t.id],{kind:"device",name:a.name_by_user||a.name,config:{_device_id:a.id}})});for(let a of Object.keys(this.hass.states)){if(!a.startsWith("binary_sensor.")&&!a.startsWith("media_player.")||e.has(a)||this.v.controls._areaOf(a)!==i)continue;let l=this.hass.states[a].attributes.device_class;if(a.startsWith("binary_sensor.")&&["motion","occupancy","presence","door","opening","garage_door"].includes(l)){let d=["door","opening","garage_door"].includes(l);s.push({icon:d?"mdi:door-open":"mdi:motion-sensor",label:k(this.hass,a),use:()=>this._quickAdd(t.id,{name:k(this.hass,a),kind:"motion",config:{entities:[a],off_delay:d?60:120},action:{type:"on"}})})}else a.startsWith("media_player.")&&s.push({icon:"mdi:television",label:k(this.hass,a),use:()=>this.v.controls._newBinding([t.id],{kind:"media",name:k(this.hass,a),config:{...this.v.controls._mediaDefaults(),entity_id:a,priority:l==="speaker"?"music":"tv",return_after:5}})})}return s.slice(0,8)}async _quickAdd(t,e){let s={enabled:!0,rooms:[t],action:{type:"toggle"},...e};await this.s._ws({type:"light_manager/save",collection:"bindings",item:s},`${e.name} not linked`)&&this.s._showToast(`${e.name} linked to ${this.s._roomName(t)}`)}_startGuide(t){let e=this.s._schedFor(t.id)?.id||(t.default_scene?`scene:${t.default_scene}`:void 0);this._guide={roomId:t.id,step:0,exclude:[...t.exclude||[]],plan:e||this._suggestedPlan(t)?.id||(this._starterPeriods().length?"everyday":"none"),picked:[]}}_renderGuide(){let t=this._guide,e=this.s.room(t.roomId),s=this.s._rs(t.roomId),i=s?.area_lights?.length?s.area_lights:s?.lights||[],n=this._suggestions(e),a=["Lights","Daily plan","Controls","Conflicts"],c=async()=>{let l=t.plan.startsWith("scene:")?t.plan.slice(6):void 0;if(await this.s._ws({type:"light_manager/save",collection:"rooms",item:{...e,enabled:!0,exclude:t.exclude,...l?{default_scene:l}:{}}},"Room not set up")){t.plan==="everyday"?await this._addStarterPlan(e.id):!l&&t.plan&&t.plan!=="none"&&await this._joinPlan(e.id,t.plan);for(let h of t.picked)n[h]?.use();this._guide=void 0,this._openRoom(e.id),this.s._showToast(`${this.s._roomName(e.id)} is set up`)}};return r`<lm-dialog heading="Set up ${this.s._roomName(e.id)}" @closed=${()=>this._guide=void 0}>
      <div class="stepper">${a.map((l,d)=>r`<span class="step ${d===t.step?"on":d<t.step?"done":""}">${d+1}. ${l}</span>`)}</div>
      ${t.step===0?r`
        <div class="muted small">These lights are in the ${this.s._roomName(e.id)} area. Untick any Light Manager shouldn't control. New lights added to the area later are included automatically.</div>
        <div class="lightlist">${i.map(l=>r`<label class="row lightrow ${t.exclude.includes(l)?"off":""}">
          <input type="checkbox" .checked=${!t.exclude.includes(l)} @change=${d=>this._guide={...t,exclude:d.target.checked?t.exclude.filter(h=>h!==l):[...t.exclude,l]}} />
          <ha-state-icon .hass=${this.hass} .stateObj=${this.hass.states[l]}></ha-state-icon>
          <span class="grow">${k(this.hass,l)}</span>
          ${this.hass.states[l]?.state==="unavailable"?r`<small class="muted">offline</small>`:p}</label>`)}</div>`:p}
      ${t.step===1?r`
        <div class="muted small">A daily plan changes the scene through the day. Lights that are on fade to the new scene; switches turn lights on in the current one. Or pick one default scene${s?.hue_lights?.length?" (Hue smart scenes change by themselves)":""}. This is what Auto uses: on dashboard cards, switches and other controls.</div>
        <div class="choices">
          ${this._starterPeriods().length?r`<label class="choice ${t.plan==="everyday"?"on":""}"><input type="radio" name="plan" .checked=${t.plan==="everyday"} @change=${()=>this._guide={...t,plan:"everyday"}} />
            <div><b>Everyday</b><div class="muted small">${this._starterPeriods().map(l=>`${this.v.plans._periodLabel(l)} ${this.s.scene(l.scene_id)?.name}`).join(" \xB7 ")}</div></div></label>`:p}
          ${this.s.schedules.map(l=>r`<label class="choice ${t.plan===l.id?"on":""}">
            <input type="radio" name="plan" .checked=${t.plan===l.id} @change=${()=>this._guide={...t,plan:l.id}} />
            <div><b>${l.name}</b>${l.id===this._suggestedPlan(e)?.id?r` <span class="chip tiny">suggested</span>`:p}${l.rooms.length?r` <span class="muted small" data-usedby>used by ${l.rooms.length} room${l.rooms.length>1?"s":""}</span>`:p}<div class="muted small">${this.v.plans._sortedPeriods(l).map(d=>`${this.v.plans._periodLabel(d)} ${this.s.scene(d.scene_id)?.name||""}`).join(" \xB7 ")}</div></div></label>`)}
          ${(()=>{let l=this._defaultChoices(e.id),d=l[0]?.[1][0]?.id,h=t.plan.startsWith("scene:");return d?r`<label class="choice ${h?"on":""}"><input type="radio" name="plan" .checked=${h} @change=${()=>this._guide={...t,plan:`scene:${d}`}} />
              <div class="grow"><b>Default scene</b><div class="muted small">One scene whenever the room comes on in Auto, no timed changes.</div>
                ${h?r`<select aria-label="Default scene" @change=${u=>this._guide={...this._guide,plan:`scene:${u.target.value}`}}>
                  ${l.map(([u,g])=>r`<optgroup label=${u}>${g.map(b=>r`<option value=${b.id} ?selected=${t.plan===`scene:${b.id}`}>${b.name}</option>`)}</optgroup>`)}</select>`:p}</div></label>`:p})()}
          <label class="choice ${t.plan==="none"?"on":""}"><input type="radio" name="plan" .checked=${t.plan==="none"} @change=${()=>this._guide={...t,plan:"none"}} />
            <div><b>No plan</b><div class="muted small">Lights only change when you or a switch tell them to.</div></div></label>
        </div>`:p}
      ${t.step===2?r`
        ${n.length?r`<div class="muted small">Found in this area. Tick the ones to use; you can fine-tune them later.</div>
          <div class="lightlist">${n.map((l,d)=>r`<label class="row lightrow">
            <input type="checkbox" .checked=${t.picked.includes(d)} @change=${h=>this._guide={...t,picked:h.target.checked?[...t.picked,d]:t.picked.filter(u=>u!==d)}} />
            <ha-icon icon=${l.icon}></ha-icon><span class="grow">${l.label}</span></label>`)}</div>
          <div class="muted small">Buttons and TVs open a short form after setup so you can pick the press or behaviour.</div>`:r`<div class="muted small">No switches or sensors found in this area. You can link any device later from the room page.</div>`}`:p}
      ${t.step===3?r`<div class="muted small">These may still switch this room's lights. Light Manager backs off when something else changes a light, so disable or update any that now overlap. Nothing is changed unless you press Disable.</div>
        ${this.v.conflicts._renderConflicts(e.id,!0)}`:p}
      <div slot="footer" class="row grow">
        ${t.step>0?r`<button class="btn" @click=${()=>this._guide={...t,step:t.step-1}}>Back</button>`:p}
        <span class="grow"></span>
        ${t.step<3?r`<button class="btn primary" @click=${()=>{this._guide={...t,step:t.step+1},t.step+1===3&&!this.s._conflicts?.[e.id]&&this.v.conflicts._scanConflicts(e.id)}}>Next</button>`:r`<button class="btn primary" @click=${c}><ha-icon icon="mdi:check"></ha-icon>Done</button>`}
      </div>
    </lm-dialog>`}};M(Ne,["_roomRow","_guide","_autoMode","_showUnmanaged","_allHints","_renaming","_extList"]);var V=[{id:"bri",label:"Room button with brightness",short:"Brightness button",cols:12,size:"Full width",why:"Dim by dragging the button; the icon switches, + opens scenes. Best for rooms you adjust often."},{id:"room",label:"Room button",short:"Room button",cols:6,size:"Half width",why:"Tap to switch on or off; + opens scenes. Two per row."},{id:"tog",label:"Small toggle",short:"Small toggle",cols:3,size:"Quarter width",why:"A bulb that lights up; tap to switch, hold for scenes. Four per row, for hallways and cupboards."},{id:"itog",label:"Small toggle \xB7 room icon",short:"Icon toggle",cols:3,size:"Quarter width",why:"The small toggle with the room's own icon instead of the bulb and name; tap to switch, hold for scenes."},{id:"hue",label:"Full controls",short:"Full controls",cols:12,size:"Full width",why:"Favourite scenes and a brightness bar on the card. Best for main rooms."},{id:"scenes",label:"Scene buttons",short:"Scene buttons",cols:12,size:"Full width",why:"A brightness button with the room's favourite scenes as buttons below; swipe for more."},{id:"huec",label:"Compact controls",short:"Compact controls",cols:12,size:"Full width",why:"Favourite scenes in one slim row, without the brightness bar."},{id:"none",label:"Leave out",short:"Leave out",cols:0,size:"",why:"This room isn't added to the dashboard."}];function Ks(o,t){let e=V.find(i=>i.id===t)?.cols||12,s={entity:o,grid_options:{columns:e}};switch(t){case"bri":return{type:"custom:light-manager-slider-card",...s};case"room":return{type:"custom:light-manager-room-card",...s};case"tog":return{type:"custom:light-manager-toggle-card",...s};case"itog":return{type:"custom:light-manager-icon-toggle-card",...s};case"hue":return{type:"custom:light-manager-hue-card",brightness:!0,...s};case"huec":return{type:"custom:light-manager-hue-card",brightness:!1,...s};case"scenes":return{type:"custom:light-manager-scenes-card",...s};default:return}}function Gs(o){let t=[],e=0,s=()=>{if(t.some(i=>i.type!=="custom:light-manager-icon-toggle-card"&&i.type!=="custom:light-manager-toggle-card"))for(let i of t)i.type==="custom:light-manager-icon-toggle-card"&&(i.grid_options={...i.grid_options,rows:1});t=[],e=0};for(let i of o){let n=i.grid_options?.columns||12;e+n>12&&s(),t.push(i),e+=n}return s(),o}var qs="custom:light-manager";function Ys(o){let t=/^(\d+)\.(\d+)/.exec(o||"");return!!t&&(+t[1]>2025||+t[1]==2025&&+t[2]>=12)}var Xs=$t`<svg viewBox="0 0 24 24" aria-hidden="true" style="overflow:visible">
  <path class="rays" d="M12 -2.5v2.2M2.2 1.8l1.6 1.6M21.8 1.8l-1.6 1.6M-1.3 9h2.2M25.3 9h-2.2" fill="none" stroke-width="2" stroke-linecap="round"/>
  <path class="glass" d="M12 2a7 7 0 0 0-4 12.74V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-1.26A7 7 0 0 0 12 2z"/>
  <path class="base" d="M9 18h6v1.2a1 1 0 0 1-.6.9L13.5 21h-3l-.9-.9a1 1 0 0 1-.6-.9z"/></svg>`,le=$t`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,Js=o=>o.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"lights",Be=class extends E{_startGen(){this._gen={step:1,dest:"new",name:"Lights",sidebar:!0,tab:"Lights",rooms:this.s.enabledRooms.filter(t=>this.s._rs(t.id)?.select_entity).map(t=>({id:t.id,type:"bri"}))},window.scrollTo(0,0)}_g(t){this._gen={...this._gen,...t}}_genBar(){let t=this._gen;return r`<button class="ib" title="Back" @click=${()=>t.step>1&&t.step<4?this._g({step:t.step-1,error:void 0}):this._gen=void 0}>
        <ha-icon icon="mdi:arrow-left"></ha-icon></button>
      <div class="t">${{1:"Rooms and cards",2:"Where",3:"Check and create",4:"Make a dashboard"}[t.step]}</div>${t.step<4?r`<span class="muted small">Step ${t.step} of 3</span>`:p}`}_renderGen(){let t=this._gen;if(t.step===4)return this._genDone();let e=t.rooms.filter(i=>i.type!=="none"),s=t.step===1?e.length>0:t.step===2?t.dest==="new"?!!t.name.trim():t.existing!==void 0&&!!t.tab.trim()&&(!this._genDash()?.auto||!!t.takeOver):!t.busy;return r`
      <div class="gsteps">${[1,2,3].map(i=>r`<span class=${i<=t.step?"on":""}></span>`)}</div>
      ${t.step===1?this._genRooms():t.step===2?this._genWhere():this._genCheck()}
      ${t.error?r`<div class="hint row"><ha-icon icon="mdi:alert-outline"></ha-icon><span class="grow small">${t.error}</span></div>`:p}
      <div class="row" style="margin-top:8px">
        <button class="btn" @click=${()=>t.step===1?this._gen=void 0:this._g({step:t.step-1,error:void 0})}>${t.step===1?"Cancel":"Back"}</button>
        <span class="grow"></span>
        <button class="btn primary" ?disabled=${!s} @click=${()=>t.step===3?this._genCreate():this._genNext()}>${t.step===3?t.busy?"Creating\u2026":"Create":"Next"}</button>
      </div>
      ${this._genSheet!==void 0?this._genTypeSheet():p}`}async _genNext(){let t=this._gen;t.step===1?(this._g({step:2}),t.dashboards||this._loadDashboards()):this._g({step:3})}async _loadDashboards(){try{let t=await this.hass.callWS({type:"lovelace/dashboards/list"}),e=[{url_path:null,title:"Overview",mode:"storage"},...t.map(s=>({id:s.id,url_path:s.url_path,title:s.title||s.url_path,mode:s.mode}))];await Promise.all(e.filter(s=>s.mode!=="yaml").map(async s=>{try{let i=await this.hass.callWS({type:"lovelace/config",url_path:s.url_path});s.views=i?.views?.length??0}catch(i){i?.code==="config_not_found"?s.auto=!0:s.mode=s.mode||"unknown"}})),this._g({dashboards:e})}catch(t){this._g({dashboards:[],error:`Couldn't list dashboards: ${L(t)}`})}}_genDash(){let t=this._gen;return t.dashboards?.find(e=>(e.url_path??"")===(t.existing??"\0"))}_genRooms(){let t=this._gen;return r`
      <div class="muted small" style="padding:0 4px">Pick a card for each room and drag ☰ to set the order.</div>
      <div class="sect">Set all</div>
      <div class="chips">${V.filter(e=>e.id!=="none").map(e=>r`<button class="setall"
        @click=${()=>this._g({rooms:this._gen.rooms.map(s=>({...s,type:e.id}))})}>${this._genThumb(e.id,"#ffb469")}${e.short}</button>`)}</div>
      <div class="sect">Rooms (top to bottom)</div>
      <div class="genlist">${ne(t.rooms,e=>e.id,(e,s)=>{let i=this.s._rs(e.id);return r`<div class="roomrow ${e.type==="none"?"out":""}" data-key=${e.id}
          style="--sc:${T(this.s.scene(i?.current_scene_id))}">
          <button class="handle" aria-label="Move ${this.s._roomName(e.id)} (drag, or arrow keys)"
            @keydown=${n=>this._genKeyMove(n,e.id)}
            @pointerdown=${n=>oe(n,{onDrop:a=>this._genOrder(a)})}><ha-icon icon="mdi:drag"></ha-icon></button>
          <div class="txt"><div class="name">${this.s._roomName(e.id)}</div></div>
          <button class="typebtn" aria-label="Card for ${this.s._roomName(e.id)}: ${V.find(n=>n.id===e.type).label}" @click=${()=>this._genSheet=s}>
            ${this._genThumb(e.type,T(this.s.scene(i?.current_scene_id)))}<span>${V.find(n=>n.id===e.type).short}</span><ha-icon icon="mdi:chevron-down"></ha-icon></button>
        </div>`})}</div>
      ${t.rooms.length?p:r`<div class="muted small">Set up a room first.</div>`}
      ${Ys(this.hass.config?.version)?r`<div class="sect">Cards</div>
        <button class="choice ${t.automatic?"":"on"}" @click=${()=>this._g({automatic:!1})}><span class="rdot"></span>
          <span><b>Fixed cards</b><div class="muted small">Edit them one by one in the dashboard editor later</div></span></button>
        <button class="choice ${t.automatic?"on":""}" data-automatic @click=${()=>this._g({automatic:!0})}><span class="rdot"></span>
          <span><b>Add as an automatic section</b><div class="muted small">Updates by itself when you add or change rooms; new rooms get a room button</div></span></button>`:p}`}_genOrder(t){let e=new Map(this._gen.rooms.map(s=>[s.id,s]));this._g({rooms:t.map(s=>e.get(s)).filter(Boolean)})}async _genKeyMove(t,e){let s=re(t,this._gen.rooms.map(a=>a.id),e);if(!s)return;let i=this.s.host.renderRoot.querySelector(".genlist"),n=Ae(i);this._genOrder(s),await this.s.host.updateComplete,Ee(i,n),i.querySelector(`[data-key="${e}"] .handle`)?.focus()}_genWhere(){let t=this._gen,e=this._genDash();return r`
      <button class="choice ${t.dest==="new"?"on":""}" @click=${()=>this._g({dest:"new",error:void 0})}><span class="rdot"></span>
        <span><b>New dashboard</b><div class="muted small">Gets its own place in the sidebar</div></span></button>
      ${t.dest==="new"?r`<label class="field">Name<input class="fieldbig" type="text" .value=${t.name} @input=${s=>this._g({name:s.target.value})} /></label>
        <div class="glist"><div class="rowi"><div class="txt"><div class="name">Show in sidebar</div></div>
          <button class="sw" aria-pressed=${t.sidebar?"true":"false"} aria-label="Show in sidebar" @click=${()=>this._g({sidebar:!t.sidebar})}><span></span></button></div></div>`:p}
      <button class="choice ${t.dest==="tab"?"on":""}" @click=${()=>this._g({dest:"tab",error:void 0})}><span class="rdot"></span>
        <span><b>New tab in an existing dashboard</b><div class="muted small">Your other tabs stay exactly as they are</div></span></button>
      ${t.dest==="tab"?r`
        ${t.dashboards?r`<div class="glist">${t.dashboards.map(s=>{let i=s.mode==="yaml"||s.mode==="unknown",n=(s.url_path??"")===(t.existing??"\0");return r`<button class="rowi ${n?"selrow":""}" ?disabled=${i} @click=${()=>this._g({existing:s.url_path??"",takeOver:!1})}>
            <div class="txt"><div class="name">${s.title}</div><div class="sub">${i?s.mode==="yaml"?"Edited in YAML, can't add a tab":"Couldn't read this dashboard":s.auto?"Made automatically by Home Assistant":`${s.views??0} tab${s.views===1?"":"s"}`}</div></div>
            ${n?r`<ha-icon icon="mdi:check"></ha-icon>`:p}</button>`})}</div>`:r`<div class="muted small">Loading dashboards…</div>`}
        ${e?.auto?r`<div class="confirm"><div class="name" style="white-space:normal">Take control of ${e.title}?</div>
          <div class="sub">This dashboard is still made automatically. Adding a tab saves it as your own, so new devices are no longer added to it by themselves. Undo puts it back.</div>
          <label class="row small"><input type="checkbox" .checked=${!!t.takeOver} @change=${s=>this._g({takeOver:s.target.checked})} />Yes, take control</label></div>`:p}
        <label class="field">Tab name<input class="fieldbig" type="text" .value=${t.tab} @input=${s=>this._g({tab:s.target.value})} /></label>`:p}`}_genDestText(){let t=this._gen;return t.dest==="new"?`New dashboard "${t.name.trim()}"`:`"${t.tab.trim()}" tab in ${this._genDash()?.title||"?"}`}_genCheck(){let t=this._gen,e=t.rooms.filter(s=>s.type!=="none");return r`
      <div class="glist">
        <div class="rowi"><div class="txt"><div class="name">Where</div><div class="sub">${this._genDestText()}</div></div></div>
        <div class="rowi"><div class="txt"><div class="name">Cards</div><div class="sub" style="white-space:normal">${e.length} room${e.length===1?"":"s"}: ${e.map(s=>this.s._roomName(s.id)).join(", ")}</div></div></div>
        <div class="rowi"><div class="txt"><div class="name">Layout</div><div class="sub">${t.automatic?"Sections view, one automatic section called Lights":"Sections view, one section called Lights"}</div></div></div>
      </div>
      <div class="sect">Preview</div>
      <div class="dgrid">${e.map(s=>this._genMini(s.id,s.type))}</div>
      <div class="muted small" style="padding:0 4px">Nothing else on your dashboards is changed. You can undo straight after.</div>`}_genThumb(t,e){if(t==="none")return r`<span class="thumb none">—</span>`;let s=12/V.find(i=>i.id===t).cols;return r`<span class="thumb">${Array.from({length:s},(i,n)=>r`<i style="width:${100/s}%;background:${n===0?`color-mix(in srgb, ${e} 70%, var(--a-offBg))`:"var(--a-offBg)"}"></i>`)}</span>`}_genPreview(t,e){let s=this.s._rs(e),i=this.s.scene(s?.current_scene_id),n=`--sc:${T(i)}`,a=this.s._roomName(e),c=this._genIcon(e),l=i?.name||"Bright",d=`${l} \xB7 60%`,h=(s?.favourites||[]).map(f=>this.s.scene(f)).filter(Boolean).slice(0,3),u=f=>r`<i class="sel">Auto</i>${h.slice(0,f).map(v=>r`<i style="--o:${T(v)}">${v.name}</i>`)}`,g=(f,v)=>Array.from({length:f},()=>r`<span class="ghost" style="grid-column:span ${v}"></span>`),b=r`<span class="b"><ha-icon icon=${c}></ha-icon></span>`,m=r`<span class="pl">${le}</span>`;switch(t){case"bri":return r`<div class="pc bri" style="grid-column:span 12;${n}"><span class="fill"></span>${b}<span class="tx"><div class="n">${a}</div><div class="sub">${d}</div></span>${m}</div>`;case"room":return r`<div class="pc on" style="grid-column:span 6;${n}">${b}<span class="tx"><div class="n">${a}</div><div class="sub">${d}</div></span>${m}</div>${g(1,6)}`;case"tog":return r`<div class="pc on tog" style="grid-column:span 3;${n}"><span class="bulbmini">${Xs}</span><span class="n">${a}</span><span class="st">On</span></div>${g(3,3)}`;case"itog":return r`<div class="pc on tog" style="grid-column:span 3;${n}" title=${a}><ha-icon class="ri" icon=${c}></ha-icon></div>${g(3,3)}`;case"hue":return r`<div class="pc on hue" style="grid-column:span 12;${n}"><div class="r">${b}<span class="tx"><div class="n">${a}</div><div class="sub">Auto · ${l}</div></span>${m}</div>
        <div class="cs">${u(3)}</div><div class="bar2"><span>Brightness 60%</span></div></div>`;case"huec":return r`<div class="pc on" style="grid-column:span 12;${n}">${b}<span class="tx" style="flex:none;width:70px"><div class="n">${a}</div><div class="sub">${l}</div></span><div class="cs" style="flex:1;min-width:0">${u(2)}</div>${m}</div>`;case"scenes":{let f=[r`<i class="sel"><b class="cal"></b>Auto</i>`,...h.slice(0,5).map(v=>r`<i style="--o:${T(v)}">${v.name}</i>`)];return r`<div class="pc on scenes" style="grid-column:span 12;${n}">
          <div class="pc bri inner"><span class="fill"></span>${b}<span class="tx"><div class="n">${a}</div><div class="sub">${d}</div></span>${m}</div>
          <div class="sbg">${f}</div>${h.length>5?r`<div class="pdots"><i class="on"></i><i></i></div>`:p}</div>`}default:return r`<div class="leave">Not on the dashboard</div>`}}_genTypeSheet(){let t=this._genSheet,e=this._gen.rooms[t];if(!e)return p;let s=()=>this._genSheet=void 0;return r`<lm-dialog heading="Card for ${this.s._roomName(e.id)}" @closed=${s}>
      ${V.map(i=>r`<button class="opt ${i.id===e.type?"sel":""}" aria-pressed=${i.id===e.type?"true":"false"}
          @click=${()=>{this._g({rooms:this._gen.rooms.map((n,a)=>a===t?{...n,type:i.id}:n)}),s()}}>
        <span class="top"><span class="radio"></span><b>${i.label}</b><small>${i.size}</small></span>
        <span class="stage">${this._genPreview(i.id,e.id)}</span><span class="why">${i.why}</span></button>`)}
    </lm-dialog>`}_genIcon(t){let e=this.s.room(t);return e?this.s._roomIcon(e):"mdi:sofa-outline"}_genMini(t,e){let s=this.s._rs(t),n=`grid-column:span ${V.find(c=>c.id===e).cols};--sc:${T(this.s.scene(s?.current_scene_id))}`,a=r`<span class="n">${this.s._roomName(t)}</span>`;switch(e){case"bri":return r`<div class="mc bri" style=${n}><span class="fill"></span><span class="b"></span>${a}<span class="pl">${le}</span></div>`;case"room":return r`<div class="mc on" style=${n}><span class="b"></span>${a}<span class="pl">${le}</span></div>`;case"tog":return r`<div class="mc on tog" style=${n}><span class="bulbmini">${Xs}</span><span class="n" style="font-size:10px">${this.s._roomName(t)}</span></div>`;case"itog":return r`<div class="mc on tog" style=${n} title=${this.s._roomName(t)}><ha-icon class="ri" icon=${this._genIcon(t)}></ha-icon></div>`;case"hue":return r`<div class="mc on hue" style=${n}><div class="r"><span class="b"></span>${a}<span class="pl">${le}</span></div><div class="cs"><i></i><i></i><i></i><i></i></div><div class="bar"></div></div>`;case"huec":return r`<div class="mc on" style=${n}><span class="b"></span><span class="n" style="flex:none;width:56px">${this.s._roomName(t)}</span><span class="cs" style="flex:1"><i></i><i></i><i></i></span><span class="pl">${le}</span></div>`;case"scenes":return r`<div class="mc on hue" style=${n}><div class="r"><span class="b"></span>${a}<span class="pl">${le}</span></div><div class="cs"><i></i><i></i><i></i></div><div class="cs"><i></i><i></i><i></i></div></div>`;default:return p}}_genView(t,e){let s=this._gen;if(s.automatic){let n={type:qs,title:"Lights",card:"room",rooms:s.rooms.map(a=>({room:a.id,card:a.type}))};return{title:t,path:e,type:"sections",max_columns:4,sections:[{strategy:n}]}}let i=Gs(s.rooms.filter(n=>n.type!=="none").map(n=>Ks(this.s._rs(n.id).select_entity,n.type)).filter(Boolean));return{title:t,path:e,type:"sections",max_columns:4,sections:[{type:"grid",cards:[{type:"heading",heading:"Lights"},...i]}]}}async _genCreate(){let t=this._gen;this._g({busy:!0,error:void 0});try{if(t.dest==="new"){let e=await this.hass.callWS({type:"lovelace/dashboards/list"}),s=new Set([...e.map(c=>c.url_path),"lovelace","config","energy","map","logbook","history"]),i=`lights-${Js(t.name)}`.replace(/^lights-lights$/,"lights-dashboard"),n=i;for(let c=2;s.has(n);c++)n=`${i}-${c}`;let a=await this.hass.callWS({type:"lovelace/dashboards/create",url_path:n,title:t.name.trim(),icon:"mdi:lightbulb-group",show_in_sidebar:t.sidebar,require_admin:!1,mode:"storage"});await this.hass.callWS({type:"lovelace/config/save",url_path:n,config:{views:[this._genView(t.tab.trim()||"Lights","lights")]}}),this._g({busy:!1,step:4,undo:{kind:"dashboard",id:a.id},open:`/${n}/lights`})}else{let e=t.existing||null,s=null;try{s=await this.hass.callWS({type:"lovelace/config",url_path:e})}catch(d){if(d?.code!=="config_not_found")throw d}let i=s?.views?[...s.views]:[],n=new Set(i.map(d=>d.path)),a=Js(t.tab),c=a;for(let d=2;n.has(c);d++)c=`${a}-${d}`;let l={...s||{},views:[...i,this._genView(t.tab.trim(),c)]};await this.hass.callWS({type:"lovelace/config/save",url_path:e,config:l}),this._g({busy:!1,step:4,undo:{kind:"tab",url_path:e,before:s,after:l},open:`/${e||"lovelace"}/${c}`})}}catch(e){this._g({busy:!1,error:`Couldn't create it: ${L(e)}`})}}async _genUndo(){let t=this._gen?.undo;if(t)try{if(t.kind==="dashboard")await this.hass.callWS({type:"lovelace/dashboards/delete",dashboard_id:t.id});else{let e=await this.hass.callWS({type:"lovelace/config",url_path:t.url_path});if(JSON.stringify(e)!==JSON.stringify(t.after)){this._g({error:"The dashboard was changed after this, so it wasn't undone. Remove the tab in the dashboard editor instead."});return}t.before?await this.hass.callWS({type:"lovelace/config/save",url_path:t.url_path,config:t.before}):await this.hass.callWS({type:"lovelace/config/delete",url_path:t.url_path})}this._gen=void 0,this.s._showToast("Dashboard change undone")}catch(e){this._g({error:`Undo failed: ${L(e)}`})}}_genDone(){let t=this._gen,e=t.rooms.filter(s=>s.type!=="none").length;return r`<div class="gdone">
      <div class="okbadge"><ha-icon icon="mdi:check"></ha-icon></div>
      <h2>Dashboard ready</h2>
      <div class="muted small">${this._genDestText()} was created with ${e} card${e===1?"":"s"}.</div>
      ${t.error?r`<div class="hint row"><span class="grow small">${t.error}</span></div>`:p}
      <div class="row"><button class="btn" @click=${()=>this._genUndo()}>Undo</button>
        <button class="btn primary" @click=${()=>{let s=t.open;this._gen=void 0,history.pushState(null,"",s),window.dispatchEvent(new CustomEvent("location-changed",{detail:{replace:!1}}))}}>Open it</button></div>
      <button class="linkbtn small" @click=${()=>this._gen=void 0}>Back to Light Manager</button>
    </div>`}};M(Be,["_gen","_genSheet"]);var Qs=o=>Array.isArray(o)&&o.length===3&&o.every(t=>typeof t=="number"&&Number.isFinite(t)&&t>=0&&t<=255),Ii=o=>typeof o=="string"&&/^#[0-9a-f]{6}$/i.test(o);function Ut(o,t=""){if(Array.isArray(o)){for(let e=0;e<o.length;e++){let s=Ut(o[e],`${t}[${e}]`);if(s)return s}return}if(!(!o||typeof o!="object"))for(let[e,s]of Object.entries(o)){let i=t?`${t}.${e}`:e;if(s==null)continue;if(e==="palette"||e==="recent_colours"){if(!Array.isArray(s)||!s.every(Qs))return i;continue}if(e==="rgb_color"){if(!Qs(s))return i;continue}if((e==="color"||e==="colour")&&typeof s=="string"){if(!Ii(s))return i;continue}let n=Ut(s,i);if(n)return n}}var Ui=[{icon:"mdi:sofa-outline",name:"Rooms",text:"Choose \u201CSet up more rooms\u201D and check which lights to include from each area."},{icon:"mdi:calendar-clock",name:"Plans",text:"Pick a daily plan or a default scene. Choose \u201CNo plan\u201D for manual control."},{icon:"mdi:palette",name:"Scenes",text:"Choose a scene in a room. Auto restores its plan or default. Star scenes for all rooms in Scenes, or set favourites and card order in one room."},{icon:"mdi:light-switch",name:"Controls",text:"Link a switch, remote, sensor or TV to a room. You can also use scene entities in automations."},{icon:"mdi:view-dashboard-outline",name:"Dashboard",text:"Choose \u201CMake a dashboard\u201D to add room cards."}],Wi=[["mdi:gesture-swipe-horizontal","Drag a room sideways to dim it."],["mdi:undo-variant","Find Undo and Restore defaults in Settings."]],Ft={rooms:"Rooms",scenes:"Scenes",schedules:"Daily plans",bindings:"Controls"};function It(o){return o.skipped+o.ignored_settings.length}var De=class extends E{constructor(){super(...arguments);this._fileRead=0;this._guideChecked=!1}_openHelp(){this._helpOpen=!0;let e=this.s._config;e&&!e.settings?.guide_seen&&(this.s._config={...e,settings:{...e.settings,guide_seen:!0}},this.hass.callWS({type:"light_manager/settings",guide_seen:!0}).catch(()=>{}))}_renderSettings(){let e=this.s._config.settings||{},s=l=>this.s._ws({type:"light_manager/settings",...l},"Setting not saved"),i=(l,d)=>r`<div class="rowi">
      <span class="ic"><ha-icon icon=${d==="fade_on"?"mdi:lightbulb-on-outline":"mdi:lightbulb-off-outline"}></ha-icon></span>
      <div class="txt"><div class="name">${l}</div><div class="sub">Default; rooms can override</div></div>
      <input type="number" style="width:84px" min="0" step="0.5" aria-label=${l} .value=${String(e[d]??1)}
        @change=${h=>{let u=Math.max(0,Number(h.target.value)||0);h.target.value=String(u),s({[d]:u})}} />
      <span class="val">s</span></div>`,n=(l,d,h,u)=>r`<div class="rowi wrapi">
      <span class="ic"><ha-icon icon=${d}></ha-icon></span>
      <div class="txt"><div class="name">${h}</div><div class="sub">${u}</div></div>
      <div class="seg mini" role="radiogroup" aria-label=${h}>${[["scene","Give them the room's scene"],["leave","Leave them as they come on"]].map(([g,b])=>r`<button role="radio" aria-checked=${(e[l]||"scene")===g} class=${(e[l]||"scene")===g?"on":""}
          @click=${()=>{this.s._config={...this.s._config,settings:{...e,[l]:g}},s({[l]:g})}}>${b}</button>`)}</div></div>`,a={restore:"Undo restore defaults",import:"Undo last import"}[this.s._config.undo_kind||""]||"Undo last import or restore",c=this.s._config.version||"";return r`
      <div class="sect">General</div>
      <div class="glist">${i("Fade on","fade_on")}${i("Fade off","fade_off")}</div>
      <div class="glist">
        ${n("switch_on_ha","mdi:home-assistant","Switched on from Home Assistant","Dashboards, automations, scripts and voice assistants connected to Home Assistant.")}
        ${n("switch_on_outside","mdi:remote","Switched on outside Home Assistant","When lights are turned on from outside Home Assistant, for example the Hue app, a remote paired straight to the lights, or a voice assistant or other service linked to them directly.")}
      </div>
      <div class="glist"><button class="rowi" @click=${()=>{this.s._settingsOpen=!1,this.v.dashboard._startGen()}}><span class="ic"><ha-icon icon="mdi:view-dashboard-outline"></ha-icon></span>
        <div class="txt"><div class="name">Make a dashboard</div><div class="sub">Light Manager cards for your rooms, in three steps</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button></div>
      ${this._renderHealth()}
      <div class="sect">Backup</div>
      <div class="glist">
        <button class="rowi" @click=${()=>this._export()}><span class="ic"><ha-icon icon="mdi:cloud-upload-outline"></ha-icon></span>
          <div class="txt"><div class="name">Export settings</div><div class="sub">Rooms, scenes, plans and controls as a file</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>
        <label class="rowi" style="cursor:pointer"><span class="ic"><ha-icon icon="mdi:restore"></ha-icon></span>
          <div class="txt"><div class="name">Import settings</div><div class="sub">Replace everything with an exported file</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon>
          <input type="file" accept="application/json,.json" hidden @change=${l=>this._readImport(l)} /></label>
        ${this.s._config.can_undo_import?r`<button class="rowi" @click=${()=>this._undoImport()}><span class="ic"><ha-icon icon="mdi:undo"></ha-icon></span>
          <div class="txt"><div class="name">${a}</div><div class="sub">Puts back the setup from before it</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>`:p}
      </div>
      ${this._importPreview?this._renderImport(this._importPreview.report):p}
      <div class="sect">Defaults</div>
      ${this._confirmRestore?r`<div class="confirm">
          <div class="name" style="white-space:normal">Restore default scenes and plans?</div>
          <div class="sub">Resets the built-in scenes and daily plans to the latest defaults and brings back any you deleted. Your rooms, room settings and your own scenes and plans stay as they are. You can undo this.</div>
          <div class="row"><span class="grow"></span>
            <button class="btn" @click=${()=>this._confirmRestore=!1}>Cancel</button>
            <button class="btn primary" @click=${()=>this._restoreDefaults()}>Restore</button></div>
        </div>`:r`<div class="glist"><button class="rowi" @click=${()=>this._confirmRestore=!0}><span class="ic"><ha-icon icon="mdi:backup-restore"></ha-icon></span>
            <div class="txt"><div class="name">Restore default scenes and plans</div><div class="sub">Keeps your rooms and your own scenes and plans</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button></div>`}
      <div class="sect">Help</div>
      <div class="glist">
        <button class="rowi" @click=${()=>this._openHelp()}>
          <span class="ic"><ha-icon icon="mdi:help-circle-outline"></ha-icon></span><div class="txt"><div class="name">Getting started</div><div class="sub">Five steps to set up Light Manager</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>
        ${c?r`<div class="rowi"><span class="ic"><ha-icon icon="mdi:information-outline"></ha-icon></span><div class="txt"><div class="name">Version</div></div><span class="val">${c}</span></div>`:p}
      </div>`}_renderHealth(){let e=this.s._config.status,s=(e.networks||[]).filter(a=>a.lights>0);if(!s.length)return p;let i=e.scene_flags||[],n=a=>a==="healthy"?"mdi:check-network-outline":a==="strained"?"mdi:speedometer-slow":"mdi:alert-outline";return r`<div class="sect">Network health</div>
      <div class="glist nethealth">${s.map(a=>{let c=a.state!=="healthy"||a.throttled,l=i.filter(d=>d.network===a.id);return r`<div class="rowi wrapi" data-net=${a.id}>
          <span class="ic ${c?"busy":""}"><ha-icon icon=${n(a.state)}></ha-icon></span>
          <div class="txt"><div class="name">${a.name}</div><div class="sub" data-netline>${ys(a)}</div>
            ${l.length?r`<div class="sub netflag">Changing scenes sending the most while it was busy:</div>`:p}
            ${l.map(d=>r`<div class="sub netflag">${ws(d,d.scene_name||this.s.scene(d.scene_id)?.name||"A scene")}</div>`)}</div>
          <span class="val netstate ${c?"busy":""}">${a.throttled&&a.state==="healthy"?"Recovering":xs[a.state]}</span></div>`})}
        <div class="rowi"><div class="txt"><div class="sub">Light Manager only counts its own commands, so other traffic can make a network busy too.
          Some bulbs report late or only when asked; for those it goes by whether commands get through and whether other devices drop out.
          When a network is busy, only changing scenes are slowed; picking scenes, switches and cards never wait.</div></div></div>
      </div>`}updated(){this.s._config&&!this._guideChecked&&(this._guideChecked=!0,this.s._config.settings?.guide_seen||this._openHelp())}_renderHelp(){let e=()=>this._helpOpen=!1;return r`<lm-dialog heading="Getting started" @closed=${e}>
      <div class="guide">
        <p class="glede">Five steps to run your lights room by room:</p>
        <ol class="hsteps">${Ui.map((s,i)=>r`<li>
          <span class="gic"><ha-icon icon=${s.icon}></ha-icon></span>
          <div class="txt"><div class="gname">${i+1}. ${s.name}</div><div class="gtext">${s.text}</div></div>
        </li>`)}</ol>
        <div class="gtips"><div class="gname">Tips</div>
          ${Wi.map(([s,i])=>r`<div class="gtip"><ha-icon icon=${s}></ha-icon><span>${i}</span></div>`)}</div>
      </div>
      <div slot="footer" class="row grow"><button class="btn primary gotit" @click=${e}>Got it</button></div>
    </lm-dialog>`}async _restoreDefaults(){this._confirmRestore=!1;let e=await this.s._ws({type:"light_manager/restore_defaults"},"Defaults not restored");if(!e)return;let s=[`${e.scenes_reset+e.scenes_added.length} default scenes reset${e.scenes_added.length?` (${e.scenes_added.join(", ")} added)`:""}`,`${e.plans_reset+e.plans_added.length} plans${e.plans_added.length?` (${e.plans_added.join(", ")} added)`:""}`,...e.scenes_removed.length||e.plans_removed.length?[`removed ${[...e.scenes_removed,...e.plans_removed].join(", ")}`]:[],...e.plans_renamed.length?[`renamed ${e.plans_renamed.join(", ")}`]:[],...e.rooms_moved.length?[`${e.rooms_moved.join(", ")} moved to Everyday`]:[],...e.scenes_kept.length?[`kept ${e.scenes_kept.map(i=>`${i.name} (${i.why})`).join(", ")}`]:[],`favourites reset in ${e.favourites_reset} room${e.favourites_reset===1?"":"s"}`];this.s._showToast(`Defaults restored: ${s.join("; ")}.`,()=>this._restoreCopy(e.undo_id))}async _export(){let e=await this.s._ws({type:"light_manager/export"},"Export failed");if(!e)return;let s=new Blob([JSON.stringify(e,null,2)],{type:"application/json"}),i=document.createElement("a");i.href=URL.createObjectURL(s),i.download=`light-manager-${new Date().toISOString().slice(0,10)}.json`,i.click(),setTimeout(()=>URL.revokeObjectURL(i.href),1e3)}_renderImport(e){let s=It(e);return r`<div class="confirm" data-backup-preview>
      <strong>${e.can_apply?"Replace your configuration?":"This file needs fixing"}</strong>
      <table class="small"><thead><tr><th scope="col" style="text-align:left">Section</th><th scope="col">Now</th>
        <th scope="col">To import</th></tr></thead><tbody>
        ${Object.keys(Ft).map(i=>r`<tr>
          <td>${Ft[i]}</td><td style="text-align:center">${Object.keys(this.s._config[i]).length}</td>
          <td style="text-align:center">${e.counts[i]}</td></tr>`)}
      </tbody></table>
      ${s?r`<div role="alert" class="sub">
        <strong>${s} ${s===1?"item will":"items will"} be skipped</strong>
        <ul style="margin:6px 0;padding-inline-start:20px;overflow-wrap:anywhere">
          ${e.skipped_items.map(i=>r`<li>${Ft[i.collection]} · ${i.name}</li>`)}
          ${e.ignored_settings.map(i=>r`<li>Settings · ${i}</li>`)}
        </ul>
        ${e.can_apply?"Review these items before continuing.":"A section has no valid items. Correct the file and select it again."}
      </div>`:p}
      ${e.can_apply?r`<div class="sub">The current setup becomes your new Undo copy.
        ${this.s._config?.can_undo_import?"This replaces the previous copy.":""}</div>`:p}
      <div class="row"><span class="grow"></span>
        <button class="btn" @click=${()=>this._importPreview=void 0}>Cancel</button>
        ${e.can_apply?r`<button class="btn primary" @click=${()=>this._doImport()}>
          ${s?"Skip and replace":"Replace"}</button>`:p}
      </div>
    </div>`}async _readImport(e){let s=e.target,i=s.files?.[0];if(s.value="",!i)return;let n=++this._fileRead;this._importPreview=void 0;try{let a=JSON.parse(await i.text());if(n!==this._fileRead)return;if(a?.format!=="light_manager")throw new Error("Invalid export");let c=Ut(a);if(c){this.s._showToast(`That file has a colour Light Manager can't use (${c})`);return}let l=await this.s._ws({type:"light_manager/import_preview",data:a},"Cannot preview backup");n===this._fileRead&&l?.counts&&(this._importPreview={data:a,report:l})}catch{n===this._fileRead&&this.s._showToast("That file isn't a Light Manager export")}}async _doImport(){let e=this._importPreview;if(!e?.report.can_apply)return;this._importPreview=void 0;let s=await this.s._ws({type:"light_manager/import",data:e.data,allow_partial:It(e.report)>0},"Import failed");if(!s?.counts)return;let i=It(s);this.s._showToast(i?`Imported with ${i} ${i===1?"item":"items"} skipped`:"Configuration imported",()=>this._restoreCopy(s.undo_id))}async _restoreCopy(e){let s=await this.s._ws({type:"light_manager/import",undo:!0,undo_id:e},"Couldn't undo");return s?s.undone===!0?!0:(this.s._showToast("The configuration was not restored"),!1):!1}async _undoImport(){let{undo_kind:e,undo_id:s}=this.s._config;await this._restoreCopy(s)&&this.s._showToast(e==="restore"?"Restore defaults undone":e==="import"?"Import undone":"Undone")}};M(De,["_importPreview","_confirmRestore","_helpOpen"]);var Zs=D`
      :host {
        display: block; min-height: 100vh; background: var(--lm-bg); font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif);
        --a-bg: #f4f4f2; --a-text: #1f1f1f; --a-sub: #5f6368; --a-offBg: #e6e6e3; --a-offBadge: #f7f7f5; --a-onText: #2a1a08;
        --a-swOn: #1f1f1f; --a-swOff: #c4c4c0; --a-selBg: #1f1f1f; --a-selText: #ffffff; --a-chipBg: rgba(255, 255, 255, 0.6);
        --a-group: #ffffff; --a-divider: #ecece9; --a-danger: #b3261e; --mix: 48%; --warmDeep: #2a1a08; --sc: #ffb469;
      }
      :host(.dark) {
        --a-bg: #141416; --a-text: #ececec; --a-sub: #a8abb0; --a-offBg: #26272b; --a-offBadge: #33353a; --a-onText: #ffe6c7;
        --a-swOn: #ffb469; --a-swOff: #4a4c52; --a-selBg: #ffb469; --a-selText: #2a1a08; --a-chipBg: rgba(255, 255, 255, 0.08);
        --a-group: #1d1e21; --a-divider: #2a2b2f; --a-danger: #ff8a80; --mix: 30%; color-scheme: dark;
      }
      /* ---- design A: app bar, tabs, pills, chips, grouped lists ---- */
      .appbar { display: flex; align-items: center; gap: 10px; padding: 14px 16px 6px; max-width: 720px; margin: 0 auto; }
      .appbar .t { font-size: 20px; font-weight: 700; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .appbar .t.editable { cursor: text; }
      .ib { width: 40px; height: 40px; border-radius: 50%; background: var(--a-offBg); color: var(--a-text); display: flex; align-items: center; justify-content: center; flex: none; }
      .ib ha-icon { --mdc-icon-size: 20px; }
      /* the tab bar lines up with the content below it (main: 720px wide with 16px, on phones 12px, side padding) */
      .navtabs { display: flex; gap: 4px; padding: 4px; margin: 4px max(16px, calc((100% - 688px) / 2)) 0; border-radius: 24px; background: var(--a-offBg);
        position: sticky; top: 6px; z-index: 5; box-shadow: 0 0 0 6px var(--lm-bg); }
      .navtabs button { flex: 1; height: 36px; border-radius: 18px; font-size: 13px; font-weight: 500; display: flex; align-items: center; justify-content: center; gap: 4px; min-width: 0; }
      .navtabs button.sel { background: var(--a-selBg); color: var(--a-selText); font-weight: 700; }
      .sect { font-size: 11px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--a-sub); margin: 8px 4px 0; display: flex; align-items: center; gap: 8px; min-height: 32px; }
      .sect .grow { flex: 1; }
      .add { height: 32px; border-radius: 16px; background: var(--a-selBg); color: var(--a-selText); font-size: 13px; font-weight: 600; padding: 0 12px 0 8px;
        display: inline-flex; align-items: center; gap: 4px; text-transform: none; letter-spacing: 0; flex: none; }
      .add.plain { background: var(--a-offBg); color: var(--a-text); padding: 0 12px; }
      .add ha-icon { --mdc-icon-size: 18px; }
      .pill { display: flex; align-items: center; gap: 10px; min-height: 56px; border-radius: 28px; padding: 6px; position: relative; overflow: hidden;
        background: var(--a-offBg); color: var(--a-text); width: 100%; text-align: left; }
      .pill.tall { min-height: 64px; border-radius: 32px; }
      .pill.center { justify-content: center; gap: 6px; font-weight: 600; font-size: 14px; }
      .pill.off { opacity: 0.55; }
      .tinted { background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-onText); }
      .badge { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; position: relative;
        background: var(--a-offBadge); color: var(--a-sub); }
      .badge ha-icon { --mdc-icon-size: 22px; }
      .badge.lit { background: var(--sc); color: var(--warmDeep); }
      .txt { min-width: 0; flex: 1; position: relative; line-height: 1.3; }
      .name { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .txt .sub { font-size: 13px; opacity: 0.78; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .fill { position: absolute; left: 0; top: 0; bottom: 0; width: var(--lvl, 60%); background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); pointer-events: none; }
      .is-off .fill { opacity: 0; }
      .is-off .badge.lit { background: var(--a-offBadge); color: var(--a-sub); }
      .drag { touch-action: pan-y; user-select: none; -webkit-user-select: none; }
      .drag:not(.is-off) .txt { color: var(--a-onText); }
      .pwr { margin-left: auto; width: 44px; height: 44px; border-radius: 50%; background: var(--a-offBadge); color: var(--a-sub); display: flex; align-items: center; justify-content: center; flex: none; position: relative; }
      .drag:not(.is-off) .pwr { background: var(--sc); color: var(--warmDeep); }
      /* Plain room icon, palette + cog + power round buttons; the name ellipsises first */
      .roompill { gap: 8px; cursor: pointer; }
      .roompill .pwr { margin-left: 0; }
      .act { width: 40px; height: 40px; border-radius: 50%; background: var(--a-chipBg); color: inherit; display: flex; align-items: center; justify-content: center; flex: none; position: relative; padding: 0; }
      .act ha-icon { --mdc-icon-size: 20px; }
      .drag:not(.is-off) .act { color: var(--a-onText); }
      /* u1: one "on" look in light and dark, from the scene's dot colour (look.tintVars): the row or block is tinted
         (light: a pale version of the light, dark: a dark one, so 5000K is cool blue-grey and 2200K amber), the
         brightness fill a step stronger, the room icon filled with the colour (glowing in dark) and power solid
         (black in light, orange in dark). Off: a white card, an outlined icon. */
      .ontint { --tint: var(--tl); --tintf: var(--tlf); }
      :host(.dark) .ontint { --tint: var(--td); --tintf: var(--tdf); }
      .roompill { background: var(--a-group); }
      .roompill:not(.is-off) { background: var(--tint); color: var(--a-onText); }
      .roompill .fill { background: var(--tintf); }
      .roompill.is-off .act, .roompill.is-off .pwr { background: var(--a-offBg); color: var(--a-text); }
      .ontint .badge.lit { background: var(--dot); color: #2a1a08; }
      :host(.dark) .ontint:not(.is-off):not(.offstate) .badge.lit { box-shadow: 0 0 14px 1px color-mix(in srgb, var(--dot) 55%, transparent); }
      .ontint.is-off .badge.lit, .ontint.offstate .badge { background: none; color: var(--a-sub); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--a-sub) 40%, transparent); }
      .drag.ontint:not(.is-off) .pwr { background: var(--a-selBg); color: var(--a-selText); }
      /* u2: on a narrow screen a room row keeps only its power button (a tap on the row opens the room page) */
      .roomlist { display: flex; flex-direction: column; gap: 10px; container-type: inline-size; }
      @container (max-width: 600px) { .roompill .act { display: none; } }
      .roompill .planline { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
      .lede { font-size: 13px; line-height: 1.4; color: var(--a-sub); padding: 2px 4px 0; }
      .lede .more { font-size: 13px; opacity: 0.8; margin-top: 4px; }
      .sw { width: 46px; height: 28px; border-radius: 14px; position: relative; flex: none; background: var(--a-swOff); }
      .sw span { position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: left .15s; }
      .sw[aria-pressed="true"] { background: var(--a-swOn); }
      .sw[aria-pressed="true"] span { left: 21px; }
      /* u7: a lighter switch for lists of rows (Controls): outlined track, the knob carries the state */
      .sw.lite { background: transparent; box-shadow: inset 0 0 0 1.5px var(--a-swOff); }
      .sw.lite span { background: var(--a-swOff); box-shadow: none; }
      .sw.lite[aria-pressed="true"] { background: color-mix(in srgb, var(--a-swOn) 12%, transparent); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--a-swOn) 50%, transparent); }
      .sw.lite[aria-pressed="true"] span { background: var(--a-swOn); }
      /* u7 surfaces: white cards for groups you act on (room rows, room page top block, controls), grey for fields and chips */
      .pill.bindrow { background: var(--a-group); }
      .pill.bindrow .badge, .pill.bindrow .flowl .step { background: var(--a-offBg); }
      .flowl, .rowi input { color: var(--a-text); }
      .chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; min-width: 0; }
      .chips::-webkit-scrollbar { display: none; }
      .chips.wrap { flex-wrap: wrap; overflow: visible; }
      .achip { flex: none; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px 0 4px; border-radius: 18px; font-size: 13px; font-weight: 500;
        background: var(--a-chipBg); color: inherit; white-space: nowrap; }
      .achip.plain { padding-left: 12px; }
      .achip.sel { background: var(--a-selBg); color: var(--a-selText); padding-left: 12px; }
      .achip.sel .orb { display: none; }
      /* A selected scene chip is tinted in the scene's own colour with a ring; its orb stays */
      .achip.scenechip.sel { background: color-mix(in srgb, var(--sc) 48%, var(--a-offBg)); color: var(--a-onText); font-weight: 600; padding-left: 4px;
        box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 55%, #3a3330); }
      .achip.scenechip.plain.sel { padding-left: 12px; }
      .achip.scenechip.sel .orb { display: block; }
      :host(.dark) .achip.scenechip.sel { background: color-mix(in srgb, var(--sc) 30%, var(--a-offBg)); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 70%, var(--a-offBg)); }
      .achip.small { height: 32px; font-size: 13px; padding: 0 10px 0 3px; }
      /* u7: chips keep their look but get a 44px touch target */
      .achip { position: relative; }
      .achip::after { content: ""; position: absolute; inset: -4px 0; }
      .achip.small::after { inset: -6px 0; }
      .achip.small.plain { padding-left: 10px; }
      .achip.small .orb { width: 24px; height: 24px; }
      .achip.on-off { background: var(--a-offBg); }
      .achip ha-icon { --mdc-icon-size: 18px; }
      .orb { width: 28px; height: 28px; border-radius: 50%; flex: none; background: radial-gradient(circle at 35% 30%, #fff, var(--sc)); }
      /* u4: in dark the colour dots are smaller and softer, and the timeline bands about 30% dimmer (same order),
         so the cool white of a Bright period isn't the brightest thing on screen */
      :host(.dark) .orb { width: 24px; height: 24px; margin-left: 2px;
        background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--sc) 55%, #fff), color-mix(in srgb, var(--sc) 80%, #000)); }
      :host(.dark) .achip.small .orb { width: 20px; height: 20px; }
      :host(.dark) .orb.big { width: 34px; height: 34px; }
      :host(.dark) .tl > span { filter: brightness(0.7); }
      .big { border-radius: 28px; padding: 14px; display: flex; flex-direction: column; gap: 12px; }
      .big .badge { width: 52px; height: 52px; }
      .big .badge ha-icon { --mdc-icon-size: 24px; }
      .big.offstate { background: var(--a-group); color: var(--a-text); }
      .big.tinted { background: var(--tint); }
      .big.offstate .achip:not(.sel) { background: var(--a-offBg); }
      /* u5: off, the brightness bar is flat and says what it does */
      .big.offstate .bri { background: transparent; box-shadow: inset 0 0 0 1.5px var(--a-swOff); }
      .bri.is-off b { color: var(--a-sub); font-weight: 500; }
      .bri.is-off .bl { display: none; }
      .bri { position: relative; height: 48px; border-radius: 24px; background: var(--a-chipBg); overflow: hidden; }
      .bri .lvl { position: absolute; left: 0; top: 0; bottom: 0; width: var(--lvl, 60%); background: rgba(255,255,255,.92); pointer-events: none; }
      .bri.is-off .lvl { opacity: 0; }
      :host(.dark) .bri .lvl { background: color-mix(in srgb, var(--sc) 45%, transparent); }
      :host(.dark) .ontint .bri .lvl { background: color-mix(in srgb, var(--dot) 20%, var(--tintf)); }
      .bri b, .slider b { position: absolute; left: 16px; top: 0; bottom: 0; display: flex; align-items: center; font-size: 14px; pointer-events: none; }
      .bri b { color: var(--a-onText); }
      .glist { border-radius: 24px; background: var(--a-group); overflow: hidden; }
      .rowi { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 14px; border-top: 1px solid var(--a-divider); width: 100%; text-align: left; }
      .glist > .rowi:first-child, .glist > :first-child > .rowi:first-child { border-top: none; }
      .rowi .ic { width: 32px; height: 32px; border-radius: 50%; background: var(--a-offBg); display: flex; align-items: center; justify-content: center; flex: none; color: var(--a-sub); }
      .rowi .ic ha-icon { --mdc-icon-size: 18px; }
      .rowi .name { font-weight: 500; }
      .rowi .val { font-size: 13px; color: var(--a-sub); white-space: nowrap; min-width: 0; text-align: right; }
      .rowi .chev { --mdc-icon-size: 18px; color: var(--a-sub); transition: transform .15s; }
      .rowi.open .chev { transform: rotate(90deg); }
      .rowi.danger .name { color: var(--a-danger); }
      .rowbody { padding: 4px 14px 16px; display: flex; flex-direction: column; gap: 12px; }
      .tl { position: relative; height: 40px; border-radius: 20px; overflow: hidden; display: flex; background: var(--a-offBg); }
      .tl > span { height: 100%; }
      .tl .now { position: absolute; top: 4px; bottom: 4px; width: 3px; border-radius: 2px; background: var(--a-text); box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--a-bg) 70%, transparent); }
      .tl.empty { align-items: center; justify-content: center; font-size: 13px; color: var(--a-sub); }
      .tticks { display: flex; justify-content: space-between; font-size: 12px; color: var(--a-sub); padding: 0 8px; margin-top: 4px; line-height: 1.2; }
      .grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      @media (min-width: 720px) { .grid2 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
      /* Scene tiles keep their light-mode colours in dark mode too; only the page around them goes dark */
      .tile { border-radius: 24px; padding: 12px 26px 12px 12px; display: flex; flex-direction: column; gap: 4px; min-height: 132px; position: relative; text-align: left;
        color: #2a1a08; background: color-mix(in srgb, var(--sc) 48%, #e6e6e3); }
      .tile .top { display: flex; align-items: center; justify-content: space-between; margin: 0 -14px auto 0; padding-bottom: 8px; gap: 6px; }
      .tile .badge { width: 40px; height: 40px; }
      .tile .badge.lit { color: #2a1a08; }
      .tile .badge ha-icon { --mdc-icon-size: 20px; }
      .tile .star { color: inherit; opacity: 0.85; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; margin: -6px -6px 0 0; flex: none; }
      .tile .star ha-icon { --mdc-icon-size: 18px; }
      .tile .meta { font-size: 13px; }
      .tile .dyn { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; opacity: 0.8; }
      .tile.grad { color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.25); }
      .tile.grad .badge { background: rgba(255,255,255,.3); color: #fff; }
      .tile .name { font-size: 15px; font-weight: 600; white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; line-height: 1.25; }
      /* u3: the text colour and a soft scrim under it come from every colour that can be under the text (tileLayers);
         in dark the whole tile is dimmed a little (TILE_DIM) under the scrim */
      .tile { --scr: var(--scrL, 0); }
      :host(.dark) .tile { --scr: var(--scrD, 0); }
      .tile::after { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
        background: linear-gradient(to top, rgba(var(--scrc), var(--scr)) 0, rgba(var(--scrc), var(--scr)) 52%, rgba(var(--scrc), 0) 80%); }
      :host(.dark) .tile::after { background: linear-gradient(to top, rgba(var(--scrc), var(--scr)) 0, rgba(var(--scrc), var(--scr)) 52%, rgba(var(--scrc), 0) 80%), rgba(0, 0, 0, .14); }
      .tile.txd { --scrc: 255, 255, 255; color: #2a1a08; }
      .tile.txw { --scrc: 0, 0, 0; }
      .tile.txw .name, .tile.txw .meta { color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.3); }
      /* two-tone tiles: main lights on the top half, accent lights below, fading together in the middle */
      .tile { isolation: isolate; overflow: hidden; }
      .tlayer { position: absolute; inset: 0; z-index: -1; background-size: 220% 100% !important; background-position: 0 0; pointer-events: none; }
      .tlayer.topl { -webkit-mask-image: linear-gradient(to bottom, #000 34%, transparent 66%); mask-image: linear-gradient(to bottom, #000 34%, transparent 66%); }
      .tlayer.dyn { animation: tdrift var(--dur, 5s) linear infinite alternate; animation-play-state: paused; }
      .tile.onscreen .tlayer.dyn { animation-play-state: running; }
      lm-scene-picture.scenepic { margin-bottom: 4px; }
      /* Scene editor sections that match the picture */
      .appbar .t small.savestate { display: block; font-size: 11.5px; font-weight: 500; color: var(--a-sub); line-height: 1.2; }
      .appbar .t small.savestate.dirty { color: var(--a-text); font-weight: 600; } /* u4: orange only for things you can tap */
      .psec { border-radius: 20px; background: var(--a-group); padding: 12px; display: flex; flex-direction: column; gap: 10px; scroll-margin-top: 72px; transition: box-shadow .2s; }
      .psec.flash { box-shadow: 0 0 0 2px var(--a-swOn); }
      .psec .sh, .psec > .sh { display: flex; align-items: center; gap: 10px; }
      .sh .dot { width: 30px; height: 30px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.1); }
      .sh .t { flex: 1; min-width: 0; }
      .sh .t b { display: block; font-size: 15px; }
      .sh .t b.small { font-size: 14px; }
      .sh .t small { display: block; font-size: 13px; color: var(--a-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .psec .lbl { font-size: 13px; font-weight: 600; color: var(--a-sub); letter-spacing: .02em; margin-top: 2px; }
      .pchips { display: flex; flex-wrap: wrap; gap: 6px; }
      .pchips button { height: 34px; padding: 0 12px; border-radius: 17px; border: 0; background: var(--a-offBg); color: inherit; font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; }
      .pchips button.on { background: var(--a-selBg); color: var(--a-selText); }
      /* Big numbered swatches and labelled presets */
      .swgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 8px; }
      .bigsw { position: relative; aspect-ratio: 1; border-radius: 16px; border: 0; padding: 0; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(0,0,0,.1); touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
      .bigsw.one { max-width: 64px; }
      .bigsw em { position: absolute; left: 4px; bottom: 4px; font-style: normal; font-size: 10px; font-weight: 700; line-height: 14px; padding: 0 4px; border-radius: 5px; color: rgba(0,0,0,.6); background: rgba(255,255,255,.6); }
      /* the add tile is a swatch-sized dashed square (its own class: the generic .add button style is a 32px pill) */
      .bigsw.addsw { background: transparent; box-shadow: none; border: 1.5px dashed var(--a-swOff); color: var(--a-sub);
        display: flex; align-items: center; justify-content: center; width: 100%; height: auto; }
      .bigsw.lifting { box-shadow: 0 8px 20px rgba(0,0,0,.3); }
      .presets { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      .preset { display: flex; flex-direction: column; gap: 6px; padding: 8px; border-radius: 14px; border: 0; background: var(--a-offBg); color: inherit; font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; min-width: 0; }
      .preset span:last-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .preset .pbar { height: 22px; border-radius: 8px; }
      .preset.on { box-shadow: inset 0 0 0 2px var(--a-selBg); }
      .usedin { display: flex; flex-wrap: wrap; gap: 4px 12px; }
      .usedin .link { border: 0; background: none; padding: 0; font: inherit; color: var(--a-swOn); font-weight: 600; cursor: pointer; }
      .trybar { position: fixed; left: 50%; transform: translateX(-50%); bottom: max(12px, env(safe-area-inset-bottom, 0px)); width: min(560px, calc(100% - 24px)); z-index: 6;
        display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 14px; border-radius: 18px; background: #2a2b2f; color: #f1f1f1; font-size: 13px; box-shadow: 0 6px 20px rgba(0,0,0,.3); }
      .trybar span { flex: 1; }
      .trybar small { opacity: .8; }
      .trybar .btn { background: #ffb469; color: #2a1a08; }
      @keyframes tdrift { to { background-position: 100% 0; } }
      @media (prefers-reduced-motion: reduce) { .tlayer.dyn { animation: none; } }
      .tile .badge.lit { background: rgba(255,255,255,.62); }
      .bbars { position: absolute; right: 10px; top: 58px; bottom: 12px; width: 6px; display: flex; flex-direction: column; gap: 6px; }
      .bbars i { flex: 1; border-radius: 3px; background: linear-gradient(to top, rgba(255,255,255,.95) var(--b), rgba(255,255,255,.3) var(--b)); box-shadow: inset 0 0 0 1px rgba(42,26,8,.12); }
      .tile.cur { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 55%, #3a3330); }
      /* frosted brightness bar on the right edge, filled from the bottom (never a dark fill) */
      .bbar { position: absolute; right: 10px; top: 62px; bottom: 12px; width: 6px; border-radius: 3px;
        background: linear-gradient(to top, rgba(255,255,255,.95) var(--b), rgba(255,255,255,.28) var(--b)); box-shadow: inset 0 0 0 1px rgba(42,26,8,.12); }
      .starpill { display: inline-flex; align-items: center; gap: 4px; height: 32px; min-width: 32px; max-width: calc(100% - 46px); padding: 0 10px 0 7px; border-radius: 16px;
        background: rgba(255,255,255,.55); color: #2a1a08; font-size: 11px; font-weight: 600; flex: 0 1 auto; }
      .starpill:not(.on) { padding: 0; justify-content: center; width: 32px; opacity: .8; }
      .starpill span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      .starpill ha-icon { --mdc-icon-size: 16px; flex: none; }
      .tile.grad .starpill { color: #2a1a08; }
      .favtag { align-self: flex-start; margin-top: 6px; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 8px; background: rgba(255,255,255,.7); color: #2a1a08; text-shadow: none; }
      .favtag.sug { background: transparent; border: 1.5px dashed rgba(42,26,8,.45); }
      .tile.grad .favtag.sug { border-color: rgba(255,255,255,.8); color: #fff; }
      .sect.extsect { width: 100%; text-align: left; cursor: pointer; }
      .sect.extsect ha-icon { --mdc-icon-size: 18px; }
      .favtag.src { background: rgba(42,26,8,.12); }
      .favtag.warn { background: rgba(179,38,30,.14); color: #8c1d18; white-space: normal; }
      .grip { position: absolute; right: 22px; bottom: 8px; width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,.55); color: #2a1a08;
        display: flex; align-items: center; justify-content: center; touch-action: none; cursor: grab; }
      .grip ha-icon { --mdc-icon-size: 18px; }
      .tilewrap { display: flex; flex-direction: column; min-width: 0; border-radius: 24px; }
      .tilewrap > .tile { flex: 1; }
      .autorow { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 8px 12px; border-radius: 32px; text-align: left;
        background: color-mix(in srgb, #ffb469 40%, #e6e6e3); color: #2a1a08; }
      .autorow .badge { background: rgba(255,255,255,.7); color: #2a1a08; }
      .autorow .sub { opacity: .8; }
      .autorow.cur { box-shadow: inset 0 0 0 2px color-mix(in srgb, #ffb469 55%, #3a3330); }
      .flowl { display: flex; align-items: center; gap: 6px; font-size: 13px; flex-wrap: wrap; margin-top: 2px; }
      .flowl .step { height: 24px; line-height: 24px; border-radius: 12px; background: var(--a-offBadge); padding: 0 10px; display: inline-block; white-space: nowrap;
        max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
      .confirm { border-radius: 24px; padding: 14px; background: color-mix(in srgb, #ffb469 var(--mix), var(--a-offBg)); color: var(--a-onText); display: flex; flex-direction: column; gap: 10px; }
      .confirm .sub { white-space: normal; font-size: 13px; opacity: 0.9; }
      .planblock { padding: 12px; display: flex; flex-direction: column; gap: 10px; }
      .gpreview { align-self: center; width: 88px; height: 88px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, var(--sc));
        box-shadow: 0 0 36px color-mix(in srgb, var(--sc) 70%, transparent); display: flex; align-items: center; justify-content: center; color: var(--warmDeep); flex: none; }
      .gpreview ha-icon { --mdc-icon-size: 34px; }
      .gpreview.grad { background: var(--grad); }
      .slider { position: relative; height: 48px; border-radius: 24px; overflow: hidden; }
      .slider .knob { position: absolute; top: 6px; bottom: 6px; width: 6px; border-radius: 3px; left: calc(var(--lvl, 60%) - 3px); background: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.15); pointer-events: none; }
      .slider b { color: #2a1a08; }
      .slider.warmth { background: linear-gradient(90deg, #ff9a3c, #ffb469 18%, #ffd6a0 40%, #fff4e6 60%, #e8efff 80%, #cfe0ff); }
      .slider.lightbar { background: var(--a-offBg); }
      .slider.lightbar .lvl { position: absolute; left: 0; top: 0; bottom: 0; width: var(--lvl, 60%); background: color-mix(in srgb, var(--sc) 70%, var(--a-offBg)); pointer-events: none; }
      .slider.lightbar b { color: var(--a-text); }
      /* network health (e1): orange is only for taps, so a busy network uses the danger colour on its icon and word */
      .nethealth .ic.busy { color: var(--a-danger); background: color-mix(in srgb, var(--a-danger) 14%, var(--a-group)); }
      .nethealth .netstate { font-weight: 600; color: var(--a-text); }
      .nethealth .netstate.busy { color: var(--a-danger); }
      .nethealth .netflag { margin-top: 4px; }
      .nethealth .sub { white-space: normal; }
      .flagtag { align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; margin-top: 4px; min-height: 24px; padding: 0 8px; border-radius: 12px;
        font-size: 13px; font-weight: 600; background: rgba(255,255,255,.88); color: #2a1a08; text-shadow: none; max-width: 100%; }
      .flagtag ha-icon { --mdc-icon-size: 14px; flex: none; }
      .flagnote { display: flex; gap: 8px; align-items: flex-start; padding: 10px 14px; border-radius: 16px; background: var(--a-group); font-size: 13px; color: var(--a-text); }
      .flagnote ha-icon { flex: none; --mdc-icon-size: 18px; color: var(--a-sub); }
      .fastnote ul { margin: 4px 0 0; padding-left: 18px; }
      .fastnote { display: flex; gap: 6px; align-items: flex-start; }
      .fastnote ha-icon { flex: none; margin-top: 1px; }
      .fastnote p { margin: 4px 0 0; }
      .fastnote p.seizure { margin: 0 0 4px; color: var(--a-text, var(--primary-text-color)); }
      .slider.range .rfill { position: absolute; top: 0; bottom: 0; left: var(--lo, 40%); right: calc(100% - var(--hi, 100%)); background: color-mix(in srgb, var(--sc) 70%, var(--a-offBg)); pointer-events: none; }
      :host(.dark) .slider.range .rfill { background: color-mix(in srgb, var(--sc) 38%, var(--a-offBg)); }
      .slider.range .rknob { position: absolute; top: 6px; bottom: 6px; width: 6px; border-radius: 3px; background: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.2); }
      .slider.range .rknob[data-end="lo"] { left: calc(var(--lo, 40%) - 3px); }
      .slider.range .rknob[data-end="hi"] { left: min(calc(var(--hi, 100%) - 3px), calc(100% - 9px)); }
      .slider.range .rknob:focus-visible { outline: 2px solid var(--a-text); }
      :host(.dark) .slider.lightbar .lvl { background: color-mix(in srgb, var(--sc) 38%, var(--a-offBg)); }
      .fieldbig { height: 48px; border-radius: 24px; background: var(--a-offBg); border: none; padding: 0 18px; font-size: 15px; font-weight: 600; }
      /* Editor pages (scene, control) */
      .appbar.fixed { position: sticky; top: 0; z-index: 6; background: var(--lm-bg); border-bottom: 1px solid var(--a-divider); max-width: none; padding-left: max(12px, calc((100% - 640px) / 2)); padding-right: max(12px, calc((100% - 640px) / 2)); }
      .btn.primary.dangerfill { background: var(--a-danger); color: #fff; }
      :host(.dark) .btn.primary.dangerfill { color: #2a1a08; }
      .savebtn { min-height: 44px; padding: 0 20px; border-radius: 22px; font-weight: 700; }
      main.editpage { max-width: 640px; gap: 14px; padding-bottom: 96px; }
      main.editpage > * { flex-shrink: 0; }
      .hero { display: flex; gap: 12px; align-items: center; }
      .gpreview.small { width: 60px; height: 60px; align-self: auto; box-shadow: 0 0 24px color-mix(in srgb, var(--sc) 55%, transparent); }
      .gpreview.small ha-icon { --mdc-icon-size: 26px; }
      .hero .fieldbig { height: 56px; border-radius: 28px; font-size: 17px; font-weight: 500; min-width: 0; }
      .hintline { padding: 0 8px; margin-top: -6px; }
      .tryrow { gap: 8px; }
      .tryrow .btn, .tryrow select { min-height: 48px; border-radius: 24px; }
      .tryrow select { border: none; background: var(--a-offBg); min-width: 0; }
      .icchip { width: 48px; height: 48px; border-radius: 50%; background: var(--a-offBg); color: var(--a-text); display: flex; align-items: center; justify-content: center; flex: none; }
      .icchip.sel { background: var(--a-selBg); color: var(--a-selText); }
      .achip.morechip { height: 48px; border-radius: 24px; padding: 0 16px; }
      main.editpage .rowi .sub, main.editpage .rowi .name { white-space: normal; }
      .sub.wraps { white-space: normal; }
      .rowbody .seg { flex-wrap: nowrap; }
      .rowbody .seg button { min-width: 0; }
      .summary { background: var(--a-group); border-radius: 24px; padding: 12px 16px; display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; font-size: 13.5px; }
      .summary .sc { background: var(--a-offBg); border-radius: 14px; padding: 4px 10px; font-weight: 500; text-align: left; }
      .summary .sc.miss { background: transparent; outline: 2px dashed var(--a-swOn); outline-offset: -2px; color: var(--a-sub); }
      .summary .ar { color: var(--a-sub); }
      .stephead { font-size: 15px; font-weight: 700; padding: 6px 8px 0; margin-bottom: -4px; scroll-margin-top: 80px; }
      .rowsel { flex: 0 1 55%; min-width: 0; }
      .rowsel select { min-height: 40px; border-radius: 20px; border: none; background: var(--a-offBg); font-size: 13px; padding: 0 12px; }
      input.rowin { width: 96px; min-height: 40px; border-radius: 20px; border: none; text-align: right; padding: 0 12px; flex: none; font-size: 13px; }
      input.rowin.wide { width: 140px; text-align: left; }
      .delbtn { align-self: center; color: var(--a-danger); font-weight: 500; min-height: 48px; padding: 0 20px; display: inline-flex; align-items: center; gap: 8px; margin-top: 8px; }
      .btn.gotit { flex: 1; min-height: 48px; justify-content: center; border-radius: 24px; font-weight: 700; }
      .pairrow { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .pairrow input[type="number"] { width: 100%; min-width: 0; }
      /* Colour sheet */
      .colourbtn { display: flex; align-items: center; gap: 10px; min-height: 48px; border-radius: 24px; padding: 0 12px 0 8px; background: var(--a-offBg); width: 100%; text-align: left; }
      .colourbtn > i { width: 32px; height: 32px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
      .colourbtn ha-icon { --mdc-icon-size: 18px; color: var(--a-sub); }
      .pdots { display: flex; gap: 4px; }
      .pdots i { width: 26px; height: 26px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
      .cshead { display: flex; align-items: center; gap: 10px; margin-top: -10px; }
      .segc .dotc { width: 16px; height: 16px; border-radius: 50%; display: inline-block; vertical-align: -3px; margin-right: 6px; }
      .dotc.hue { background: conic-gradient(red, yellow, lime, cyan, blue, magenta, red); }
      .dotc.wht { background: linear-gradient(90deg, #ffb469, #cfe0ff); }
      .wheel { position: relative; align-self: center; width: 280px; max-width: 100%; aspect-ratio: 1; border-radius: 50%; touch-action: none; cursor: crosshair; flex-shrink: 0;
        background: radial-gradient(circle closest-side, #fff, rgba(255,255,255,0)), conic-gradient(from 0deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);
        box-shadow: 0 0 0 1px rgba(0,0,0,.06); }
      .whandle { position: absolute; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,.35); pointer-events: none; transition: transform .12s; }
      .whandle.active { transform: scale(1.25); z-index: 1; }
      .whandle .n { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; color: rgba(0,0,0,.55); }
      .wpane { display: flex; flex-direction: column; gap: 6px; padding: 24px 0; }
      .whitebar { height: 56px; border-radius: 28px; position: relative; touch-action: none; cursor: pointer; background: linear-gradient(90deg, #ff8a2a, #ffb469 20%, #ffd6a0 40%, #fff1e0 60%, #e8efff 80%, #cfe0ff); }
      .whitebar .knob { position: absolute; top: 6px; bottom: 6px; width: 8px; margin-left: -4px; border-radius: 4px; background: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.2), 0 2px 6px rgba(0,0,0,.25); pointer-events: none; }
      .wlabels { display: flex; justify-content: space-between; font-size: 11px; color: var(--a-sub); padding: 0 10px; }
      .wlabels b { color: var(--a-text); font-size: 13px; }
      .cbri { position: relative; height: 48px; border-radius: 24px; background: var(--a-offBg); overflow: hidden; touch-action: none; cursor: pointer; flex-shrink: 0; }
      .cbri .lvl { position: absolute; left: 0; top: 0; bottom: 0; background: var(--cur); pointer-events: none; }
      .cbri b { position: absolute; left: 16px; top: 0; bottom: 0; display: flex; align-items: center; font-size: 14px; color: #2a1a08; pointer-events: none; }
      .qsw { display: flex; gap: 10px; overflow-x: auto; scrollbar-width: none; padding: 4px 2px; }
      .qsw::-webkit-scrollbar { display: none; }
      .qsw button { flex: none; width: 40px; height: 40px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.1); }
      .qsw button.sel, .pdot.sel { outline: 3px solid var(--a-selBg); outline-offset: 2px; }
      .palrow { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
      .pdot { width: 44px; height: 44px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.1); -webkit-touch-callout: none; user-select: none; }
      .addc { width: 44px; height: 44px; border-radius: 50%; border: 2px dashed var(--a-sub); color: var(--a-sub); font-size: 20px; font-weight: 700; }
      .cprev { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--a-sub); }
      .cprev i { width: 18px; height: 18px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.15); }
      @media (prefers-reduced-motion: reduce) { .whandle { transition: none; } }
      /* Plan editor page and period sheet */
      .sectval { text-transform: none; letter-spacing: 0; font-weight: 500; }
      .period { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 8px 12px 8px 10px; border-top: 1px solid var(--a-divider); text-align: left; }
      .glist > .period:first-child { border-top: none; }
      .period .chev { --mdc-icon-size: 20px; color: var(--a-sub); flex: none; }
      .orb.big { width: 40px; height: 40px; box-shadow: 0 0 0 1px rgba(0,0,0,.06) inset; }
      .period .txt { display: flex; flex-direction: column; gap: 2px; }
      .when { font-size: 16px; font-weight: 700; display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
      .when small { font-size: 13px; font-weight: 400; color: var(--a-sub); }
      .nowtag { font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; padding: 2px 6px; border-radius: 6px; background: var(--a-selBg); color: var(--a-selText); align-self: center; }
      .scn { font-size: 13px; color: var(--a-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .scn b { color: var(--a-text); font-weight: 500; }
      .dupwarn { display: flex; align-items: center; gap: 4px; font-size: 13px; color: var(--a-danger); white-space: normal; }
      .dupwarn ha-icon { --mdc-icon-size: 14px; flex: none; }
      .dupbox { display: flex; align-items: center; gap: 8px; padding: 8px 8px 8px 12px; border-radius: 18px; background: color-mix(in srgb, var(--a-danger) 12%, var(--a-offBg)); font-size: 13px; }
      .dupbox ha-icon { --mdc-icon-size: 18px; color: var(--a-danger); flex: none; }
      .period.addrow { justify-content: center; gap: 6px; font-weight: 600; min-height: 56px; }
      .segc { display: flex; gap: 4px; padding: 4px; border-radius: 24px; background: var(--a-offBg); }
      .segc button { flex: 1; min-width: 0; height: 38px; border-radius: 19px; font-size: 14px; font-weight: 500; }
      .segc button.sel { background: var(--a-selBg); color: var(--a-selText); font-weight: 700; }
      .timebox { display: flex; align-items: center; justify-content: center; gap: 6px; height: 64px; border-radius: 24px; background: var(--a-offBg); }
      .timebox button { color: var(--a-sub); font-size: 22px; font-weight: 700; width: 48px; height: 48px; border-radius: 50%; flex: none; }
      .timebox input[type="time"] { width: auto; min-width: 0; flex: 0 1 auto; background: none; border: none; font-size: 28px; font-weight: 700; text-align: center; padding: 0 4px; min-height: 48px; }
      .stepper { display: flex; align-items: center; gap: 8px; }
      .stepper button { width: 44px; height: 44px; border-radius: 50%; background: var(--a-offBg); font-size: 20px; font-weight: 700; flex: none; }
      .stepper .v { flex: 1; text-align: center; font-size: 22px; font-weight: 700; }
      .slist { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .sopt { display: flex; align-items: center; gap: 8px; height: 52px; border-radius: 26px; border: 2px solid transparent; padding: 0 10px 0 6px; min-width: 0;
        background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-text); font-size: 14px; font-weight: 500; text-align: left; }
      .sopt .orb { width: 36px; height: 36px; }
      .sopt.sel { border-color: var(--a-selBg); }
      .sopt .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      /* Card type picker (thumbnails, sheet with previews) */
      :host { --stage: #ebebe8; --offIcon: #a9aaa6; }
      :host(.dark) { --stage: #0e0f11; --offIcon: #5b5d63; }
      .thumb { border-radius: 8px; background: var(--stage); display: flex; align-items: center; padding: 3px; gap: 2px; overflow: hidden; width: 58px; height: 38px; flex: none; }
      .thumb i { display: block; border-radius: 6px; height: 100%; }
      .thumb.none { justify-content: center; font-size: 9px; color: var(--a-sub); }
      .setall { display: inline-flex; align-items: center; gap: 8px; height: 48px; border-radius: 24px; padding: 0 14px 0 5px; background: var(--a-offBg); font-size: 13px; font-weight: 500; flex: none; white-space: nowrap; }
      .setall .thumb { width: 44px; height: 30px; }
      .typebtn { display: flex; align-items: center; gap: 8px; height: 52px; border-radius: 26px; padding: 0 10px 0 6px; background: var(--a-offBadge); color: var(--a-text); font-size: 13px; font-weight: 500; max-width: 58%; min-width: 0; text-align: left; flex: none; margin-left: auto; }
      .typebtn span:not(.thumb) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      .typebtn ha-icon { --mdc-icon-size: 16px; flex: none; }
      .opt { display: flex; flex-direction: column; gap: 8px; width: 100%; border: 2px solid transparent; border-radius: 24px; padding: 10px; background: var(--a-group); color: var(--a-text); text-align: left; }
      .opt.sel { border-color: var(--a-selBg); }
      .opt .top { display: flex; align-items: center; gap: 8px; }
      .opt .top b { flex: 1; font-size: 15px; }
      .opt .top small { font-size: 13px; color: var(--a-sub); }
      .radio { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--a-sub); position: relative; flex: none; }
      .opt.sel .radio { border-color: var(--a-selBg); }
      .opt.sel .radio::after { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: var(--a-selBg); }
      .stage { border-radius: 16px; background: var(--stage); padding: 10px; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 6px; }
      .opt .why { font-size: 13px; color: var(--a-sub); }
      .ghost { border-radius: 16px; border: 2px dashed rgba(127,127,127,.35); min-height: 48px; }
      .pc { border-radius: 24px; display: flex; align-items: center; gap: 8px; padding: 5px; min-height: 48px; position: relative; overflow: hidden; background: var(--a-offBg); color: var(--a-text); font-size: 13px; min-width: 0; }
      .pc.on { background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-onText); }
      .pc .b { width: 36px; height: 36px; border-radius: 50%; flex: none; background: var(--sc); display: flex; align-items: center; justify-content: center; color: #2a1a08; position: relative; }
      .pc .b ha-icon { --mdc-icon-size: 18px; }
      .pc .n { font-weight: 600; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
      .pc .sub { font-size: 11px; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .pc .tx { flex: 1; min-width: 0; position: relative; }
      /* design D (c3): the + that opens the pop-up, after a thin divider */
      .pc .pl, .mc .pl { margin-left: auto; width: 34px; align-self: stretch; flex: none; display: flex; align-items: center; justify-content: center; position: relative; }
      .pc .pl::before, .mc .pl::before { content: ""; position: absolute; left: 0; top: 30%; bottom: 30%; width: 1px; background: color-mix(in srgb, var(--a-sub) 35%, transparent); }
      .pc .pl svg { width: 18px; height: 18px; }
      .mc .pl { width: 22px; } .mc .pl svg { width: 13px; height: 13px; }
      .pc.tog .ri { --mdc-icon-size: 36px; color: color-mix(in srgb, var(--sc) 55%, #4a2a10); }
      .mc.tog .ri { --mdc-icon-size: 22px; color: color-mix(in srgb, var(--sc) 55%, #4a2a10); }
      :host(.dark) .pc.tog .ri, :host(.dark) .mc.tog .ri { color: var(--sc); filter: drop-shadow(0 0 4px color-mix(in srgb, var(--sc) 70%, transparent)); }
      .pc .fill { position: absolute; inset: 0 auto 0 0; width: 60%; background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); }
      .pc.bri { color: var(--a-onText); }
      .pc.hue { flex-direction: column; align-items: stretch; padding: 10px; gap: 8px; }
      .pc .r { display: flex; align-items: center; gap: 8px; }
      .pc .cs { display: flex; gap: 5px; overflow: hidden; }
      .pc .cs i { flex: none; height: 24px; padding: 0 9px 0 3px; border-radius: 12px; background: var(--a-chipBg); display: flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 500; font-style: normal; }
      .pc .cs i::before { content: ""; width: 16px; height: 16px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, var(--o, #ffb469)); }
      .pc .cs i.sel { background: var(--a-selBg); color: var(--a-selText); padding-left: 9px; }
      .pc .cs i.sel::before { display: none; }
      .pc .bar2 { height: 30px; border-radius: 15px; background: var(--a-chipBg); position: relative; overflow: hidden; font-weight: 600; font-size: 11px; display: flex; align-items: center; padding-left: 10px; }
      .pc .bar2::before { content: ""; position: absolute; inset: 0 40% 0 0; background: rgba(255,255,255,.9); }
      :host(.dark) .pc .bar2::before { background: color-mix(in srgb, var(--sc) 45%, transparent); }
      .pc .bar2 span { position: relative; color: var(--a-onText); }
      .pc.tog, .mc.tog { flex-direction: column; align-items: center; justify-content: center; gap: 3px; aspect-ratio: 1 / 1.05; padding: 6px 4px; border-radius: 20px; }
      .pc.tog .st { font-size: 10px; opacity: .75; }
      .bulbmini { width: 30%; min-width: 18px; aspect-ratio: 1; display: block; position: relative; }
      .bulbmini svg { width: 100%; height: 100%; display: block; }
      .bulbmini .glass { fill: var(--sc); stroke: rgba(0,0,0,.15); stroke-width: .6; }
      .bulbmini .base { fill: color-mix(in srgb, var(--sc) 55%, #6b5a48); }
      .bulbmini .rays { stroke: var(--sc); }
      .pc.scenes { flex-direction: column; align-items: stretch; padding: 6px; gap: 6px; }
      .pc.scenes .inner { background: var(--a-offBadge); }
      .pc .sbg { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
      .pc .sbg i { font-style: normal; font-size: 10px; font-weight: 500; height: 28px; border-radius: 14px; display: flex; align-items: center; gap: 4px; padding: 0 6px 0 3px; white-space: nowrap; overflow: hidden; }
      .pc .sbg i::before { content: ""; width: 20px; height: 20px; border-radius: 50%; flex: none; background: radial-gradient(circle at 35% 30%, #fff, var(--o, #ffb469)); }
      .pc .sbg i.sel { background: color-mix(in srgb, var(--sc) 48%, var(--a-offBg)); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 55%, #3a3330); font-weight: 600; }
      .pc .sbg i.sel::before { background: var(--a-offBadge); }
      .pc .sbg b.cal { display: none; }
      .pdots { display: flex; justify-content: center; gap: 4px; }
      .pdots i { width: 5px; height: 5px; border-radius: 3px; background: var(--a-sub); opacity: .4; }
      .pdots i.on { width: 12px; opacity: .8; }
      .leave { display: flex; align-items: center; justify-content: center; height: 60px; border-radius: 16px; border: 2px dashed var(--a-sub); color: var(--a-sub); font-size: 13px; grid-column: span 12; }
      /* Dashboard generator */
      .gsteps { display: flex; gap: 6px; padding: 0 4px 6px; }
      .gsteps span { flex: 1; height: 4px; border-radius: 2px; background: var(--a-offBg); }
      .gsteps span.on { background: var(--a-selBg); }
      .genlist { display: flex; flex-direction: column; gap: 8px; }
      .roomrow { display: flex; align-items: center; gap: 8px; min-height: 60px; border-radius: 30px; padding: 6px 8px 6px 4px;
        background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-onText); }
      .roomrow.out { background: var(--a-offBg); color: var(--a-sub); }
      .lifting { box-shadow: 0 12px 28px rgba(0,0,0,.25); position: relative; cursor: grabbing; }
      .handle { width: 36px; height: 44px; display: flex; align-items: center; justify-content: center; cursor: grab; touch-action: none; flex: none; opacity: .7; }
      .choice { display: flex; gap: 12px; align-items: flex-start; border-radius: 24px; padding: 14px; background: var(--a-group); border: 2px solid transparent; text-align: left; width: 100%; }
      .choice.on { border-color: var(--a-selBg); background: var(--a-group); }
      .choice b { display: block; font-size: 15px; }
      .rdot { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--a-sub); flex: none; margin-top: 2px; position: relative; }
      .choice.on .rdot { border-color: var(--a-selBg); }
      .choice.on .rdot::after { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: var(--a-selBg); }
      .rowi.selrow { background: var(--a-offBg); }
      .rowi[disabled] { opacity: .45; cursor: not-allowed; }
      .dgrid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 6px; padding: 12px; border-radius: 24px; background: var(--a-group); }
      .mc { border-radius: 20px; display: flex; align-items: center; gap: 6px; padding: 4px 6px; min-height: 40px; position: relative; overflow: hidden; background: var(--a-offBg); font-size: 11px; min-width: 0; }
      .mc.on { background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-onText); }
      .mc .b { width: 26px; height: 26px; border-radius: 50%; background: var(--sc); flex: none; position: relative; }
      .mc .n { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1; position: relative; }
      .mc .fill { width: 60%; }
      .mc.bri { color: var(--a-onText); }
      .mc.hue { flex-direction: column; align-items: stretch; padding: 8px; gap: 6px; }
      .mc.hue .r { display: flex; align-items: center; gap: 6px; }
      .mc .cs { display: flex; gap: 4px; overflow: hidden; }
      .mc .cs i { height: 16px; width: 34px; border-radius: 8px; background: var(--a-chipBg); flex: none; }
      .mc .cs i:first-child { background: var(--a-selBg); }
      .mc .bar { height: 18px; border-radius: 9px; background: var(--a-chipBg); position: relative; overflow: hidden; }
      .mc .bar::after { content: ""; position: absolute; inset: 0 40% 0 0; background: rgba(255,255,255,.9); }
      .gdone { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; padding: 40px 10px; }
      .okbadge { width: 72px; height: 72px; border-radius: 50%; background: color-mix(in srgb, #2e9d4f 20%, var(--a-offBg)); color: #2e9d4f; display: flex; align-items: center; justify-content: center; }
      .okbadge ha-icon { --mdc-icon-size: 36px; }
      .hint { gap: 10px; padding: 8px 8px 8px 14px; border-radius: 24px; background: var(--a-group); }
      .hint > ha-icon { color: var(--a-sub); --mdc-icon-size: 20px; }
      .extbar { gap: 8px; padding: 8px 8px 8px 14px; border-radius: 24px; background: color-mix(in srgb, #ffb469 var(--mix), var(--a-offBg)); color: var(--a-onText); }
      main { padding: 12px 16px 48px; max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 10px; }
      .sub, .small { font-size: 13px; }
      .i16 { --mdc-icon-size: 16px; vertical-align: -3px; }
      .error { color: var(--error-color); }
      .err { color: var(--error-color); text-align: right; }
      .btn[disabled] { opacity: 0.4; pointer-events: none; }
      .disabled { opacity: 0.55; }

      /* rooms */
      .room { display: flex; flex-direction: column; gap: 14px; background: linear-gradient(160deg, var(--glow), transparent 70%), var(--lm-card); transition: background 0.4s; }
      .roomicon { width: 44px; height: 44px; border-radius: 14px; display: flex; align-items: center; justify-content: center; background: var(--lm-chip); flex: none; }
      .roomicon.on { background: var(--c); color: #222; box-shadow: 0 0 18px var(--c); }
      .power { width: 44px; height: 44px; border-radius: 50%; background: var(--lm-chip); display: flex; align-items: center; justify-content: center; }
      .power.on { background: var(--lm-accent); color: var(--lm-onaccent); }
      .scenes { gap: 6px; }
      .room .foot { border-top: 1px solid var(--lm-divider); padding-top: 10px; }
      .modrow { gap: 10px; }
      .modname { width: 90px; font-size: 14px; }
      .val { font-variant-numeric: tabular-nums; font-size: 13px; color: var(--lm-muted); min-width: 64px; text-align: right; }

      .list { padding: 4px 0; }
      .hints { display: flex; flex-direction: column; gap: 8px; }
      .welcome h2 { color: var(--lm-text); margin: 8px 0 4px; }
      .welcome p { margin: 0; }
      .welcome .btn ha-icon { --mdc-icon-size: 18px; opacity: 1; }
      /* "Which press?" sub-step: outlined until a press is chosen */
      .presspick { display: flex; flex-direction: column; gap: 6px; border-radius: 18px; padding: 10px 12px; margin: 0 -4px; }
      .presspick.pending { outline: 2px solid var(--lm-accent); outline-offset: -2px; }
      .presshead { font-size: 15px; font-weight: 700; color: var(--a-text); }
      .presshead .found { color: var(--lm-accent); }
      .presschips { gap: 8px; }
      .presschips .chip { min-height: 36px; }
      .err.link { cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
      /* Getting started guide: one phone screen */
      .guide { display: flex; flex-direction: column; gap: 8px; color: var(--a-text); }
      .glede { margin: 0; font-size: 14px; color: var(--a-sub); }
      .hsteps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
      .hsteps li { display: flex; align-items: center; gap: 10px; padding: 4px 4px 4px 8px; border-radius: 24px; background: var(--a-offBg); }
      .gic { width: 32px; height: 32px; border-radius: 50%; background: var(--a-offBadge); color: var(--a-sub); display: flex; align-items: center; justify-content: center; flex: none; align-self: flex-start; margin-top: 2px; }
      .gic ha-icon { --mdc-icon-size: 18px; }
      .gname { font-size: 14px; font-weight: 700; line-height: 1.3; }
      .gtext { font-size: 13px; line-height: 1.3; color: var(--a-sub); }
      .gtips { display: flex; flex-direction: column; gap: 4px; padding: 2px 4px 0; }
      .gtip { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--a-sub); }
      .gtip ha-icon { --mdc-icon-size: 18px; flex: none; }
      .btn.more { align-self: flex-start; }
      .roomhead { text-align: left; gap: 12px; padding: 0; min-width: 0; }
      .roomhead .left { min-width: 0; }
      .roomhead h3 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 2px; }
      .roomhead .chev { --mdc-icon-size: 20px; color: var(--lm-muted); flex: none; transition: transform 0.15s; }
      .roomhead:hover .chev { transform: translateX(3px); color: var(--lm-accent); }
      .room { cursor: default; }
      .roomhead { cursor: pointer; border-radius: 12px; }
      .roomhead:hover h3 { color: var(--lm-accent); }
      .dots { display: flex; gap: 5px; align-items: center; }
      .ldot { width: 12px; height: 12px; border-radius: 50%; border: 1px solid rgba(127,127,127,0.35); }
      .ldot.offline { border-style: dashed; }
      .roomicon.big { width: 56px; height: 56px; border-radius: 18px; --mdc-icon-size: 30px; }
      .power.big { width: 56px; height: 56px; }
      .roompage-head h2 { font-size: 22px; }
      section.section > .row h3 { font-size: 16px; }
      .chip.scenechip { padding: 0; gap: 0; overflow: visible; }
      .chip.scenechip > button.click { padding: 4px 4px 4px 10px; gap: 6px; }
      .star { padding: 4px 10px 4px 4px; opacity: 0.6; }
      .star.on { opacity: 1; color: var(--warning-color, #ffb300); }
      .chip.sel .star.on { color: inherit; }
      .chip.tiny { font-size: 10px; padding: 1px 6px; }
      .stepper { display: flex; gap: 6px; flex-wrap: wrap; }
      .step { padding: 4px 10px; border-radius: 999px; font-size: 13px; background: var(--lm-chip); color: var(--lm-muted); }
      .step.on { background: var(--lm-accent); color: var(--lm-onaccent); }
      .step.done { color: var(--lm-text); }
      .choices { display: flex; flex-direction: column; gap: 8px; }
      .choice { display: flex; gap: 12px; align-items: flex-start; padding: 12px; border-radius: 14px; border: 2px solid var(--lm-divider); cursor: pointer; }
      .choice.on { border-color: var(--lm-accent); background: color-mix(in srgb, var(--lm-accent) 8%, transparent); }
      .warntext { color: var(--warning-color, #ffa600); }
      details.advanced { border-top: 1px solid var(--lm-divider); padding-top: 12px; }
      details.advanced[open] > summary { margin-bottom: 8px; }
      .linkbtn { color: var(--lm-accent); padding: 0; align-self: flex-start; }
      .linkbtn:hover { text-decoration: underline; }
      .btn.detect { justify-content: center; padding: 14px; border-radius: 14px; }
      .btn.detect.pulse { animation: pulse 1.2s ease-in-out infinite; }
      @keyframes pulse { 50% { box-shadow: 0 0 0 8px color-mix(in srgb, var(--lm-accent) 25%, transparent); } }
      .libtabs { display: flex; gap: 6px; flex-wrap: wrap; }
      .libtabs button { display: flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 999px; background: var(--lm-chip); font-size: 14px; }
      .libtabs button.on { background: var(--lm-accent); color: var(--lm-onaccent); }
      .libtabs ha-icon { --mdc-icon-size: 18px; }
      .pad { padding: 12px; }
      h3.group { margin: 6px 0 -6px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--lm-muted); }
      details.roomsettings { border-top: 1px solid var(--lm-divider); padding-top: 12px; }
      details.roomsettings > summary { cursor: pointer; display: flex; flex-direction: column; gap: 2px; }
      details.roomsettings > summary h3 { display: inline; }
      details.roomsettings > summary h3::before { content: "▸ "; }
      details.roomsettings[open] > summary h3::before { content: "▾ "; }
      details.roomsettings[open] > summary { margin-bottom: 8px; }
      select.planpick { width: auto; padding: 5px 10px; font-size: 13px; }
      details.conflicts > summary { cursor: pointer; padding: 4px 0; }
      details.huegroup > summary { cursor: pointer; list-style: none; }
      .listrow.sub { padding-left: 48px; font-size: 13px; }
      details.conflicts .listrow a.btn { text-decoration: none; }
      .tip code { font-family: var(--code-font-family, monospace); font-size: 13px; padding: 2px 6px; border-radius: 6px; background: var(--lm-chip); }
      .tip pre { margin: 0; padding: 10px 12px; border-radius: 10px; background: var(--lm-bg); border: 1px solid var(--lm-divider); font-size: 13px; overflow-x: auto; }
      .picture img { width: 56px; height: 56px; border-radius: 12px; object-fit: cover; flex: none; }
      h2.editable { cursor: text; display: inline-flex; align-items: center; gap: 6px; }
      h2.editable ha-icon { opacity: 0; transition: opacity 0.15s; }
      h2.editable:hover ha-icon { opacity: 1; }
      input.rename { font-size: 20px; padding: 4px 8px; max-width: 320px; }
      .listrow.off { opacity: 0.5; }
      .previewbar { gap: 10px; padding: 8px 12px; border-radius: 12px; background: var(--lm-chip); }
      .previewbar select { padding: 6px 10px; }
      .importbox { display: flex; flex-direction: column; gap: 10px; }
      .importbox td { padding: 2px 12px 2px 0; }
      label.btn { cursor: pointer; }
      .listrow { padding: 10px 16px; border-bottom: 1px solid var(--lm-divider); gap: 12px; }
      .listrow:last-child { border-bottom: none; }
      /* light rows: the name on one line (ellipsis) with its state under it, so nothing overlaps at phone width */
      .listrow:has(.lname) { flex-wrap: wrap; row-gap: 6px; }
      .listrow .lname { flex: 1 1 130px; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
      .listrow .lname .n { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .chip.warn { background: color-mix(in srgb, var(--warning-color, #ffa600) 25%, transparent); font-size: 11px; padding: 2px 8px; }
      .suggest { gap: 10px; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--lm-accent) 12%, transparent); }
      .relay { display: flex; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid var(--lm-divider); border-radius: 12px; }
      .lightlist { display: flex; flex-direction: column; border: 1px solid var(--lm-divider); border-radius: 12px; overflow: hidden; }
      .lightrow { gap: 10px; padding: 9px 12px; border-bottom: 1px solid var(--lm-divider); cursor: pointer; }
      .lightrow:last-child { border-bottom: none; }
      .lightrow.off { opacity: 0.5; }
      .lightrow ha-state-icon { --mdc-icon-size: 18px; }
      .trimchip { flex-shrink: 0; min-height: 32px; font-size: 13px; cursor: pointer; border: 1px solid var(--lm-divider); background: none; color: inherit; font: inherit; font-size: 13px; }
      .trimchip.on { border-color: var(--lm-accent); }
      .trimrow { display: flex; flex-direction: column; gap: 6px; padding: 6px 16px 12px; border-bottom: 1px solid var(--lm-divider); }
      .rowi .defdot { width: 16px; height: 16px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
      .adjbars { display: flex; flex-direction: column; gap: 8px; }
      /* an adjustment bar fills from the middle (0) towards its value, with a tick at 0 */
      /* 0 sits at bar position 50.5%, so a 0 adjustment draws no fill line through the label */
      .slider.lightbar.centred .lvl { left: min(50.5%, var(--lvl, 50.5%)); right: calc(100% - max(50.5%, var(--lvl, 50.5%))); width: auto; }
      /* the 0 mark: a small notch on the bottom edge, clear of the label (which sits above it) */
      .slider.centred::after { content: ""; position: absolute; left: calc(50.5% - 4px); bottom: 0; z-index: 0; border: 4px solid transparent;
        border-bottom: 5px solid var(--a-text); opacity: .4; pointer-events: none; }
      .slider.centred b { z-index: 1; }
      details summary { cursor: pointer; padding: 4px 0; }
      .palcol { position: relative; }
      .tabs2 { display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: var(--lm-chip); }
      .tabs2 button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 9px; border-radius: 10px; font-size: 14px; }
      .tabs2 button.on { background: var(--lm-card); box-shadow: 0 1px 4px rgba(0,0,0,0.25); }
      .seg.mini { flex-wrap: nowrap; gap: 4px; }
      .rowi.wrapi { flex-wrap: wrap; }
      .rowi.wrapi .txt { flex: 1 1 0; min-width: 0; }
      .rowi.wrapi .name, .rowi.wrapi .sub { white-space: normal; overflow: visible; text-overflow: clip; }
      .rowi.wrapi .seg { flex-basis: 100%; padding-left: 44px; }
      .rowi.wrapi .seg button { flex: 1 1 0; white-space: normal; }
      .seg.mini button { min-width: 0; padding: 5px 10px; font-size: 13px; border-radius: 8px; flex: none; }
      .scene > .accentbar, .preview > .accentbar { position: absolute; z-index: 0; }
      .accentbar { position: absolute; right: 0; top: 0; bottom: 0; width: 28%; border-left: 2px solid rgba(255,255,255,0.35); }
      .preview { position: relative; overflow: hidden; flex: none; }
      .preview.pale { color: #1d1d1f; text-shadow: none; }
      .preview > :not(.accentbar) { position: relative; z-index: 1; }
      details.section > summary { cursor: pointer; }
      .palcol input[type="color"] { width: 44px; height: 44px; border-radius: 12px; }
      .palcol .x { position: absolute; top: -6px; right: -6px; width: 18px; height: 18px; border-radius: 50%; background: var(--lm-card); font-size: 10px; border: 1px solid var(--lm-divider); }
      .chip.pal { gap: 8px; }
      .palbar { width: 36px; height: 10px; border-radius: 6px; }
      .mediarow { gap: 10px; }
      .medialabel { width: 120px; font-size: 14px; }

      /* scenes */
      .scenes-grid { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
      .scene.pale { color: #1d1d1f; text-shadow: none; }
      .scene.pale::after { background: linear-gradient(to top, rgba(255,255,255,0.35), rgba(255,255,255,0) 60%); }
      .scene.pale .icon-btn.light { color: #1d1d1f; }
      /* brightness level bar (right edge); the colour itself never changes with brightness */
      .scene > .level { position: absolute; right: 12px; top: 54px; bottom: 16px; width: 8px; border-radius: 4px; background: rgba(255,255,255,0.45); }
      .scene > .level.beside-accent { right: calc(28% + 10px); }
      .scene > .level i { position: absolute; left: 0; right: 0; bottom: 0; border-radius: 4px; background: #fff; box-shadow: 0 0 6px rgba(255,255,255,0.8); }
      .scene.pale > .level { background: rgba(0,0,0,0.12); }
      .scene.pale > .level i { background: rgba(0,0,0,0.55); box-shadow: none; }
      .scene .btn.apply { margin-top: 6px; align-self: flex-start; background: rgba(0,0,0,0.35); color: #fff; }
      .scene.pale .btn.apply { background: rgba(0,0,0,0.12); color: #1d1d1f; }
      .warnbox { display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--warning-color, #ffa600) 16%, transparent); }
      .toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 120; display: flex; align-items: center; gap: 10px;
        min-width: min(420px, calc(100vw - 32px)); padding: 10px 10px 10px 18px; border-radius: 14px; background: var(--lm-text); color: var(--lm-bg); box-shadow: 0 10px 30px rgba(0,0,0,0.35); }
      .toast .btn { background: color-mix(in srgb, var(--lm-bg) 20%, transparent); color: var(--lm-bg); }
      .toast .icon-btn { color: var(--lm-bg); }
      .scene { min-height: 170px; display: flex; flex-direction: column; gap: 6px; color: #fff; border: none; text-shadow: 0 1px 3px rgba(0,0,0,0.7); position: relative; overflow: hidden; }
      .scene::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,0.28), rgba(0,0,0,0) 60%); pointer-events: none; }
      .scene > * { position: relative; z-index: 1; }
      .dot.inline { display: inline-block; width: 8px; height: 8px; vertical-align: 0; }
      .scene .icon-btn.light { color: #fff; }
      .scene .icon-btn.light:hover { background: rgba(255,255,255,0.18); }
      .scenename { font-size: 20px; font-weight: 600; margin-top: auto; }
      .scenemeta { font-size: 13px; font-weight: 500; }
      .scene select.apply { background: rgba(0,0,0,0.35); color: #fff; border-color: rgba(255,255,255,0.25); padding: 6px 10px; margin-top: 6px; }
      .preview { height: 110px; border-radius: 16px; display: flex; align-items: flex-end; gap: 10px; padding: 16px; color: #fff; font-size: 20px; font-weight: 600; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
      .seg { display: flex; gap: 6px; flex-wrap: wrap; }
      .seg button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 10px; border-radius: 12px; background: var(--lm-chip); font-size: 13px; min-width: 120px; }
      .seg button.on { background: var(--lm-accent); color: var(--lm-onaccent); }
      .seg.three { flex-wrap: nowrap; }
      .seg.three button { min-width: 0; }
      /* Colour-temperature sliders: warm-to-cool gradient track (--track set inline), neutral thumb. */
      .kelvin input[type="range"]::-webkit-slider-runnable-track { height: 10px; background: var(--track); }
      .kelvin input[type="range"]::-moz-range-track { height: 10px; background: var(--track); }
      .kelvin input[type="range"]::-moz-range-progress { background: transparent; }
      .kelvin input[type="range"]::-webkit-slider-thumb { margin-top: -8px; border-color: rgba(0, 0, 0, 0.3); }
      .kelvin input[type="range"]::-moz-range-thumb { border-color: rgba(0, 0, 0, 0.3); }
      .swatch { width: 28px; height: 28px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.4); }

      /* schedules */
      .sched { display: flex; flex-direction: column; gap: 12px; }
      .timeline { position: relative; height: 40px; border-radius: 12px; overflow: hidden; background: var(--lm-chip); }
      .empty-tl { display: flex; align-items: center; justify-content: center; }
      .seg-tl { min-width: 4px; position: absolute; top: 0; bottom: 0; border-right: 2px solid var(--lm-card); display: flex; align-items: center; padding-left: 8px; }
      .seg-tl span { color: #fff; font-size: 13px; font-weight: 600; text-shadow: 0 1px 2px rgba(0,0,0,0.6); white-space: nowrap; overflow: hidden; }
      .now { position: absolute; top: -2px; bottom: -2px; width: 2px; background: var(--lm-text); box-shadow: 0 0 6px var(--lm-text); }
      .ticks { position: relative; height: 14px; font-size: 11px; color: var(--lm-muted); margin-top: -6px; }
      .ticks span { position: absolute; transform: translateX(-50%); }
      .ticks span:first-child { transform: none; }
      .ticks span:last-child { transform: translateX(-100%); }
      .period { gap: 8px; }

      /* controls */
      .flow { display: flex; flex-direction: column; gap: 12px; }
      .flowline { display: flex; align-items: stretch; gap: 8px; flex-wrap: wrap; }
      .node { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 12px; background: var(--lm-chip); font-size: 14px; flex: 1 1 180px; min-width: 0; }
      .node span { overflow: hidden; text-overflow: ellipsis; }
      .node.act { flex: 0 1 auto; background: color-mix(in srgb, var(--lm-accent) 16%, transparent); color: var(--lm-accent); }
      .node.rooms { flex-wrap: wrap; gap: 6px; background: transparent; border: 1px dashed var(--lm-divider); }
      .arrow { align-self: center; color: var(--lm-muted); }
      .kinds { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
      .actions { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; }
      .kind { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px; border-radius: 14px; background: var(--lm-chip); text-align: left; border: 2px solid transparent; }
      .kind.small { flex-direction: row; align-items: center; gap: 8px; padding: 10px; font-size: 13px; }
      .kind small { color: var(--lm-muted); font-size: 13px; line-height: 1.3; }
      .kind.on { border-color: var(--lm-accent); background: color-mix(in srgb, var(--lm-accent) 12%, transparent); }
      .kind ha-icon { color: var(--lm-accent); }
      .devlist { max-height: 240px; overflow: auto; border: 1px solid var(--lm-divider); border-radius: 10px; }
      .devlist .item { display: flex; width: 100%; text-align: left; padding: 9px 12px; gap: 8px; }
      .devlist .item:hover { background: var(--lm-chip); }
      @media (max-width: 600px) {
        main { padding: 8px 12px 48px; }
        .appbar { padding: 12px 12px 6px; }
        .navtabs { margin: 4px 12px 0; }
        /* u7: 44px touch targets on phones */
        .navtabs button { height: 44px; border-radius: 22px; }
        .navtabs { border-radius: 26px; }
        .ib, .icon-btn { width: 44px; height: 44px; }
        .arrow { transform: rotate(90deg); }
        .flowline { flex-direction: column; }
        .flowline .node { flex: 0 0 auto; }
        .modname { width: 70px; }
      }
    `;function Vi(){let o=document.activeElement;for(;o?.shadowRoot?.activeElement;)o=o.shadowRoot.activeElement;return o}var ei=(o,t)=>o.dispatchEvent(new CustomEvent("value-changed",{detail:{value:t},bubbles:!0,composed:!0})),He=class extends O{constructor(){super(),this.domains=[],this.multiple=!1,this._q="",this._open=!1}get _selected(){return this.value?Array.isArray(this.value)?this.value:[this.value]:[]}_toggle(t){if(!this.multiple){ei(this,t),this._open=!1,this._q="";return}let e=this._selected;ei(this,e.includes(t)?e.filter(s=>s!==t):[...e,t])}_groups(){let t=[this.hass.states,this._q,this.domains.join(),this.filter];if(this._memo&&this._memo.key.every((n,a)=>n===t[a]))return this._memo.groups;let e=this._q.toLowerCase(),s=new Map;for(let n of Object.keys(this.hass.states)){if(this.domains.length&&!this.domains.includes(n.split(".")[0])||this.filter&&!this.filter(n))continue;let a=_e(this.hass,ve(this.hass,n));e&&!n.includes(e)&&!k(this.hass,n).toLowerCase().includes(e)&&!a.toLowerCase().includes(e)||(s.has(a)||s.set(a,[]),s.get(a).push(n))}let i=[...s.entries()].sort(([n],[a])=>n==="No area"?1:a==="No area"?-1:n.localeCompare(a));for(let[,n]of i){let a=new Map(n.map(c=>[c,k(this.hass,c)]));n.sort((c,l)=>a.get(c).localeCompare(a.get(l)))}return this._memo={key:t,groups:i},i}render(){let t=this._selected,e=this._open?this._groups():[];return r`
      <input
        type="text"
        placeholder=${this.multiple?"Search to add\u2026":t.length?"Change\u2026":"Search entities\u2026"}
        .value=${this._q}
        @focus=${()=>this._open=!0}
        @input=${s=>{this._q=s.target.value,this._open=!0}}
      />
      ${this._open?r`<div class="list">
            ${e.length===0?r`<div class="muted pad">No matches</div>`:p}
            ${e.map(([s,i])=>r`
                <div class="group">${s}</div>
                ${i.map(n=>r`<button class="item ${t.includes(n)?"on":""}" @click=${()=>this._toggle(n)}>
                    <ha-state-icon .hass=${this.hass} .stateObj=${this.hass.states[n]}></ha-state-icon>
                    <span class="grow">${k(this.hass,n)}<br /><small class="muted">${n}</small></span>
                    ${t.includes(n)?r`<ha-icon icon="mdi:check"></ha-icon>`:p}
                  </button>`)}
              `)}
          </div>
          <div class="row" style="justify-content:flex-end">
            <button class="btn small" @click=${()=>{this._open=!1,this._q=""}}>Done</button>
          </div>`:p}
      ${t.length?r`<div class="row wrap selected">
            ${t.map(s=>r`<span class="chip">
                <ha-state-icon .hass=${this.hass} .stateObj=${this.hass.states[s]}></ha-state-icon>
                ${k(this.hass,s)}
                <button class="x" @click=${()=>this._toggle(s)} title="Remove" aria-label="Remove ${k(this.hass,s)}">✕</button>
              </span>`)}
          </div>`:p}
    `}};He.properties={hass:{attribute:!1},domains:{attribute:!1},value:{attribute:!1},multiple:{type:Boolean},filter:{attribute:!1},_q:{state:!0},_open:{state:!0}},He.styles=[ge,D`
      :host { display: flex; flex-direction: column; gap: 8px; }
      .selected { gap: 6px; }
      .x { opacity: 0.6; padding: 0 0 0 2px; font-size: 12px; }
      .x:hover { opacity: 1; }
      .list {
        max-height: 280px; overflow: auto; border: 1px solid var(--lm-divider);
        border-radius: 10px; background: var(--lm-bg);
      }
      .group {
        position: sticky; top: 0; background: var(--lm-card); padding: 6px 12px;
        font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--lm-muted);
      }
      .item { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; padding: 8px 12px; }
      .item:hover { background: var(--lm-chip); }
      .item.on { color: var(--lm-accent); }
      .pad { padding: 12px; }
      ha-state-icon { --mdc-icon-size: 18px; }
    `];var ze=[],je=class extends O{constructor(){super(...arguments);this._close=()=>this.dispatchEvent(new CustomEvent("closed"));this._onKey=e=>{e.key==="Escape"&&ze[ze.length-1]===this&&(e.preventDefault(),this._close())}}connectedCallback(){super.connectedCallback(),this._returnFocus=Vi(),ze.push(this),window.addEventListener("keydown",this._onKey)}disconnectedCallback(){super.disconnectedCallback();let e=ze.indexOf(this);e>=0&&ze.splice(e,1),window.removeEventListener("keydown",this._onKey);let s=this._returnFocus;s?.isConnected&&s.focus({preventScroll:!0})}firstUpdated(){this.renderRoot.querySelector(".head .icon-btn")?.focus({preventScroll:!0})}render(){return r`
      <div class="backdrop" @click=${this._close}></div>
      <div class="dialog" role="dialog" aria-modal="true" aria-label=${this.heading}>
        <div class="head row between">
          <h2>${this.heading}</h2>
          <button class="icon-btn" aria-label="Close" title="Close" @click=${this._close}>
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </div>
        <div class="body"><slot></slot></div>
        <div class="foot row"><slot name="footer"></slot></div>
      </div>
    `}};je.properties={heading:{}},je.styles=[ge,D`
      :host { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; }
      .backdrop { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.55); backdrop-filter: blur(3px); }
      .dialog {
        position: relative; width: min(640px, calc(100vw - 24px)); max-height: calc(100vh - 48px);
        display: flex; flex-direction: column; background: var(--a-bg, var(--lm-card));
        border-radius: 28px; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45); overflow: hidden;
        animation: pop 0.16s ease-out;
      }
      @keyframes pop { from { transform: scale(0.96); opacity: 0; } }
      .head { padding: 18px 20px 8px; }
      .body { padding: 8px 20px 16px; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; gap: 16px; }
      /* children keep their height so the body scrolls instead of squashing (or clipping) them */
      .body ::slotted(*) { flex-shrink: 0; }
      .foot { padding: 12px 20px 18px; gap: 8px; }
      @media (max-width: 600px) {
        :host { align-items: flex-end; }
        .dialog { width: 100vw; max-height: 92vh; border-radius: 28px 28px 0 0; }
      }
    `];customElements.get("lm-entity-picker")||customElements.define("lm-entity-picker",He);customElements.get("lm-dialog")||customElements.define("lm-dialog",je);var Ki=[{id:"rooms",label:"Rooms"},{id:"scenes",label:"Scenes"},{id:"plans",label:"Plans"},{id:"switches",label:"Controls"}],Gi={rooms:["Set up each room, choose its scenes and daily plan."],scenes:["Lighting styles you can use in any room."],plans:["Change scenes automatically through the day."],switches:["Wall switches, remotes, sensors and TVs that run your rooms."]},pt={scenes:"scene",bindings:"control",schedules:"plan",rooms:"room"},Fe=class extends O{constructor(){super(),this._rev=0,this.store=new $e(this);let t=this.store,e={};Object.assign(e,{colour:new ke(t,e),scenes:new Ce(t,e),plans:new Pe(t,e),controls:new Le(t,e),roomEditor:new Oe(t,e),conflicts:new ht(t,e),rooms:new Ne(t,e),dashboard:new Be(t,e),settings:new De(t,e)}),this.views=e,t.setViews(e)}shouldUpdate(t){return t.size!==1||!t.has("hass")?!0:this.store.needsRender(t.get("hass"))}willUpdate(){this.store.willUpdate()}_fill(t){let e=Number(t.min||0),s=Number(t.max||100);t.style.setProperty("--p",`${(Number(t.value)-e)/(s-e||1)*100}%`)}firstUpdated(){let t,e=n=>{let a=n.composedPath()[0];return a?.tagName==="INPUT"&&a.type==="range"?a:void 0},s=this.renderRoot;s.addEventListener("touchstart",n=>{let a=e(n),c=n.touches[0];t=a&&c?{el:a,x:c.clientX,y:c.clientY,value:a.value}:void 0},{capture:!0,passive:!0}),s.addEventListener("touchmove",n=>{let a=n.touches[0];if(!t||t.sideways!==void 0||!a)return;let c=Math.abs(a.clientX-t.x),l=Math.abs(a.clientY-t.y);(c>6||l>6)&&(t.sideways=c>l)},{capture:!0,passive:!0});let i=n=>{let a=e(n);!t||a!==t.el||t.sideways||(a.value=t.value,n.stopImmediatePropagation())};s.addEventListener("input",i,{capture:!0}),s.addEventListener("input",n=>{let a=e(n);a&&this._fill(a)},{capture:!0}),s.addEventListener("change",i,{capture:!0}),s.addEventListener("touchend",()=>setTimeout(()=>t=void 0,0),{capture:!0,passive:!0}),s.addEventListener("touchcancel",()=>t=void 0,{capture:!0,passive:!0})}updated(){this.classList.toggle("dark",!!this.hass?.themes?.darkMode),this.renderRoot.querySelectorAll('input[type="range"]').forEach(t=>this._fill(t)),this.store.updated()}render(){let t=this.store,e=this.views,s=t._tab==="rooms"&&t._roomId?t.room(t._roomId):void 0,i=this.narrow?r`<button class="ib" title="Menu" aria-label="Menu" @click=${()=>this.dispatchEvent(new Event("hass-toggle-menu",{bubbles:!0,composed:!0}))}>
      <ha-icon icon="mdi:menu"></ha-icon></button>`:p,n=l=>r`<button class="ib" title="Back" aria-label="Back" @click=${l}><ha-icon icon="mdi:arrow-left"></ha-icon></button>`,a=t._edit&&t._edit.coll!=="rooms"?t._edit:void 0,c;if(a){let l=this._editError(),d=t._dirty,h=!a.isNew&&!d;c=r`<button class="ib" title="Back" aria-label="Back" @click=${()=>this._leaveEditor()}><ha-icon icon="mdi:arrow-left"></ha-icon></button>
        <div class="t">${a.isNew?"New":"Edit"} ${a.coll==="schedules"?"daily plan":pt[a.coll]}${a.isNew?p:r`<small class="savestate ${d?"dirty":""}">${d?"Unsaved changes":"No changes"}</small>`}</div>
        <button class="btn primary savebtn" ?disabled=${!!l||h} title=${l||(h?"No changes to save":"Save")} aria-label=${l?`Save (${l})`:"Save"} @click=${()=>this._saveEditor()}>Save</button>`}else e.dashboard._gen?c=e.dashboard._genBar():t._settingsOpen?c=r`${n(()=>t._settingsOpen=!1)}<div class="t">Settings</div>`:s?c=r`${n(()=>t._roomId=void 0)}${e.rooms._roomTitle(s)}
      <button class="ib" title="Room settings" aria-label="Room settings" @click=${()=>e.rooms._showRoomRow("fine")}><ha-icon icon="mdi:cog-outline"></ha-icon></button>`:c=r`${i}<div class="t">Light Manager</div>
      <button class="ib" title="Light Manager settings" aria-label="Light Manager settings" @click=${()=>{t._settingsOpen=!0,window.scrollTo(0,0)}}><ha-icon icon="mdi:cog-outline"></ha-icon></button>`;return r`
      <div class="appbar ${a?"fixed":""}">${c}</div>
      ${t._settingsOpen||s||e.dashboard._gen||a?p:r`<nav class="navtabs">
        ${Ki.map(l=>r`<button class=${t._tab===l.id?"sel":""}
            @click=${()=>{t._tab=l.id,t._roomId=void 0,localStorage.setItem("lm-tab",l.id)}}>${l.label}</button>`)}
      </nav>`}
      <main class=${a?"editpage":""}>
        ${t._error?r`<div class="card error">${t._error}</div>`:p}
        ${t._config?a?this._renderEditPage():e.dashboard._gen?e.dashboard._renderGen():t._settingsOpen?e.settings._renderSettings():this._renderTab():r`<div class="muted">Loading…</div>`}
      </main>
      ${t._edit&&!a?this._renderEditor():p}
      ${e.scenes._applyFor?e.scenes._renderApply():p}
      ${t._sheet&&t._config?e.rooms._renderSheet():p}
      ${e.rooms._guide&&t._config?e.rooms._renderGuide():p}
      ${e.settings._helpOpen&&t._config?e.settings._renderHelp():p}
      ${t._ask_?this._renderAsk():p}
      ${t._toast?r`<div class="toast"><span class="grow">${t._toast.text}</span>
        ${t._toast.undo?r`<button class="btn small" @click=${()=>this._undoToast()}>Undo</button>`:p}
        <button class="icon-btn" aria-label="Dismiss" title="Dismiss" @click=${()=>t._toast=void 0}>
          <ha-icon icon="mdi:close"></ha-icon></button></div>`:p}
    `}async _undoToast(){let t=this.store,e=t._toast?.undo;t._toast=void 0,(typeof e=="function"?await e():!!(await t._ws({type:"light_manager/undo"},"Couldn't undo"))?.undone)!==!1&&t._showToast("Undone")}_renderTab(){let t=this.store,[e,s]=Gi[t._tab],i=t._tab==="rooms"&&t._roomId?p:r`<div class="lede">${e}${s?r`<div class="more">${s}</div>`:p}</div>`;return r`${i}${this._renderTabBody()}`}_renderTabBody(){let t=this.store,e=this.views;switch(t._tab){case"scenes":return e.scenes._renderScenes();case"plans":return e.plans._renderSchedules();case"switches":return e.controls._renderControls();default:{let s=t._roomId?t.room(t._roomId):void 0;return s?e.rooms._renderRoomPage(s):r`${e.rooms._renderRooms()}
          ${t.enabledRooms.length?r`<button class="pill center" @click=${()=>e.dashboard._startGen()}><ha-icon icon="mdi:view-dashboard-outline"></ha-icon>Make a dashboard</button>`:p}`}}}_editError(){let t=this.store,e=this.views,{coll:s,item:i}=t._edit;if(s==="bindings")return e.controls._validBinding(i);if(s==="schedules")return(i.name||"").trim()?null:"Name is required";if(s==="scenes"){let n=(i.name||"").trim().toLowerCase();if(!n)return"Name is required";if(n==="auto")return'"Auto" is reserved';if(t.scenes.some(a=>a.id!==i.id&&a.name.trim().toLowerCase()===n))return`A scene called "${i.name.trim()}" already exists`}return null}_saveEditor(){let t=this.store,e=this.views,{coll:s,item:i}=t._edit;if(!this._editError()){if(s==="schedules")return e.plans._saveSchedule(i);if(s==="bindings"){let{_device_id:n,...a}=i.config||{};return t._save(s,{...i,config:a,name:e.controls._autoName(i)})}return t._save(s,i)}}async _leaveEditor(){let t=this.store;t._dirty&&!await t._ask({title:"Discard changes?",text:`Your changes to this ${pt[t._edit.coll]} haven't been saved.`,ok:"Discard",cancel:"Keep editing",danger:!0})||t._closeEditor()}_renderEditPage(){let t=this.store,e=this.views,{coll:s,item:i,isNew:n}=t._edit,a=this._editError();return r`
      ${s==="scenes"?e.scenes._sceneEditor(i):s==="schedules"?e.plans._scheduleEditor(i):e.controls._bindingEditor(i)}
      ${t._saveError||a&&s==="scenes"&&i.name?r`<div class="small err" style="text-align:left">${t._saveError||a}</div>`:p}
      ${s==="bindings"&&!n&&!["motion","media"].includes(i.kind)?r`<button class="btn" style="align-self:flex-start" title="Run the action now" @click=${()=>t._run(i.rooms,i.action)}><ha-icon icon="mdi:play"></ha-icon>Run now</button>`:p}
      ${n?p:r`<button class="delbtn" @click=${()=>t._delete(s,i.id,i.name)}><ha-icon icon="mdi:delete-outline"></ha-icon>Delete ${pt[s]}</button>`}
      ${e.plans._period?e.plans._renderPeriodSheet():p}
      ${e.colour._colour?e.colour._renderColourSheet():p}`}_renderEditor(){let t=this.store,e=this.views,{coll:s,item:i,isNew:n}=t._edit,a=t._editAdvanced?e.roomEditor._roomAdvanced(i):e.roomEditor._roomEditor(i),c=i.name||s==="rooms"&&i.area_id?null:"Name is required",l=t._editAdvanced?`Advanced settings \xB7 ${t._roomName(i.id)}`:`${n?"New":"Edit"} ${pt[s]}`;return r`<lm-dialog heading=${l} @closed=${()=>{t._editAdvanced=!1,t._closeEditor()}}>
      ${a}
      <div slot="footer" class="row grow">
        ${!n&&!(s==="rooms"&&i.area_id)?r`<button class="btn danger" @click=${()=>t._delete(s,i.id,i.name)}><ha-icon icon="mdi:delete-outline"></ha-icon>Delete</button>`:p}
        <span class="grow muted small err">${c||t._saveError||""}</span>
        <button class="btn" @click=${()=>{t._editAdvanced=!1,t._closeEditor()}}>Cancel</button>
        <button class="btn primary" ?disabled=${!!c} @click=${()=>t._save(s,i)}>Save</button>
      </div>
    </lm-dialog>`}_renderAsk(){let t=this.store._ask_;return r`<lm-dialog heading=${t.title} @closed=${()=>t.done(!1)}>
      ${t.text?r`<div class="muted small">${t.text}</div>`:""}
      <div slot="footer" class="row grow"><span class="grow"></span>
        <button class="btn" @click=${()=>t.done(!1)}>${t.cancel}</button>
        <button class="btn primary ${t.danger?"dangerfill":""}" @click=${()=>t.done(!0)}>${t.ok}</button></div>
    </lm-dialog>`}};Fe.properties={hass:{attribute:!1},narrow:{type:Boolean},_rev:{state:!0}},Fe.styles=[ge,Zs];customElements.get("light-manager-panel")||customElements.define("light-manager-panel",Fe);
/*! Bundled license information:

@lit/reactive-element/css-tag.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

@lit/reactive-element/reactive-element.js:
lit-html/lit-html.js:
lit-element/lit-element.js:
lit-html/directive.js:
lit-html/directives/repeat.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/is-server.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/directive-helpers.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
