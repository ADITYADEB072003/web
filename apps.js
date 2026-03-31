// ══════════════════════════════════════════════════════════════
// apps.js  –  Paint · Music · Calendar · Image Viewer · Code Editor
// ══════════════════════════════════════════════════════════════

// ─────────────────────────────────────────────
// PAINT
// ─────────────────────────────────────────────
const Paint = (() => {
  let canvas, ctx, drawing = false, tool = 'pen', color = '#58a6ff', size = 4;
  let lastX = 0, lastY = 0, snapStart = null;
  let history = [], historyIdx = -1;
  let fillColor = '#ffffff', textMode = false;

  function init() {
    canvas = document.getElementById('paint-canvas');
    if (!canvas || canvas._paintInit) return;
    canvas._paintInit = true;
    ctx = canvas.getContext('2d');
    resize();
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    saveState();

    canvas.addEventListener('mousedown', e => {
      drawing = true;
      const pos = getPos(e);
      lastX = pos.x; lastY = pos.y;
      snapStart = { x: pos.x, y: pos.y };
      if (tool === 'fill')  { floodFill(pos.x, pos.y, color); drawing = false; return; }
      if (tool === 'text')  { addText(pos.x, pos.y); drawing = false; return; }
      if (tool === 'eyedropper') { pickColor(pos.x, pos.y); drawing = false; return; }
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    });

    canvas.addEventListener('mousemove', e => {
      if (!drawing) return;
      const pos = getPos(e);
      if (tool === 'pen' || tool === 'eraser') {
        ctx.lineWidth   = tool === 'eraser' ? size * 3 : size;
        ctx.strokeStyle = tool === 'eraser' ? '#1a1a2e' : color;
        ctx.lineCap     = 'round';
        ctx.lineJoin    = 'round';
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        lastX = pos.x; lastY = pos.y;
      }
    });

    canvas.addEventListener('mouseup', e => {
      if (!drawing) return;
      const pos = getPos(e);
      if (tool === 'line')      drawLine(snapStart, pos);
      else if (tool === 'rect') drawRect(snapStart, pos);
      else if (tool === 'circle') drawCircle(snapStart, pos);
      drawing = false;
      saveState();
    });

    canvas.addEventListener('mouseleave', () => { if (drawing && (tool==='pen'||tool==='eraser')) { drawing=false; saveState(); } });
    window.addEventListener('resize', resize);
  }

  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: Math.round(e.clientX - r.left), y: Math.round(e.clientY - r.top) };
  }

  function resize() {
    const cont = canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    const w = cont.clientWidth, h = cont.clientHeight;
    const saved = canvas.toDataURL();
    canvas.width  = w; canvas.height = h;
    canvas.style.width  = w + 'px'; canvas.style.height = h + 'px';
    const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0); img.src = saved;
  }

  function saveState() {
    history = history.slice(0, historyIdx + 1);
    history.push(canvas.toDataURL());
    historyIdx = history.length - 1;
    if (history.length > 30) { history.shift(); historyIdx--; }
  }

  function drawLine(a, b) {
    ctx.strokeStyle = color; ctx.lineWidth = size; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  function drawRect(a, b) {
    ctx.strokeStyle = color; ctx.lineWidth = size;
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  function drawCircle(a, b) {
    const rx = Math.abs(b.x - a.x) / 2, ry = Math.abs(b.y - a.y) / 2;
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    ctx.strokeStyle = color; ctx.lineWidth = size;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  }

  function floodFill(x, y, fillC) {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;
    const idx  = (y * canvas.width + x) * 4;
    const tr = data[idx], tg = data[idx+1], tb = data[idx+2], ta = data[idx+3];
    const fc = hexToRgb(fillC);
    if (tr===fc.r && tg===fc.g && tb===fc.b) return;
    const stack = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop();
      if (cx < 0 || cx >= canvas.width || cy < 0 || cy >= canvas.height) continue;
      const i = (cy * canvas.width + cx) * 4;
      if (data[i]!==tr||data[i+1]!==tg||data[i+2]!==tb||data[i+3]!==ta) continue;
      data[i]=fc.r; data[i+1]=fc.g; data[i+2]=fc.b; data[i+3]=255;
      stack.push([cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]);
    }
    ctx.putImageData(imgData, 0, 0); saveState();
  }

  function addText(x, y) {
    const txt = prompt('Text:'); if (!txt) return;
    ctx.fillStyle = color; ctx.font = `${size * 4 + 10}px Inter, sans-serif`;
    ctx.fillText(txt, x, y); saveState();
  }

  function pickColor(x, y) {
    const d = ctx.getImageData(x, y, 1, 1).data;
    color = rgbToHex(d[0], d[1], d[2]);
    document.getElementById('paint-color').value = color;
  }

  function hexToRgb(hex) {
    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    return {r,g,b};
  }
  function rgbToHex(r,g,b) { return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join(''); }

  return {
    init,
    setTool(t)  { tool = t; document.querySelectorAll('.paint-tool').forEach(b=>b.classList.toggle('active', b.dataset.tool===t)); },
    setColor(c) { color = c; },
    setSize(s)  { size = parseInt(s); },
    clear()     { ctx.fillStyle='#1a1a2e'; ctx.fillRect(0,0,canvas.width,canvas.height); saveState(); },
    undo()      { if(historyIdx>0){historyIdx--;const img=new Image();img.onload=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);};img.src=history[historyIdx];} },
    redo()      { if(historyIdx<history.length-1){historyIdx++;const img=new Image();img.onload=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);};img.src=history[historyIdx];} },
    save()      { const a=document.createElement('a');a.download='painting.png';a.href=canvas.toDataURL();a.click(); },
    resize,
  };
})();


