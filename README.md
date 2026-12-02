# FinalFlow 4.0 云端版

## 已保留的 3.1.1 功能
- 自定义科目、科目颜色、独立考试日期
- 最近考试倒计时与月历
- 复习任务、完成状态、按科目筛选
- 25 分钟番茄钟（暂停/继续/重置）
- 每日专注统计与最近 7 天图表
- JSON 数据导入/导出
- Supabase 邮箱注册、登录、退出及云端数据同步

## 运行前配置
编辑 `src/config.js`：
- SUPABASE_URL：Supabase Project URL
- SUPABASE_PUBLISHABLE_KEY：`sb_publishable_` 开头的 Publishable Key
不要使用或公开 `sb_secret_` Secret Key。

## 本地运行
安装 Node.js 后，在项目目录执行：
```bash
npm install
npm run dev
```

## Vercel
将项目上传到 GitHub 后，在 Vercel 导入仓库，Framework Preset 选择 Vite，Build Command `npm run build`，Output Directory `dist`。

部署后在 Supabase Authentication > URL Configuration 中：
- Site URL 填 Vercel 的正式网址
- Redirect URLs 添加正式网址及本地测试地址（如需要）

## 数据迁移
登录 FinalFlow 4.0 后，点击“从备份恢复”，选择之前导出的 `FinalFlow_数据备份_2026-12-02.json`。导入操作会按原 ID 导入科目、任务和专注记录，不会删除云端其他记录。
