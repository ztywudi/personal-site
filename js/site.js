/* ===== site.js — 个人网站核心逻辑（JSON 数据 + GitHub 保存） ===== */

/* ---------- 全局状态 ---------- */
const ADMIN_PWD = "admin123";          // 后台登录密码（可自行修改）
const GITHUB_USER = "ztywudi";         // GitHub 用户名
const GITHUB_REPO = "personal-site";   // GitHub 仓库名
const GITHUB_BRANCH = "gh-pages";      // 分支名

/* 数据缓存 */
let siteData = {
  tools: [],
  scripts: [],
  posts: [],
  projects: []
};

/* ---------- 加载 JSON 数据 ---------- */
async function loadData() {
  try {
    const [tools, scripts, posts, projects] = await Promise.all([
      fetch('data/tools.json').then(r => r.json()),
      fetch('data/scripts.json').then(r => r.json()),
      fetch('data/posts.json').then(r => r.json()),
      fetch('data/projects.json').then(r => r.json())
    ]);
    
    siteData = { tools, scripts, posts, projects };
    return siteData;
  } catch (err) {
    console.error('加载数据失败:', err);
    return null;
  }
}

/* 获取 / 保存数据（兼容旧代码） */
function getData() {
  return siteData;
}

function saveData(data) {
  siteData = data;
}

/* ---------- GitHub API 操作 ---------- */