// ─────────────────────────────────────────────
// MUSIC PLAYER — standalone, no backend needed
// Supports: built-in demo tracks, upload local files, add by URL
// Real HTML5 audio + Web Audio API visualizer
// ─────────────────────────────────────────────
const MusicPlayer = (() => {
  // ── State ──
  let tracks = [
    { id: 1, title: 'Neon Drift',      artist: 'Synthwave',  duration: '3:42', durationSec: 222, color: '#58a6ff', src: null, isDemo: true },
    { id: 2, title: 'Dark Horizon',    artist: 'Ambient',    duration: '4:15', durationSec: 255, color: '#a855f7', src: null, isDemo: true },
    { id: 3, title: 'Circuit Breaker', artist: 'Electronic', duration: '2:58', durationSec: 178, color: '#3fb950', src: null, isDemo: true },
    { id: 4, title: 'Pulse Wave',      artist: 'Chillstep',  duration: '5:01', durationSec: 301, color: '#d29922', src: null, isDemo: true },
    { id: 5, title: 'Digital Rain',    artist: 'Lofi',       duration: '3:30', durationSec: 210, color: '#f85149', src: null, isDemo: true },
  ];
  let nextId      = 6;
  let currentIdx  = 0;
  let isPlaying   = false;
  let canvas, cCtx, animFrame, simPhase = 0;

  // ── Audio ──
  let audioEl    = null;
  let audioCtx   = null;
  let analyser   = null;
  let sourceNode = null;
  let simInterval = null, simSec = 0;

  // ── Upload modal state ──
  let _uploadMode = 'file';
  let _pendingFile = null;

  // ────────────────────────────────
  // Init
  // ────────────────────────────────
  function init() {
    canvas = document.getElementById('music-vis');
    if (!canvas || canvas._musicInit) return;
    canvas._musicInit = true;
    cCtx = canvas.getContext('2d');
    resizeVis();
    window.addEventListener('resize', resizeVis);
    renderTrackList();
    loadTrackMeta(0);
    drawLoop();
  }

  function resizeVis() {
    if (!canvas) return;
    const p = canvas.parentElement;
    canvas.width  = p.clientWidth  || 400;
    canvas.height = p.clientHeight || 120;
  }

  // ────────────────────────────────
  // Audio element (created once)
  // ────────────────────────────────
  function ensureAudio() {
    if (audioEl) return;
    audioEl = new Audio();
    audioEl.crossOrigin = 'anonymous';
    audioEl.addEventListener('ended',          () => nextTrack());
    audioEl.addEventListener('timeupdate',     updateProgress);
    audioEl.addEventListener('loadedmetadata', onMetaLoaded);
    audioEl.addEventListener('error',          () => setStatus('Playback error'));

    try {
      audioCtx   = new (window.AudioContext || window.webkitAudioContext)();
      analyser   = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      sourceNode = audioCtx.createMediaElementSource(audioEl);
      sourceNode.connect(analyser);
      analyser.connect(audioCtx.destination);
    } catch(e) { /* Web Audio not available, use simulation */ }
  }

  function onMetaLoaded() {
    const dur = audioEl.duration;
    if (!isFinite(dur)) return;
    const m = Math.floor(dur/60), s = Math.floor(dur%60);
    const str = `${m}:${String(s).padStart(2,'0')}`;
    if (tracks[currentIdx]) {
      tracks[currentIdx].duration    = str;
      tracks[currentIdx].durationSec = Math.round(dur);
    }
    const el = document.getElementById('music-dur');
    if (el) el.textContent = str;
  }

  function updateProgress() {
    if (!audioEl || !isFinite(audioEl.duration) || audioEl.duration === 0) return;
    const pct = (audioEl.currentTime / audioEl.duration) * 100;
    const fill = document.getElementById('music-progress-fill');
    if (fill) fill.style.width = pct + '%';
    const m = Math.floor(audioEl.currentTime/60), s = Math.floor(audioEl.currentTime%60);
    const el = document.getElementById('music-elapsed');
    if (el) el.textContent = `${m}:${String(s).padStart(2,'0')}`;
  }

  // ────────────────────────────────
  // Track management
  // ────────────────────────────────
  function loadTrackMeta(idx) {
    currentIdx = idx;
    const t = tracks[idx];
    setText('music-title',   t.title);
    setText('music-artist',  t.artist);
    setText('music-dur',     t.duration);
    setText('music-elapsed', '0:00');
    const fill = document.getElementById('music-progress-fill');
    if (fill) fill.style.width = '0%';
    renderTrackList();
  }

  async function playTrack(idx) {
    stopSim();
    if (audioEl) { audioEl.pause(); audioEl.src = ''; }

    loadTrackMeta(idx);
    const t = tracks[idx];

    if (t.isDemo || !t.src) {
      // Demo — simulate
      isPlaying = true;
      updatePlayBtn();
      startSim();
      setStatus('Demo track — upload or add a URL to hear real audio');
      return;
    }

    // Real audio
    ensureAudio();
    try {
      if (audioCtx && audioCtx.state === 'suspended') await audioCtx.resume();
      audioEl.src = t.src;
      audioEl.load();
      await audioEl.play();
      isPlaying = true;
      updatePlayBtn();
      setStatus('');
    } catch(err) {
      setStatus('Could not play: ' + err.message);
      isPlaying = false;
      updatePlayBtn();
    }
  }

  // Simulated playback for demo tracks
  function startSim() {
    stopSim();
    simSec = 0;
    const t = tracks[currentIdx];
    const total = t.durationSec || 200;
    simInterval = setInterval(() => {
      simSec++;
      const pct = Math.min(simSec / total * 100, 100);
      const fill = document.getElementById('music-progress-fill');
      if (fill) fill.style.width = pct + '%';
      const m = Math.floor(simSec/60), s = simSec%60;
      setText('music-elapsed', `${m}:${String(s).padStart(2,'0')}`);
      if (simSec >= total) { stopSim(); nextTrack(); }
    }, 1000);
  }
  function stopSim() { clearInterval(simInterval); simSec = 0; }

  function nextTrack() { const n = (currentIdx+1) % tracks.length; if (isPlaying) playTrack(n); else loadTrackMeta(n); }
  function prevTrack() {
    if (audioEl && audioEl.currentTime > 3) { audioEl.currentTime = 0; return; }
    const p = (currentIdx-1+tracks.length) % tracks.length;
    if (isPlaying) playTrack(p); else loadTrackMeta(p);
  }

  function updatePlayBtn() {
    const btn = document.getElementById('music-play-btn');
    if (btn) btn.textContent = isPlaying ? '⏸' : '▶';
  }
  function setStatus(msg) { const el = document.getElementById('music-status'); if (el) el.textContent = msg; }
  function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

  // ────────────────────────────────
  // Visualizer draw loop
  // ────────────────────────────────
  function drawLoop() {
    animFrame = requestAnimationFrame(drawLoop);
    if (!cCtx || !canvas) return;
    const w = canvas.width, h = canvas.height;
    cCtx.clearRect(0, 0, w, h);

    const t = tracks[currentIdx] || { color: '#58a6ff' };
    const barCount = 48;
    let freqData = null;

    // Use real frequency data if available and playing real audio
    if (analyser && isPlaying && audioEl && audioEl.src && !tracks[currentIdx]?.isDemo) {
      freqData = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(freqData);
    }

    for (let i = 0; i < barCount; i++) {
      let bh;
      if (freqData) {
        const di = Math.floor((i / barCount) * freqData.length);
        bh = (freqData[di] / 255) * (h * 0.85);
      } else {
        bh = isPlaying
          ? Math.abs(Math.sin(simPhase + i*0.4)*0.6 + Math.sin(simPhase*1.3 + i*0.7)*0.4) * (h*0.8)
          : 3;
      }

      const x     = (i / barCount) * w;
      const bw    = w / barCount - 1.5;
      const alpha = isPlaying ? 0.55 + 0.45 * (bh / (h * 0.85)) : 0.15;
      cCtx.fillStyle = t.color + Math.round(Math.min(alpha,1) * 255).toString(16).padStart(2,'0');
      cCtx.beginPath();
      if (cCtx.roundRect) cCtx.roundRect(x, (h-bh)/2, bw, Math.max(bh,2), 2);
      else cCtx.rect(x, (h-bh)/2, bw, Math.max(bh,2));
      cCtx.fill();
    }
    if (isPlaying) simPhase += 0.055;
  }

  // ────────────────────────────────
  // Track list render
  // ────────────────────────────────
  function renderTrackList() {
    const list = document.getElementById('music-tracklist');
    if (!list) return;
    if (!tracks.length) {
      list.innerHTML = '<div class="music-empty">No tracks. Click + Add Music to get started.</div>';
      return;
    }
    list.innerHTML = tracks.map((t,i) => `
      <div class="music-track ${i===currentIdx?'active':''}" onclick="MusicPlayer.selectTrack(${i})">
        <div class="mt-num">${i===currentIdx&&isPlaying ? '<span style="color:var(--accent)">▶</span>' : i+1}</div>
        <div class="mt-info">
          <div class="mt-title">${esc(t.title)}</div>
          <div class="mt-artist">${esc(t.artist)}${t.isDemo ? ' <span class="mt-demo">demo</span>' : ''}</div>
        </div>
        ${!t.isDemo ? `<button class="mt-del" onclick="MusicPlayer.removeTrack(${t.id},event)" title="Remove">×</button>` : ''}
        <div class="mt-dur">${t.duration}</div>
      </div>`).join('');
  }

  function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  // ────────────────────────────────
  // Upload / Add modal
  // ────────────────────────────────
  function openUploadModal() {
    let modal = document.getElementById('music-modal');
    if (modal) { modal.style.display = 'flex'; resetModal(); return; }

    modal = document.createElement('div');
    modal.id = 'music-modal';
    modal.className = 'music-modal-overlay';
    modal.innerHTML = `
      <div class="music-modal-box">
        <div class="music-modal-hdr">
          <span style="font-weight:500">Add Music</span>
          <button onclick="document.getElementById('music-modal').style.display='none'" style="background:none;border:none;color:var(--text2);font-size:20px;cursor:pointer;line-height:1">×</button>
        </div>

        <div class="mu-tabs">
          <button class="mu-tab active" id="mu-tab-file" onclick="MusicPlayer._switchTab('file')">📁 Upload File</button>
          <button class="mu-tab"        id="mu-tab-url"  onclick="MusicPlayer._switchTab('url')">🔗 Add by URL</button>
        </div>

        <!-- FILE PANEL -->
        <div id="mu-file-panel" style="padding:16px 18px">
          <div class="mu-dropzone" id="mu-dropzone" onclick="document.getElementById('mu-file-pick').click()">
            <div style="font-size:36px;margin-bottom:8px">🎵</div>
            <div id="mu-drop-text" style="font-size:13px;font-weight:500;color:var(--text)">Click or drag to upload audio</div>
            <div id="mu-drop-sub"  style="font-size:11px;color:var(--text3);margin-top:4px">MP3 · WAV · OGG · AAC · FLAC</div>
          </div>
          <input type="file" id="mu-file-pick" accept="audio/*" style="display:none" onchange="MusicPlayer._onFileChosen(this.files[0])">
          <div id="mu-file-fields" style="display:none;margin-top:12px">
            <div class="mu-field"><label>Title</label><input type="text" id="mu-f-title" placeholder="Track title"></div>
            <div class="mu-field"><label>Artist</label><input type="text" id="mu-f-artist" placeholder="Artist name"></div>
          </div>
        </div>

        <!-- URL PANEL -->
        <div id="mu-url-panel" style="display:none;padding:16px 18px">
          <div class="mu-field"><label>Audio URL (.mp3 / .ogg / etc.)</label><input type="url" id="mu-u-url" placeholder="https://example.com/song.mp3"></div>
          <div class="mu-field"><label>Title</label><input type="text" id="mu-u-title" placeholder="Track title"></div>
          <div class="mu-field"><label>Artist</label><input type="text" id="mu-u-artist" placeholder="Artist name"></div>
        </div>

        <div id="mu-err" style="font-size:12px;color:var(--red);padding:0 18px 8px;display:none"></div>

        <div class="music-modal-ftr">
          <button class="mu-btn-cancel" onclick="document.getElementById('music-modal').style.display='none'">Cancel</button>
          <button class="mu-btn-add"    onclick="MusicPlayer._submitAdd()">Add Track</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    // Drag & drop
    const dz = document.getElementById('mu-dropzone');
    dz.addEventListener('dragover',  e => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', ()  => dz.classList.remove('dragover'));
    dz.addEventListener('drop',      e  => {
      e.preventDefault(); dz.classList.remove('dragover');
      const f = e.dataTransfer.files[0];
      if (f) MusicPlayer._onFileChosen(f);
    });
  }

  function resetModal() {
    _pendingFile = null; _uploadMode = 'file';
    ['mu-file-fields','mu-err'].forEach(id => { const el=document.getElementById(id); if(el) el.style.display='none'; });
    const dz = document.getElementById('mu-dropzone');
    if (dz) { dz.classList.remove('dragover'); dz.style.borderColor=''; }
    const dt = document.getElementById('mu-drop-text');
    const ds = document.getElementById('mu-drop-sub');
    if (dt) dt.textContent = 'Click or drag to upload audio';
    if (ds) ds.textContent = 'MP3 · WAV · OGG · AAC · FLAC';
    ['mu-f-title','mu-f-artist','mu-u-url','mu-u-title','mu-u-artist'].forEach(id => { const el=document.getElementById(id); if(el) el.value=''; });
    ['mu-tab-file','mu-tab-url'].forEach((id,i) => { const el=document.getElementById(id); if(el) el.classList.toggle('active',i===0); });
    ['mu-file-panel','mu-url-panel'].forEach((id,i) => { const el=document.getElementById(id); if(el) el.style.display=i===0?'':'none'; });
  }

  function switchTab(mode) {
    _uploadMode = mode;
    document.getElementById('mu-tab-file').classList.toggle('active', mode==='file');
    document.getElementById('mu-tab-url').classList.toggle('active',  mode==='url');
    document.getElementById('mu-file-panel').style.display = mode==='file' ? '' : 'none';
    document.getElementById('mu-url-panel').style.display  = mode==='url'  ? '' : 'none';
    document.getElementById('mu-err').style.display = 'none';
  }

  function onFileChosen(file) {
    if (!file) return;
    _pendingFile = file;
    const name = file.name.replace(/\.[^/.]+$/, '');
    document.getElementById('mu-f-title').value = name;
    document.getElementById('mu-file-fields').style.display = '';
    const dz = document.getElementById('mu-dropzone');
    dz.style.borderColor = 'var(--accent)';
    document.getElementById('mu-drop-text').textContent = '✓ ' + file.name;
    document.getElementById('mu-drop-sub').textContent  = (file.size/1024/1024).toFixed(1) + ' MB · Click to change';
  }

  function showErr(msg) {
    const el = document.getElementById('mu-err');
    el.textContent = msg; el.style.display = 'block';
  }

  function submitAdd() {
    const colors = ['#58a6ff','#a855f7','#3fb950','#d29922','#f85149','#39d0c4'];
    const color  = colors[tracks.length % colors.length];

    if (_uploadMode === 'url') {
      const url    = (document.getElementById('mu-u-url')?.value   || '').trim();
      const title  = (document.getElementById('mu-u-title')?.value  || '').trim();
      const artist = (document.getElementById('mu-u-artist')?.value || '').trim();
      if (!url) { showErr('Please enter a URL'); return; }
      if (!url.match(/^https?:\/\/.+/)) { showErr('Must start with http:// or https://'); return; }
      addTrack({ title: title || url.split('/').pop().replace(/\.[^/.]+$/,'') || 'Track', artist: artist || 'Unknown', src: url, color, isDemo: false, duration: '--:--', durationSec: 0 });
    } else {
      if (!_pendingFile) { showErr('Please choose an audio file'); return; }
      const title  = (document.getElementById('mu-f-title')?.value  || '').trim();
      const artist = (document.getElementById('mu-f-artist')?.value || '').trim();
      const src = URL.createObjectURL(_pendingFile);
      addTrack({ title: title || _pendingFile.name.replace(/\.[^/.]+$/,''), artist: artist || 'Unknown', src, color, isDemo: false, duration: '--:--', durationSec: 0 });
      _pendingFile = null;
    }

    document.getElementById('music-modal').style.display = 'none';
  }

  function addTrack(t) {
    tracks.push({ ...t, id: nextId++ });
    renderTrackList();
    loadTrackMeta(tracks.length - 1);
  }

  function removeTrack(id, e) {
    e.stopPropagation();
    const idx = tracks.findIndex(t => t.id === id);
    if (idx === -1) return;
    if (isPlaying && idx === currentIdx) {
      if (audioEl) { audioEl.pause(); audioEl.src = ''; }
      stopSim(); isPlaying = false; updatePlayBtn();
    }
    // Revoke blob URL to free memory
    if (tracks[idx].src && tracks[idx].src.startsWith('blob:')) URL.revokeObjectURL(tracks[idx].src);
    tracks.splice(idx, 1);
    if (currentIdx >= tracks.length) currentIdx = tracks.length - 1;
    renderTrackList();
    if (tracks.length) loadTrackMeta(Math.max(0, currentIdx));
  }

  // ── Public API ──
  return {
    init, resizeVis,
    _switchTab: switchTab,
    _onFileChosen: onFileChosen,
    _submitAdd: submitAdd,

    selectTrack(i) { playTrack(i); },

    togglePlay() {
      if (!tracks.length) { openUploadModal(); return; }
      if (!isPlaying) {
        if (tracks[currentIdx].isDemo || !tracks[currentIdx].src) {
          isPlaying = true; updatePlayBtn(); startSim();
          setStatus('Demo track — upload or add a URL to hear real audio');
        } else {
          playTrack(currentIdx);
        }
      } else {
        isPlaying = false; updatePlayBtn(); stopSim();
        if (audioEl) audioEl.pause();
        setStatus('');
      }
    },

    next() { nextTrack(); },
    prev() { prevTrack(); },

    setVolume(v) {
      if (audioEl) audioEl.volume = parseFloat(v);
      setText('music-vol-label', Math.round(v*100) + '%');
    },

    seek(e) {
      const bar = e.currentTarget;
      const pct = e.offsetX / bar.offsetWidth;
      if (audioEl && isFinite(audioEl.duration)) {
        audioEl.currentTime = pct * audioEl.duration;
      } else {
        const t = tracks[currentIdx];
        simSec = Math.round(pct * (t.durationSec || 200));
      }
    },

    openUpload() { openUploadModal(); },
    removeTrack,
  };
})();



// ─────────────────────────────────────────────
// CALENDAR
// ─────────────────────────────────────────────
const Calendar = (() => {
  let year, month;
  const events = {};  // key: "YYYY-MM-DD" → [{title, color}]

  const COLORS = ['#58a6ff','#3fb950','#f85149','#d29922','#a855f7','#39d0c4'];

  function key(y,m,d) { return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`; }

  function init() {
    const now = new Date();
    year = now.getFullYear(); month = now.getMonth();
    // Seed some events
    const today = key(year, month, now.getDate());
    addEvent(today, 'Today reminder', '#58a6ff');
    addEvent(key(year, month, Math.min(now.getDate()+2, 28)), 'Meeting', '#3fb950');
    addEvent(key(year, month, Math.min(now.getDate()+5, 28)), 'Deadline', '#f85149');
    render();
  }

  function addEvent(k, title, color) {
    if (!events[k]) events[k] = [];
    events[k].push({ title, color: color || COLORS[events[k].length % COLORS.length] });
  }

  function render() {
    const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    document.getElementById('cal-month-label').textContent = `${months[month]} ${year}`;

    const firstDay = new Date(year, month, 1).getDay();
    const days     = new Date(year, month + 1, 0).getDate();
    const today    = new Date();
    const grid     = document.getElementById('cal-grid');
    grid.innerHTML = '';

    // Day headers
    ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(d => {
      const h = document.createElement('div');
      h.className = 'cal-day-header'; h.textContent = d;
      grid.appendChild(h);
    });

    // Empty cells
    for (let i = 0; i < firstDay; i++) {
      const e = document.createElement('div'); e.className = 'cal-cell empty'; grid.appendChild(e);
    }

    // Day cells
    for (let d = 1; d <= days; d++) {
      const k = key(year, month, d);
      const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
      const cell = document.createElement('div');
      cell.className = 'cal-cell' + (isToday ? ' today' : '');
      cell.innerHTML = `<div class="cal-day-num">${d}</div>`
        + (events[k] ? events[k].map(ev=>`<div class="cal-event" style="background:${ev.color}">${ev.title}</div>`).join('') : '');
      cell.onclick = () => calDayClick(k, d);
      grid.appendChild(cell);
    }

    // Event list for current month
    renderEventList();
  }

  function renderEventList() {
    const list = document.getElementById('cal-event-list');
    const monthEvents = Object.entries(events)
      .filter(([k]) => k.startsWith(`${year}-${String(month+1).padStart(2,'0')}`))
      .sort(([a],[b]) => a.localeCompare(b));
    list.innerHTML = monthEvents.length
      ? monthEvents.map(([k,evs]) => evs.map(ev =>
          `<div class="cal-ev-item"><span class="cal-ev-dot" style="background:${ev.color}"></span><span class="cal-ev-date">${k.slice(8)}</span><span>${ev.title}</span></div>`
        ).join('')).join('')
      : '<div style="color:var(--text3);font-size:12px;padding:8px">No events this month</div>';
  }

  function calDayClick(k, d) {
    const title = prompt(`Add event on ${k}:`);
    if (!title) return;
    const colorIdx = Object.values(events).flat().length % COLORS.length;
    addEvent(k, title, COLORS[colorIdx]);
    render();
  }

  return {
    init,
    prev()   { month--; if(month<0){month=11;year--;} render(); },
    next()   { month++; if(month>11){month=0;year++;} render(); },
    today()  { const n=new Date(); year=n.getFullYear(); month=n.getMonth(); render(); },
    addEventPrompt() {
      const d = prompt('Date (YYYY-MM-DD):'); if (!d) return;
      const t = prompt('Event title:');       if (!t) return;
      addEvent(d, t); render();
    },
  };
})();


