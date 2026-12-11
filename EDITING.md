# 如何编辑这个网站

网站是纯静态的 HTML/CSS/JS。唯一的「构建」是 reading 笔记的补全脚本，由每天 23:00 的自动发布顺带运行。把改动 push 到 `main` 分支，GitHub Pages 会自动发布，
通常 1–2 分钟后在 <https://yhli-ml.github.io> 生效（浏览器有缓存的话强制刷新一下）。

## 文件一览

| 文件 | 内容 |
| --- | --- |
| `index.html` | 主页的所有文字：about、currently 卡片、research interests、story 时间线、publications、honors、service |
| `reading.md` | reading 页面的全部笔记，**写随笔只需要改这一个文件** |
| `reading.html` / `reading.js` | reading 页面的结构和逻辑，一般不用动 |
| `scripts/reading.mjs` | 补全 reading 笔记（日期、链接、标签、TL;DR），生成 `feed.xml` 和 `reading/` 分享页 |
| `style.css` | 颜色、字体、布局 |
| `script.js` | 主页上三个交互小图的逻辑 |

## 三种编辑方式

### 1. 在 GitHub 网页上直接改（最方便，手机也行）

1. 打开 <https://github.com/yhli-ml/yhli-ml.github.io>，点开要改的文件（比如 `reading.md`）。
2. 点右上角的铅笔图标 ✏️ 编辑。
3. 改完点 **Commit changes…** → 再点一次 **Commit changes**。
4. 等 1–2 分钟，网站自动更新。可以在仓库的 **Actions** 标签页看到 `pages build and deployment` 是否完成。

小技巧：在仓库页面按键盘上的 `.`（句号），会打开一个网页版 VS Code（github.dev），适合一次改多个文件。
手机上用 GitHub App 也能编辑并提交。

### 2. 在本地改，先预览再发布

```sh
cd ~/work/projects/yhli-ml.github.io
git pull                                # 先同步网页上做过的改动
python3 -m http.server 8124             # 预览：浏览器打开 http://localhost:8124
# …编辑文件，刷新浏览器查看效果，Ctrl+C 停止预览…
git add -A
git commit -m "Add reading note"
git push
```

注意：reading 页面需要通过上面的本地服务器预览，直接双击打开 `reading.html` 会读不到 `reading.md`。

### 每天 23:00 自动发布（本机）

这台 Mac 上设置了一个定时任务：**每天 23:00** 先同步 GitHub 上的改动，再补全 reading 笔记，然后把所有改动 commit 并 push。
所以在本地改完可以不用管，当晚会自动上线；想马上发布的话，照常手动 push 即可。

- 它会先同步 GitHub 网页上做过的改动；如果两边改了同一处导致冲突，它会放弃这次 push，
  你需要手动运行 `git pull --rebase` 解决。
- **到点时所有未提交的改动都会公开**，写到一半、还不想发布的内容，请先放在仓库外面。
- 如果 23:00 时 Mac 在睡眠，会在唤醒后补跑一次；关机时则跳过当天。
- 运行记录：`~/Library/Logs/yhli-site-autopush.log`
- 脚本：`~/.local/bin/yhli-site-autopush.sh`；定时配置：`~/Library/LaunchAgents/io.github.yhli-ml.site-autopush.plist`
- 立即手动运行一次：`launchctl kickstart gui/$(id -u)/io.github.yhli-ml.site-autopush`
- 关闭：`launchctl bootout gui/$(id -u)/io.github.yhli-ml.site-autopush`，然后删除上面的 plist 文件。
- 改时间：编辑 plist 里的 `Hour` / `Minute`，再先 bootout、后 `launchctl bootstrap gui/$(id -u) <plist 路径>`。

### 3. 让 Claude 改

直接说「在 reading 里加一条关于 XXX 的笔记」或者「把 about 第二段改成……」即可。

## 写一条 reading 随笔

在 `reading.md` 里加一段，放在开头说明下面任何位置都行（页面按日期自动排序）。**只需要标题和想法**：

```markdown
## Releasing the Inner Jev
直接 fine-tune 就赢了，专门的架构意义何在？……
```

标题也可以直接是链接：

```markdown
## https://arxiv.org/abs/2610.17205
随笔正文，支持 Markdown，中英文都可以。
```

每天 23:00 自动发布时，`scripts/reading.mjs` 会让 Claude 补上其余几行，再一起发布：