/* 获取文件的 SHA（更新文件需要） */
async function getFileSha(token, filePath) {
  const url = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents/${filePath}?ref=${GITHUB_BRANCH}`;
  const res = await fetch(url, {
    headers: { 'Authorization': `token ${token}` }
  });
  if (!res.ok) throw new Error(`获取文件失败: ${res.statusText}`);
  const data = await res.json();
  return data.sha;
}

/* 保存 JSON 文件到 GitHub */
async function saveToGitHub(token) {
  const files = [
    { path: 'data/tools.json',    data: siteData.tools    },
    { path: 'data/scripts.json',  data: siteData.scripts  },
    { path: 'data/posts.json',    data: siteData.posts    },
    { path: 'data/projects.json', data: siteData.projects }
  ];

  const results = [];
  for (const file of files) {
    try {
      const content = btoa(unescape(encodeURIComponent(JSON.stringify(file.data, null, 2))));
      const sha = await getFileSha(token, file.path).catch(() => null);

      const body = {
        message: `更新 ${file.path}`,
        content: content,
        branch: GITHUB_BRANCH
      };
      if (sha) body.sha = sha;

      const url = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents/${file.path}`;
      const res = await fetch(url, {
        method: 'PUT',
        headers: {
          'Authorization': `token ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || res.statusText);
      }

      results.push(`✅ ${file.path}`);
    } catch (err) {
      results.push(`❌ ${file.path}: ${err.message}`);
    }
  }

  return results;
}

/* ---------- 简易路由 ---------- */
const routes = {
  "#home":     renderHome,
  "#tools":    renderTools,
  "#scripts":  renderScripts,
  "#blog":     renderBlog,
  "#blog-post":renderBlogPost,
  "#admin":    renderAdmin,
  "#projects": renderProjects,
};

function router() {
  const hash = location.hash || "#home";
  const navLinks = document.querySelectorAll(".nav-links a");
  navLinks.forEach(a => a.classList.toggle("active", a.getAttribute("href") === hash));

  const app = document.getElementById("app");
  (routes[hash] || renderHome)(app);
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", router);
window.addEventListener("load", async () => {
  /* 加载数据 */
  await loadData();
  
  /* 导航栏滚动阴影 */
  const navbar = document.querySelector(".navbar");
  window.addEventListener("scroll", () => {
    navbar.classList.toggle("scrolled", window.scrollY > 10);
  });

  /* 手机端菜单切换 */
  const toggle = document.querySelector(".nav-toggle");
  const menu  = document.querySelector(".nav-links");
  if (toggle) {
    toggle.addEventListener("click", () => menu.classList.toggle("open"));
    /* 点击链接后自动关闭 */
    menu.querySelectorAll("a").forEach(a => {
      a.addEventListener("click", () => menu.classList.remove("open"));
    });
  }

  router();
});

/* ---------- 首页 ---------- */
function renderHome(container) {
  container.innerHTML = `
    <section class="hero">
      <div class="hero-avatar">👤</div>
      <h1>你好，我是 XXX</h1>
      <p class="hero-tagline">这里是我个人的小站，分享工具、脚本和随笔。</p>
      <div class="hero-links">
        <a href="#tools"   class="btn btn-primary">🛠 工具箱</a>
        <a href="#blog"    class="btn btn-outline">✍️ 博客</a>
        <a href="#projects" class="btn btn-outline">📂 我的项目</a>
        <a href="#scripts" class="btn btn-outline">📦 脚本下载</a>
      </div>
    </section>

    <section>
      <h2 class="section-title"><span class="icon">🛠</span> 工具箱</h2>
      <div class="card-grid" id="home-tools"></div>
    </section>

    <section>
      <h2 class="section-title"><span class="icon">✍️</span> 最新文章</h2>
      <div id="home-posts"></div>
      <div style="text-align:center;margin-top:12px">
        <a href="#blog" class="btn btn-outline">查看全部 →</a>
      </div>
    </section>

    <section>
      <h2 class="section-title"><span class="icon">📂</span> 我的项目</h2>
      <div class="card-grid" id="home-projects"></div>
    </section>`;

  /* 工具卡片（首页展示前 3 个） */
  const toolsWrap = document.getElementById("home-tools");
  siteData.tools.slice(0, 3).forEach(t => {
    toolsWrap.innerHTML += `
      <div class="card" onclick="location.hash='#tools'">
        <div class="card-icon">${t.icon}</div>
        <h3>${esc(t.name)}</h3>
        <p>${esc(t.desc)}</p>
        <span class="tag">${esc(t.category)}</span>
      </div>`;
  });

  /* 最新文章（首页展示前 2 篇） */
  const postsWrap = document.getElementById("home-posts");
  siteData.posts.slice(0, 2).forEach(p => {
    postsWrap.innerHTML += `
      <div class="blog-post" onclick="location.hash='#blog-post?id=${p.id}'">
        <h3>${esc(p.title)}</h3>
        <div class="post-meta">
          <span>📁 ${esc(p.category)}</span>
          <span>📅 ${p.createdAt}</span>
          <span>💬 ${p.comments.length} 条评论</span>
        </div>
        <p>${esc(truncate(p.body, 100))}</p>
        <span class="read-more">阅读全文 →</span>
      </div>`;
  });

  /* 项目卡片（首页展示前 3 个） */
  const projectsWrap = document.getElementById("home-projects");
  siteData.projects.slice(0, 3).forEach(p => {
    projectsWrap.innerHTML += `
      <div class="card" onclick="window.open('${esc(p.url)}', '_blank')">
        <div class="card-icon">📂</div>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.desc)}</p>
        <div class="card-meta">
          <span class="tag">${esc(p.language)}</span>
          <span>⭐ ${p.stars}</span>
        </div>
      </div>`;
  });
}

/* ---------- 工具箱页 ---------- */
function renderTools(container) {
  container.innerHTML = `
    <h2 class="section-title"><span class="icon">🛠</span> 工具箱</h2>
    <div class="card-grid" id="tools-grid"></div>`;

  const grid = document.getElementById("tools-grid");
  if (siteData.tools.length === 0) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div>暂无工具</div>`;
    return;
  }
  siteData.tools.forEach(t => {
    grid.innerHTML += `
      <div class="card" onclick="openTool(${t.id})">
        <div class="card-icon">${t.icon}</div>
        <h3>${esc(t.name)}</h3>
        <p>${esc(t.desc)}</p>
        <div class="card-meta">
          <span class="tag">${esc(t.category)}</span>
        </div>
      </div>`;
  });
}

function openTool(id) {
  const tool = siteData.tools.find(t => t.id === id);
  if (!tool) return;
  const app = document.getElementById("app");
  app.innerHTML = `
    <div style="margin-bottom:20px">
      <a href="#tools" class="btn btn-outline">← 返回工具箱</a>
    </div>
    <h2 style="margin-bottom:16px">${esc(tool.icon)} ${esc(tool.name)}</h2>
    <div class="tool-frame">
      <iframe src="${esc(tool.url)}"></iframe>
    </div>`;
}