// ─────────────────────────────────────────────
// IMAGE VIEWER
// ─────────────────────────────────────────────
const ImageViewer = (() => {
  let images = [], currentIdx = 0, zoom = 1, rotate = 0, flipX = false, flipY = false;
  let panX = 0, panY = 0, panning = false, panStartX = 0, panStartY = 0;

  // Built-in demo images (SVG data URIs)
  const demos = [
    { name: 'Nebula',     src: makeSVG('nebula')  },
    { name: 'Geometry',   src: makeSVG('geo')     },
    { name: 'Grid',       src: makeSVG('grid')    },
    { name: 'Waves',      src: makeSVG('waves')   },
  ];

  function makeSVG(type) {
    const svgs = {
      nebula: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><defs><radialGradient id="a" cx="50%" cy="50%"><stop offset="0%" stop-color="#a855f7"/><stop offset="50%" stop-color="#1f6feb"/><stop offset="100%" stop-color="#0d1117"/></radialGradient><radialGradient id="b" cx="30%" cy="40%"><stop offset="0%" stop-color="#f85149" stop-opacity=".6"/><stop offset="100%" stop-color="transparent"/></radialGradient></defs><rect fill="url(#a)" width="400" height="300"/><ellipse cx="200" cy="150" rx="180" ry="120" fill="url(#b)"/>${stars(60)}</svg>`,
      geo:    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect fill="#0d1117" width="400" height="300"/>${hexGrid()}</svg>`,
      grid:   `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect fill="#161b22" width="400" height="300"/>${gridLines()}</svg>`,
      waves:  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect fill="#0d1117" width="400" height="300"/>${waveLines()}</svg>`,
    };
    return 'data:image/svg+xml,' + encodeURIComponent(svgs[type] || svgs.nebula);
  }

  function stars(n) {
    let s = '';
    for (let i=0;i<n;i++) {
      const x=Math.random()*400, y=Math.random()*300, r=Math.random()*1.5+0.3;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="white" opacity="${(Math.random()*0.7+0.3).toFixed(2)}"/>`;
    }
    return s;
  }
  function hexGrid() {
    let s=''; const colors=['#58a6ff','#a855f7','#3fb950','#d29922','#f85149'];
    for(let r=0;r<5;r++) for(let c=0;c<7;c++) {
      const x=c*60+(r%2)*30+10, y=r*55+20;
      s+=`<polygon points="${hex(x,y,25)}" fill="none" stroke="${colors[(r*7+c)%colors.length]}" stroke-width="1.5" opacity="0.7"/>`;
    }
    return s;
  }
  function hex(cx,cy,r) {
    return Array.from({length:6},(_,i)=>{const a=Math.PI/180*(60*i-30);return`${(cx+r*Math.cos(a)).toFixed(1)},${(cy+r*Math.sin(a)).toFixed(1)}`;}).join(' ');
  }
  function gridLines() {
    let s='';
    for(let i=0;i<=400;i+=40) s+=`<line x1="${i}" y1="0" x2="${i}" y2="300" stroke="#58a6ff" stroke-width="0.5" opacity="0.3"/>`;
    for(let i=0;i<=300;i+=40) s+=`<line x1="0" y1="${i}" x2="400" y2="${i}" stroke="#58a6ff" stroke-width="0.5" opacity="0.3"/>`;
    s+=`<circle cx="200" cy="150" r="100" fill="none" stroke="#a855f7" stroke-width="1" opacity="0.5"/>`;
    s+=`<circle cx="200" cy="150" r="60"  fill="none" stroke="#3fb950" stroke-width="1" opacity="0.5"/>`;
    s+=`<circle cx="200" cy="150" r="20"  fill="#58a6ff" opacity="0.6"/>`;
    return s;
  }
  function waveLines() {
    let s=''; const colors=['#58a6ff','#a855f7','#3fb950','#f85149','#d29922'];
    for(let w=0;w<5;w++) {
      let d=`M0,${150+w*20} `;
      for(let x=0;x<=400;x+=10) d+=`L${x},${150+w*20+Math.sin((x+w*30)/30)*30} `;
      s+=`<path d="${d}" fill="none" stroke="${colors[w]}" stroke-width="2" opacity="0.7"/>`;
    }
    return s;
  }

  function init() {
    images = [...demos];
    renderThumbnails();
    if (images.length) showImage(0);
    setupPan();
  }

  function setupPan() {
    const img = document.getElementById('iv-image');
    if (!img || img._ivInit) return;
    img._ivInit = true;
    img.addEventListener('mousedown', e => { panning=true; panStartX=e.clientX-panX; panStartY=e.clientY-panY; e.preventDefault(); });
    img.addEventListener('mousemove', e => { if(!panning) return; panX=e.clientX-panStartX; panY=e.clientY-panStartY; applyTransform(); });
    img.addEventListener('mouseup',   () => panning=false);
    img.addEventListener('wheel',     e => { e.preventDefault(); zoom=Math.max(0.1,Math.min(5,zoom+(e.deltaY<0?0.1:-0.1))); applyTransform(); document.getElementById('iv-zoom-label').textContent=Math.round(zoom*100)+'%'; });
  }

  function applyTransform() {
    const img = document.getElementById('iv-image');
    if (!img) return;
    img.style.transform = `translate(${panX}px,${panY}px) rotate(${rotate}deg) scale(${flipX?-zoom:zoom},${flipY?-zoom:zoom})`;
  }

  function showImage(idx) {
    currentIdx = idx;
    const iv = document.getElementById('iv-image');
    const info = document.getElementById('iv-info');
    if (!iv) return;
    zoom=1; rotate=0; flipX=false; flipY=false; panX=0; panY=0;
    iv.src = images[idx].src;
    iv.style.transform = '';
    if (info) info.textContent = images[idx].name + (images[idx].size ? ' · ' + images[idx].size : '');
    document.getElementById('iv-zoom-label').textContent = '100%';
    document.querySelectorAll('.iv-thumb').forEach((t,i) => t.classList.toggle('active', i===idx));
  }

  function renderThumbnails() {
    const strip = document.getElementById('iv-thumbstrip');
    if (!strip) return;
    strip.innerHTML = images.map((img,i)=>`<img class="iv-thumb ${i===currentIdx?'active':''}" src="${img.src}" title="${img.name}" onclick="ImageViewer.showIdx(${i})">`).join('');
  }

  return {
    init,
    showIdx(i) { showImage(i); },
    prev() { showImage((currentIdx-1+images.length)%images.length); },
    next() { showImage((currentIdx+1)%images.length); },
    zoomIn()  { zoom=Math.min(5,zoom+0.2); applyTransform(); document.getElementById('iv-zoom-label').textContent=Math.round(zoom*100)+'%'; },
    zoomOut() { zoom=Math.max(0.1,zoom-0.2); applyTransform(); document.getElementById('iv-zoom-label').textContent=Math.round(zoom*100)+'%'; },
    zoomFit() { zoom=1; panX=0; panY=0; applyTransform(); document.getElementById('iv-zoom-label').textContent='100%'; },
    rotate()  { rotate=(rotate+90)%360; applyTransform(); },
    flipH()   { flipX=!flipX; applyTransform(); },
    flipV()   { flipY=!flipY; applyTransform(); },
    openFile() {
      const inp = document.createElement('input');
      inp.type='file'; inp.accept='image/*'; inp.multiple=true;
      inp.onchange = e => {
        Array.from(e.target.files).forEach(f => {
          const url = URL.createObjectURL(f);
          images.push({ name: f.name, src: url, size: (f.size/1024).toFixed(0)+'KB' });
        });
        renderThumbnails(); showImage(images.length-1);
      };
      inp.click();
    },
  };
})();


