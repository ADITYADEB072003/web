// ── WebOS script.js ──
// Depends on: filesystem.js (FS), terminal.js (Terminal)

// ── Window Registry ──
const windows = {};
let zTop = 100;

function registerWin(id) {
  const el = document.getElementById('win-' + id);
  if (!el) return;
  windows[id] = { el, minimized: false, maximized: false, prevRect: null };
}
['notepad','files','terminal','nano','calculator','clock'].forEach(registerWin);

function focusWin(id) {
  Object.keys(windows).forEach(k => windows[k].el.classList.remove('focused'));
  const w = windows[id]; if (!w) return;
  w.el.style.zIndex = ++zTop;
  w.el.classList.add('focused');
  document.querySelectorAll('.taskbar-btn').forEach(b => b.classList.remove('active'));
  const tb = document.querySelector(`.taskbar-btn[data-id="${id}"]`);
  if (tb) tb.classList.add('active');
}

function openApp(id) {
  closeStart();
  const w = windows[id]; if (!w) return;
  w.el.classList.remove('hidden');
  w.minimized = false; w.el.style.display = '';
  focusWin(id); addTaskbarBtn(id);
  if (id === 'files')      fmInit();
  if (id === 'terminal')   initTerm();
  if (id === 'calculator') initCalc();
}

function closeApp(id) {
  const w = windows[id]; if (!w) return;
  w.el.classList.add('hidden');
  removeTaskbarBtn(id);
}

function minimizeApp(id) {
  const w = windows[id]; if (!w) return;
  w.minimized = true; w.el.style.display = 'none';
  const tb = document.querySelector(`.taskbar-btn[data-id="${id}"]`);
  if (tb) { tb.classList.add('minimized'); tb.classList.remove('active'); }
}

function maximizeApp(id) {
  const w = windows[id]; if (!w) return;
  if (!w.maximized) {
    w.prevRect = { left: w.el.style.left, top: w.el.style.top, width: w.el.style.width, height: w.el.style.height };
    w.el.style.cssText += ';left:0;top:0;width:100%;height:calc(100vh - 48px);border-radius:0';
    w.maximized = true;
  } else {
    const r = w.prevRect;
    w.el.style.left = r.left; w.el.style.top = r.top;
    w.el.style.width = r.width; w.el.style.height = r.height;
    w.el.style.borderRadius = '12px'; w.maximized = false;
  }
}

function addTaskbarBtn(id) {
  if (document.querySelector(`.taskbar-btn[data-id="${id}"]`)) return;
  const icons = { notepad:'📝', files:'📁', terminal:'⌨️', nano:'📄', calculator:'🔢', clock:'🕐' };
  const names = { notepad:'Notepad', files:'Files', terminal:'Terminal', nano:'Nano', calculator:'Calculator', clock:'Clock' };
  const btn = document.createElement('button');
  btn.className = 'taskbar-btn active'; btn.dataset.id = id;
  btn.innerHTML = `<span style="font-size:14px">${icons[id]||'🪟'}</span> ${names[id]||id}`;
  btn.onclick = () => {
    const w = windows[id];
    if (w.minimized) { w.minimized=false; w.el.style.display=''; focusWin(id); btn.classList.remove('minimized'); }
    else if (btn.classList.contains('active')) minimizeApp(id);
    else focusWin(id);
  };
  document.getElementById('taskbar-apps').appendChild(btn);
}

function removeTaskbarBtn(id) {
  const btn = document.querySelector(`.taskbar-btn[data-id="${id}"]`);
  if (btn) btn.remove();
}

// Click window → focus
document.querySelectorAll('.window').forEach(w => {
  w.addEventListener('mousedown', () => focusWin(w.id.replace('win-','')));
});