/* ---------- 脚本下载页 ---------- */
function renderScripts(container) {
  container.innerHTML = `
    <h2 class="section-title"><span class="icon">📦</span> 脚本下载</h2>
    <div class="card-grid" id="scripts-grid"></div>`;

  const grid = document.getElementById("scripts-grid");
  if (siteData.scripts.length === 0) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div>暂无脚本</div>`;
    return;
  }
  siteData.scripts.forEach(s => {
    grid.innerHTML += `
      <div class="card">
        <div class="card-icon">📄</div>
        <h3>${esc(s.name)}</h3>
        <p>${esc(s.desc)}</p>
        <div class="card-meta">
          <span class="tag tag-green">${esc(s.category)}</span>
          <button class="btn btn-primary" style="margin-top:10px;font-size:0.82rem;padding:6px 14px"
            onclick="downloadScript(${s.id})">下载</button>
        </div>
      </div>`;
  });
}

function downloadScript(id) {
  const s = siteData.scripts.find(x => x.id === id);
  if (!s) return;
  const blob = new Blob([s.content], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = s.file.split('/').pop();
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- 项目展示页 ---------- */
function renderProjects(container) {
  container.innerHTML = `
    <h2 class="section-title"><span class="icon">📂</span> 我的项目</h2>
    <div class="card-grid" id="projects-grid"></div>
    <div style="text-align:center;margin-top:20px">
      <a href="https://github.com/${GITHUB_USER}?tab=repositories" target="_blank" class="btn btn-outline">在 GitHub 查看全部 →</a>
    </div>`;

  const grid = document.getElementById("projects-grid");
  if (siteData.projects.length === 0) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div>暂无项目，去后台添加吧</div>`;
    return;
  }
  siteData.projects.forEach(p => {
    grid.innerHTML += `
      <div class="card" onclick="window.open('${esc(p.url)}', '_blank')">
        <div class="card-icon">📂</div>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.desc)}</p>
        <div class="card-meta">
          <span class="tag">${esc(p.language)}</span>
          <span>⭐ ${p.stars}</span>
        </div>
      </div>`;
  });
}

/* ---------- 博客列表 & 文章详情 ---------- */
function renderBlog(container) {
  const categoryFilter = new URLSearchParams(location.hash.split("?")[1]).get("cat") || "全部";

  /* 分类标签 */
  const cats = ["全部", ...new Set(siteData.posts.map(p => p.category))];
  let catHTML = cats.map(c =>
    `<a href="#blog?cat=${encodeURIComponent(c)}"
      class="tag${c === categoryFilter ? "" : "' style='opacity:0.5"}">${esc(c)}</a>`
  ).join(" ");

  const filtered = categoryFilter === "全部"
    ? siteData.posts : siteData.posts.filter(p => p.category === categoryFilter);

  container.innerHTML = `
    <h2 class="section-title"><span class="icon">✍️</span> 博客文章</h2>
    <div style="margin-bottom:20px;display:flex;gap:8px;flex-wrap:wrap">${catHTML}</div>
    <div id="blog-list"></div>
    <div style="text-align:center;margin-top:20px">
      <a href="#admin" class="btn btn-outline">✏️ 写文章（后台）</a>
    </div>`;

  const list = document.getElementById("blog-list");
  if (filtered.length === 0) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">📝</div>暂无文章</div>`;
    return;
  }
  filtered.forEach(p => {
    list.innerHTML += `
      <div class="blog-post" onclick="location.hash='#blog-post?id=${p.id}'">
        <h3>${esc(p.title)}</h3>
        <div class="post-meta">
          <span>📁 ${esc(p.category)}</span>
          <span>📅 ${p.createdAt}</span>
          <span>💬 ${p.comments.length} 条评论</span>
        </div>
        <p>${esc(truncate(p.body, 120))}</p>
        <span class="read-more">阅读全文 →</span>
      </div>`;
  });
}