// ─────────────────────────────────────────────
// CODE EDITOR  (syntax highlighting, no deps)
// ─────────────────────────────────────────────
const CodeEditor = (() => {
  let currentFile = null, language = 'js', fontSize = 13, lineNums = true;
  let undoStack = [], redoStack = [];

  const themes = {
    dark:    { bg:'#0d1117', text:'#e6edf3', linenum:'#484f58', gutter:'#161b22', sel:'rgba(88,166,255,0.15)', cursor:'#58a6ff' },
    monokai: { bg:'#272822', text:'#f8f8f2', linenum:'#75715e', gutter:'#1e1f1c', sel:'rgba(166,226,46,0.15)',  cursor:'#a6e22e' },
    solarized:{ bg:'#002b36',text:'#839496', linenum:'#586e75', gutter:'#073642', sel:'rgba(38,139,210,0.15)',  cursor:'#268bd2' },
  };
  let theme = 'dark';

  const keywords = {
    js:   /\b(const|let|var|function|return|if|else|for|while|class|new|this|import|export|default|async|await|try|catch|finally|throw|typeof|instanceof|in|of|break|continue|switch|case|null|undefined|true|false)\b/g,
    py:   /\b(def|class|import|from|return|if|elif|else|for|while|in|not|and|or|True|False|None|pass|break|continue|try|except|finally|raise|with|as|lambda|yield)\b/g,
    html: /(&lt;\/?[\w]+|&gt;|=|"[^"]*")/g,
    css:  /([\w-]+\s*:|#[\w]+|\.[\w-]+|\{|\}|;)/g,
  };

  function highlight(code, lang) {
    let s = code.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    // Strings
    s = s.replace(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g, (m,q,c) => `<span class="ch-str">${q}${c}${q}</span>`);
    // Comments
    s = s.replace(/(\/\/.*$)/gm, m => `<span class="ch-cmt">${m}</span>`);
    s = s.replace(/(\/\*[\s\S]*?\*\/)/g, m => `<span class="ch-cmt">${m}</span>`);
    s = s.replace(/(#.*$)/gm, (m,_,o,str) => { if (lang==='py'||lang==='sh') return `<span class="ch-cmt">${m}</span>`; return m; });
    // Numbers
    s = s.replace(/\b(\d+\.?\d*)\b/g, m => `<span class="ch-num">${m}</span>`);
    // Keywords
    if (keywords[lang]) {
      s = s.replace(keywords[lang], m => {
        if (m.includes('ch-')) return m;
        return `<span class="ch-kw">${m}</span>`;
      });
    }
    // Function calls
    s = s.replace(/\b(\w+)(?=\s*\()/g, m => `<span class="ch-fn">${m}</span>`);
    return s;
  }

  function getLines(text) { return text.split('\n'); }

  function render() {
    const ta   = document.getElementById('ce-textarea');
    const hl   = document.getElementById('ce-highlight');
    const nums = document.getElementById('ce-linenums');
    if (!ta || !hl) return;

    const code  = ta.value;
    const lines = getLines(code);
    hl.innerHTML = highlight(code, language);

    if (nums && lineNums) {
      nums.innerHTML = lines.map((_,i)=>`<div>${i+1}</div>`).join('');
    }

    // Sync scroll
    hl.scrollTop  = ta.scrollTop;
    hl.scrollLeft = ta.scrollLeft;

    updateCeStatus();
  }

  function updateCeStatus() {
    const ta = document.getElementById('ce-textarea');
    if (!ta) return;
    const text  = ta.value.substring(0, ta.selectionStart);
    const lines = text.split('\n');
    document.getElementById('ce-status-pos').textContent  = `Ln ${lines.length}, Col ${lines[lines.length-1].length+1}`;
    document.getElementById('ce-status-lines').textContent = `${ta.value.split('\n').length} lines`;
    document.getElementById('ce-status-lang').textContent  = language.toUpperCase();
  }

  function init() {
    const ta = document.getElementById('ce-textarea');
    if (!ta || ta._ceInit) return;
    ta._ceInit = true;

    ta.addEventListener('input', () => { undoStack.push(ta.value); redoStack=[]; render(); });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const s=ta.selectionStart, end=ta.selectionEnd;
        ta.value=ta.value.slice(0,s)+'  '+ta.value.slice(end);
        ta.selectionStart=ta.selectionEnd=s+2; render();
      }
      if (e.ctrlKey && e.key==='s') { e.preventDefault(); ceSave(); }
      if (e.ctrlKey && e.key==='z') { e.preventDefault(); ceUndo(); }
      if (e.ctrlKey && e.key==='y') { e.preventDefault(); ceRedo(); }
      if (e.ctrlKey && e.key==='f') { e.preventDefault(); ceFind(); }
    });
    ta.addEventListener('scroll', () => {
      const hl  = document.getElementById('ce-highlight');
      const num = document.getElementById('ce-linenums');
      if (hl)  { hl.scrollTop=ta.scrollTop;  hl.scrollLeft=ta.scrollLeft; }
      if (num) num.scrollTop = ta.scrollTop;
    });

    // Default content
    ta.value = defaultCode(language);
    render();
  }

  function defaultCode(lang) {
    const defaults = {
      js: `// WebOS Code Editor
// JavaScript · Syntax Highlighting

const greet = (name) => {
  const message = \`Hello, \${name}!\`;
  return message;
};

class App {
  constructor() {
    this.name = "WebOS";
    this.version = 1.0;
  }

  run() {
    console.log(greet(this.name));
    // Start the event loop
    for (let i = 0; i < 10; i++) {
      this.tick(i);
    }
  }

  tick(n) {
    return n * 2 + 1;
  }
}

const app = new App();
app.run();
`,
      py: `# WebOS Code Editor
# Python · Syntax Highlighting

def greet(name: str) -> str:
    """Return a greeting message."""
    return f"Hello, {name}!"

class App:
    def __init__(self):
        self.name = "WebOS"
        self.version = 1.0

    def run(self):
        print(greet(self.name))
        for i in range(10):
            result = self.tick(i)
        return result

    def tick(self, n: int) -> int:
        return n * 2 + 1

if __name__ == "__main__":
    app = App()
    app.run()
`,
      html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>WebOS Page</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <h1 class="title">Hello, WebOS</h1>
  </header>
  <main id="app">
    <p>Welcome to the code editor.</p>
    <button onclick="run()">Run</button>
  </main>
  <script src="app.js"></script>
</body>
</html>
`,
      css: `/* WebOS Stylesheet */
:root {
  --bg: #0d1117;
  --accent: #58a6ff;
  --text: #e6edf3;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: 'Inter', sans-serif;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.btn {
  background: var(--accent);
  border: none;
  border-radius: 6px;
  padding: 8px 16px;
  color: #fff;
  cursor: pointer;
}
`,
    };
    return defaults[lang] || '// Start coding...\n';
  }

  function ceSave() {
    const ta = document.getElementById('ce-textarea');
    if (!currentFile) {
      const name = prompt('Save as:', `untitled.${language}`); if (!name) return;
      currentFile = FS.normalizePath('/home/user/Desktop/' + name);
      document.getElementById('ce-title').textContent = 'Code Editor — ' + name;
    }
    FS.write(currentFile, ta.value);
    document.getElementById('ce-status-pos').textContent += ' · Saved';
  }

  function ceUndo() {
    if (undoStack.length < 2) return;
    redoStack.push(undoStack.pop());
    document.getElementById('ce-textarea').value = undoStack[undoStack.length-1] || '';
    render();
  }
  function ceRedo() {
    if (!redoStack.length) return;
    const v = redoStack.pop(); undoStack.push(v);
    document.getElementById('ce-textarea').value = v;
    render();
  }
  function ceFind() {
    const q = prompt('Find:'); if (!q) return;
    const ta = document.getElementById('ce-textarea');
    const idx = ta.value.indexOf(q, ta.selectionStart + 1);
    if (idx >= 0) ta.setSelectionRange(idx, idx + q.length);
    else alert('Not found: ' + q);
  }

  return {
    init,
    render,
    setLanguage(lang) {
      language = lang;
      const ta = document.getElementById('ce-textarea');
      if (ta && !ta.value.trim()) ta.value = defaultCode(lang);
      render();
    },
    setTheme(t) {
      theme = t;
      const th = themes[t] || themes.dark;
      const wrap = document.getElementById('ce-wrap');
      if (wrap) {
        wrap.style.background = th.bg;
        document.getElementById('ce-highlight').style.color = th.text;
        document.getElementById('ce-linenums').style.background = th.gutter;
        document.getElementById('ce-linenums').style.color = th.linenum;
        document.getElementById('ce-textarea').style.caretColor = th.cursor;
      }
    },
    setFontSize(s) {
      fontSize = parseInt(s);
      document.getElementById('ce-textarea').style.fontSize = fontSize+'px';
      document.getElementById('ce-highlight').style.fontSize = fontSize+'px';
      document.getElementById('ce-linenums').style.fontSize  = fontSize+'px';
    },
    openFile() {
      const inp = document.createElement('input'); inp.type='file'; inp.accept='.js,.ts,.py,.html,.css,.json,.md,.txt,.sh';
      inp.onchange = e => {
        const f = e.target.files[0]; if (!f) return;
        const ext = f.name.split('.').pop().toLowerCase();
        if (['js','ts'].includes(ext)) language='js';
        else if (ext==='py') language='py';
        else if (ext==='html') language='html';
        else if (ext==='css') language='css';
        document.getElementById('ce-lang').value = language;
        const r = new FileReader(); r.onload = ev => { document.getElementById('ce-textarea').value=ev.target.result; render(); }; r.readAsText(f);
        document.getElementById('ce-title').textContent='Code Editor — '+f.name;
        currentFile = null;
      };
      inp.click();
    },
    newFile() {
      currentFile = null;
      document.getElementById('ce-textarea').value = defaultCode(language);
      document.getElementById('ce-title').textContent = 'Code Editor — untitled';
      render();
    },
    save: ceSave,
    find: ceFind,
  };
})();
