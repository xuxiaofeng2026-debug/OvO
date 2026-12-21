<?php
/**
 * OVO 聊天室 · 备用服务器「引导文件」index.php
 * -------------------------------------------------------------
 * 作用：很多 PHP 主机只把 index.php / index.html / default.php 当默认文档，
 *      你把 0.php 传上去后直接访问 https://你的域名/ 会提示「没有引导文件 / 目录下无默认文档」。
 *      把这个 index.php 和 0.php 放在同一个目录，问题就没了：
 *        · https://你的域名/                → 备用服务器状态页
 *        · https://你的域名/api/health      → 接口（主机支持伪静态时）
 *        · https://你的域名/index.php/api/health → 接口（不支持伪静态也能用）
 *      真正的逻辑全在 0.php 里，这里只是把它引进来，不复制、不重复维护。
 *
 * 部署：index.php 与 0.php 放同一目录，两个文件都不要改名。
 */

declare(strict_types=1);

$ovo_entry = __DIR__ . '/0.php';

if (!is_file($ovo_entry)) {
    http_response_code(500);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
       . '<meta name="viewport" content="width=device-width,initial-scale=1">'
       . '<title>缺少 0.php</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;'
       . 'background:#0f1012;color:#e9edf5;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}'
       . '.c{width:min(92vw,460px);padding:24px;border-radius:16px;background:#171a20;border:1px solid #262b34;line-height:1.75}'
       . 'h1{margin:0 0 8px;font-size:18px}code{background:#22262e;padding:2px 6px;border-radius:6px}</style></head><body>'
       . '<div class="c"><h1>还差一个 0.php</h1>'
       . '<p>引导文件已经生效，但同目录下没找到 <code>0.php</code>。</p>'
       . '<p>把 <code>0.php</code> 和 <code>index.php</code> 放在<span style="color:#ffcf7a">同一个目录</span>再刷新即可。</p>'
       . '</div></body></html>';
    exit;
}

require $ovo_entry;
