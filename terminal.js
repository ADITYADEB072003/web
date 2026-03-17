// ── WebOS Terminal Engine ──
// Depends on: filesystem.js (FS object must be loaded first)

const Terminal = (() => {
  let outputEl = null;
  let inputEl  = null;
  let promptEl = null;
  let histIdx  = -1;
  let initialized = false;

  // Pending multi-line input (for simple scripts)
  let pendingLines = [];

  // ── ANSI-ish color helpers (HTML spans) ──
  const c = {
    green:  s => `<span style="color:#3fb950">${s}</span>`,
    blue:   s => `<span style="color:#58a6ff">${s}</span>`,
    cyan:   s => `<span style="color:#39d0c4">${s}</span>`,
    yellow: s => `<span style="color:#d29922">${s}</span>`,
    red:    s => `<span style="color:#f85149">${s}</span>`,
    gray:   s => `<span style="color:#6e7681">${s}</span>`,
    bold:   s => `<span style="font-weight:600">${s}</span>`,
    dim:    s => `<span style="opacity:0.6">${s}</span>`,
  };

  function esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function print(html) {
    if (!outputEl) return;
    const d = document.createElement('div');
    d.className = 'term-line';
    d.innerHTML = html;
    outputEl.appendChild(d);
    outputEl.scrollTop = outputEl.scrollHeight;
  }

  function println(text, style) {
    if (text === null || text === undefined) return;
    const lines = String(text).split('\n');
    lines.forEach(line => {
      if (style) print(c[style](esc(line)));
      else        print(esc(line));
    });
  }

  function printHTML(html) { print(html); }

  function updatePrompt() {
    if (!promptEl) return;
    const display = FS.displayPath(FS.getCwd());
    promptEl.innerHTML = c.green('user') + c.gray('@') + c.cyan('webos') + c.gray(':') + c.blue(esc(display)) + c.gray('$ ');
  }

  // ── Format helpers ──
  function formatSize(n) {
    if (n < 1024) return n + 'B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + 'K';
    return (n / 1024 / 1024).toFixed(1) + 'M';
  }

  function formatDate(ts) {
    return new Date(ts).toLocaleDateString('en', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  // ── Parse a command line into tokens (handles quotes) ──
  function tokenize(line) {
    const tokens = [];
    let cur = '', inQ = null;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQ) {
        if (ch === inQ) inQ = null;
        else cur += ch;
      } else if (ch === '"' || ch === "'") {
        inQ = ch;
      } else if (ch === ' ' || ch === '\t') {
        if (cur) { tokens.push(cur); cur = ''; }
      } else {
        cur += ch;
      }
    }
    if (cur) tokens.push(cur);
    return tokens;
  }

  // ── Parse redirect operators ──
  function parseRedirects(tokens) {
    const clean = [];
    let stdout = null, append = false;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] === '>' && tokens[i+1]) { stdout = tokens[++i]; append = false; }
      else if (tokens[i] === '>>' && tokens[i+1]) { stdout = tokens[++i]; append = true; }
      else clean.push(tokens[i]);
    }
    return { tokens: clean, stdout, append };
  }

  // ── Parse pipe chains: "cmd1 | cmd2" ──
  function parsePipes(line) {
    // Simple single-level pipe split
    const segments = line.split(/(?<![|])\|(?![|])/);
    return segments.map(s => s.trim()).filter(Boolean);
  }

  // ── Commands ──
  const commands = {

    help(args) {
      const cmds = [
        ['Navigation',  'pwd, cd, ls, tree'],
        ['Files',       'cat, touch, mkdir, rm, cp, mv, stat, find'],
        ['Content',     'echo, head, tail, grep, wc, sort, uniq'],
        ['Editor',      'nano [file]'],
        ['System',      'whoami, hostname, uname, uptime, env, export, date, cal'],
        ['Process',     'ps, kill'],
        ['Misc',        'clear, history, alias, which, man'],
      ];
      printHTML(c.bold(c.cyan('WebOS Terminal v2.0')));
      printHTML(c.dim('──────────────────────────────'));
      cmds.forEach(([cat, list]) => {
        printHTML(c.yellow(cat.padEnd(14)) + c.gray(list));
      });
      printHTML('');
      printHTML(c.dim('Tip: use "man <command>" for details, "↑↓" for history, Tab for autocomplete'));
    },

    pwd() { println(FS.getCwd()); },

    ls(args) {
      const opts = { all: false, long: false, human: false };
      const paths = [];
      for (const a of args) {
        if (a.startsWith('-')) {
          if (a.includes('a')) opts.all = true;
          if (a.includes('l')) opts.long = true;
          if (a.includes('h')) opts.human = true;
        } else paths.push(a);
      }
      const targets = paths.length ? paths : [null];
      targets.forEach(target => {
        const res = FS.ls(target, opts);
        if (res.error) { println(res.error, 'red'); return; }
        if (targets.length > 1) printHTML(c.bold(esc(target) + ':'));
        if (opts.long) {
          res.entries.forEach(e => {
            const isDir  = e.type === 'dir';
            const perm   = isDir ? 'drwxr-xr-x' : '-rw-r--r--';
            const size   = isDir ? '-' : opts.human ? formatSize(e.node.content.length) : String(e.node.content.length);
            const date   = formatDate(e.node.modified);
            const name   = isDir ? c.blue(esc(e.name)) : esc(e.name);
            printHTML(c.dim(perm) + '  ' + c.dim('user user') + '  ' + c.yellow(size.padStart(6)) + '  ' + c.dim(date) + '  ' + name);
          });
        } else {
          const cols = [];
          res.entries.forEach(e => {
            cols.push(e.type === 'dir' ? c.blue(esc(e.name) + '/') : esc(e.name));
          });
          // Print in rows of 4
          for (let i = 0; i < cols.length; i += 4) {
            printHTML(cols.slice(i, i+4).map(s => s.padEnd ? s : s).join('   '));
          }
        }
        if (opts.long) printHTML(c.dim(`total ${res.entries.length} items`));
      });
    },

    cd(args) {
      const err = FS.cd(args[0]);
      if (err) println(err, 'red');
      updatePrompt();
    },

    cat(args) {
      if (!args.length) { println('cat: missing operand', 'red'); return; }
      args.forEach(p => {
        const r = FS.cat(p);
        if (r.error) println(r.error, 'red');
        else println(r.content);
      });
    },

    touch(args) {
      if (!args.length) { println('touch: missing file operand', 'red'); return; }
      args.forEach(p => { const e = FS.touch(p); if (e) println(e, 'red'); });
    },

    mkdir(args) {
      const opts = { parents: false };
      const paths = args.filter(a => { if (a === '-p') { opts.parents = true; return false; } return true; });
      if (!paths.length) { println('mkdir: missing operand', 'red'); return; }
      paths.forEach(p => { const e = FS.mkdir(p, opts); if (e) println(e, 'red'); });
    },

    rm(args) {
      const opts = { recursive: false, force: false };
      const paths = args.filter(a => {
        if (a.startsWith('-')) { if (a.includes('r') || a.includes('R')) opts.recursive = true; if (a.includes('f')) opts.force = true; return false; }
        return true;
      });
      if (!paths.length) { println('rm: missing operand', 'red'); return; }
      paths.forEach(p => { const e = FS.rm(p, opts); if (e && !opts.force) println(e, 'red'); });
    },

    cp(args) {
      if (args.length < 2) { println('cp: missing operand', 'red'); return; }
      const e = FS.cp(args[0], args[1]);
      if (e) println(e, 'red');
    },

    mv(args) {
      if (args.length < 2) { println('mv: missing operand', 'red'); return; }
      const e = FS.mv(args[0], args[1]);
      if (e) println(e, 'red');
    },

    echo(args, redirect, append) {
      // Handle env var expansion
      const expanded = args.map(a => a.replace(/\$(\w+)/g, (_, k) => FS.getEnv()[k] || ''));
      const result = FS.echo(expanded, redirect, append);
      if (typeof result === 'string' && !redirect) println(result.trimEnd());
      else if (result) println(result, 'red');
    },

    stat(args) {
      if (!args.length) { println('stat: missing operand', 'red'); return; }
      args.forEach(p => {
        const r = FS.stat(p);
        if (r.error) { println(r.error, 'red'); return; }
        printHTML(c.bold('File: ') + esc(r.name));
        printHTML(c.bold('Type: ') + r.type);
        printHTML(c.bold('Size: ') + r.size + (r.type === 'file' ? ' bytes' : ' items'));
        printHTML(c.bold('Created:  ') + r.created);
        printHTML(c.bold('Modified: ') + r.modified);
      });
    },

    find(args) {
      let path = '.', name = null;
      for (let i = 0; i < args.length; i++) {
        if (args[i] === '-name' && args[i+1]) { name = args[++i]; }
        else if (!args[i].startsWith('-')) path = args[i];
      }
      const results = FS.find(path, name);
      if (!results.length) println(c.dim('(no results)'));
      else results.forEach(r => println(r));
    },

    grep(args) {
      const opts = { ignoreCase: false, lineNum: false };
      const clean = args.filter(a => {
        if (a === '-i') { opts.ignoreCase = true; return false; }
        if (a === '-n') { opts.lineNum = true; return false; }
        return true;
      });
      if (clean.length < 2) { println('Usage: grep [options] PATTERN FILE', 'red'); return; }
      const [pattern, ...files] = clean;
      files.forEach(file => {
        const r = FS.grep(pattern, file);
        if (r.error) { println(r.error, 'red'); return; }
        if (!r.matches.length) return;
        r.matches.forEach(m => {
          const prefix = opts.lineNum ? c.yellow(String(m.line).padStart(3) + ':') : '';
          const hi = m.text.replace(new RegExp(pattern, 'gi'), s => c.red(c.bold(esc(s))));
          printHTML(prefix + (files.length > 1 ? c.cyan(esc(file)) + ':' : '') + hi);
        });
      });
    },

    wc(args) {
      if (!args.length) { println('wc: missing operand', 'red'); return; }
      args.forEach(p => {
        const r = FS.wc(p);
        if (r.error) { println(r.error, 'red'); return; }
        printHTML(c.yellow(String(r.lines).padStart(5)) + c.cyan(String(r.words).padStart(8)) + c.green(String(r.chars).padStart(8)) + '  ' + esc(r.name));
      });
    },

    head(args) {
      let n = 10; const files = [];
      for (let i = 0; i < args.length; i++) {
        if ((args[i] === '-n' || args[i] === '-') && args[i+1]) n = parseInt(args[++i]);
        else if (args[i].match(/^-\d+$/)) n = parseInt(args[i].slice(1));
        else files.push(args[i]);
      }
      files.forEach(f => { const r = FS.head(f, n); if (r.error) println(r.error, 'red'); else println(r.content); });
    },

    tail(args) {
      let n = 10; const files = [];
      for (let i = 0; i < args.length; i++) {
        if ((args[i] === '-n' || args[i] === '-') && args[i+1]) n = parseInt(args[++i]);
        else if (args[i].match(/^-\d+$/)) n = parseInt(args[i].slice(1));
        else files.push(args[i]);
      }
      files.forEach(f => { const r = FS.tail(f, n); if (r.error) println(r.error, 'red'); else println(r.content); });
    },

    tree(args) {
      const path = args[0] || null;
      const name = path ? esc(path) : esc(FS.displayPath(FS.getCwd()));
      printHTML(c.blue(name + '/'));
      const lines = FS.tree(path);
      lines.forEach(l => {
        const colored = l.replace(/(└──|├──|│)/g, s => c.dim(s))
                         .replace(/(\w[^\/\s]*)(\/)$/, (_, n, s) => c.blue(n + s));
        printHTML(colored);
      });
      printHTML('');
    },

    sort(args) {
      const rev = args.includes('-r');
      const files = args.filter(a => !a.startsWith('-'));
      if (!files.length) { println('sort: missing operand', 'red'); return; }
      files.forEach(f => {
        const r = FS.cat(f);
        if (r.error) { println(r.error, 'red'); return; }
        const lines = r.content.split('\n').filter(Boolean).sort();
        if (rev) lines.reverse();
        println(lines.join('\n'));
      });
    },

    uniq(args) {
      const files = args.filter(a => !a.startsWith('-'));
      if (!files.length) { println('uniq: missing operand', 'red'); return; }
      files.forEach(f => {
        const r = FS.cat(f);
        if (r.error) { println(r.error, 'red'); return; }
        const lines = r.content.split('\n');
        const out = lines.filter((l, i) => i === 0 || l !== lines[i-1]);
        println(out.join('\n'));
      });
    },

    whoami() { println(FS.getEnv().USER); },

    hostname() {
      const r = FS.cat('/etc/hostname');
      println(r.error ? 'webos' : r.content.trim());
    },

    uname(args) {
      if (args.includes('-a')) println('WebOS 1.0.0 webos 1.0.0-release x86_64 WebOS');
      else println('WebOS');
    },

    uptime() {
      const s = Math.floor(performance.now() / 1000);
      const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
      printHTML(c.bold('up ') + `${h}h ${m}m ${sec}s  load average: 0.12, 0.08, 0.05`);
    },

    date(args) {
      const n = new Date();
      if (args[0] && args[0].startsWith('+')) {
        let fmt = args[0].slice(1);
        const pad = n => String(n).padStart(2, '0');
        fmt = fmt
          .replace('%Y', n.getFullYear()).replace('%m', pad(n.getMonth()+1))
          .replace('%d', pad(n.getDate())).replace('%H', pad(n.getHours()))
          .replace('%M', pad(n.getMinutes())).replace('%S', pad(n.getSeconds()))
          .replace('%A', n.toLocaleDateString('en',{weekday:'long'}))
          .replace('%B', n.toLocaleDateString('en',{month:'long'}));
        println(fmt);
      } else { println(n.toString()); }
    },

    cal() {
      const n = new Date(), m = n.getMonth(), y = n.getFullYear(), today = n.getDate();
      const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      printHTML(c.bold(c.cyan(months[m] + ' ' + y)));
      printHTML(c.dim('Su  Mo  Tu  We  Th  Fr  Sa'));
      const firstDay = new Date(y, m, 1).getDay(), days = new Date(y, m+1, 0).getDate();
      let row = '    '.repeat(firstDay);
      for (let d = 1; d <= days; d++) {
        const cell = String(d).padStart(2, ' ');
        row += (d === today ? c.bold(c.yellow(cell)) : cell) + '  ';
        if ((firstDay + d) % 7 === 0) { printHTML(row.trimEnd()); row = ''; }
      }
      if (row.trim()) printHTML(row);
    },

    env(args) {
      const env = FS.getEnv();
      Object.entries(env).sort().forEach(([k, v]) => printHTML(c.cyan(esc(k)) + c.dim('=') + esc(v)));
    },

    export(args) {
      args.forEach(a => {
        const idx = a.indexOf('=');
        if (idx === -1) { printHTML(c.dim('export: ' + esc(a) + '=' + esc(FS.getEnv()[a] || ''))); }
        else { FS.setEnv(a.slice(0, idx), a.slice(idx+1)); }
      });
    },

    ps() {
      printHTML(c.bold('  PID  TTY    TIME  CMD'));
      printHTML(c.dim('    1  pts/0  0:00  bash'));
      printHTML(c.dim('   42  pts/0  0:00  webos-wm'));
      printHTML(c.dim('  100  pts/0  0:00  ps'));
    },

    kill(args) {
      if (!args.length) { println('kill: usage: kill PID', 'red'); return; }
      println(`kill: (${args[0]}) - Operation not permitted`);
    },

    history() {
      const h = FS.getHistory();
      h.slice().reverse().forEach((cmd, i) => {
        printHTML(c.yellow(String(i+1).padStart(4)) + '  ' + esc(cmd));
      });
    },

    clear() { if (outputEl) outputEl.innerHTML = ''; },

    which(args) {
      if (!args.length) { println('which: missing argument', 'red'); return; }
      args.forEach(cmd => {
        if (commands[cmd]) println('/usr/bin/' + cmd);
        else println(c.red('which: ' + esc(cmd) + ' not found'));
      });
    },

    alias(args) {
      if (!args.length) {
        printHTML(c.dim("alias ll='ls -la'"));
        printHTML(c.dim("alias cls='clear'"));
        return;
      }
      println('alias: custom aliases not persisted in this session');
    },

    man(args) {
      const pages = {
        ls:    'ls [OPTIONS] [FILE]\n  -a  show hidden files\n  -l  long listing\n  -h  human readable sizes',
        cd:    'cd [DIR]\n  Change current directory. Use ~ for home, - for previous.',
        cat:   'cat FILE...\n  Print file contents to terminal.',
        grep:  'grep [OPTIONS] PATTERN FILE\n  -i  ignore case\n  -n  show line numbers',
        find:  'find [PATH] [-name PATTERN]\n  Search for files.',
        rm:    'rm [OPTIONS] FILE...\n  -r  recursive\n  -f  force',
        mkdir: 'mkdir [OPTIONS] DIR\n  -p  create parent directories',
        echo:  'echo [TEXT] [> FILE] [>> FILE]\n  Print text. > redirects, >> appends.',
        nano:  'nano [FILE]\n  Open the built-in text editor.',
        tree:  'tree [DIR]\n  Display directory tree structure.',
        wc:    'wc FILE...\n  Count lines, words, and characters.',
      };
      const cmd = args[0];
      if (!cmd) { println('man: what manual page do you want?', 'red'); return; }
      if (pages[cmd]) {
        printHTML(c.bold(c.cyan('MAN: ' + cmd.toUpperCase())));
        printHTML(c.dim('─────────────────────────'));
        println(pages[cmd]);
      } else { println(`man: no manual entry for '${cmd}'`); }
    },

    nano(args, _r, _a, openEditorCb) {
      if (!args.length) { println('nano: missing file operand', 'red'); return; }
      if (openEditorCb) openEditorCb(args[0]);
    },

    // Easter eggs
    neofetch() {
      printHTML([
        '',
        c.cyan('        ____  ') + c.bold('user') + c.dim('@') + c.bold('webos'),
        c.cyan('       / __ \\ ') + c.dim('─────────────────'),
        c.cyan('      / /_/ / ') + c.yellow('OS:     ') + 'WebOS 1.0',
        c.cyan('     / _, _/  ') + c.yellow('Shell:  ') + 'bash (virtual)',
        c.cyan('    /_/ |_|   ') + c.yellow('WM:     ') + 'WebOS WM',
        c.cyan('    WebOS     ') + c.yellow('Theme:  ') + 'Dark Nebula',
        '',
      ].join('\n'));
    },

    cowsay(args) {
      const msg = args.join(' ') || 'Moo!';
      const line = '_'.repeat(msg.length + 2);
      printHTML(c.green([
        ` ${'_'.repeat(msg.length + 2)}`,
        `< ${esc(msg)} >`,
        ` ${'‾'.repeat(msg.length + 2)}`,
        '        \\   ^__^',
        '         \\  (oo)\\_______',
        '            (__)\\       )\\/\\',
        '                ||----w |',
        '                ||     ||',
      ].join('\n')));
    },

    sl()    { println('Error: train departed.', 'yellow'); },
    sudo()  { println('user is not in the sudoers file. This incident will be reported.', 'red'); },
    vim()   { println('vim: use nano instead (or press :q to quit)', 'yellow'); },
    exit()  { println('logout', 'dim'); },
  };

  // ── Run a command string ──
  function runLine(rawLine) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) return;
    FS.pushHistory(line);

    // Handle pipes
    const pipes = parsePipes(line);
    if (pipes.length > 1) {
      runPipe(pipes);
      return;
    }

    // Single command with possible redirect
    const tokens = tokenize(line);
    const { tokens: clean, stdout, append } = parseRedirects(tokens);
    if (!clean.length) return;

    const [cmd, ...args] = clean;

    // Variable assignment: KEY=VAL
    if (/^\w+=/.test(cmd)) {
      const idx = cmd.indexOf('=');
      FS.setEnv(cmd.slice(0, idx), cmd.slice(idx+1));
      return;
    }

    // Command substitution not supported, but handle $VAR in args
    const expandedArgs = args.map(a => a.replace(/\$(\w+)/g, (_, k) => FS.getEnv()[k] || ''));

    if (commands[cmd]) {
      if (stdout) {
        // Capture output → file
        const captured = [];
        const origPrint = print;
        // We redirect by temporarily overriding output
        const lines = [];
        // Simple capture: redirect echo and cat
        if (cmd === 'echo') {
          const text = expandedArgs.map(a => a.replace(/\\n/g, '\n')).join(' ');
          const err = FS.write(stdout, text + '\n', append);
          if (err) println(err, 'red');
        } else {
          commands[cmd](expandedArgs, stdout, append, openEditorCallback);
        }
      } else {
        commands[cmd](expandedArgs, null, false, openEditorCallback);
      }
    } else {
      printHTML(c.red('bash: ') + esc(cmd) + c.red(': command not found'));
    }
  }

  // Simple pipe: run cmd1, capture output lines, pipe as "stdin" to cmd2
  function runPipe(segments) {
    // For now support: cmd | grep, cmd | sort, cmd | head, cmd | tail, cmd | wc
    // We just run the first, then filter output with second
    const captured = [];
    const origAppend = outputEl.appendChild.bind(outputEl);
    const tempLines = [];

    // Capture first command
    const oldPrint = window._termPrintOverride;
    window._termPrintOverride = (html) => tempLines.push(html);

    const tokens1 = tokenize(segments[0]);
    const [cmd1, ...args1] = tokens1;
    if (commands[cmd1]) {
      const save = print;
      // Temporarily reroute
      const saved = [];
      const fakeOutput = { innerHTML: '', appendChild(el) { saved.push(el.innerHTML || el.textContent); }, scrollTop: 0, scrollHeight: 0 };

      // Re-run with fake output
      const realOutput = outputEl;
      outputEl = fakeOutput;
      commands[cmd1](args1, null, false, openEditorCallback);
      outputEl = realOutput;

      let text = saved.join('\n');

      // Process through remaining pipe segments
      for (let i = 1; i < segments.length; i++) {
        const tokens2 = tokenize(segments[i]);
        const [cmd2, ...args2] = tokens2;
        const lines = text.split('\n');
        if (cmd2 === 'grep') {
          const pat = args2[0] || '';
          try { text = lines.filter(l => new RegExp(pat, 'i').test(l)).join('\n'); } catch {}
        } else if (cmd2 === 'sort') {
          text = lines.sort().join('\n');
        } else if (cmd2 === 'head') {
          const n = parseInt(args2.find(a => /^\d+$/.test(a)) || '10');
          text = lines.slice(0, n).join('\n');
        } else if (cmd2 === 'tail') {
          const n = parseInt(args2.find(a => /^\d+$/.test(a)) || '10');
          text = lines.slice(-n).join('\n');
        } else if (cmd2 === 'wc') {
          const words = text.trim().split(/\s+/).filter(Boolean).length;
          text = `${lines.length}  ${words}  ${text.length}`;
        } else if (cmd2 === 'uniq') {
          text = lines.filter((l, i) => i === 0 || l !== lines[i-1]).join('\n');
        }
      }
      if (text.trim()) println(text);
    }
  }

  // ── Tab Completion ──
  function complete(partial) {
    if (!partial) return [];
    const parts = partial.split(' ');
    const last  = parts[parts.length - 1];

    if (parts.length === 1) {
      // Complete command name
      return Object.keys(commands).filter(c => c.startsWith(last)).sort();
    }

    // Complete file/dir path
    const dir  = last.includes('/') ? FS.dirname(last) : FS.getCwd();
    const stem = last.includes('/') ? FS.basename(last) : last;
    const node = FS.getNode(FS.normalizePath(dir));
    if (!node || node.type !== 'dir') return [];
    return Object.keys(node.children)
      .filter(n => n.startsWith(stem))
      .map(n => {
        const full = parts.slice(0, -1).join(' ') + ' ' + (last.includes('/') ? dir + '/' + n : n);
        return full + (node.children[n].type === 'dir' ? '/' : '');
      });
  }

  // ── Editor callback ──
  let openEditorCallback = null;
  function setEditorCallback(cb) { openEditorCallback = cb; }

  // ── Public ──
  return {
    init(outEl, inEl, promptElem) {
      if (initialized) return;
      initialized = true;
      outputEl = outEl;
      inputEl  = inEl;
      promptEl = promptElem;

      updatePrompt();
      printHTML(c.bold(c.cyan('WebOS Terminal v2.0')));
      printHTML(c.dim('Type ') + c.bold('help') + c.dim(' for available commands.'));
      print('');

      inputEl.addEventListener('keydown', e => {
        const hist = FS.getHistory();
        if (e.key === 'Enter') {
          const raw = inputEl.value;
          inputEl.value = ''; histIdx = -1;
          const promptHTML = promptEl.innerHTML + ' ' + esc(raw);
          printHTML(promptHTML);
          runLine(raw);
          updatePrompt();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          histIdx = Math.min(histIdx + 1, hist.length - 1);
          if (hist[histIdx] !== undefined) inputEl.value = hist[histIdx];
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          histIdx = Math.max(histIdx - 1, -1);
          inputEl.value = histIdx >= 0 ? hist[histIdx] : '';
        } else if (e.key === 'Tab') {
          e.preventDefault();
          const suggestions = complete(inputEl.value);
          if (suggestions.length === 1) {
            inputEl.value = suggestions[0];
          } else if (suggestions.length > 1) {
            print('');
            printHTML(suggestions.map(s => c.cyan(esc(s.split(' ').pop()))).join('   '));
          }
        } else if (e.key === 'c' && e.ctrlKey) {
          print(promptEl.innerHTML + ' ' + esc(inputEl.value) + c.red('^C'));
          inputEl.value = ''; histIdx = -1;
        } else if (e.key === 'l' && e.ctrlKey) {
          e.preventDefault(); commands.clear();
        }
      });

      // Click terminal to focus input
      outEl.parentElement && outEl.parentElement.addEventListener('click', () => inputEl.focus());
    },

    setEditorCallback,
    runLine,
    updatePrompt,
    focus() { if (inputEl) inputEl.focus(); },
  };
})();