// ── Dragging ──
let drag = null, dox = 0, doy = 0;
document.querySelectorAll('.titlebar').forEach(tb => {
  tb.addEventListener('mousedown', e => {
    if (e.target.classList.contains('tb-btn')) return;
    const id = tb.id.replace('tb-',''); focusWin(id);
    const w = windows[id]; if (!w || w.maximized) return;
    drag = w.el; dox = e.clientX - w.el.offsetLeft; doy = e.clientY - w.el.offsetTop;
    e.preventDefault();
  });
});
document.addEventListener('mousemove', e => {
  if (!drag) return;
  const maxX = window.innerWidth - drag.offsetWidth;
  const maxY = window.innerHeight - 48 - drag.offsetHeight;
  drag.style.left = Math.max(0, Math.min(maxX, e.clientX - dox)) + 'px';
  drag.style.top  = Math.max(0, Math.min(maxY, e.clientY - doy)) + 'px';
});
document.addEventListener('mouseup', () => drag = null);

// ── Resize ──
let resizing = null, rox = 0, roy = 0, rw = 0, rh2 = 0;
document.querySelectorAll('.resize-handle').forEach(rh => {
  rh.addEventListener('mousedown', e => {
    const id = rh.id.replace('rh-',''); resizing = windows[id].el;
    rox = e.clientX; roy = e.clientY;
    rw = resizing.offsetWidth; rh2 = resizing.offsetHeight;
    e.preventDefault(); e.stopPropagation();
  });
});
document.addEventListener('mousemove', e => {
  if (!resizing) return;
  resizing.style.width  = Math.max(300, rw  + e.clientX - rox) + 'px';
  resizing.style.height = Math.max(200, rh2 + e.clientY - roy) + 'px';
});
document.addEventListener('mouseup', () => resizing = null);