function renderBlogPost(container) {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const id = parseInt(params.get("id"));
  const post = siteData.posts.find(p => p.id === id);
  if (!post) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">😕</div>文章不存在<br><a href="#blog">返回博客</a></div>`;
    return;
  }

  container.innerHTML = `
    <div style="margin-bottom:20px"><a href="#blog" class="btn btn-outline">← 返回列表</a></div>
    <article style="background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius);padding:32px">
      <h1 style="font-size:1.5rem;font-weight:800;margin-bottom:10px">${esc(post.title)}</h1>
      <div class="post-meta" style="margin-bottom:24px">
        <span class="tag">${esc(post.category)}</span>
        <span style="margin-left:12px;color:var(--text-secondary);font-size:0.85rem">📅 ${post.createdAt}</span>
      </div>
      <div style="line-height:1.9;font-size:1rem;color:var(--text)">${esc(post.body).replace(/\n/g, "<br>")}</div>
    </article>

    <div class="comments-section">
      <h3 style="font-size:1.05rem;font-weight:700;margin-bottom:16px">💬 评论区（${post.comments.length}）</h3>

      <div class="comment-form">
        <div class="form-group">
          <label>昵称</label>
          <input type="text" id="comment-name" placeholder="匿名访客" maxlength="20">
        </div>
        <div class="form-group">
          <label>留言内容</label>
          <textarea id="comment-body" placeholder="说点什么吧…" maxlength="500"></textarea>
        </div>
        <button class="btn btn-primary" onclick="submitComment(${post.id})">提交评论</button>
      </div>

      <div id="comments-list"></div>
    </div>`;

  renderComments(post.id);
}

function renderComments(postId) {
  const post = siteData.posts.find(p => p.id === postId);
  if (!post) return;
  const wrap = document.getElementById("comments-list");
  if (!wrap) return;

  if (post.comments.length === 0) {
    wrap.innerHTML = `<div class="empty-state" style="padding:30px 0"><div class="empty-icon">💬</div>暂无评论，来说两句？</div>`;
    return;
  }

  wrap.innerHTML = post.comments.map(c => `
    <div class="comment-item">
      <div class="comment-header">
        <span class="comment-name">${esc(c.name)}</span>
        <span class="comment-time">${c.time}</span>
      </div>
      <div class="comment-body">${esc(c.body).replace(/\n/g, "<br>")}</div>
    </div>`).join("");
}

function submitComment(postId) {
  const name = document.getElementById("comment-name").value.trim() || "匿名访客";
  const body = document.getElementById("comment-body").value.trim();
  if (!body) { alert("请输入评论内容"); return; }

  const post = siteData.posts.find(p => p.id === postId);
  if (!post) return;

  const now = new Date();
  const time = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")} ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;

  post.comments.push({ name, body, time });
  
  /* 提示：评论需要保存到 GitHub */
  if (sessionStorage.getItem("adminLoggedIn")) {
    alert('评论已添加！\n\n请点击"保存到 GitHub"按钮，将评论永久保存。');
  } else {
    alert('评论已添加（临时保存）。\n\n要实现永久保存，请在后台管理界面更新文章。');
  }
  
  document.getElementById("comment-body").value = "";
  renderComments(postId);
}

