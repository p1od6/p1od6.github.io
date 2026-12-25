# p1od 的博客

## 首次部署

仓库为 p1od6/p1od6.github.io，发布分支为 main。把本目录内文件放在分支根目录，保留 .nojekyll。打开仓库 Settings → Pages，选择 Deploy from a branch、main、/ (root)，保存。等待部署完成，访问 https://p1od6.github.io/ 。

本地可直接打开 index.html 和 admin.html 预览。首次部署前远端没有 posts.js，无法连接发布。建议直接在部署后的网址写正式文章。本地文件和线上页面的草稿不互通。

## 写作和发布

1. 从首页底部「写文章」进入 https://p1od6.github.io/admin.html 。后台页面公开，提交权限由 GitHub 验证。
2. 点击「连接 GitHub」。在 https://github.com/settings/personal-access-tokens/new 创建有期限的 Fine-grained token。Resource owner 选 p1od6，Only select repositories 只勾选 p1od6.github.io，Repository permissions 中将 Contents 设为 Read and write。保留默认 Metadata 只读。不要把令牌发到聊天、写入文章或提交进仓库。
3. 在自己的后台输入令牌并连接。令牌仅保存在页面内存，刷新或断开后需重新输入。连接成功表示可读取文章，发布还需写权限。分支保护可能限制直接提交。
4. 新建文章或选择已有文章编辑。支持 Markdown、加粗、小标题和代码块。分类留空使用「随笔」，摘要留空自动从正文提取。日期仅用于显示与排序，不提供定时发布。
5. 点击「＋ 图片」，也可以拖放或粘贴图片。支持单张不超过 8 MB 的 PNG、JPEG、WebP 和 GIF。原图会公开上传，请先去除不希望公开的元数据。保留正文中的图片路径。
6. 直接在正文框内查看排版，点击「发布文章」或「更新文章」。后台把文章和新引用的图片作为一次提交写入 main。提交完成后，等待 Pages 部署再查看线上文章。移除已有图片链接不会删除仓库历史文件。

## 草稿和故障恢复

- 草稿与图片自动保存在当前浏览器的 IndexedDB。清除网站数据、关闭隐私窗口可能丢失草稿。不要在多个标签页同时修改同一草稿。重要内容请另行备份。
- 断网或提交出错时先检查仓库最新提交。若另一台设备已改过同一篇文章，请先复制草稿到本地文档，再丢弃本地草稿，重新连接并打开远端文章，合并后更新。
- 「丢弃本地草稿」不会删除已发布文章。
- posts.js 由管理页生成，必须保留 const posts = 后的严格 JSON 数组及结尾分号。请优先用后台维护。
- index.html、app.js 和 style.css 控制前台。scene.js 绘制山景。admin.html、admin.js 和 admin.css 实现管理页。Markdown 使用 Marked 解析，DOMPurify 过滤 HTML，许可随源码提供。

## 删除已发布文章

连接 GitHub 后，从「仓库文章」选择要删除的文章。点击正文下方的红色「删除已发布文章」，核对标题和日期后确认。后台只从 posts.js 移除该文章，图片、Git 历史与本地草稿都会保留。等待 Pages 完成部署后，首页、搜索、归档和文章链接同步更新。如果版本冲突，先备份草稿再重新连接核对。

## 编辑工具栏

选中正文后可添加粗体、斜体、删除线、行内代码或链接。支持 Ctrl 或 Command 配合 B、I、K。选中多行可批量设置标题、引用和列表。粘贴网址后选中它，点击链接按钮即可填写链接文字。表格与分隔线会插到选区后。编辑器默认即时排版，可通过「查看源码」切换到 Markdown。

正文使用 Tiptap 3.35.3 即时编辑，输入 ## 加空格生成二级标题，输入 - 加空格生成列表。即时排版编辑后会重新生成 Markdown，特殊 HTML 或自定义语法建议直接在源码模式中修改并发布。库与许可文件为 tiptap.js、tiptap-LICENSE.txt。