```markdown
## Releasing the Inner Jev
date: 2026-12-11
kind: paper
by: Geuter et al., 2026
link: https://arxiv.org/abs/2610.17205
tags: decision models, fine-tuning
tldr: 一句话总结，显示在列表里

直接 fine-tune 就赢了……
```

- **你自己写了的行，脚本永远不改。** 觉得 Claude 补得不对，直接改那一行就行。想让某一行空着，写成 `tldr: -`。
- 标题是链接的话，Claude 会换成真正的标题。
- `tags` 是主题，页面上的筛选按钮由它生成。一条笔记可以属于好几个主题，Claude 会优先用已有的标签，避免越来越乱。
- `kind`（paper / blog / book / talk…）只是个小标签，不再用来筛选，所以「它到底算 paper 还是 blog」不用纠结。
- 在 GitHub 网页或手机上写的笔记也一样，当晚 23:00 会被补全。
- 想马上补全并预览：在仓库里运行 `node scripts/reading.mjs`，然后照常预览、push。
- `reading.md` 最上面的 `weekly goal: 3` 是每周目标篇数，页面显示本周进度和连续达标的周数。

**第一次使用前**，需要让这台 Mac 上的 `claude` 命令登录一次（用的是你的 Claude 账号，不需要 API key）：

```sh
claude auth login
```

没登录时脚本会跳过 Claude 这一步，只补日期，笔记照常发布。

同一次运行还会生成：

- `feed.xml`：RSS 订阅，页面上有链接。
- `reading/<id>/index.html`：每条笔记的分享页。展开笔记点 **share** 会复制这个链接，
  发到 X、Slack、微信时会显示标题和 TL;DR 预览，点开后跳到对应的笔记。

这些文件是自动生成的，不用手动改。

### 评论和点赞

每条笔记展开后，底部是评论区（[giscus](https://giscus.app)），读者用 GitHub 账号登录后可以评论、点表情。
页面最下面还有一个 **suggest a read** 讨论串，别人可以推荐你读什么。

- 评论保存在本仓库的 **Discussions** 里，有新评论时 GitHub 会通知你；删评论、封人也在那里操作。
- 评论串按笔记标题对应。**改了标题，旧评论就不会再显示**（还在 Discussions 里），所以发布后尽量别改标题。

## 改主页上的其他内容

`index.html` 里每一块都有一行醒目的注释，搜索下面的关键字就能找到：

| 想改的内容 | 在 `index.html` 里搜索 |
| --- | --- |
| 顶部导航 | `<nav>` |
| currently 卡片（地点、联系方式等） | `class="card currently"` |
| about 的几段介绍 | `about ───` |
| research interests | `interests ───` |
| story 时间线（每一步一个 `<li class="step">`） | `story ───` |
| 论文列表 | `publications ───` |
| honors / service | `honors & service ───` |

改文字时只动标签中间的内容就好，例如 `<p>这里的文字</p>`。几个常用写法：

```html
<a class="hl" href="https://...">带底色的链接</a>
<a href="https://...">普通链接</a>
<strong>加粗</strong>   <em>斜体</em>
```

**加一篇新论文**：在 `publications` 里复制一个 `<li>…</li>` 整块，改标题、作者、会议和链接：

```html
<li>
  <div class="pub-title">Paper Title</div>
  <div class="pub-authors"><u>Yuhang Li</u>, Coauthor, Advisor</div>
  <div class="pub-venue"><span class="tag">NeurIPS 2027</span>
    <a href="https://...">paper</a> ·
    <a href="https://...">code</a></div>
</li>
```

**在时间线里加一步**：复制一个 `<li class="step">…</li>`，把 `<span class="num">` 里的编号改掉；
没有交互图的话，删掉里面的 `<figure class="demo">…</figure>` 即可。

**更新简历**：简历 PDF 在另一个仓库 `yhli-ml/yhli-ml` 的 `resume/Yuhang_Li_Research_Resume.pdf`。
用同名文件覆盖并 push，网站和 GitHub 主页上的 cv 链接会自动指向新版本。

## 出问题了怎么办

- 改坏了：在 GitHub 上打开文件 → **History**，可以看到每次改动并恢复；或者本地 `git revert <commit>`。
- 网站没更新：看仓库的 **Actions** 页面构建是否成功；再强制刷新浏览器（Mac 上是 `Cmd+Shift+R`）。