/* ---------- 后台管理 ---------- */
function renderAdmin(container) {
  if (!sessionStorage.getItem("adminLoggedIn")) {
    renderLogin(container);
    return;
  }

  /* 从 localStorage 读取保存的 Token */
  const savedToken = localStorage.getItem("github-token") || "";

  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
      <h2 class="section-title" style="margin:0"><span class="icon">🔧</span> 后台管理</h2>
      <button class="btn btn-outline" onclick="adminLogout()">退出登录</button>
    </div>

    <div class="comment-form" style="margin-bottom:24px">
      <h3 style="font-size:1rem;font-weight:700;margin-bottom:12px">💾 保存到 GitHub</h3>
      <div class="form-group">
        <label>GitHub Token（需要 repo 权限）</label>
        <input type="password" id="github-token" placeholder="ghp_xxxxxxxxxxxx" 
               value="${esc(savedToken)}" 
               style="width:100%">
        <small style="color:var(--text-secondary);font-size:0.8rem">
          获取 Token：<a href="https://github.com/settings/tokens" target="_blank">GitHub Settings → Developer settings → Personal access tokens</a>
          <br>勾选 <code>repo</code> 权限，有效期建议选 90 天。
        </small>
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        <button class="btn btn-primary" onclick="saveToGitHubClick()">🚀 保存到 GitHub</button>
        <label style="font-size:0.85rem;color:var(--text-secondary);cursor:pointer">
          <input type="checkbox" id="remember-token" ${savedToken ? "checked" : ""}> 记住 Token（存在浏览器本地）
        </label>
      </div>
      <div id="save-result" style="margin-top:12px;font-size:0.9rem"></div>
    </div>

    <div class="admin-tabs">
      <button class="admin-tab active" data-tab="tab-tools"   onclick="switchAdminTab(this,'tab-tools')">🛠 工具管理</button>
      <button class="admin-tab"        data-tab="tab-scripts" onclick="switchAdminTab(this,'tab-scripts')">📦 脚本管理</button>
      <button class="admin-tab"        data-tab="tab-posts"   onclick="switchAdminTab(this,'tab-posts')">✍️ 文章管理</button>
      <button class="admin-tab"        data-tab="tab-projects" onclick="switchAdminTab(this,'tab-projects')">📂 项目管理</button>
    </div>

    <div class="admin-tab-content active" id="tab-tools"></div>
    <div class="admin-tab-content"       id="tab-scripts"></div>
    <div class="admin-tab-content"        id="tab-posts"></div>
    <div class="admin-tab-content"         id="tab-projects"></div>`;

  renderAdminTools();
  renderAdminScripts();
  renderAdminPosts();
  renderAdminProjects();
}

async function saveToGitHubClick() {
  const tokenInput = document.getElementById("github-token");
  const token = tokenInput.value.trim();
  if (!token) { alert("请输入 GitHub Token"); return; }

  /* 如果用户勾选了"记住 Token"，保存到 localStorage */
  const remember = document.getElementById("remember-token");
  if (remember && remember.checked) {
    localStorage.setItem("github-token", token);
  } else {
    localStorage.removeItem("github-token");
  }

  const btn = event.target;
  btn.disabled = true;
  btn.textContent = "保存中...";

  try {
    const results = await saveToGitHub(token);
    const resultDiv = document.getElementById("save-result");
    resultDiv.innerHTML = results.join("<br>");
    resultDiv.style.color = results.every(r => r.startsWith("✅")) ? "#10b981" : "#ef4444";
    if (results.every(r => r.startsWith("✅"))) {
      alert("✅ 保存成功！\n\nGitHub Pages 将在 1-3 分钟内自动更新。");
    } else {
      alert("⚠️ 部分文件保存失败：\n\n" + results.join("\n"));
    }
  } catch (err) {
    alert("❌ 保存失败：" + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "🚀 保存到 GitHub";
  }
}

function renderLogin(container) {
  container.innerHTML = `
    <div class="admin-login">
      <h2>🔒 后台登录</h2>
      <div class="form-group">
        <label>密码</label>
        <input type="password" id="admin-pwd" placeholder="请输入后台密码" onkeydown="if(event.key==='Enter')adminLogin()">
      </div>
      <button class="btn btn-primary" style="width:100%" onclick="adminLogin()">登录</button>
      <p style="margin-top:16px;text-align:center;font-size:0.82rem;color:var(--text-secondary)">
        <a href="#home">← 返回首页</a>
      </p>
    </div>`;
}

function adminLogin() {
  const pwd = document.getElementById("admin-pwd").value;
  if (pwd === ADMIN_PWD) {
    sessionStorage.setItem("adminLoggedIn", "1");
    router();
  } else {
    alert("密码错误");
  }
}

function adminLogout() {
  sessionStorage.removeItem("adminLoggedIn");
  location.hash = "#home";
  router();
}

function switchAdminTab(btn, tabId) {
  document.querySelectorAll(".admin-tab").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".admin-tab-content").forEach(c => c.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById(tabId).classList.add("active");
}

/* --- 工具管理 --- */
function renderAdminTools() {
  const wrap = document.getElementById("tab-tools");
  if (!wrap) return;

  let rows = siteData.tools.map(t => `
    <tr>
      <td>${esc(t.icon)} ${esc(t.name)}</td>
      <td>${esc(t.desc)}</td>
      <td><span class="tag">${esc(t.category)}</span></td>
      <td><button class="btn" style="background:#fee2e2;color:#dc2626;font-size:0.8rem;padding:4px 10px" onclick="deleteTool(${t.id})">删除</button></td>
    </tr>`).join("");

  wrap.innerHTML = `
    <button class="btn btn-primary" style="margin-bottom:16px" onclick="showAddToolForm()">+ 添加工具</button>
    <div id="tool-form-wrap"></div>
    <table style="width:100%;border-collapse:collapse;font-size:0.9rem">
      <tr style="background:var(--bg);font-weight:600">
        <th style="text-align:left;padding:10px">名称</th>
        <th style="text-align:left;padding:10px">描述</th>
        <th style="text-align:left;padding:10px">分类</th>
        <th style="text-align:left;padding:10px">操作</th>
      </tr>
      ${rows || '<tr><td colspan="4" style="text-align:center;padding:20px;color:var(--text-secondary)">暂无工具</td></tr>'}
    </table>`;
}

function showAddToolForm() {
  const wrap = document.getElementById("tool-form-wrap");
  wrap.innerHTML = `
    <div class="comment-form" style="margin-bottom:20px">
      <div class="form-group"><label>图标（Emoji）</label><input id="tf-icon" value="🔧"></div>
      <div class="form-group"><label>名称</label><input id="tf-name" placeholder="工具名称"></div>
      <div class="form-group"><label>描述</label><input id="tf-desc" placeholder="简短描述"></div>
      <div class="form-group"><label>分类</label><input id="tf-cat" placeholder="如：开发、设计"></div>
      <div class="form-group"><label>URL（工具链接或HTML文件路径）</label><input id="tf-url" placeholder="tools/xxx.html"></div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-primary" onclick="addTool()">保存</button>
        <button class="btn btn-outline" onclick="document.getElementById('tool-form-wrap').innerHTML=''">取消</button>
      </div>
    </div>`;
}

function addTool() {
  const icon = document.getElementById("tf-icon").value || "🔧";
  const name = document.getElementById("tf-name").value.trim();
  const desc = document.getElementById("tf-desc").value.trim();
  const category = document.getElementById("tf-cat").value.trim() || "未分类";
  const url  = document.getElementById("tf-url").value.trim() || "about:blank";
  if (!name) { alert("请输入工具名称"); return; }
  const newId = siteData.tools.length ? Math.max(...siteData.tools.map(t => t.id)) + 1 : 1;
  siteData.tools.push({ id: newId, name, desc, icon, category, url });
  renderAdminTools();
  alert('✅ 已添加到列表！\n\n请填写 GitHub Token 后点击"保存到 GitHub"按钮。');
}

function deleteTool(id) {
  if (!confirm("确定删除该工具？")) return;
  siteData.tools = siteData.tools.filter(t => t.id !== id);
  renderAdminTools();
}

/* --- 脚本管理 --- */
function renderAdminScripts() {
  const wrap = document.getElementById("tab-scripts");
  if (!wrap) return;

  let rows = siteData.scripts.map(s => `
    <tr>
      <td>${esc(s.name)}</td>
      <td>${esc(s.desc)}</td>
      <td><span class="tag tag-green">${esc(s.category)}</span></td>
      <td><button class="btn" style="background:#fee2e2;color:#dc2626;font-size:0.8rem;padding:4px 10px" onclick="deleteScript(${s.id})">删除</button></td>
    </tr>`).join("");

  wrap.innerHTML = `
    <button class="btn btn-primary" style="margin-bottom:16px" onclick="showAddScriptForm()">+ 上传脚本</button>
    <div id="script-form-wrap"></div>
    <table style="width:100%;border-collapse:collapse;font-size:0.9rem">
      <tr style="background:var(--bg);font-weight:600">
        <th style="text-align:left;padding:10px">名称</th>
        <th style="text-align:left;padding:10px">描述</th>
        <th style="text-align:left;padding:10px">分类</th>
        <th style="text-align:left;padding:10px">操作</th>
      </tr>
      ${rows || '<tr><td colspan="4" style="text-align:center;padding:20px;color:var(--text-secondary)">暂无脚本</td></tr>'}
    </table>`;
}

function showAddScriptForm() {
  const wrap = document.getElementById("script-form-wrap");
  wrap.innerHTML = `
    <div class="comment-form" style="margin-bottom:20px">
      <div class="form-group"><label>名称</label><input id="sf-name" placeholder="脚本名称"></div>
      <div class="form-group"><label>描述</label><input id="sf-desc" placeholder="简短描述"></div>
      <div class="form-group"><label>分类</label><input id="sf-cat" value="Python" placeholder="如：Python、Shell"></div>
      <div class="form-group"><label>文件名（如：scripts/xxx.py）</label><input id="sf-file" placeholder="scripts/xxx.py"></div>
      <div class="form-group"><label>脚本内容</label><textarea id="sf-content" placeholder="粘贴脚本代码…" style="min-height:160px"></textarea></div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-primary" onclick="addScript()">保存</button>
        <button class="btn btn-outline" onclick="document.getElementById('script-form-wrap').innerHTML=''">取消</button>
      </div>
    </div>`;
}

function addScript() {
  const name = document.getElementById("sf-name").value.trim();
  const desc = document.getElementById("sf-desc").value.trim();
  const category = document.getElementById("sf-cat").value.trim() || "未分类";
  const file = document.getElementById("sf-file").value.trim() || "scripts/unknown.py";
  const content = document.getElementById("sf-content").value;
  if (!name) { alert("请输入脚本名称"); return; }
  const newId = siteData.scripts.length ? Math.max(...siteData.scripts.map(s => s.id)) + 1 : 1;
  siteData.scripts.push({ id: newId, name, desc, category, file, content });
  renderAdminScripts();
  alert('✅ 已添加到列表！\n\n请填写 GitHub Token 后点击"保存到 GitHub"按钮。');
}

function deleteScript(id) {
  if (!confirm("确定删除该脚本？")) return;
  siteData.scripts = siteData.scripts.filter(s => s.id !== id);
  renderAdminScripts();
}

/* --- 项目管理 --- */
function renderAdminProjects() {
  const wrap = document.getElementById("tab-projects");
  if (!wrap) return;

  let rows = siteData.projects.map(p => `
    <tr>
      <td><a href="${esc(p.url)}" target="_blank">${esc(p.name)}</a></td>
      <td>${esc(p.desc)}</td>
      <td><span class="tag">${esc(p.language)}</span></td>
      <td>⭐ ${p.stars}</td>
      <td><button class="btn" style="background:#fee2e2;color:#dc2626;font-size:0.8rem;padding:4px 10px" onclick="deleteProject(${p.id})">删除</button></td>
    </tr>`).join("");

  wrap.innerHTML = `
    <button class="btn btn-primary" style="margin-bottom:16px" onclick="showAddProjectForm()">+ 添加项目</button>
    <div id="project-form-wrap"></div>
    <table style="width:100%;border-collapse:collapse;font-size:0.9rem">
      <tr style="background:var(--bg);font-weight:600">
        <th style="text-align:left;padding:10px">名称</th>
        <th style="text-align:left;padding:10px">描述</th>
        <th style="text-align:left;padding:10px">语言</th>
        <th style="text-align:left;padding:10px">Stars</th>
        <th style="text-align:left;padding:10px">操作</th>
      </tr>
      ${rows || '<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--text-secondary)">暂无项目</td></tr>'}
    </table>`;
}

function showAddProjectForm() {
  const wrap = document.getElementById("project-form-wrap");
  wrap.innerHTML = `
    <div class="comment-form" style="margin-bottom:20px">
      <div class="form-group"><label>项目名称</label><input id="pf-name" placeholder="如：flutter-personal-accounting"></div>
      <div class="form-group"><label>描述</label><input id="pf-desc" placeholder="项目描述"></div>
      <div class="form-group"><label>GitHub URL</label><input id="pf-url" placeholder="https://github.com/ztywudi/xxx"></div>
      <div class="form-group"><label>主要语言</label><input id="pf-lang" placeholder="Dart、Python、JavaScript"></div>
      <div class="form-group"><label>Stars</label><input id="pf-stars" type="number" value="0"></div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-primary" onclick="addProject()">保存</button>
        <button class="btn btn-outline" onclick="document.getElementById('project-form-wrap').innerHTML=''">取消</button>
      </div>
    </div>`;
}

function addProject() {
  const name = document.getElementById("pf-name").value.trim();
  const desc = document.getElementById("pf-desc").value.trim();
  const url = document.getElementById("pf-url").value.trim();
  const language = document.getElementById("pf-lang").value.trim() || "Unknown";
  const stars = parseInt(document.getElementById("pf-stars").value) || 0;
  if (!name) { alert("请输入项目名称"); return; }
  const newId = siteData.projects.length ? Math.max(...siteData.projects.map(p => p.id)) + 1 : 1;
  siteData.projects.push({ id: newId, name, desc, url, language, stars });
  renderAdminProjects();
  alert('✅ 已添加到列表！\n\n请填写 GitHub Token 后点击"保存到 GitHub"按钮。');
}

function deleteProject(id) {
  if (!confirm("确定删除该项目？")) return;
  siteData.projects = siteData.projects.filter(p => p.id !== id);
  renderAdminProjects();
}

/* --- 文章管理 --- */
function renderAdminPosts() {
  const wrap = document.getElementById("tab-posts");
  if (!wrap) return;

  let rows = siteData.posts.map(p => `
    <tr>
      <td>${esc(p.title)}</td>
      <td><span class="tag">${esc(p.category)}</span></td>
      <td>${p.createdAt}</td>
      <td>
        <button class="btn" style="background:#fef3c7;color:#d97706;font-size:0.8rem;padding:4px 10px;margin-right:6px" onclick="editPost(${p.id})">编辑</button>
        <button class="btn" style="background:#fee2e2;color:#dc2626;font-size:0.8rem;padding:4px 10px" onclick="deletePost(${p.id})">删除</button>
      </td>
    </tr>`).join("");

  wrap.innerHTML = `
    <button class="btn btn-primary" style="margin-bottom:16px" onclick="showAddPostForm()">+ 写文章</button>
    <div id="post-form-wrap"></div>
    <table style="width:100%;border-collapse:collapse;font-size:0.9rem">
      <tr style="background:var(--bg);font-weight:600">
        <th style="text-align:left;padding:10px">标题</th>
        <th style="text-align:left;padding:10px">分类</th>
        <th style="text-align:left;padding:10px">日期</th>
        <th style="text-align:left;padding:10px">操作</th>
      </tr>
      ${rows || '<tr><td colspan="4" style="text-align:center;padding:20px;color:var(--text-secondary)">暂无文章</td></tr>'}
    </table>`;
}

function showAddPostForm(postId) {
  const post = postId ? siteData.posts.find(p => p.id === postId) : null;
  const wrap = document.getElementById("post-form-wrap");
  wrap.innerHTML = `
    <div class="comment-form" style="margin-bottom:20px">
      <div class="form-group"><label>标题</label><input id="pf-title" value="${post ? esc(post.title) : ""}"></div>
      <div class="form-group"><label>分类</label><input id="pf-cat" value="${post ? esc(post.category) : "随笔"}"></div>
      <div class="form-group"><label>正文</label><textarea id="pf-body" style="min-height:200px">${post ? post.body : ""}</textarea></div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-primary" onclick="savePost(${post ? post.id : "null"})">保存</button>
        <button class="btn btn-outline" onclick="document.getElementById('post-form-wrap').innerHTML=''">取消</button>
      </div>
    </div>`;
}

function editPost(id) {
  showAddPostForm(id);
}

function savePost(existingId) {
  const title = document.getElementById("pf-title").value.trim();
  const category = document.getElementById("pf-cat").value.trim() || "随笔";
  const body  = document.getElementById("pf-body").value.trim();
  if (!title || !body) { alert("标题和正文不能为空"); return; }

  if (existingId && existingId !== "null") {
    const post = siteData.posts.find(p => p.id === existingId);
    if (post) { post.title = title; post.category = category; post.body = body; }
  } else {
    const newId = siteData.posts.length ? Math.max(...siteData.posts.map(p => p.id)) + 1 : 1;
    const today = new Date().toISOString().slice(0, 10);
    siteData.posts.push({ id: newId, title, category, body, createdAt: today, comments: [] });
  }
  renderAdminPosts();
  document.getElementById("post-form-wrap").innerHTML = "";
  alert('✅ 已保存到列表！\n\n请填写 GitHub Token 后点击"保存到 GitHub"按钮。');
}

function deletePost(id) {
  if (!confirm("确定删除该文章？")) return;
  siteData.posts = siteData.posts.filter(p => p.id !== id);
  renderAdminPosts();
}

/* ---------- 工具函数 ---------- */
function esc(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function truncate(str, len) {
  return str.length > len ? str.slice(0, len) + "…" : str;
}
