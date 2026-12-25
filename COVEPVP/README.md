# COVEPVP 官网（FPSPVP）

游戏官网 + 资讯 + 安装包下载。

- `index.html` 官网首页（资讯、搜索、下载列表）
- `admin.html` 资讯管理：**先校验手机内部存储里的 `ZCR` 文件夹**，再校验口令，才能发布
- `news.json` 资讯数据（管理页发布后自动更新）

## 安装包怎么上架
在本仓库 **Releases → Draft a new release** 里上传 `.apk`（附件），官网下载区会自动读取最新 Release 的附件，**不需要改代码**。

## 管理口令
`admin.html` 顶部 `const CODE = 'ZCR-2026';`，可自行修改。