// ── Taskbar Clock ──
function updateClock() {
  const n = new Date();
  document.getElementById('clock-time').textContent = n.toLocaleTimeString('en',{hour:'2-digit',minute:'2-digit'});
  document.getElementById('clock-date').textContent = n.toLocaleDateString('en',{weekday:'short',month:'short',day:'numeric'});
  document.getElementById('clock-app-time').textContent = n.toLocaleTimeString();
  document.getElementById('clock-app-date').textContent = n.toLocaleDateString('en',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
}
setInterval(updateClock, 1000); updateClock();

// ── Start Menu ──
let startOpen = false;
function toggleStart(e) { e.stopPropagation(); startOpen=!startOpen; document.getElementById('start-menu').className=startOpen?'open':''; }
function closeStart() { startOpen=false; document.getElementById('start-menu').className=''; }
document.addEventListener('click', e => { if (!e.target.closest('#start-menu')&&!e.target.closest('#start-btn')) closeStart(); hideCtx(); hideFmCtx(); });

// ── Desktop Context Menu ──
document.getElementById('desktop').addEventListener('contextmenu', e => {
  if (e.target.closest('.window')||e.target.closest('#taskbar')) return;
  e.preventDefault();
  const m = document.getElementById('ctx-menu');
  m.style.display='block'; m.style.left=e.clientX+'px'; m.style.top=Math.min(e.clientY, window.innerHeight-200)+'px';
});
function hideCtx() { document.getElementById('ctx-menu').style.display='none'; }
function selectIcon(el) { document.querySelectorAll('.desktop-icon').forEach(i=>i.style.background=''); el.style.background='rgba(88,166,255,0.15)'; }

// ══════════════════════════════════════════════════
// ── Terminal ──
// ══════════════════════════════════════════════════
let termInit = false;
function initTerm() {
  if (termInit) return; termInit = true;
  Terminal.setEditorCallback(openNano);
  Terminal.init(
    document.getElementById('term-output'),
    document.getElementById('term-input'),
    document.getElementById('term-prompt-label')
  );
  setTimeout(() => Terminal.focus(), 50);
}

// ══════════════════════════════════════════════════
// ── Nano Editor ──
// ══════════════════════════════════════════════════
let nanoFile = null, nanoClipboard = '';

function openNano(filePath) {
  nanoFile = filePath ? FS.normalizePath(filePath) : null;
  const ta = document.getElementById('nano-textarea');
  const title = document.getElementById('nano-title');
  const fn = document.getElementById('nano-filename');
  const status = document.getElementById('nano-status');

  if (nanoFile) {
    const r = FS.cat(nanoFile);
    if (r.error) {
      // New file
      ta.value = '';
      FS.touch(nanoFile);
      status.textContent = 'New File';
    } else {
      ta.value = r.content;
      status.textContent = 'Read ' + r.content.length + ' bytes';
    }
    const name = FS.basename(nanoFile);
    title.textContent = 'nano — ' + name;
    fn.textContent = name;
  } else {
    ta.value = ''; title.textContent = 'nano — new file'; fn.textContent = 'New Buffer'; status.textContent = 'New File';
  }

  openApp('nano');
  setTimeout(() => { ta.focus(); nanoUpdatePos(); }, 50);
}

function nanoSave() {
  const ta = document.getElementById('nano-textarea');
  const status = document.getElementById('nano-status');
  if (!nanoFile) {
    const name = prompt('Save as:', 'untitled.txt');
    if (!name) return;
    nanoFile = FS.normalizePath('/home/user/Desktop/' + name);
    document.getElementById('nano-title').textContent = 'nano — ' + name;
    document.getElementById('nano-filename').textContent = name;
  }
  const err = FS.write(nanoFile, ta.value);
  if (err) { status.textContent = 'ERROR: ' + err; return; }
  status.textContent = 'Wrote ' + ta.value.length + ' bytes';
  // Refresh FM if open
  if (!windows.files.el.classList.contains('hidden')) fmRefresh();
}

function nanoClose() {
  const ta = document.getElementById('nano-textarea');
  const saved = nanoFile ? FS.cat(nanoFile).content === ta.value : !ta.value;
  if (!saved) {
    if (!confirm('Unsaved changes. Close anyway?')) return;
  }
  closeApp('nano'); nanoFile = null;
}

function nanoUpdatePos() {
  const ta = document.getElementById('nano-textarea');
  const text = ta.value.substring(0, ta.selectionStart);
  const lines = text.split('\n');
  document.getElementById('nano-pos').textContent = `Ln ${lines.length}, Col ${lines[lines.length-1].length+1}`;
}

document.getElementById('nano-textarea').addEventListener('keydown', e => {
  const ta = e.target;
  if (e.ctrlKey) {
    if (e.key==='s') { e.preventDefault(); nanoSave(); return; }
    if (e.key==='x') { e.preventDefault(); nanoClose(); return; }
    if (e.key==='k') {
      e.preventDefault();
      const start = ta.value.lastIndexOf('\n', ta.selectionStart-1)+1;
      const end   = ta.value.indexOf('\n', ta.selectionStart);
      nanoClipboard = ta.value.slice(start, end===-1?undefined:end+1);
      ta.value = ta.value.slice(0,start) + (end===-1?'':ta.value.slice(end+1));
      return;
    }
    if (e.key==='u') {
      e.preventDefault();
      const pos = ta.selectionStart;
      ta.value = ta.value.slice(0,pos) + nanoClipboard + ta.value.slice(pos);
      return;
    }
    if (e.key==='w') {
      e.preventDefault();
      const q = prompt('Search:');
      if (!q) return;
      const idx = ta.value.indexOf(q, ta.selectionStart+1);
      if (idx >= 0) { ta.setSelectionRange(idx, idx+q.length); ta.focus(); }
      else { alert('Not found: ' + q); }
      return;
    }
  }
  if (e.key==='Tab') { e.preventDefault(); const p=ta.selectionStart; ta.value=ta.value.slice(0,p)+'  '+ta.value.slice(p); ta.selectionStart=ta.selectionEnd=p+2; }
});
document.getElementById('nano-textarea').addEventListener('keyup', nanoUpdatePos);
document.getElementById('nano-textarea').addEventListener('click', nanoUpdatePos);

// ══════════════════════════════════════════════════
// ── File Manager (backed by FS) ──
// ══════════════════════════════════════════════════
let fmPath = '/home/user/Desktop';
let fmHistory = ['/home/user/Desktop'];
let fmHistIdx = 0;
let fmView = 'grid';     // 'grid' | 'list'
let fmSelected = null;
let fmClipboard = null;  // { op:'copy'|'cut', path }
let fmInitialized = false;

const fmIcons = {
  dir:'📁', txt:'📄', md:'📝', js:'📜', ts:'📜', css:'🎨', html:'🌐',
  json:'📋', pdf:'📕', doc:'📝', docx:'📝', xlsx:'📊', csv:'📊',
  jpg:'🖼️', jpeg:'🖼️', png:'🖼️', gif:'🖼️', svg:'🎨',
  mp3:'🎵', wav:'🎵', ogg:'🎵',
  mp4:'🎬', zip:'🗜️', tar:'🗜️', gz:'🗜️', exe:'⚙️',
};

function fmGetIcon(name, type) {
  if (type === 'dir') return '📁';
  const ext = name.split('.').pop().toLowerCase();
  return fmIcons[ext] || '📄';
}

function fmInit() {
  if (!fmInitialized) { fmInitialized = true; }
  fmRender();
}

function fmNav(path) {
  const norm = FS.normalizePath(path);
  const node = FS.getNode(norm);
  if (!node || node.type !== 'dir') { alert('Not a directory: ' + path); return; }
  fmPath = norm;
  // Trim forward history on new navigation
  fmHistory = fmHistory.slice(0, fmHistIdx + 1);
  fmHistory.push(norm);
  fmHistIdx = fmHistory.length - 1;
  fmSelected = null;
  fmRender();
}

function fmBack() {
  if (fmHistIdx > 0) { fmHistIdx--; fmPath = fmHistory[fmHistIdx]; fmSelected=null; fmRender(); }
}

function fmForward() {
  if (fmHistIdx < fmHistory.length - 1) { fmHistIdx++; fmPath = fmHistory[fmHistIdx]; fmSelected=null; fmRender(); }
}

function fmUp() {
  const parent = FS.dirname(fmPath);
  if (parent !== fmPath) fmNav(parent);
}

function fmRefresh() { fmRender(); }

function fmRender(searchTerm) {
  const node = FS.getNode(fmPath);
  if (!node) return;

  // Update UI
  document.getElementById('fm-path').textContent = FS.displayPath(fmPath);
  document.getElementById('files-title').textContent = 'Files — ' + FS.displayPath(fmPath);
  document.getElementById('fm-back-btn').style.opacity = fmHistIdx > 0 ? '1' : '0.3';
  document.getElementById('fm-fwd-btn').style.opacity  = fmHistIdx < fmHistory.length - 1 ? '1' : '0.3';

  // Sidebar active
  document.querySelectorAll('.fm-sidebar-item').forEach(i => {
    const target = i.getAttribute('onclick')?.match(/'([^']+)'/)?.[1];
    if (target) i.classList.toggle('active', FS.normalizePath(target) === fmPath);
  });

  let entries = Object.values(node.children).map(n => ({ name: n.name, type: n.type, node: n }));
  if (searchTerm) entries = entries.filter(e => e.name.toLowerCase().includes(searchTerm.toLowerCase()));

  // Sort: dirs first, then alpha
  entries.sort((a,b) => {
    if (a.type !== b.type) return a.type==='dir' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const main = document.getElementById('fm-main');
  document.getElementById('fm-statusbar').textContent = `${entries.length} item${entries.length!==1?'s':''}`
    + (fmClipboard ? ' · clipboard: ' + FS.basename(fmClipboard.path) : '');

  if (fmView === 'grid') {
    main.className = 'fm-main';
    main.innerHTML = entries.length ? `<div class="fm-files">${entries.map(e => fmFileHTML(e)).join('')}</div>`
      : '<div class="fm-empty">Empty folder</div>';
  } else {
    main.className = 'fm-main';
    main.innerHTML = `<div class="fm-list-header"><span>Name</span><span>Type</span><span>Modified</span></div>`
      + (entries.length ? `<div class="fm-list">${entries.map(e => fmListRowHTML(e)).join('')}</div>`
      : '<div class="fm-empty">Empty folder</div>');
  }

  // Attach context menu
  main.addEventListener('contextmenu', e => {
    const item = e.target.closest('.fm-file,.fm-list-row');
    if (!item) return;
    e.preventDefault(); e.stopPropagation();
    fmSelected = item.dataset.name;
    showFmCtx(e.clientX, e.clientY, item.dataset.type);
  });
}

function fmFileHTML(e) {
  const icon = fmGetIcon(e.name, e.type);
  const sel  = fmSelected === e.name ? 'selected' : '';
  return `<div class="fm-file ${sel}" data-name="${e.name}" data-type="${e.type}"
    onclick="fmSelect('${e.name}')"
    ondblclick="fmOpen('${e.name}','${e.type}')"
    oncontextmenu="fmSelect('${e.name}')">
    <div class="fm-file-icon">${icon}</div>
    <div class="fm-file-name">${e.name}</div>
  </div>`;
}

function fmListRowHTML(e) {
  const icon = fmGetIcon(e.name, e.type);
  const sel  = fmSelected === e.name ? 'selected' : '';
  const date = new Date(e.node.modified).toLocaleDateString('en',{month:'short',day:'numeric',year:'numeric'});
  return `<div class="fm-list-row ${sel}" data-name="${e.name}" data-type="${e.type}"
    onclick="fmSelect('${e.name}')"
    ondblclick="fmOpen('${e.name}','${e.type}')">
    <span>${icon} ${e.name}</span>
    <span style="color:var(--text3)">${e.type}</span>
    <span style="color:var(--text3)">${date}</span>
  </div>`;
}

function fmSelect(name) {
  fmSelected = name;
  document.querySelectorAll('.fm-file,.fm-list-row').forEach(el => el.classList.toggle('selected', el.dataset.name === name));
}

function fmOpen(name, type) {
  const fullPath = FS.normalizePath(fmPath + '/' + name);
  if (type === 'dir') { fmNav(fullPath); return; }
  // Open text files in notepad
  const textExts = ['txt','md','js','ts','css','html','json','sh','bashrc','profile','conf','cfg','ini','log','py','java','c','cpp'];
  const ext = name.split('.').pop().toLowerCase();
  if (textExts.includes(ext) || !name.includes('.')) {
    const r = FS.cat(fullPath);
    if (!r.error) {
      openApp('notepad');
      document.getElementById('notepad-textarea').value = r.content;
      document.getElementById('notepad-title').textContent = 'Notepad — ' + name;
      document.getElementById('nt-file').textContent = name;
      notepadCurrentFile = fullPath;
      updateNtStatus();
    }
  }
}

function fmSearch(val) { fmRender(val || undefined); }

function fmToggleView() {
  fmView = fmView === 'grid' ? 'list' : 'grid';
  document.getElementById('fm-view-btn').textContent = fmView === 'grid' ? '⊞' : '☰';
  fmRender();
}

function fmNewFolder() {
  const name = prompt('Folder name:', 'New Folder');
  if (!name) return;
  const err = FS.mkdir(FS.normalizePath(fmPath + '/' + name));
  if (err) alert(err); else fmRender();
}

function fmNewFile() {
  const name = prompt('File name:', 'untitled.txt');
  if (!name) return;
  const err = FS.touch(FS.normalizePath(fmPath + '/' + name));
  if (err) alert(err); else fmRender();
}

function fmPathClick() {
  const inp = document.getElementById('fm-path-input');
  const disp = document.getElementById('fm-path');
  inp.value = fmPath; disp.style.display='none'; inp.style.display='flex'; inp.focus(); inp.select();
}
function fmPathEnter(e) {
  if (e.key==='Enter') { fmNav(e.target.value); fmPathBlur(); }
  if (e.key==='Escape') fmPathBlur();
}
function fmPathBlur() {
  document.getElementById('fm-path').style.display=''; document.getElementById('fm-path-input').style.display='none';
}

// FM Context Menu
let fmCtxTarget = null;
function showFmCtx(x, y, type) {
  const m = document.getElementById('fm-ctx');
  m.style.display='block'; m.style.left=x+'px'; m.style.top=Math.min(y, window.innerHeight-200)+'px';
  m.querySelector('[onclick*="open"]').style.display = type==='dir'?'flex':'none';
  m.querySelector('[onclick*="edit"]').style.display = type==='file'?'flex':'none';
}
function hideFmCtx() { document.getElementById('fm-ctx').style.display='none'; }

function fmCtxAction(action) {
  hideFmCtx();
  if (!fmSelected) return;
  const fullPath = FS.normalizePath(fmPath + '/' + fmSelected);
  if (action==='open')   { fmOpen(fmSelected, FS.getNode(fullPath)?.type); }
  else if (action==='edit') { openNano(fullPath); }
  else if (action==='rename') {
    const name = prompt('New name:', fmSelected);
    if (!name || name === fmSelected) return;
    const err = FS.mv(fullPath, FS.normalizePath(fmPath + '/' + name));
    if (err) alert(err); else { fmSelected=null; fmRender(); }
  }
  else if (action==='copy') { fmClipboard = { op:'copy', path: fullPath }; fmRender(); }
  else if (action==='cut')  { fmClipboard = { op:'cut',  path: fullPath }; fmRender(); }
  else if (action==='paste') {
    if (!fmClipboard) return;
    const err = fmClipboard.op==='copy'
      ? FS.cp(fmClipboard.path, fmPath)
      : FS.mv(fmClipboard.path, fmPath);
    if (err) alert(err);
    else { if (fmClipboard.op==='cut') fmClipboard=null; fmRender(); }
  }
  else if (action==='delete') {
    if (!confirm(`Delete "${fmSelected}"?`)) return;
    const node = FS.getNode(fullPath);
    const err = FS.rm(fullPath, { recursive: node?.type==='dir' });
    if (err) alert(err); else { fmSelected=null; fmRender(); }
  }
}

// ══════════════════════════════════════════════════
// ── Notepad ──
// ══════════════════════════════════════════════════
let notepadCurrentFile = null;
const ntArea = document.getElementById('notepad-textarea');

ntArea.addEventListener('input', updateNtStatus);
ntArea.addEventListener('keyup', updateNtStatus);

function updateNtStatus() {
  const txt = ntArea.value;
  const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
  document.getElementById('nt-wc').textContent = `${words} word${words!==1?'s':''} · ${txt.length} char${txt.length!==1?'s':''}`;
  const lines = txt.substring(0, ntArea.selectionStart).split('\n');
  document.getElementById('nt-cursor').textContent = `Ln ${lines.length}, Col ${lines[lines.length-1].length+1}`;
}

function updateNotepadFont() {
  ntArea.style.fontFamily = document.getElementById('notepad-font').value;
}

function notepadAction(a) {
  if (a==='new') {
    if (ntArea.value && !confirm('Discard changes?')) return;
    ntArea.value=''; notepadCurrentFile=null;
    document.getElementById('notepad-title').textContent='Notepad — untitled';
    document.getElementById('nt-file').textContent='untitled';
    updateNtStatus();
  } else if (a==='save') {
    if (!notepadCurrentFile) {
      const name = prompt('Save as (in ~/Desktop):', 'untitled.txt');
      if (!name) return;
      notepadCurrentFile = FS.normalizePath('/home/user/Desktop/' + name);
      document.getElementById('notepad-title').textContent='Notepad — '+name;
      document.getElementById('nt-file').textContent=name;
    }
    const err = FS.write(notepadCurrentFile, ntArea.value);
    if (err) alert(err);
    else { if (!windows.files.el.classList.contains('hidden')) fmRefresh(); }
  } else if (a==='copy') {
    navigator.clipboard.writeText(ntArea.value).catch(()=>{});
  } else if (a==='upper') {
    const s=ntArea.selectionStart, e=ntArea.selectionEnd;
    ntArea.value=ntArea.value.slice(0,s)+ntArea.value.slice(s,e).toUpperCase()+ntArea.value.slice(e);
  } else if (a==='lower') {
    const s=ntArea.selectionStart, e=ntArea.selectionEnd;
    ntArea.value=ntArea.value.slice(0,s)+ntArea.value.slice(s,e).toLowerCase()+ntArea.value.slice(e);
  } else if (a==='wc') { updateNtStatus(); }
}

// ══════════════════════════════════════════════════
// ── Calculator ──
// ══════════════════════════════════════════════════
let calcExpr='', calcVal='0', calcJustEvaled=false;

function initCalc() {
  const g = document.getElementById('calc-grid');
  if (g.children.length) return;
  const btns=[['C','dark','AC'],['±','dark','±'],['%','dark','%'],['÷','op','÷'],['7','','7'],['8','','8'],['9','','9'],['×','op','×'],['4','','4'],['5','','5'],['6','','6'],['−','op','−'],['1','','1'],['2','','2'],['3','','3'],['+','op','+'],['0','span2','0'],['.','','.'],['=','eq','=']];
  btns.forEach(([l,cls,v])=>{const b=document.createElement('button');b.className='calc-btn '+cls;b.textContent=l;b.addEventListener('click',()=>calcPress(v));g.appendChild(b);});
}

function calcPress(v) {
  const ops=['÷','×','−','+'];
  if(v==='AC'){calcExpr='';calcVal='0';}
  else if(v==='±'){calcVal=String(-parseFloat(calcVal)||0);}
  else if(v==='%'){calcVal=String(parseFloat(calcVal)/100);}
  else if(v==='='){try{const e=calcExpr+calcVal;const r=Function('"use strict";return('+e.replace(/÷/g,'/').replace(/×/g,'*').replace(/−/g,'-')+')')();calcExpr=e+'=';calcVal=String(parseFloat(r.toFixed(10)));calcJustEvaled=true;}catch{calcVal='Error';}}
  else if(ops.includes(v)){if(calcJustEvaled){calcExpr=calcVal+v;calcVal='0';calcJustEvaled=false;}else{calcExpr+=calcVal+v;calcVal='0';}}
  else{if(calcJustEvaled||calcVal==='0'){calcVal=v;calcJustEvaled=false;}else calcVal+=v;}
  document.getElementById('calc-val').textContent=calcVal.length>12?parseFloat(calcVal).toExponential(4):calcVal;
  document.getElementById('calc-expr').textContent=calcExpr;
}

document.addEventListener('keydown', e=>{
  if(!windows.calculator||windows.calculator.el.classList.contains('hidden')) return;
  if(!windows.calculator.el.classList.contains('focused')) return;
  const map={'0':'0','1':'1','2':'2','3':'3','4':'4','5':'5','6':'6','7':'7','8':'8','9':'9','.':'.','Enter':'=','=':'=','+':'+','-':'−','*':'×','/':'÷','Backspace':'AC','Escape':'AC'};
  if(map[e.key]) calcPress(map[e.key]);
});

// ══════════════════════════════════════════════════
// ── Clock App ──
// ══════════════════════════════════════════════════
let swRunning=false,swStart=0,swElapsed=0,swTimer=null;

function setClockTab(tab,el){
  document.querySelectorAll('.clock-tab').forEach(t=>t.classList.remove('active')); el.classList.add('active');
  document.getElementById('clock-view').style.display=tab==='clock'?'':'none';
  document.getElementById('sw-view').style.display=tab==='stopwatch'?'flex':'none';
}
function swToggle(){
  if(!swRunning){swRunning=true;swStart=Date.now()-swElapsed;document.getElementById('sw-start').textContent='Stop';document.getElementById('sw-start').className='sw-btn red';swTimer=setInterval(updateSw,50);}
  else{swRunning=false;clearInterval(swTimer);document.getElementById('sw-start').textContent='Start';document.getElementById('sw-start').className='sw-btn green';}
}
function swReset(){swRunning=false;clearInterval(swTimer);swElapsed=0;document.getElementById('sw-display').textContent='00:00.00';document.getElementById('sw-start').textContent='Start';document.getElementById('sw-start').className='sw-btn green';}
function updateSw(){swElapsed=Date.now()-swStart;const m=Math.floor(swElapsed/60000),s=Math.floor((swElapsed%60000)/1000),cs=Math.floor((swElapsed%1000)/10);document.getElementById('sw-display').textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(cs).padStart(2,'0')}`;}
