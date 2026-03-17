// ── WebOS In-Memory Filesystem ──
// Every node: { type:'dir'|'file', name, content(file only), children(dir only), created, modified, permissions }

const FS = (() => {
  // ── Tree ──
  const root = {
    type: 'dir', name: '/', children: {
      home: {
        type: 'dir', name: 'home', children: {
          user: {
            type: 'dir', name: 'user', children: {
              Desktop: {
                type: 'dir', name: 'Desktop', children: {
                  'readme.txt': { type: 'file', name: 'readme.txt', content: 'Welcome to WebOS!\n\nThis is a browser-based desktop environment.\nDouble-click files to open them.\n', created: Date.now(), modified: Date.now() },
                  'notes.txt':  { type: 'file', name: 'notes.txt',  content: 'My Notes\n--------\n\n', created: Date.now(), modified: Date.now() },
                  Projects: { type: 'dir', name: 'Projects', children: {
                    'hello.js': { type: 'file', name: 'hello.js', content: '// Hello World\nconsole.log("Hello from WebOS!");\n', created: Date.now(), modified: Date.now() },
                  }, created: Date.now(), modified: Date.now() },
                }
              },
              Documents: {
                type: 'dir', name: 'Documents', children: {
                  'todo.txt': { type: 'file', name: 'todo.txt', content: 'TODO List\n---------\n[ ] Build something cool\n[ ] Learn JavaScript\n[ ] Explore WebOS\n', created: Date.now(), modified: Date.now() },
                  'journal.txt': { type: 'file', name: 'journal.txt', content: 'Day 1\n-----\nStarted using WebOS today.\n', created: Date.now(), modified: Date.now() },
                }, created: Date.now(), modified: Date.now()
              },
              Downloads: {
                type: 'dir', name: 'Downloads', children: {
                  'archive.zip': { type: 'file', name: 'archive.zip', content: '[binary content]', created: Date.now(), modified: Date.now() },
                }, created: Date.now(), modified: Date.now()
              },
              Pictures: { type: 'dir', name: 'Pictures', children: {}, created: Date.now(), modified: Date.now() },
              Music:    { type: 'dir', name: 'Music',    children: {}, created: Date.now(), modified: Date.now() },
              '.bashrc': { type: 'file', name: '.bashrc', content: '# WebOS bash config\nexport PS1="\\u@webos:\\w$ "\nexport PATH="/usr/bin:/bin"\nalias ll="ls -la"\nalias cls="clear"\n', created: Date.now(), modified: Date.now() },
              '.profile': { type: 'file', name: '.profile', content: '# Profile loaded on login\necho "Welcome back, user!"\n', created: Date.now(), modified: Date.now() },
            }, created: Date.now(), modified: Date.now()
          }
        }, created: Date.now(), modified: Date.now()
      },
      usr: {
        type: 'dir', name: 'usr', children: {
          bin: { type: 'dir', name: 'bin', children: {}, created: Date.now(), modified: Date.now() },
        }, created: Date.now(), modified: Date.now()
      },
      tmp: { type: 'dir', name: 'tmp', children: {}, created: Date.now(), modified: Date.now() },
      etc: {
        type: 'dir', name: 'etc', children: {
          'hostname': { type: 'file', name: 'hostname', content: 'webos\n', created: Date.now(), modified: Date.now() },
          'os-release': { type: 'file', name: 'os-release', content: 'NAME="WebOS"\nVERSION="1.0"\nID=webos\nPRETTY_NAME="WebOS 1.0"\n', created: Date.now(), modified: Date.now() },
          'passwd': { type: 'file', name: 'passwd', content: 'root:x:0:0:root:/root:/bin/bash\nuser:x:1000:1000:User:/home/user:/bin/bash\n', created: Date.now(), modified: Date.now() },
        }, created: Date.now(), modified: Date.now()
      },
    }, created: Date.now(), modified: Date.now()
  };

  let cwd = '/home/user';  // current working directory
  let env = { HOME: '/home/user', USER: 'user', PATH: '/usr/bin:/bin', SHELL: '/bin/bash', TERM: 'xterm-256color' };
  const history = [];

  // ── Path utils ──
  function normalizePath(p, base) {
    if (!p) return base || cwd;
    if (p === '~') return env.HOME;
    if (p.startsWith('~/')) p = env.HOME + p.slice(1);
    if (!p.startsWith('/')) p = (base || cwd) + '/' + p;
    // resolve . and ..
    const parts = p.split('/').filter(Boolean);
    const resolved = [];
    for (const part of parts) {
      if (part === '.') continue;
      if (part === '..') resolved.pop();
      else resolved.push(part);
    }
    return '/' + resolved.join('/');
  }

  function getNode(path) {
    const p = normalizePath(path);
    if (p === '/') return root;
    const parts = p.split('/').filter(Boolean);
    let node = root;
    for (const part of parts) {
      if (!node.children || !node.children[part]) return null;
      node = node.children[part];
    }
    return node;
  }

  function getParent(path) {
    const p = normalizePath(path);
    const parts = p.split('/').filter(Boolean);
    if (parts.length === 0) return null;
    parts.pop();
    return { node: getNode('/' + parts.join('/')), name: p.split('/').pop() };
  }

  function basename(path) { return normalizePath(path).split('/').filter(Boolean).pop() || '/'; }
  function dirname(path)   { const p = normalizePath(path).split('/').filter(Boolean); p.pop(); return '/' + p.join('/') || '/'; }

  // ── Public API ──
  return {
    getCwd:  () => cwd,
    setCwd:  (p) => { cwd = normalizePath(p); },
    getEnv:  ()  => env,
    setEnv:  (k, v) => { env[k] = v; },
    getHistory: () => history,
    pushHistory: (cmd) => { if (cmd.trim()) history.unshift(cmd); },
    normalizePath,
    getNode,
    basename,
    dirname,

    // Resolve ~ and relative paths for display
    displayPath(p) {
      const norm = normalizePath(p);
      if (norm.startsWith(env.HOME)) return '~' + norm.slice(env.HOME.length) || '~';
      return norm;
    },

    // ls: list directory contents
    ls(path, opts = {}) {
      const node = getNode(path || cwd);
      if (!node) return { error: `ls: cannot access '${path}': No such file or directory` };
      if (node.type === 'file') return { entries: [{ name: node.name, type: 'file', node }] };
      let entries = Object.values(node.children).map(n => ({ name: n.name, type: n.type, node: n }));
      if (!opts.all) entries = entries.filter(e => !e.name.startsWith('.'));
      entries.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      return { entries };
    },

    // cd: change directory
    cd(path) {
      const target = normalizePath(path || env.HOME);
      const node = getNode(target);
      if (!node) return `cd: ${path}: No such file or directory`;
      if (node.type !== 'dir') return `cd: ${path}: Not a directory`;
      const prev = cwd;
      cwd = target;
      env.OLDPWD = prev;
      env.PWD = cwd;
      return null;
    },

    // cat: read file
    cat(path) {
      const node = getNode(path);
      if (!node) return { error: `cat: ${path}: No such file or directory` };
      if (node.type === 'dir') return { error: `cat: ${path}: Is a directory` };
      return { content: node.content };
    },

    // mkdir: create directory
    mkdir(path, opts = {}) {
      const norm = normalizePath(path);
      const parts = norm.split('/').filter(Boolean);
      if (opts.parents) {
        let cur = root;
        for (const part of parts) {
          if (!cur.children[part]) {
            cur.children[part] = { type: 'dir', name: part, children: {}, created: Date.now(), modified: Date.now() };
          }
          cur = cur.children[part];
        }
        return null;
      }
      const { node: parent, name } = getParent(norm);
      if (!parent) return `mkdir: cannot create directory '${path}': No such file or directory`;
      if (parent.children[name]) return `mkdir: cannot create directory '${path}': File exists`;
      parent.children[name] = { type: 'dir', name, children: {}, created: Date.now(), modified: Date.now() };
      parent.modified = Date.now();
      return null;
    },

    // touch: create/update file
    touch(path) {
      const norm = normalizePath(path);
      const name = basename(norm);
      const parentPath = dirname(norm);
      const parent = getNode(parentPath);
      if (!parent) return `touch: cannot touch '${path}': No such file or directory`;
      if (parent.children[name]) { parent.children[name].modified = Date.now(); }
      else { parent.children[name] = { type: 'file', name, content: '', created: Date.now(), modified: Date.now() }; parent.modified = Date.now(); }
      return null;
    },

    // write: write content to file (used by editor/echo redirect)
    write(path, content, append = false) {
      const norm = normalizePath(path);
      const name = basename(norm);
      const parent = getNode(dirname(norm));
      if (!parent) return `write: ${path}: No such file or directory`;
      if (parent.children[name] && parent.children[name].type === 'dir') return `write: ${path}: Is a directory`;
      if (parent.children[name]) {
        parent.children[name].content = append ? parent.children[name].content + content : content;
        parent.children[name].modified = Date.now();
      } else {
        parent.children[name] = { type: 'file', name, content, created: Date.now(), modified: Date.now() };
        parent.modified = Date.now();
      }
      return null;
    },

    // rm: remove file or directory
    rm(path, opts = {}) {
      const norm = normalizePath(path);
      if (norm === '/' || norm === env.HOME) return `rm: refusing to remove '${path}'`;
      const name = basename(norm);
      const parent = getNode(dirname(norm));
      if (!parent || !parent.children[name]) return `rm: cannot remove '${path}': No such file or directory`;
      const node = parent.children[name];
      if (node.type === 'dir' && !opts.recursive) return `rm: cannot remove '${path}': Is a directory (use -r)`;
      delete parent.children[name];
      parent.modified = Date.now();
      return null;
    },

    // cp: copy file
    cp(src, dst) {
      const srcNode = getNode(src);
      if (!srcNode) return `cp: '${src}': No such file or directory`;
      if (srcNode.type === 'dir') return `cp: '${src}': Is a directory (not supported yet)`;
      const dstNorm = normalizePath(dst);
      const dstParent = getNode(dirname(dstNorm)) || getNode(dst);
      let targetPath = dstNorm;
      if (dstParent && dstParent.type === 'dir' && getNode(dst) && getNode(dst).type === 'dir') {
        targetPath = normalizePath(dst + '/' + srcNode.name);
      }
      const tName = basename(targetPath);
      const tParent = getNode(dirname(targetPath));
      if (!tParent) return `cp: '${dst}': No such file or directory`;
      tParent.children[tName] = { ...srcNode, name: tName, created: Date.now(), modified: Date.now() };
      tParent.modified = Date.now();
      return null;
    },

    // mv: move/rename
    mv(src, dst) {
      const srcNorm = normalizePath(src);
      const srcName = basename(srcNorm);
      const srcParent = getNode(dirname(srcNorm));
      if (!srcParent || !srcParent.children[srcName]) return `mv: '${src}': No such file or directory`;
      const node = srcParent.children[srcName];
      const dstNorm = normalizePath(dst);
      let targetPath = dstNorm;
      const dstNode = getNode(dst);
      if (dstNode && dstNode.type === 'dir') targetPath = normalizePath(dst + '/' + srcName);
      const tName = basename(targetPath);
      const tParent = getNode(dirname(targetPath));
      if (!tParent) return `mv: '${dst}': No such file or directory`;
      delete srcParent.children[srcName];
      node.name = tName;
      tParent.children[tName] = node;
      tParent.modified = Date.now();
      srcParent.modified = Date.now();
      return null;
    },

    // stat: file info
    stat(path) {
      const node = getNode(path);
      if (!node) return { error: `stat: cannot stat '${path}': No such file or directory` };
      return {
        name: node.name,
        type: node.type,
        size: node.type === 'file' ? node.content.length : Object.keys(node.children || {}).length,
        created: new Date(node.created).toLocaleString(),
        modified: new Date(node.modified).toLocaleString(),
      };
    },

    // find: search
    find(startPath, name) {
      const results = [];
      function walk(node, path) {
        if (!name || node.name.includes(name)) results.push(path);
        if (node.type === 'dir') Object.values(node.children).forEach(c => walk(c, path + '/' + c.name));
      }
      const start = getNode(startPath || cwd);
      if (start) walk(start, normalizePath(startPath || cwd));
      return results;
    },

    // grep: search in file
    grep(pattern, path) {
      const node = getNode(path);
      if (!node) return { error: `grep: ${path}: No such file or directory` };
      if (node.type === 'dir') return { error: `grep: ${path}: Is a directory` };
      try {
        const re = new RegExp(pattern, 'gi');
        const lines = node.content.split('\n');
        return { matches: lines.map((l, i) => ({ line: i + 1, text: l, match: re.test(l) })).filter(l => l.match) };
      } catch { return { error: `grep: invalid regex '${pattern}'` }; }
    },

    // tree: directory tree
    tree(path, depth = 0, maxDepth = 3) {
      const node = getNode(path || cwd);
      if (!node || node.type !== 'dir') return [];
      const lines = [];
      const entries = Object.values(node.children).sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      entries.forEach((child, i) => {
        const isLast = i === entries.length - 1;
        const prefix = '  '.repeat(depth) + (isLast ? '└── ' : '├── ');
        lines.push(prefix + (child.type === 'dir' ? child.name + '/' : child.name));
        if (child.type === 'dir' && depth < maxDepth) {
          const sub = this.tree(normalizePath((path || cwd) + '/' + child.name), depth + 1, maxDepth);
          lines.push(...sub);
        }
      });
      return lines;
    },

    // wc: word count
    wc(path) {
      const node = getNode(path);
      if (!node) return { error: `wc: ${path}: No such file or directory` };
      if (node.type === 'dir') return { error: `wc: ${path}: Is a directory` };
      const lines = node.content.split('\n').length;
      const words = node.content.trim().split(/\s+/).filter(Boolean).length;
      const chars = node.content.length;
      return { lines, words, chars, name: path };
    },

    // head / tail
    head(path, n = 10) {
      const r = this.cat(path);
      if (r.error) return r;
      return { content: r.content.split('\n').slice(0, n).join('\n') };
    },
    tail(path, n = 10) {
      const r = this.cat(path);
      if (r.error) return r;
      const lines = r.content.split('\n');
      return { content: lines.slice(Math.max(0, lines.length - n)).join('\n') };
    },

    // echo with redirect support
    echo(args, redirect, append) {
      const text = args.join(' ').replace(/\\n/g, '\n') + '\n';
      if (redirect) return this.write(redirect, text, append);
      return text;
    },
  };
})();
