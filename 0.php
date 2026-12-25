<?php
/**
 * OVO 聊天室 · 备用服务器（单文件独立版）index.php
 * -------------------------------------------------------------
 * 这不是“转发代理”，而是一套**自己跑得起来的聊天服务器**：
 *   · 自带注册 / 登录 / 会话令牌 / 个人资料
 *   · 群聊列表、建群、加群、退群、群公告、群成员、禁言
 *   · 发消息、拉历史、轮询新消息、撤回、编辑、已读
 *   · 好友申请 / 通过 / 删除 / 拉黑
 *   · 维护开关（UID 1008 / 8486）、官方网页公告
 * 数据存本机 SQLite（同目录 ovo-data/chat.sqlite），不依赖官方服务器、不依赖任何外部接口。
 *
 * 部署：把本文件放到支持 PHP 7.4+ 的站点根目录，直接访问 https://你的域名/index.php
 *       网页端在“登录页 → 使用备用服务器”或设置里填入该地址即可。
 * 说明：未配置 SMTP 时，注册验证码固定为 000000（见 $MAIL_FROM 为空时的逻辑）。
 *
 * 已覆盖（前端直接可用）：health / gate / maintenance / register / login / logout /
 *   profile / users / settings / login_logs / my_ban_status / change_password / reset_password /
 *   unread / notifications / announcement / webnotice / group_list / group_info / group_create /
 *   group_join / group_quit / group_rename / group_notice / group_mute / group_mute_member /
 *   group_set_admin / group_transfer / group_remove / group_delete / group_poll / group_todo /
 *   send / history / stream / recall / msg_edit / read / typing / friends / friend_reqs /
 *   friend_req / friend_accept / friend_reject / friend_delete / blocks / block / unblock
 *
 * 现已覆盖（与官方接口同名同参）：
 *   forum_posts / forum_post / forum_del / forum_reply / forum_replies / forum_del_reply /
 *   forum_like / forum_favorite / forum_coin / forum_pin_reply（论坛全套：发帖、删帖、回复、点赞、收藏、投币、置顶）
 *   checkin / checkin_my / checkin_rank / coin_my（签到 + 金币：连签奖励递增，封顶 20）
 *   upload（原字节上传到 ovo-data/uploads，返回可直接访问的绝对地址）/ linkmeta
 *   ack（通知已读）/ email_bind / announcement_set
 *   group_add / group_unkick（群邀请、解除踢出）
 *   admin_list / admin_banned / admin_ban / admin_takedown（管理面板）
 *   danmaku_send / danmaku_list / newyear / newyear_msg / newyear_messages
 *   unban_challenge / unban（自带解封流程，解封码同 $DEV_CODE）
 *   vfeed / videos_of / vfav_list / e2e_keys / contributors / sticker_* / font_list
 * 仍未覆盖：真实视频转码与封面生成、官方端到端加密的消息体（只存公钥）。
 */

declare(strict_types=1);

/* ============ 基本配置 ============ */
$DATA_DIR   = __DIR__ . '/ovo-data';
$DB_FILE    = $DATA_DIR . '/chat.sqlite';
$ADMIN_UIDS = [1008, 8486];      // 维护开关、官方公告管理员（按数字 UID）
$ADMIN_NAMES = ['xuwencheng'];    // 同时允许按昵称认定为管理员（备用服务器上的同名账号）
$MAIL_FROM  = '';                 // 填邮箱地址后启用 mail() 发验证码；留空则验证码固定 000000
$DEV_CODE   = '000000';           // 未配置邮件时使用的万能验证码
$SITE_NAME  = 'OVO 聊天室（备用服务器）';

/* 跨域：必须在任何业务逻辑之前打出去，否则后端一出错浏览器就报“被拦截”
 * 注意：Allow-Headers 必须一次列全（含 X-File-Name），多次 header() 会互相覆盖，旧版就是这样丢了 X-File-Name */
$CORS_ALLOW_HEADERS = 'Content-Type, X-Token, Authorization, X-OVO-Client, X-File-Name, X-Requested-With, Accept';
function cors_send(): void {
    global $CORS_ALLOW_HEADERS;
    $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
    if ($origin !== '') {
        // 回显来源并允许携带 cookie：有些免费主机先给浏览器塞一个“安全检查”cookie，
        // 只有带 cookie 的后续请求才不会被反复打回校验页（用 * 通配时浏览器禁止带 cookie）
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
        header('Vary: Origin');
    } else {
        header('Access-Control-Allow-Origin: *');
    }
    header('Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS');
    header('Access-Control-Allow-Headers: ' . $CORS_ALLOW_HEADERS);
    header('Access-Control-Max-Age: 86400');
}
cors_send();
header('X-Content-Type-Options: nosniff');
if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { out(['ok' => true, 'preflight' => true]); }

/* ============ 基础设施 ============ */
@mkdir($DATA_DIR, 0775, true);

function out($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    cors_send();
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function ok(array $extra = []): void { out(array_merge(['ok' => true], $extra)); }
function fail(string $msg, int $status = 200, array $extra = []): void {
    out(array_merge(['ok' => false, 'error' => $msg, 'msg' => $msg], $extra), $status);
}
function body(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return $_POST ?: [];
    $j = json_decode($raw, true);
    return is_array($j) ? $j : [];
}
function tlen(string $s): int {
    if (function_exists('mb_strlen')) return mb_strlen($s, 'UTF-8');
    $n = preg_match_all('/./u', $s);
    return $n === false ? strlen($s) : $n;
}

function qs(string $k, $def = '') { return isset($_GET[$k]) ? (is_array($_GET[$k]) ? $def : (string)$_GET[$k]) : $def; }
function now(): int { return time(); }
function ip(): string { return $_SERVER['REMOTE_ADDR'] ?? ''; }
function ua(): string { return substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 180); }

/* ============ 数据库 ============ */
function db(): PDO {
    global $DB_FILE, $DATA_DIR;
    static $pdo = null;
    if ($pdo) return $pdo;
    if (!is_dir($DATA_DIR) && !@mkdir($DATA_DIR, 0775, true)) {
        fail('数据目录不可写，请检查 ovo-data 目录权限', 500, ['code' => 500]);
    }
    try {
        $pdo = new PDO('sqlite:' . $DB_FILE);
    } catch (Throwable $e) {
        fail('数据库初始化失败：' . $e->getMessage(), 500, ['code' => 500]);
    }
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    // 免费主机的存储常是网络盘/只读元数据，WAL 模式会失败（报 disk I/O error、database is locked），
    // 这时退回传统 DELETE 日志模式，功能不受影响，只是并发弱一点。
    $journal = 'WAL';
    try {
        $pdo->exec('PRAGMA journal_mode=WAL');
    } catch (Throwable $e) {
        try { $pdo->exec('PRAGMA journal_mode=DELETE'); $journal = 'DELETE'; } catch (Throwable $e2) { $journal = 'unknown'; }
    }
    try { $pdo->exec('PRAGMA busy_timeout=5000'); } catch (Throwable $e) {}
    try { $pdo->exec('PRAGMA synchronous=NORMAL'); } catch (Throwable $e) {}
    $pdo->exec("CREATE TABLE IF NOT EXISTS users(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE,
        pass TEXT NOT NULL,
        avatar TEXT DEFAULT '',
        signature TEXT DEFAULT '',
        banned INTEGER DEFAULT 0,
        is_reviewer INTEGER DEFAULT 0,
        coins INTEGER DEFAULT 0,
        uuid TEXT,
        created_at INTEGER,
        last_seen INTEGER DEFAULT 0
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sessions(
        token TEXT PRIMARY KEY, uid INTEGER NOT NULL, created_at INTEGER, ua TEXT DEFAULT ''
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS groups(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL, owner INTEGER NOT NULL, notice TEXT DEFAULT '',
        avatar TEXT DEFAULT '', all_muted INTEGER DEFAULT 0, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS members(
        gid INTEGER, uid INTEGER, role TEXT DEFAULT 'member',
        muted_until INTEGER DEFAULT 0, joined_at INTEGER,
        PRIMARY KEY(gid, uid)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS messages(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        gid INTEGER DEFAULT 0, from_uid INTEGER, to_uid INTEGER DEFAULT 0,
        type TEXT DEFAULT 'text', content TEXT DEFAULT '',
        recalled INTEGER DEFAULT 0, edited INTEGER DEFAULT 0, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS friends(
        uid INTEGER, fid INTEGER, created_at INTEGER, PRIMARY KEY(uid, fid)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS friend_reqs(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        from_uid INTEGER, to_uid INTEGER, msg TEXT DEFAULT '',
        status TEXT DEFAULT 'pending', created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS blocks(
        uid INTEGER, bid INTEGER, created_at INTEGER, PRIMARY KEY(uid, bid)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS notices(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT, content TEXT, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS notifications(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid INTEGER, type TEXT, text TEXT, read_at INTEGER DEFAULT 0, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS email_codes(
        email TEXT PRIMARY KEY, code TEXT, scene TEXT, expire_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS login_logs(
        id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, ip TEXT, ua TEXT, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS posts(
        id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, text TEXT NOT NULL,
        images TEXT DEFAULT '[]', video TEXT, tags TEXT DEFAULT '[]',
        pinned INTEGER DEFAULT 0, deleted INTEGER DEFAULT 0, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS post_likes(pid INTEGER, uid INTEGER, created_at INTEGER, PRIMARY KEY(pid,uid))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS post_favs(pid INTEGER, uid INTEGER, created_at INTEGER, PRIMARY KEY(pid,uid))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS post_coins(id INTEGER PRIMARY KEY AUTOINCREMENT, pid INTEGER, uid INTEGER, amount INTEGER, created_at INTEGER)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS post_replies(
        id INTEGER PRIMARY KEY AUTOINCREMENT, pid INTEGER, uid INTEGER, text TEXT,
        pinned INTEGER DEFAULT 0, deleted INTEGER DEFAULT 0, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS checkins(uid INTEGER, day TEXT, coins INTEGER DEFAULT 0, created_at INTEGER, PRIMARY KEY(uid,day))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS kicks(gid INTEGER, uid INTEGER, created_at INTEGER, PRIMARY KEY(gid,uid))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS videos(
        id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, title TEXT DEFAULT '', url TEXT DEFAULT '',
        cover TEXT DEFAULT '', deleted INTEGER DEFAULT 0, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS vfavs(uid INTEGER, vid INTEGER, created_at INTEGER, PRIMARY KEY(uid,vid))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS danmaku(
        id INTEGER PRIMARY KEY AUTOINCREMENT, mid INTEGER, uid INTEGER, text TEXT, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS newyear(
        id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, name TEXT, text TEXT, cid TEXT, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS e2e_keys(uid INTEGER PRIMARY KEY, pubkey TEXT, created_at INTEGER)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS announcements(
        id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT, force INTEGER DEFAULT 0, uid INTEGER, created_at INTEGER
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS takedowns(
        id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, ref_id INTEGER, reason TEXT, uid INTEGER, created_at INTEGER
    )");
    // 老库迁移：补 uuid 列
    try {
        $cols = array_column($pdo->query("PRAGMA table_info(users)")->fetchAll(), 'name');
        if (!in_array('uuid', $cols, true)) $pdo->exec('ALTER TABLE users ADD COLUMN uuid TEXT');
    } catch (Throwable $e) {}
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_msg_gid ON messages(gid, id)");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_msg_to ON messages(to_uid, id)");
    return $pdo;
}
function one(string $sql, array $p = []) {
    $st = db()->prepare($sql); $st->execute($p); $r = $st->fetch();
    return $r === false ? null : $r;
}
function all(string $sql, array $p = []): array {
    $st = db()->prepare($sql); $st->execute($p); return $st->fetchAll();
}
function run(string $sql, array $p = []): PDOStatement {
    $st = db()->prepare($sql); $st->execute($p); return $st;
}

/* ============ 会话 ============ */
function token_in(): string {
    $t = $_SERVER['HTTP_X_TOKEN'] ?? '';
    if (!$t && !empty($_SERVER['HTTP_AUTHORIZATION'])) $t = preg_replace('/^Bearer\s+/i', '', $_SERVER['HTTP_AUTHORIZATION']);
    if (!$t) $t = qs('_t');
    return trim((string)$t);
}
function auth(): ?array {
    static $u = null, $done = false;
    if ($done) return $u;
    $done = true;
    $t = token_in(); if (!$t) return $u = null;
    $s = one('SELECT uid FROM sessions WHERE token=?', [$t]);
    if (!$s) return $u = null;
    $u = one('SELECT * FROM users WHERE id=?', [(int)$s['uid']]);
    if ($u) run('UPDATE users SET last_seen=? WHERE id=?', [now(), (int)$u['id']]);
    if ($u && (int)$u['banned'] === 1) $u = null;
    return $u;
}
function need_auth(): array {
    $u = auth();
    if (!$u) fail('登录状态已失效，请重新登录', 401, ['code' => 401]);
    return $u;
}
function gen_uuid(): string {
    // 第一个注册的账号固定为 1（等同官方账号地位），其余随机且唯一
    $cnt = (int)(one('SELECT COUNT(*) c FROM users')['c'] ?? 0);
    if ($cnt === 0) return '1';
    for ($i = 0; $i < 20; $i++) {
        $u = strtoupper(bin2hex(random_bytes(4))) . '-' . random_int(1000, 9999);
        if (!one('SELECT id FROM users WHERE uuid=?', [$u])) return $u;
    }
    return (string)random_int(100000000, 999999999);
}
function user_public(array $u, bool $withOnline = true): array {
    return [
        'id' => (int)$u['id'], 'uid' => (int)$u['id'],
        'uuid' => (string)($u['uuid'] ?? ''),
        'name' => $u['name'], 'nickname' => $u['name'],
        'avatar' => $u['avatar'] ?: '', 'signature' => $u['signature'] ?: '',
        'coins' => (int)($u['coins'] ?? 0),
        'is_admin' => (int)($u['is_reviewer'] ?? 0) === 1,
        'is_reviewer' => (int)($u['is_reviewer'] ?? 0) === 1,
        'banned' => (int)($u['banned'] ?? 0) === 1,
        'online' => $withOnline ? (now() - (int)($u['last_seen'] ?? 0) < 120 ? 1 : 0) : 0,
    ];
}
function msg_public(array $m): array {
    $u = one('SELECT id,name,avatar FROM users WHERE id=?', [(int)$m['from_uid']]) ?: ['id' => $m['from_uid'], 'name' => '用户' . $m['from_uid'], 'avatar' => ''];
    return [
        'id' => (int)$m['id'], 'msg_id' => (int)$m['id'],
        'from' => (int)$m['from_uid'], 'from_uid' => (int)$m['from_uid'],
        'from_name' => $u['name'], 'name' => $u['name'], 'from_avatar' => $u['avatar'] ?: '',
        'to' => (int)$m['to_uid'], 'target_id' => (int)$m['to_uid'],
        'target_type' => ((int)$m['gid'] > 0 ? 'group' : 'user'),
        'gid' => (int)$m['gid'] ?: null,
        'type' => $m['type'], 'msg_type' => $m['type'],
        'content' => $m['content'],
        'ts' => (int)$m['created_at'], 'time' => (int)$m['created_at'] * 1000,
        'recalled' => (int)$m['recalled'] === 1, 'recall' => (int)$m['recalled'] === 1,
        'edited' => (int)$m['edited'] === 1,
    ];
}
function video_public(array $v, ?array $me): array {
    $uid = (int)$v['uid'];
    $u = one('SELECT id,name,avatar FROM users WHERE id=?', [$uid]) ?: ['id' => $uid, 'name' => '用户' . $uid, 'avatar' => ''];
    return [
        'id' => (int)$v['id'], 'uid' => $uid, 'user_id' => $uid,
        'title' => (string)$v['title'], 'url' => (string)$v['url'], 'cover' => (string)$v['cover'],
        'user' => ['id' => $uid, 'name' => $u['name'], 'avatar' => (string)$u['avatar']],
        'name' => $u['name'], 'avatar' => (string)$u['avatar'],
        'ts' => (int)$v['created_at'],
    ];
}
function mb_substr_compat(string $s, int $start, int $len): string {
    if (function_exists('mb_substr')) return mb_substr($s, $start, $len);
    return substr($s, $start, $len * 3);
}
function post_public(array $p, ?array $me): array {
    $uid = (int)$p['uid'];
    $u = one('SELECT id,name,avatar FROM users WHERE id=?', [$uid]) ?: ['id' => $uid, 'name' => '用户' . $uid, 'avatar' => ''];
    $imgs = [];
    if (!empty($p['images'])) { $j = json_decode((string)$p['images'], true); $imgs = is_array($j) ? $j : []; }
    $pid = (int)$p['id'];
    $likes = (int)(one('SELECT COUNT(*) c FROM post_likes WHERE pid=?', [$pid])['c'] ?? 0);
    $favs  = (int)(one('SELECT COUNT(*) c FROM post_favs WHERE pid=?', [$pid])['c'] ?? 0);
    $coins = (int)(one('SELECT COALESCE(SUM(amount),0) s FROM post_coins WHERE pid=?', [$pid])['s'] ?? 0);
    $rc    = (int)(one('SELECT COUNT(*) c FROM post_replies WHERE pid=? AND deleted=0', [$pid])['c'] ?? 0);
    $liked = false; $faved = false;
    if ($me) {
        $liked = (bool)one('SELECT 1 x FROM post_likes WHERE pid=? AND uid=?', [$pid, (int)$me['id']]);
        $faved = (bool)one('SELECT 1 x FROM post_favs WHERE pid=? AND uid=?', [$pid, (int)$me['id']]);
    }
    $text = (string)$p['text'];
    $out = [
        'id' => $pid, 'post_id' => $pid, 'uid' => $uid, 'user_id' => $uid,
        'title' => mb_substr_compat((string)strtok($text, "\n"), 0, 30),
        'text' => $text, 'content' => $text,
        'images' => $imgs, 'imgs' => $imgs,
        'video' => $p['video'] ?: null,
        'likes' => $likes, 'likeCount' => $likes, 'liked' => $liked,
        'favs' => $favs, 'favCount' => $favs, 'faved' => $faved,
        'coins' => $coins, 'coinCount' => $coins,
        'reply_count' => $rc, 'replyCount' => $rc,
        'pinned' => (int)$p['pinned'] === 1,
        'ts' => (int)$p['created_at'],
        'user' => ['id' => (int)$u['id'], 'uid' => (int)$u['id'], 'name' => $u['name'], 'avatar' => (string)$u['avatar']],
        'name' => $u['name'], 'avatar' => (string)$u['avatar'],
    ];
    return $out;
}
function checkin_stat(int $uid): array {
    $rows = all('SELECT day FROM checkins WHERE uid=? ORDER BY day DESC', [$uid]);
    $days = array_column($rows, 'day');
    $today = date('Y-m-d');
    $total = count($days);
    $streak = 0;
    $cursor = strtotime($today);
    $set = array_flip($days);
    if (!isset($set[$today])) $cursor -= 86400;   // 今天还没签，就从昨天往前数连签
    while (isset($set[date('Y-m-d', $cursor)])) { $streak++; $cursor -= 86400; }
    $best = 0; $run = 0; $prev = null;
    foreach (array_reverse($days) as $d) {
        if ($prev !== null && strtotime($d) - strtotime($prev) === 86400) $run++; else $run = 1;
        $best = max($best, $run); $prev = $d;
    }
    return ['today' => isset($set[$today]), 'streak' => $streak, 'best' => max($best, $streak), 'total' => $total];
}

function notify(int $uid, string $type, string $text): void {
    run('INSERT INTO notifications(uid,type,text,created_at) VALUES(?,?,?,?)', [$uid, $type, $text, now()]);
}
function is_admin(?array $u): bool {
    global $ADMIN_UIDS, $ADMIN_NAMES;
    if (!$u) return false;
    if (in_array((int)$u['id'], $ADMIN_UIDS, true)) return true;
    return in_array((string)$u['name'], $ADMIN_NAMES, true);
}
function member_row(int $gid, int $uid): ?array { return one('SELECT * FROM members WHERE gid=? AND uid=?', [$gid, $uid]); }

/* ============ 维护 / 公告状态（存文件，便于直接改） ============ */
function maint_file(): string { global $DATA_DIR; return $DATA_DIR . '/maintenance.json'; }
function maint_get(): array {
    $f = maint_file();
    if (!is_file($f)) return ['on' => false, 'reason' => '', 'time' => ''];
    $j = json_decode((string)@file_get_contents($f), true);
    if (!is_array($j)) return ['on' => false, 'reason' => '', 'time' => ''];
    $j += ['on' => false, 'reason' => '', 'time' => ''];
    /* 自动结束：带 until 时，到点即视为维护结束（不需要管理员再去点一次） */
    $until = (string)($j['until'] ?? '');
    if (!empty($j['on']) && $until !== '') {
        $ts = strtotime($until);
        if ($ts !== false && $ts <= time()) { $j['on'] = false; $j['expired'] = true; }
    }
    return $j;
}
function maint_hist_file(): string { global $DATA_DIR; return $DATA_DIR . '/maintenance_history.json'; }
function maint_hist_all(): array {
    $f = maint_hist_file();
    if (!is_file($f)) return [];
    $j = json_decode((string)@file_get_contents($f), true);
    return is_array($j) ? $j : [];
}
function maint_hist_add(array $rec): void {
    $list = maint_hist_all();
    array_unshift($list, $rec);
    if (count($list) > 60) $list = array_slice($list, 0, 60);
    @file_put_contents(maint_hist_file(), json_encode($list, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
}
function maint_set(bool $on, string $reason, int $by, string $until = ''): array {
    $j = ['on' => $on, 'reason' => $reason, 'time' => date('c'), 'by' => $by];
    if ($until !== '') {
        $ts = strtotime($until);
        if ($ts !== false) $j['until'] = date('c', $ts);
    }
    @file_put_contents(maint_file(), json_encode($j, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    /* 每次开/关都留一条历史，供「专属功能三」回看当时的维护界面 */
    maint_hist_add($j);
    return $j;
}

/* ============ 路由 ============ */
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
/* 主机可能把本文件挂在子目录、也可能带 PATH_INFO（/index.php/api/xxx）；
 * 有些免费主机禁用 PATH_INFO，前端会改用 ?p=xxx —— 两种都必须能进同一个路由表。 */
$apiPos = preg_match('#/api(/|$)#i', $uri, $mm, PREG_OFFSET_CAPTURE) ? $mm[0][1] : false;
if ($apiPos !== false) {
    $path = '/' . trim(substr($uri, $apiPos + 4), '/');
    if ($path === '/') $path = '/';
} elseif (preg_match('#/ovo-data/uploads/[^/]+$#', $uri)) {
    $path = '/ovo-data/uploads/' . basename($uri);   // 上传文件：只留相对路径，交给静态直出
} else {
    // 直接访问 / 或 /index.php（含主机把默认文档改写成本文件名的情况）都当成根
    $base = basename($uri);
    if ($uri === '/' || $uri === '' || $base === '' || $base === '.' || preg_match('/\.php$/i', $base)) $path = '/';
    else $path = '/' . trim($base, '/');             // /index.php/health 这种也能路由
}
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$in = array_merge($_GET, body()); unset($in['__method']);
if ($method === 'OPTIONS') out(['ok' => true, 'preflight' => true]);

/* ---------- 兼容老入口 / PATH_INFO 被禁用时的 ?p= 入口 ---------- */
$pParam = '';
foreach (['p', 'api', '_p'] as $pk) {
    if (isset($_GET[$pk]) && is_string($_GET[$pk]) && $_GET[$pk] !== '') { $pParam = trim($_GET[$pk], '/ '); break; }
}
if ($pParam !== '') {
    if ($pParam === 'webnotice') {
        $n = one('SELECT * FROM notices ORDER BY id DESC LIMIT 1');
        ok(['notice' => $n ? ['title' => $n['title'], 'content' => $n['content'], 'time' => date('c', (int)$n['created_at'])] : null]);
    }
    // 只在没走 PATH_INFO 时才用查询串里的接口名（避免两个入口互相覆盖）
    if ($path === '/') $path = '/' . $pParam;
}
if ($path === '/') {
    $stat = [
        'server' => 'backup-standalone', 'site' => $SITE_NAME, 'version' => '3.0.55',
        'users' => (int)(one('SELECT COUNT(*) c FROM users')['c'] ?? 0),
        'groups' => (int)(one('SELECT COUNT(*) c FROM groups')['c'] ?? 0),
        'messages' => (int)(one('SELECT COUNT(*) c FROM messages')['c'] ?? 0),
        'maint' => maint_get(),
        'time' => date('c'),
    ];
    $wantHtml = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'text/html') !== false;
    if (!$wantHtml) ok($stat);
    header('Content-Type: text/html; charset=utf-8');
    $on = !empty($stat['maint']['on']);
    echo '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
       . '<meta name="viewport" content="width=device-width,initial-scale=1">'
       . '<title>' . htmlspecialchars($SITE_NAME) . '</title><style>'
       . 'body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f1012;color:#e9edf5;'
       . 'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}'
       . '.card{width:min(92vw,420px);padding:26px;border-radius:16px;background:#171a20;border:1px solid #262b34}'
       . 'h1{margin:0 0 6px;font-size:19px}.mut{color:#8b94a4;font-size:13px;line-height:1.7}'
       . '.row{display:flex;justify-content:space-between;padding:9px 0;border-top:1px solid #232830;font-size:13px}'
       . '.dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:'
       . ($on ? '#f0aa3c' : '#4ade80') . '}</style></head><body><div class="card">'
       . '<h1>OVO 聊天室 · 备用服务器</h1>'
       . '<div class="mut"><span class="dot"></span>' . ($on ? '维护中：' . htmlspecialchars($stat['maint']['reason'] ?: '未填写原因') : '运行中') . '</div>'
       . '<div class="row"><span>注册用户</span><span>' . $stat['users'] . '</span></div>'
       . '<div class="row"><span>群聊</span><span>' . $stat['groups'] . '</span></div>'
       . '<div class="row"><span>消息</span><span>' . $stat['messages'] . '</span></div>'
       . '<div class="row"><span>接口地址</span><span>本文件 + /api/* 或 ?p=*</span></div>'
       . '<div class="row"><span>版本</span><span>' . $stat['version'] . '</span></div>'
       . '<p class="mut" style="margin:16px 0 0">在 OVO 网页版登录页点「使用备用服务器」并填入本页地址即可。'
       . '<br>自检：<a style="color:#7ab8ff" href="?p=health">?p=health</a> · '
       . '<a style="color:#7ab8ff" href="' . htmlspecialchars(rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/'), '/') . '/api/health') . '">/api/health</a></p>'
       . '</div></body></html>';
    exit;
}

/* ---------- 上传文件直出（/ovo-data/uploads/…）：主机不帮我们做静态映射时也能访问 ---------- */
if (preg_match('#^/ovo-data/uploads/([A-Za-z0-9._\-\x{4e00}-\x{9fa5}]+)$#u', $path, $m)) {
    global $DATA_DIR;
    $f = $DATA_DIR . '/uploads/' . $m[1];
    if (is_file($f)) {
        $ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
        $types = ['png'=>'image/png','jpg'=>'image/jpeg','jpeg'=>'image/jpeg','gif'=>'image/gif','webp'=>'image/webp',
                  'mp4'=>'video/mp4','webm'=>'video/webm','mp3'=>'audio/mpeg','aac'=>'audio/aac','amr'=>'audio/amr',
                  'ogg'=>'audio/ogg','wav'=>'audio/wav','webp'=>'image/webp','svg'=>'image/svg+xml'];
        header('Content-Type: ' . ($types[$ext] ?? 'application/octet-stream'));
        header('Content-Length: ' . filesize($f));
        header('Cache-Control: public, max-age=31536000, immutable');
        if (($_SERVER['HTTP_ORIGIN'] ?? '') !== '') cors_send();
        else header('Access-Control-Allow-Origin: *');
        readfile($f);
        exit;
    }
    fail('文件不存在', 404);
}

switch ($path) {

/* ================= 系统 ================= */
case '/health':
    try {
        $cu = (int)(one('SELECT COUNT(*) c FROM users')['c'] ?? 0);
        $cg = (int)(one('SELECT COUNT(*) c FROM groups')['c'] ?? 0);
        $cm = (int)(one('SELECT COUNT(*) c FROM messages')['c'] ?? 0);
        ok(['server' => 'backup-standalone', 'version' => '3.0.55', 'users' => $cu, 'groups' => $cg, 'messages' => $cm,
            'degraded' => false, 'cors' => true, 'php' => PHP_VERSION, 'sqlite' => extension_loaded('pdo_sqlite'), 'time' => date('c')]);
    } catch (Throwable $e) {
        ok(['server' => 'backup-standalone', 'version' => '3.0.55', 'users' => 0, 'groups' => 0, 'messages' => 0,
            'degraded' => true, 'cors' => true, 'php' => PHP_VERSION, 'sqlite' => extension_loaded('pdo_sqlite'),
            'db_error' => substr($e->getMessage(), 0, 160), 'time' => date('c')]);
    }

case '/gate': {
    $m = maint_get();
    $u = auth();
    if (!empty($m['on']) && !is_admin($u)) out(['ok' => true, 'locked' => 1, 'text' => $m['reason'] ?: '服务器维护中']);
    ok(['locked' => 0]);
}

case '/maintenance_log': {
    if ($method !== 'GET') fail('method not allowed', 405);
    ok(['list' => maint_hist_all()]);
}

case '/maintenance': {
    if ($method === 'GET') ok(maint_get());
    $u = auth();
    if (!is_admin($u)) fail('只有管理员可以修改维护状态', 403, ['code' => 403]);
    $j = maint_set(!empty($in['on']), trim((string)($in['reason'] ?? '')), (int)$u['id'], trim((string)($in['until'] ?? '')));
    ok($j);
}

/* ================= 账号 ================= */
case '/register': {
    $name = trim((string)($in['name'] ?? ''));
    $pass = (string)($in['password'] ?? '');
    $email = trim((string)($in['email'] ?? ''));
    $code = trim((string)($in['code'] ?? ''));
    if (tlen($name) < 2) fail('昵称至少 2 个字符');
    if (strlen($pass) < 3) fail('密码至少 3 位');
    $hasEmail = $email !== '';
    if ($hasEmail) {
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('邮箱格式不正确');
        global $MAIL_FROM, $DEV_CODE;
        if ($MAIL_FROM !== '') {
            $row = one('SELECT * FROM email_codes WHERE email=?', [$email]);
            if (!$row || (int)$row['expire_at'] < now() || $row['code'] !== $code) fail('验证码不正确或已过期');
        } elseif ($code !== '' && $code !== $DEV_CODE) {
            fail('本站未配置邮件服务，无需验证码；填 ' . $DEV_CODE . ' 或不填都可以');
        }
    }
    if (one('SELECT id FROM users WHERE name=?', [$name])) fail('这个昵称已被注册');
    if ($hasEmail && one('SELECT id FROM users WHERE email=?', [$email])) fail('这个邮箱已被注册');
    $uuid = gen_uuid();
    run('INSERT INTO users(name,email,pass,uuid,created_at,last_seen) VALUES(?,?,?,?,?,?)',
        [$name, $hasEmail ? $email : null, password_hash($pass, PASSWORD_DEFAULT), $uuid, now(), now()]);
    $uid = (int)db()->lastInsertId();
    $token = bin2hex(random_bytes(18));
    run('INSERT INTO sessions(token,uid,created_at,ua) VALUES(?,?,?,?)', [$token, $uid, now(), ua()]);
    $u = one('SELECT * FROM users WHERE id=?', [$uid]);
    ok(['token' => $token, 'user' => user_public($u), 'is_reviewer' => false]);
}

case '/login': {
    $name = trim((string)($in['name'] ?? ''));
    $pass = (string)($in['password'] ?? '');
    $u = one('SELECT * FROM users WHERE name=? OR email=? OR uuid=?', [$name, $name, $name]);
    if (!$u || !password_verify($pass, $u['pass'])) fail('账号或密码不正确');
    if ((int)$u['banned'] === 1) fail('该账号已被封禁');
    $token = bin2hex(random_bytes(18));
    run('INSERT INTO sessions(token,uid,created_at,ua) VALUES(?,?,?,?)', [$token, (int)$u['id'], now(), ua()]);
    run('UPDATE users SET last_seen=? WHERE id=?', [now(), (int)$u['id']]);
    run('INSERT INTO login_logs(uid,ip,ua,created_at) VALUES(?,?,?,?)', [(int)$u['id'], ip(), ua(), now()]);
    ok(['token' => $token, 'user' => user_public($u), 'is_reviewer' => (int)$u['is_reviewer'] === 1]);
}

case '/logout':
    $t = token_in();
    if ($t) run('DELETE FROM sessions WHERE token=?', [$t]);
    ok();

case '/email_code': {
    $email = trim((string)($in['email'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('邮箱格式不正确');
    global $MAIL_FROM, $DEV_CODE, $SITE_NAME;
    $code = $MAIL_FROM !== '' ? (string)random_int(100000, 999999) : $DEV_CODE;
    run('INSERT OR REPLACE INTO email_codes(email,code,scene,expire_at) VALUES(?,?,?,?)',
        [$email, $code, (string)($in['scene'] ?? 'register'), now() + 600]);
    if ($MAIL_FROM !== '') {
        @mail($email, $SITE_NAME . ' 验证码', "你的验证码是 {$code}，10 分钟内有效。", 'From: ' . $MAIL_FROM);
        ok(['note' => '验证码已发送到邮箱']);
    }
    ok(['note' => '本站未配置邮件服务，验证码固定为 ' . $DEV_CODE]);
}

case '/email_my': {
    $u = need_auth();
    ok(['email' => $u['email'] ?: '']);
}

case '/profile': {
    if ($method === 'POST') {
        $u = need_auth();
        $n = trim((string)($in['name'] ?? ''));
        $a = (string)($in['avatar'] ?? '');
        $s = (string)($in['signature'] ?? '');
        if ($n !== '' && $n !== $u['name']) {
            if (one('SELECT id FROM users WHERE name=? AND id<>?', [$n, (int)$u['id']])) fail('这个昵称已被占用');
            run('UPDATE users SET name=? WHERE id=?', [$n, (int)$u['id']]);
        }
        if ($a !== '') run('UPDATE users SET avatar=? WHERE id=?', [$a, (int)$u['id']]);
        if (array_key_exists('signature', $in)) run('UPDATE users SET signature=? WHERE id=?', [$s, (int)$u['id']]);
        $u = one('SELECT * FROM users WHERE id=?', [(int)$u['id']]);
        ok(['user' => user_public($u)]);
    }
    $id = (int)qs('id', '0');
    if ($id > 0) {
        $u = one('SELECT * FROM users WHERE id=?', [$id]);
        if (!$u) fail('用户不存在');
        ok(['user' => user_public($u)]);
    }
    $u = need_auth();
    ok(['user' => user_public($u)]);
}

case '/users': {
    need_auth();
    $rows = all('SELECT * FROM users ORDER BY id ASC LIMIT 500');
    ok(['users' => array_map('user_public', $rows), 'total' => count($rows)]);
}

case '/settings': {
    need_auth();
    if ($method === 'POST') ok(['saved' => true]);
    ok(['settings' => new stdClass()]);
}

case '/login_logs': {
    $u = need_auth();
    $rows = all('SELECT * FROM login_logs WHERE uid=? ORDER BY id DESC LIMIT 20', [(int)$u['id']]);
    ok(['logs' => array_map(fn($r) => ['ip' => $r['ip'], 'device' => $r['ua'], 'time' => date('Y-m-d H:i:s', (int)$r['created_at'])], $rows)]);
}

case '/my_ban_status': {
    $u = need_auth();
    ok(['banned' => (int)$u['banned'] === 1, 'until' => 0]);
}

case '/change_password': {
    $u = need_auth();
    $old = (string)($in['old_password'] ?? '');
    $new = (string)($in['new_password'] ?? '');
    if (!password_verify($old, $u['pass'])) fail('原密码不正确');
    if (strlen($new) < 3) fail('新密码至少 3 位');
    run('UPDATE users SET pass=? WHERE id=?', [password_hash($new, PASSWORD_DEFAULT), (int)$u['id']]);
    ok();
}

case '/reset_password': {
    $email = trim((string)($in['email'] ?? ''));
    $code = trim((string)($in['code'] ?? ''));
    $new = (string)($in['password'] ?? '');
    $row = one('SELECT * FROM email_codes WHERE email=?', [$email]);
    if (!$row || (int)$row['expire_at'] < now() || $row['code'] !== $code) fail('验证码不正确或已过期');
    $u = one('SELECT * FROM users WHERE email=?', [$email]);
    if (!$u) fail('该邮箱未注册');
    if (strlen($new) < 3) fail('新密码至少 3 位');
    run('UPDATE users SET pass=? WHERE id=?', [password_hash($new, PASSWORD_DEFAULT), (int)$u['id']]);
    ok();
}

case '/unread': {
    $u = need_auth();
    ok(['total' => 0, 'list' => []]);
}

case '/notifications': {
    $u = need_auth();
    $rows = all('SELECT * FROM notifications WHERE uid=? ORDER BY id DESC LIMIT 50', [(int)$u['id']]);
    ok(['notifications' => array_map(fn($r) => ['id' => (int)$r['id'], 'type' => $r['type'], 'text' => $r['text'], 'time' => date('c', (int)$r['created_at'])], $rows)]);
}

case '/announcement': {
    $n = one('SELECT * FROM notices ORDER BY id DESC LIMIT 1');
    ok(['announcement' => $n ? ['title' => $n['title'], 'content' => $n['content'], 'time' => date('c', (int)$n['created_at'])] : null]);
}

case '/webnotice': {
    if ($method === 'POST') {
        $u = need_auth();
        if (!is_admin($u)) fail('只有管理员可以发布公告', 403);
        $c = trim((string)($in['content'] ?? ''));
        if ($c === '') fail('公告内容不能为空');
        $t = (string)($in['title'] ?? '官方网页公告');
        run('INSERT INTO notices(title,content,created_at) VALUES(?,?,?)', [$t, $c, now()]);
        ok(['notice' => ['title' => $t, 'content' => $c, 'time' => date('c')]]);
    }
    $n = one('SELECT * FROM notices ORDER BY id DESC LIMIT 1');
    ok(['notice' => $n ? ['title' => $n['title'], 'content' => $n['content'], 'time' => date('c', (int)$n['created_at'])] : null]);
}

/* ================= 群聊 ================= */
case '/group_list': {
    $u = need_auth();
    $rows = all('SELECT g.*, (SELECT COUNT(*) FROM members m WHERE m.gid=g.id) cnt,
                        (SELECT role FROM members m WHERE m.gid=g.id AND m.uid=?) my_role
                 FROM groups g WHERE g.id IN (SELECT gid FROM members WHERE uid=?) ORDER BY g.id DESC',
        [(int)$u['id'], (int)$u['id']]);
    ok(['groups' => array_map(fn($g) => [
        'gid' => (int)$g['id'], 'id' => (int)$g['id'],
        'name' => $g['name'], 'group_name' => $g['name'], 'avatar' => $g['avatar'] ?: '',
        'member_count' => (int)$g['cnt'], 'notice' => $g['notice'] ?: '',
        'my_role' => $g['my_role'] ?: 'member', 'owner' => (int)$g['owner'],
        'all_muted' => (int)$g['all_muted'] === 1,
    ], $rows)]);
}

case '/group_info': {
    $u = need_auth();
    $gid = (int)(qs('gid', $in['gid'] ?? 0));
    $g = one('SELECT * FROM groups WHERE id=?', [$gid]);
    if (!$g) fail('群不存在');
    $me = member_row($gid, (int)$u['id']);
    $ms = all('SELECT m.*, u.name, u.avatar, u.last_seen, u.signature, u.is_reviewer, u.banned, u.coins FROM members m JOIN users u ON u.id=m.uid WHERE m.gid=? ORDER BY m.joined_at ASC', [$gid]);
    $members = array_map(fn($m) => array_merge(user_public($m), ['role' => $m['role'], 'muted' => (int)$m['muted_until'] > now()]), $ms);
    ok([
        'group' => [
            'gid' => $gid, 'id' => $gid, 'name' => $g['name'], 'group_name' => $g['name'],
            'avatar' => $g['avatar'] ?: '', 'notice' => $g['notice'] ?: '',
            'owner' => (int)$g['owner'], 'member_count' => count($ms),
            'all_muted' => (int)$g['all_muted'] === 1,
            'my_role' => $me['role'] ?? 'member',
            'i_am_kicked' => !$me, 'i_am_muted' => $me ? ((int)$me['muted_until'] > now()) : false,
            'members' => $members,
        ],
    ]);
}

case '/group_create': {
    $u = need_auth();
    $name = trim((string)($in['name'] ?? ''));
    if (tlen($name) < 1) fail('请填写群名称');
    run('INSERT INTO groups(name,owner,created_at) VALUES(?,?,?)', [$name, (int)$u['id'], now()]);
    $gid = (int)db()->lastInsertId();
    run('INSERT INTO members(gid,uid,role,joined_at) VALUES(?,?,?,?)', [$gid, (int)$u['id'], 'owner', now()]);
    ok(['gid' => $gid, 'id' => $gid, 'group' => ['gid' => $gid, 'id' => $gid, 'name' => $name, 'owner' => (int)$u['id']]]);
}

case '/group_join': {
    $u = need_auth();
    $gid = (int)($in['gid'] ?? 0);
    if (!one('SELECT id FROM groups WHERE id=?', [$gid])) fail('群不存在');
    if (!member_row($gid, (int)$u['id'])) {
        run('INSERT INTO members(gid,uid,role,joined_at) VALUES(?,?,?,?)', [$gid, (int)$u['id'], 'member', now()]);
        $g = one('SELECT owner FROM groups WHERE id=?', [$gid]);
        if ($g) notify((int)$g['owner'], 'group', $u['name'] . ' 加入了群聊');
    }
    ok(['gid' => $gid]);
}

case '/group_quit': {
    $u = need_auth();
    $gid = (int)($in['gid'] ?? 0);
    $m = member_row($gid, (int)$u['id']);
    if ($m && $m['role'] === 'owner') fail('群主不能直接退群，请先转让或解散');
    run('DELETE FROM members WHERE gid=? AND uid=?', [$gid, (int)$u['id']]);
    ok();
}

case '/group_rename': {
    $u = need_auth(); $gid = (int)($in['gid'] ?? 0);
    $m = member_row($gid, (int)$u['id']);
    if (!$m || !in_array($m['role'], ['owner', 'admin'], true)) fail('没有权限');
    $n = trim((string)($in['name'] ?? '')); if ($n === '') fail('请填写新群名');
    run('UPDATE groups SET name=? WHERE id=?', [$n, $gid]);
    ok(['name' => $n]);
}

case '/group_notice': {
    $u = need_auth(); $gid = (int)($in['gid'] ?? 0);
    $g = one('SELECT * FROM groups WHERE id=?', [$gid]); if (!$g) fail('群不存在');
    if ($method === 'POST') {
        $m = member_row($gid, (int)$u['id']);
        if (!$m || !in_array($m['role'], ['owner', 'admin'], true)) fail('没有权限');
        $t = (string)($in['notice'] ?? $in['content'] ?? '');
        run('UPDATE groups SET notice=? WHERE id=?', [$t, $gid]);
        ok(['notice' => $t]);
    }
    ok(['notice' => $g['notice'] ?: '']);
}

case '/group_notice_ack':
    need_auth(); ok();

case '/group_mute': {
    $u = need_auth(); $gid = (int)($in['gid'] ?? 0);
    $m = member_row($gid, (int)$u['id']);
    if (!$m || !in_array($m['role'], ['owner', 'admin'], true)) fail('没有权限');
    $on = !empty($in['on']) || !empty($in['mute_all']);
    run('UPDATE groups SET all_muted=? WHERE id=?', [$on ? 1 : 0, $gid]);
    ok(['all_muted' => $on]);
}

case '/group_mute_member': {
    $u = need_auth(); $gid = (int)($in['gid'] ?? 0); $uid = (int)($in['uid'] ?? 0);
    $m = member_row($gid, (int)$u['id']);
    if (!$m || !in_array($m['role'], ['owner', 'admin'], true)) fail('没有权限');
    $mins = (int)($in['minutes'] ?? 10);
    run('UPDATE members SET muted_until=? WHERE gid=? AND uid=?', [now() + max(1, $mins) * 60, $gid, $uid]);
    ok(['uid' => $uid, 'minutes' => $mins]);
}

case '/group_set_admin': {
    $u = need_auth(); $gid = (int)($in['gid'] ?? 0); $uid = (int)($in['uid'] ?? 0);
    $g = one('SELECT * FROM groups WHERE id=?', [$gid]);
    if (!$g || (int)$g['owner'] !== (int)$u['id']) fail('只有群主可以设置管理员');
    run('UPDATE members SET role=? WHERE gid=? AND uid=?', [!empty($in['on']) ? 'admin' : 'member', $gid, $uid]);
    ok();
}

case '/group_transfer': {
    $u = need_auth(); $gid = (int)($in['gid'] ?? 0); $uid = (int)($in['uid'] ?? 0);
    $g = one('SELECT * FROM groups WHERE id=?', [$gid]);
    if (!$g || (int)$g['owner'] !== (int)$u['id']) fail('只有群主可以转让');
    if (!member_row($gid, $uid)) fail('对方不在群里');
    run('UPDATE groups SET owner=? WHERE id=?', [$uid, $gid]);
    run('UPDATE members SET role=? WHERE gid=? AND uid=?', ['owner', $gid, $uid]);
    run('UPDATE members SET role=? WHERE gid=? AND uid=?', ['member', $gid, (int)$u['id']]);
    ok();
}

case '/group_remove':
case '/group_delete': {
    $u = need_auth(); $gid = (int)($in['gid'] ?? 0);
    $g = one('SELECT * FROM groups WHERE id=?', [$gid]); if (!$g) fail('群不存在');
    $m = member_row($gid, (int)$u['id']);
    if (!$m || !in_array($m['role'], ['owner', 'admin'], true)) fail('没有权限');
    $target = (int)($in['uid'] ?? 0);
    if ($target) { run('DELETE FROM members WHERE gid=? AND uid=?', [$gid, $target]); ok(); }
    if ((int)$g['owner'] !== (int)$u['id']) fail('只有群主可以解散群');
    run('DELETE FROM members WHERE gid=?', [$gid]);
    run('DELETE FROM messages WHERE gid=?', [$gid]);
    run('DELETE FROM groups WHERE id=?', [$gid]);
    ok();
}

case '/group_poll':
case '/group_todo': {
    $u = need_auth(); $gid = (int)($in['gid'] ?? 0);
    $m = member_row($gid, (int)$u['id']);
    if (!$m) fail('你不在这个群里');
    $txt = trim((string)($in['content'] ?? $in['title'] ?? ''));
    if ($txt === '') fail('内容不能为空');
    run('INSERT INTO messages(gid,from_uid,type,content,created_at) VALUES(?,?,?,?,?)',
        [$gid, (int)$u['id'], $path === '/group_poll' ? 'poll' : 'todo', $txt, now()]);
    ok(['id' => (int)db()->lastInsertId()]);
}

/* ================= 消息 ================= */
case '/send': {
    $u = need_auth();
    $gid = (int)($in['gid'] ?? 0);
    $to  = (int)($in['to'] ?? 0);
    $type = (string)($in['type'] ?? 'text');
    $content = (string)($in['content'] ?? '');
    if ($content === '' && !in_array($type, ['image', 'video', 'audio', 'file'], true)) fail('消息不能为空');
    if ($gid) {
        $g = one('SELECT * FROM groups WHERE id=?', [$gid]);
        if (!$g) fail('群不存在');
        $m = member_row($gid, (int)$u['id']);
        if (!$m) fail('你不在这个群里');
        if ((int)$g['all_muted'] === 1 && !in_array($m['role'], ['owner', 'admin'], true)) fail('全员禁言中');
        if ((int)$m['muted_until'] > now()) fail('你已被禁言');
    } elseif (!$to) {
        fail('缺少接收方');
    }
    run('INSERT INTO messages(gid,from_uid,to_uid,type,content,created_at) VALUES(?,?,?,?,?,?)',
        [$gid, (int)$u['id'], $to, $type, $content, now()]);
    $id = (int)db()->lastInsertId();
    $m = one('SELECT * FROM messages WHERE id=?', [$id]);
    ok(['id' => $id, 'message' => msg_public($m)]);
}

case '/history': {
    $u = need_auth();
    $gid = (int)qs('gid', (string)($in['gid'] ?? 0));
    $to  = (int)qs('to', (string)($in['to'] ?? 0));
    $limit = min(100, max(1, (int)qs('limit', '60')));
    if ($gid) {
        if (!member_row($gid, (int)$u['id'])) fail('你不在这个群里');
        $rows = all('SELECT * FROM messages WHERE gid=? ORDER BY id DESC LIMIT ' . $limit, [$gid]);
    } else {
        $uid = (int)$u['id'];
        $rows = all('SELECT * FROM messages WHERE (from_uid=? AND to_uid=?) OR (from_uid=? AND to_uid=?) ORDER BY id DESC LIMIT ' . $limit,
            [$uid, $to, $to, $uid]);
    }
    $rows = array_reverse($rows);
    ok(['messages' => array_map('msg_public', $rows), 'has_more' => count($rows) >= $limit]);
}

case '/stream': {
    $u = need_auth();
    $cursor = (int)qs('cursor', '0');
    $gids = array_map(fn($r) => (int)$r['gid'], all('SELECT gid FROM members WHERE uid=?', [(int)$u['id']]));
    $events = [];
    $next = $cursor;
    if ($gids) {
        $in = implode(',', array_fill(0, count($gids), '?'));
        $rows = all("SELECT * FROM messages WHERE gid IN ($in) AND id>? ORDER BY id ASC LIMIT 100", array_merge($gids, [$cursor]));
        foreach ($rows as $r) { $events[] = ['type' => 'message', 'message' => msg_public($r)]; $next = max($next, (int)$r['id']); }
    }
    $rows2 = all('SELECT * FROM messages WHERE to_uid=? AND from_uid<>? AND id>? ORDER BY id ASC LIMIT 100',
        [(int)$u['id'], (int)$u['id'], $cursor]);
    foreach ($rows2 as $r) { $events[] = ['type' => 'message', 'message' => msg_public($r)]; $next = max($next, (int)$r['id']); }
    run('UPDATE users SET last_seen=? WHERE id=?', [now(), (int)$u['id']]);
    ok(['events' => $events, 'cursor' => (string)$next, 'next_cursor' => (string)$next]);
}

case '/recall': {
    $u = need_auth();
    $id = (int)($in['id'] ?? $in['msg_id'] ?? 0);
    $m = one('SELECT * FROM messages WHERE id=?', [$id]);
    if (!$m) fail('消息不存在');
    if ((int)$m['from_uid'] !== (int)$u['id'] && !is_admin($u)) fail('只能撤回自己的消息');
    run('UPDATE messages SET recalled=1 WHERE id=?', [$id]);
    ok(['id' => $id]);
}

case '/msg_edit': {
    $u = need_auth();
    $id = (int)($in['id'] ?? 0);
    $m = one('SELECT * FROM messages WHERE id=?', [$id]);
    if (!$m) fail('消息不存在');
    if ((int)$m['from_uid'] !== (int)$u['id']) fail('只能编辑自己的消息');
    $c = (string)($in['content'] ?? '');
    run('UPDATE messages SET content=?, edited=1 WHERE id=?', [$c, $id]);
    ok(['id' => $id, 'content' => $c]);
}

case '/read':
case '/react':
case '/typing':
case '/pat':
    need_auth();
    ok();

/* ================= 好友 ================= */
case '/friends': {
    $u = need_auth();
    $rows = all('SELECT u.* FROM friends f JOIN users u ON u.id=f.fid WHERE f.uid=? ORDER BY u.id DESC', [(int)$u['id']]);
    ok(['friends' => array_map('user_public', $rows)]);
}

case '/friend_reqs': {
    $u = need_auth();
    $rows = all('SELECT r.*, u.name, u.avatar FROM friend_reqs r JOIN users u ON u.id=r.from_uid WHERE r.to_uid=? AND r.status="pending" ORDER BY r.id DESC', [(int)$u['id']]);
    ok(['requests' => array_map(fn($r) => [
        'id' => (int)$r['id'], 'from' => (int)$r['from_uid'],
        'msg' => $r['msg'], 'time' => date('c', (int)$r['created_at']),
        'user' => ['id' => (int)$r['from_uid'], 'name' => $r['name'], 'avatar' => $r['avatar'] ?: ''],
    ], $rows)]);
}

case '/friend_req': {
    $u = need_auth();
    $to = (int)($in['to'] ?? 0);
    if ($to === (int)$u['id']) fail('不能加自己为好友');
    if (!one('SELECT id FROM users WHERE id=?', [$to])) fail('用户不存在');
    if (one('SELECT uid FROM friends WHERE uid=? AND fid=?', [(int)$u['id'], $to])) fail('你们已经是好友了');
    run('INSERT INTO friend_reqs(from_uid,to_uid,msg,created_at) VALUES(?,?,?,?)',
        [(int)$u['id'], $to, (string)($in['msg'] ?? ''), now()]);
    notify($to, 'friend', $u['name'] . ' 请求加你为好友');
    ok();
}

case '/friend_accept': {
    $u = need_auth();
    $from = (int)($in['from'] ?? $in['uid'] ?? 0);
    run('UPDATE friend_reqs SET status="accepted" WHERE from_uid=? AND to_uid=?', [$from, (int)$u['id']]);
    run('INSERT OR IGNORE INTO friends(uid,fid,created_at) VALUES(?,?,?)', [(int)$u['id'], $from, now()]);
    run('INSERT OR IGNORE INTO friends(uid,fid,created_at) VALUES(?,?,?)', [$from, (int)$u['id'], now()]);
    notify($from, 'friend', $u['name'] . ' 通过了你的好友请求');
    ok();
}

case '/friend_reject': {
    $u = need_auth();
    $from = (int)($in['from'] ?? $in['uid'] ?? 0);
    run('UPDATE friend_reqs SET status="rejected" WHERE from_uid=? AND to_uid=?', [$from, (int)$u['id']]);
    ok();
}

case '/friend_delete': {
    $u = need_auth();
    $uid = (int)($in['uid'] ?? 0);
    run('DELETE FROM friends WHERE (uid=? AND fid=?) OR (uid=? AND fid=?)', [(int)$u['id'], $uid, $uid, (int)$u['id']]);
    ok();
}

case '/blocks': {
    $u = need_auth();
    $rows = all('SELECT u.* FROM blocks b JOIN users u ON u.id=b.bid WHERE b.uid=?', [(int)$u['id']]);
    ok(['blocks' => array_map('user_public', $rows)]);
}

case '/block': {
    $u = need_auth();
    run('INSERT OR IGNORE INTO blocks(uid,bid,created_at) VALUES(?,?,?)', [(int)$u['id'], (int)($in['uid'] ?? 0), now()]);
    ok();
}

case '/unblock': {
    $u = need_auth();
    run('DELETE FROM blocks WHERE uid=? AND bid=?', [(int)$u['id'], (int)($in['uid'] ?? 0)]);
    ok();
}

/* ================= 论坛（帖 / 楼 / 赞 / 收藏 / 投币 / 置顶） ================= */

case '/forum_posts': {
    $me = auth();
    $page = max(1, (int)($in['page'] ?? 1));
    $size = min(50, max(1, (int)($in['size'] ?? 9)));
    $q = trim((string)($in['q'] ?? ''));
    $off = ($page - 1) * $size;
    if ($q !== '') {
        $where = 'deleted=0 AND text LIKE ?';
        $args = ['%' . $q . '%'];
    } else { $where = 'deleted=0'; $args = []; }
    $total = (int)(one("SELECT COUNT(*) c FROM posts WHERE $where", $args)['c'] ?? 0);
    $rows = all("SELECT * FROM posts WHERE $where ORDER BY pinned DESC, id DESC LIMIT $size OFFSET $off", $args);
    ok([
        'posts' => array_map(fn($r) => post_public($r, $me), $rows),
        'list'  => array_map(fn($r) => post_public($r, $me), $rows),
        'total' => $total,
        'has_more' => ($off + count($rows)) < $total,
        'page' => $page,
    ]);
}

case '/forum_post': {
    $u = need_auth();
    $text = trim((string)($in['text'] ?? ($in['content'] ?? '')));
    if (tlen($text) < 1) fail('内容不能为空');
    if (tlen($text) > 5000) fail('内容太长（最多 5000 字）');
    $imgs = $in['images'] ?? [];
    $imgs = is_array($imgs) ? array_values(array_filter(array_map('strval', $imgs))) : [];
    $vid = trim((string)($in['video'] ?? ''));
    run('INSERT INTO posts(uid,text,images,video,tags,created_at) VALUES(?,?,?,?,?,?)',
        [(int)$u['id'], $text, json_encode($imgs, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $vid ?: null,
         json_encode($in['tags'] ?? [], JSON_UNESCAPED_UNICODE), now()]);
    $p = one('SELECT * FROM posts WHERE id=?', [(int)db()->lastInsertId()]);
    ok(['id' => (int)$p['id'], 'post' => post_public($p, $u)]);
}

case '/forum_del': {
    $u = need_auth();
    $id = (int)($in['id'] ?? ($in['post_id'] ?? 0));
    $p = one('SELECT * FROM posts WHERE id=? AND deleted=0', [$id]);
    if (!$p) fail('帖子不存在或已被删除');
    if ((int)$p['uid'] !== (int)$u['id'] && !is_admin($u)) fail('只能删除自己的帖子', 403);
    run('UPDATE posts SET deleted=1 WHERE id=?', [$id]);
    ok(['id' => $id]);
}

case '/forum_reply': {
    $u = need_auth();
    $pid = (int)($in['pid'] ?? ($in['id'] ?? 0));
    $text = trim((string)($in['text'] ?? ''));
    $p = one('SELECT * FROM posts WHERE id=? AND deleted=0', [$pid]);
    if (!$p) fail('帖子不存在或已被删除');
    if ($text === '') fail('回复内容不能为空');
    run('INSERT INTO post_replies(pid,uid,text,created_at) VALUES(?,?,?,?)', [$pid, (int)$u['id'], $text, now()]);
    if ((int)$p['uid'] !== (int)$u['id']) notify((int)$p['uid'], 'forum_reply', $u['name'] . ' 回复了你的帖子');
    $r = one('SELECT * FROM post_replies WHERE id=?', [(int)db()->lastInsertId()]);
    ok(['id' => (int)$r['id'], 'reply' => [
        'id' => (int)$r['id'], 'pid' => $pid, 'uid' => (int)$r['uid'], 'text' => $r['text'],
        'content' => $r['text'], 'ts' => (int)$r['created_at'],
        'user' => ['id' => (int)$u['id'], 'name' => $u['name'], 'avatar' => (string)$u['avatar']],
        'name' => $u['name'], 'avatar' => (string)$u['avatar'],
    ]]);
}

case '/forum_replies': {
    $me = auth();
    $pid = (int)($in['id'] ?? ($in['pid'] ?? 0));
    $page = max(1, (int)($in['page'] ?? 1));
    $size = min(200, max(1, (int)($in['size'] ?? 50)));
    $off = ($page - 1) * $size;
    $total = (int)(one('SELECT COUNT(*) c FROM post_replies WHERE pid=? AND deleted=0', [$pid])['c'] ?? 0);
    $rows = all("SELECT * FROM post_replies WHERE pid=? AND deleted=0 ORDER BY pinned DESC, id ASC LIMIT $size OFFSET $off", [$pid]);
    $list = [];
    foreach ($rows as $r) {
        $ru = one('SELECT id,name,avatar FROM users WHERE id=?', [(int)$r['uid']]) ?: ['id' => $r['uid'], 'name' => '用户' . $r['uid'], 'avatar' => ''];
        $list[] = [
            'id' => (int)$r['id'], 'rid' => (int)$r['id'], 'pid' => $pid,
            'uid' => (int)$r['uid'], 'user_id' => (int)$r['uid'],
            'text' => $r['text'], 'content' => $r['text'],
            'pinned' => (int)$r['pinned'] === 1,
            'ts' => (int)$r['created_at'],
            'user' => ['id' => (int)$ru['id'], 'name' => $ru['name'], 'avatar' => (string)$ru['avatar']],
            'name' => $ru['name'], 'avatar' => (string)$ru['avatar'],
        ];
    }
    ok(['replies' => $list, 'list' => $list, 'total' => $total]);
}

case '/forum_del_reply': {
    $u = need_auth();
    $rid = (int)($in['rid'] ?? ($in['id'] ?? 0));
    $r = one('SELECT * FROM post_replies WHERE id=? AND deleted=0', [$rid]);
    if (!$r) fail('回复不存在或已被删除');
    $p = one('SELECT * FROM posts WHERE id=?', [(int)$r['pid']]);
    $isOwner = (int)$r['uid'] === (int)$u['id'] || ($p && (int)$p['uid'] === (int)$u['id']);
    if (!$isOwner && !is_admin($u)) fail('只能删除自己的回复', 403);
    run('UPDATE post_replies SET deleted=1 WHERE id=?', [$rid]);
    ok(['id' => $rid]);
}

case '/forum_like': {
    $u = need_auth();
    $pid = (int)($in['pid'] ?? ($in['id'] ?? 0));
    if (!one('SELECT id FROM posts WHERE id=? AND deleted=0', [$pid])) fail('帖子不存在或已被删除');
    $has = one('SELECT 1 x FROM post_likes WHERE pid=? AND uid=?', [$pid, (int)$u['id']]);
    if ($has) run('DELETE FROM post_likes WHERE pid=? AND uid=?', [$pid, (int)$u['id']]);
    else run('INSERT INTO post_likes(pid,uid,created_at) VALUES(?,?,?)', [$pid, (int)$u['id'], now()]);
    $n = (int)(one('SELECT COUNT(*) c FROM post_likes WHERE pid=?', [$pid])['c'] ?? 0);
    ok(['liked' => !$has, 'likes' => $n, 'likeCount' => $n]);
}

case '/forum_favorite': {
    $u = need_auth();
    $pid = (int)($in['pid'] ?? ($in['post_id'] ?? ($in['id'] ?? 0)));
    if (!one('SELECT id FROM posts WHERE id=? AND deleted=0', [$pid])) fail('帖子不存在或已被删除');
    $has = one('SELECT 1 x FROM post_favs WHERE pid=? AND uid=?', [$pid, (int)$u['id']]);
    if ($has) run('DELETE FROM post_favs WHERE pid=? AND uid=?', [$pid, (int)$u['id']]);
    else run('INSERT INTO post_favs(pid,uid,created_at) VALUES(?,?,?)', [$pid, (int)$u['id'], now()]);
    $n = (int)(one('SELECT COUNT(*) c FROM post_favs WHERE pid=?', [$pid])['c'] ?? 0);
    ok(['fav' => !$has, 'faved' => !$has, 'favs' => $n, 'favCount' => $n]);
}

case '/forum_coin': {
    $u = need_auth();
    $pid = (int)($in['pid'] ?? ($in['id'] ?? 0));
    $n = (int)($in['count'] ?? 1);
    if ($n < 1) $n = 1;
    if (!one('SELECT id FROM posts WHERE id=? AND deleted=0', [$pid])) fail('帖子不存在或已被删除');
    $me = one('SELECT coins FROM users WHERE id=?', [(int)$u['id']]);
    if ((int)$me['coins'] < $n) fail('金币不足，先签到攒点吧');
    run('UPDATE users SET coins=coins-? WHERE id=?', [$n, (int)$u['id']]);
    run('INSERT INTO post_coins(pid,uid,amount,created_at) VALUES(?,?,?,?)', [$pid, (int)$u['id'], $n, now()]);
    $total = (int)(one('SELECT COALESCE(SUM(amount),0) s FROM post_coins WHERE pid=?', [$pid])['s'] ?? 0);
    $left = (int)(one('SELECT coins FROM users WHERE id=?', [(int)$u['id']])['coins'] ?? 0);
    ok(['coins' => $total, 'coinCount' => $total, 'myCoins' => $left]);
}

case '/forum_pin_reply': {
    $u = need_auth();
    $rid = (int)($in['rid'] ?? ($in['id'] ?? 0));
    $r = one('SELECT * FROM post_replies WHERE id=? AND deleted=0', [$rid]);
    if (!$r) fail('回复不存在');
    $p = one('SELECT * FROM posts WHERE id=?', [(int)$r['pid']]);
    if (!$p || ((int)$p['uid'] !== (int)$u['id'] && !is_admin($u))) fail('只有楼主可以置顶回复', 403);
    run('UPDATE post_replies SET pinned=0 WHERE pid=?', [(int)$r['pid']]);
    run('UPDATE post_replies SET pinned=1 WHERE id=?', [$rid]);
    ok(['id' => $rid, 'pinned' => true]);
}

/* ================= 签到 / 金币 ================= */

case '/checkin': {
    $u = need_auth();
    $today = date('Y-m-d');
    if (one('SELECT 1 x FROM checkins WHERE uid=? AND day=?', [(int)$u['id'], $today])) {
        $st = checkin_stat((int)$u['id']);
        $coins = (int)(one('SELECT coins FROM users WHERE id=?', [(int)$u['id']])['coins'] ?? 0);
        ok(['checked' => true, 'already' => true, 'coins' => $coins, 'checkin' => $st, 'msg' => '今天已经签到过了']);
    }
    $st0 = checkin_stat((int)$u['id']);
    $reward = 5 + min(15, $st0['streak'] * 2);   // 连签越多给得越多，封顶 20
    run('INSERT INTO checkins(uid,day,coins,created_at) VALUES(?,?,?,?)', [(int)$u['id'], $today, $reward, now()]);
    run('UPDATE users SET coins=coins+? WHERE id=?', [$reward, (int)$u['id']]);
    $st = checkin_stat((int)$u['id']);
    $coins = (int)(one('SELECT coins FROM users WHERE id=?', [(int)$u['id']])['coins'] ?? 0);
    ok(['checked' => true, 'reward' => $reward, 'coins' => $coins, 'checkin' => $st, 'msg' => '签到成功，+' . $reward . ' 金币']);
}

case '/checkin_my': {
    $u = need_auth();
    $st = checkin_stat((int)$u['id']);
    $coins = (int)(one('SELECT coins FROM users WHERE id=?', [(int)$u['id']])['coins'] ?? 0);
    ok(['checkin' => $st, 'coins' => $coins, 'today' => $st['today'], 'days' => $st['streak'], 'total' => $st['total']]);
}

case '/checkin_rank': {
    need_auth();
    $rows = all('SELECT uid, COUNT(*) days FROM checkins GROUP BY uid ORDER BY days DESC LIMIT 50');
    $list = [];
    foreach ($rows as $i => $r) {
        $nu = one('SELECT id,name,avatar FROM users WHERE id=?', [(int)$r['uid']]);
        if (!$nu) continue;
        $list[] = ['rank' => $i + 1, 'uid' => (int)$nu['id'], 'id' => (int)$nu['id'],
                   'name' => $nu['name'], 'avatar' => (string)$nu['avatar'], 'days' => (int)$r['days']];
    }
    ok(['list' => $list, 'rank' => $list]);
}

case '/coin_my': {
    $u = need_auth();
    $coins = (int)(one('SELECT coins FROM users WHERE id=?', [(int)$u['id']])['coins'] ?? 0);
    $in = (int)(one('SELECT COALESCE(SUM(coins),0) s FROM checkins WHERE uid=?', [(int)$u['id']])['s'] ?? 0);
    $out = (int)(one('SELECT COALESCE(SUM(amount),0) s FROM post_coins WHERE uid=?', [(int)$u['id']])['s'] ?? 0);
    ok(['coins' => $coins, 'income' => $in, 'spent' => $out, 'list' => []]);
}

/* ================= 通知已读 / 公告设置 ================= */
case '/ack': {
    $u = need_auth();
    $ids = $in['ids'] ?? [];
    if (!is_array($ids)) $ids = [$ids];
    $ids = array_values(array_filter(array_map('intval', $ids)));
    if (!$ids) { ok(['updated' => 0]); }
    $ph = implode(',', array_fill(0, count($ids), '?'));
    $st = run("UPDATE notifications SET read_at=? WHERE uid=? AND id IN ($ph)", array_merge([now(), (int)$u['id']], $ids));
    ok(['updated' => $st->rowCount()]);
}

case '/announcement_set': {
    $u = need_auth();
    if (!is_admin($u)) fail('只有管理员可以发布公告', 403);
    $text = trim((string)($in['text'] ?? ($in['content'] ?? '')));
    $force = !empty($in['force']) ? 1 : 0;
    if ($text === '') fail('公告内容不能为空');
    run('INSERT INTO announcements(text,force,uid,created_at) VALUES(?,?,?,?)', [$text, $force, (int)$u['id'], now()]);
    run('INSERT INTO notices(title,content,created_at) VALUES(?,?,?)', ['官方公告', $text, now()]);
    ok(['text' => $text, 'force' => $force, 'time' => date('c')]);
}

/* ================= 邮件绑定 ================= */
case '/email_bind': {
    $u = need_auth();
    $email = trim((string)($in['email'] ?? ''));
    $code = trim((string)($in['code'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('邮箱格式不正确');
    if (one('SELECT id FROM users WHERE email=? AND id<>?', [$email, (int)$u['id']])) fail('这个邮箱已被其他账号绑定');
    global $MAIL_FROM, $DEV_CODE;
    if ($MAIL_FROM !== '') {
        $row = one('SELECT * FROM email_codes WHERE email=?', [$email]);
        if (!$row || (int)$row['expire_at'] < now() || $row['code'] !== $code) fail('验证码不正确或已过期');
    } elseif ($code !== '' && $code !== $DEV_CODE) {
        fail('本站未配置邮件服务，无需验证码');
    }
    run('UPDATE users SET email=? WHERE id=?', [$email, (int)$u['id']]);
    run('DELETE FROM email_codes WHERE email=?', [$email]);
    ok(['email' => $email]);
}

/* ================= 群：邀请 / 解除踢出 ================= */
case '/group_add': {
    $u = need_auth();
    $gid = (int)($in['gid'] ?? 0);
    $uid = (int)($in['uid'] ?? 0);
    $g = one('SELECT * FROM groups WHERE id=?', [$gid]);
    if (!$g) fail('群不存在');
    $me = member_row($gid, (int)$u['id']);
    if (!$me) fail('你不在这个群里');
    if (!$uid) fail('缺少要添加的用户');
    if (!one('SELECT id FROM users WHERE id=?', [$uid])) fail('用户不存在');
    if (member_row($gid, $uid)) fail('对方已经在群里了');
    $k = one('SELECT 1 x FROM kicks WHERE gid=? AND uid=?', [$gid, $uid]);
    if ($k && !in_array($me['role'], ['owner', 'admin'], true)) fail('对方被踢出过，只有群主或管理员能重新拉回');
    run('INSERT OR REPLACE INTO members(gid,uid,role,joined_at) VALUES(?,?,?,?)', [$gid, $uid, 'member', now()]);
    run('DELETE FROM kicks WHERE gid=? AND uid=?', [$gid, $uid]);
    notify($uid, 'group_add', $u['name'] . ' 邀请你加入群「' . $g['name'] . '」');
    ok(['gid' => $gid, 'uid' => $uid]);
}

case '/group_unkick': {
    $u = need_auth();
    $gid = (int)($in['gid'] ?? 0);
    $uid = (int)($in['uid'] ?? 0);
    $g = one('SELECT * FROM groups WHERE id=?', [$gid]);
    if (!$g) fail('群不存在');
    $me = member_row($gid, (int)$u['id']);
    if (!in_array($me['role'] ?? '', ['owner', 'admin'], true) && !is_admin($u)) fail('只有群主或管理员可以解除', 403);
    run('DELETE FROM kicks WHERE gid=? AND uid=?', [$gid, $uid]);
    ok(['gid' => $gid, 'uid' => $uid, 'unkicked' => true]);
}

/* ================= 管理员 ================= */
case '/admin_list': {
    $u = need_auth();
    global $ADMIN_UIDS, $ADMIN_NAMES;
    $ids = array_map('intval', (array)$ADMIN_UIDS);
    $ids = $ids ? $ids : [0];
    $ph = implode(',', array_fill(0, count($ids), '?'));
    $names = array_values(array_filter(array_map('strval', (array)$ADMIN_NAMES)));
    $sql = 'SELECT id,name,avatar,last_seen,banned FROM users WHERE is_reviewer=1 OR id IN (' . $ph . ')';
    $args = $ids;
    if ($names) {
        $sql .= ' OR name IN (' . implode(',', array_fill(0, count($names), '?')) . ')';
        $args = array_merge($args, $names);
    }
    $rows = all($sql . ' ORDER BY id ASC LIMIT 50', $args);
    $list = array_map(fn($r) => ['id' => (int)$r['id'], 'uid' => (int)$r['id'], 'name' => $r['name'],
        'avatar' => (string)$r['avatar'], 'online' => (now() - (int)$r['last_seen'] < 120 ? 1 : 0),
        'is_admin' => true, 'banned' => (int)$r['banned'] === 1], $rows);
    ok(['list' => $list, 'users' => $list]);
}

case '/admin_banned': {
    $u = need_auth();
    if (!is_admin($u)) fail('只有管理员可以查看', 403);
    $rows = all('SELECT id,name,banned FROM users WHERE banned=1 ORDER BY id DESC LIMIT 100');
    $list = array_map(fn($r) => ['id' => (int)$r['id'], 'uid' => (int)$r['id'], 'name' => $r['name'], 'banned' => true], $rows);
    ok(['list' => $list, 'users' => $list]);
}

case '/admin_ban': {
    $u = need_auth();
    if (!is_admin($u)) fail('只有管理员可以封禁', 403);
    $uid = (int)($in['uid'] ?? 0);
    $on = !empty($in['on']) ? 1 : 0;
    if (!$uid || $uid === (int)$u['id']) fail('目标账号不对');
    if (!one('SELECT id FROM users WHERE id=?', [$uid])) fail('用户不存在');
    run('UPDATE users SET banned=? WHERE id=?', [$on, $uid]);
    if ($on) { run('DELETE FROM sessions WHERE uid=?', [$uid]); notify($uid, 'ban', '账号已被管理员限制'); }
    ok(['uid' => $uid, 'banned' => (bool)$on]);
}

case '/admin_takedown': {
    $u = need_auth();
    if (!is_admin($u)) fail('只有管理员可以下架', 403);
    $kind = (string)($in['kind'] ?? 'post');
    $id = (int)($in['id'] ?? 0);
    if ($kind === 'reply') run('UPDATE post_replies SET deleted=1 WHERE id=?', [$id]);
    elseif ($kind === 'post') run('UPDATE posts SET deleted=1 WHERE id=?', [$id]);
    elseif ($kind === 'message') run('UPDATE messages SET recalled=1 WHERE id=?', [$id]);
    elseif ($kind === 'video') run('UPDATE videos SET deleted=1 WHERE id=?', [$id]);
    else fail('不支持的下架类型');
    run('INSERT INTO takedowns(kind,ref_id,reason,uid,created_at) VALUES(?,?,?,?,?)',
        [$kind, $id, (string)($in['reason'] ?? ''), (int)$u['id'], now()]);
    ok(['kind' => $kind, 'id' => $id, 'taken_down' => true]);
}

/* ================= 弹幕 ================= */
case '/danmaku_send': {
    $u = need_auth();
    $mid = (int)($in['mid'] ?? 0);
    $text = trim((string)($in['text'] ?? ''));
    if ($text === '') fail('弹幕不能为空');
    if (tlen($text) > 60) fail('弹幕最多 60 字');
    run('INSERT INTO danmaku(mid,uid,text,created_at) VALUES(?,?,?,?)', [$mid, (int)$u['id'], $text, now()]);
    ok(['id' => (int)db()->lastInsertId()]);
}

case '/danmaku_list': {
    $mid = (int)($in['mid'] ?? 0);
    $rows = all('SELECT * FROM danmaku WHERE mid=? ORDER BY id ASC LIMIT 500', [$mid]);
    $list = array_map(fn($r) => [
        'id' => (int)$r['id'], 'mid' => (int)$r['mid'], 'uid' => (int)$r['uid'],
        'text' => $r['text'], 'time' => (int)$r['created_at'],
    ], $rows);
    ok(['list' => $list, 'danmaku' => $list]);
}

/* ================= 跨年留言 ================= */
case '/newyear':
    $rows = all('SELECT * FROM newyear ORDER BY id DESC LIMIT 100');
    $list = array_map(fn($r) => [
        'id' => (int)$r['id'], 'uid' => (int)$r['uid'], 'name' => $r['name'],
        'text' => $r['text'], 'time' => (int)$r['created_at'],
    ], $rows);
    ok(['list' => $list, 'messages' => $list]);

case '/newyear_messages':
    $rows = all('SELECT * FROM newyear ORDER BY id DESC LIMIT 200');
    $list = array_map(fn($r) => ['id' => (int)$r['id'], 'uid' => (int)$r['uid'], 'name' => $r['name'],
        'text' => $r['text'], 'time' => (int)$r['created_at']], $rows);
    ok(['list' => $list, 'messages' => $list]);

case '/newyear_msg': {
    $u = need_auth();
    $text = trim((string)($in['text'] ?? ''));
    if ($text === '') fail('写点什么再发吧');
    if (tlen($text) > 200) fail('最多 200 字');
    run('INSERT INTO newyear(uid,name,text,cid,created_at) VALUES(?,?,?,?,?)',
        [(int)$u['id'], $u['name'], $text, (string)($in['cid'] ?? ''), now()]);
    ok(['id' => (int)db()->lastInsertId(), 'text' => $text]);
}

/* ================= 解封（备用站自带流程） ================= */
case '/unban_challenge': {
    $account = trim((string)($in['account'] ?? ''));
    $pass = (string)($in['password'] ?? '');
    $u = one('SELECT * FROM users WHERE name=? OR email=? OR uuid=?', [$account, $account, $account]);
    if (!$u || !password_verify($pass, $u['pass'])) fail('账号或密码不正确');
    if ((int)$u['banned'] !== 1) ok(['need_unban' => false, 'question' => '', 'msg' => '这个账号没有被限制']);
    global $DEV_CODE;
    ok(['need_unban' => true, 'uid' => (int)$u['id'], 'question' => '请输入管理员解封码（默认 ' . $DEV_CODE . '）']);
}

case '/unban': {
    $account = trim((string)($in['account'] ?? ''));
    $pass = (string)($in['password'] ?? '');
    $code = trim((string)($in['code'] ?? ($in['answer'] ?? '')));
    $u = one('SELECT * FROM users WHERE name=? OR email=? OR uuid=?', [$account, $account, $account]);
    if (!$u || !password_verify($pass, $u['pass'])) fail('账号或密码不正确');
    if ((int)$u['banned'] !== 1) ok(['unbanned' => true, 'msg' => '账号本来就能用']);
    global $DEV_CODE;
    if ($code !== $DEV_CODE) fail('解封码不正确');
    run('UPDATE users SET banned=0 WHERE id=?', [(int)$u['id']]);
    ok(['unbanned' => true, 'msg' => '已解封，请重新登录']);
}

/* ================= 上传（本机落地，返回可直接访问的地址） ================= */
case '/upload': {
    $u = need_auth();
    global $DATA_DIR;
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) fail('没有收到文件内容');
    if (strlen($raw) > 25 * 1024 * 1024) fail('文件太大（备用服务器上限 25MB）');
    // 文件名优先级：X-File-Name 头（同源/允许自定义头时）→ ?name=（跨域免预检时）→ 默认
    $name = (string)($_SERVER['HTTP_X_FILE_NAME'] ?? ($in['name'] ?? ''));
    $name = preg_replace('/[^\w.\-\x{4e00}-\x{9fa5}]+/u', '_', $name);
    if ($name === '' || $name === null) $name = 'file-' . time() . '.bin';
    $dir = $DATA_DIR . '/uploads';
    @mkdir($dir, 0775, true);
    $stored = date('Ymd') . '-' . bin2hex(random_bytes(5)) . '-' . $name;
    $ok = @file_put_contents($dir . '/' . $stored, $raw);
    if ($ok === false) fail('保存失败，检查 ovo-data/uploads 是否可写');
    // 站点根路径：SCRIPT_NAME 在 PATH_INFO 模式下可能带 /api/xxx，先截掉再取目录，
    // 否则会拼出 …/index.php/api/ovo-data/uploads/xxx 这种不存在的地址
    $sn = (string)($_SERVER['SCRIPT_NAME'] ?? '/index.php');
    $ai = stripos($sn, '/api/');
    if ($ai !== false) $sn = substr($sn, 0, $ai);
    $base = rtrim(str_replace('\\', '/', dirname($sn)), '/');
    if ($base === '.' || $base === '/') $base = '';
    // https 判断：主机常把 TLS 终止在反代上，此时 $_SERVER['HTTPS'] 是空的
    $proto = '';
    if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO'])) $proto = strtolower(trim(explode(',', (string)$_SERVER['HTTP_X_FORWARDED_PROTO'])[0]));
    if ($proto !== 'https' && $proto !== 'http') {
        $https = (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off')
              || (($_SERVER['SERVER_PORT'] ?? '') == 443)
              || (strtolower((string)($_SERVER['REQUEST_SCHEME'] ?? '')) === 'https');
        $proto = $https ? 'https' : 'http';
    }
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $url = $proto . '://' . $host . $base . '/ovo-data/uploads/' . $stored;
    ok(['url' => $url, 'name' => $name, 'size' => strlen($raw), 'path' => $base . '/ovo-data/uploads/' . $stored]);
}

case '/linkmeta': {
    $url = trim((string)($in['url'] ?? qs('url', '')));
    ok(['url' => $url, 'title' => '', 'desc' => '', 'site' => (string)parse_url($url, PHP_URL_HOST)]);
}

/* ================= 视频 / 收藏 / 贡献者 / 贴纸（真实表） ================= */
case '/vfeed': {
    $me = auth();
    $rows = all('SELECT * FROM videos WHERE deleted=0 ORDER BY id DESC LIMIT 60');
    $list = array_map(fn($r) => video_public($r, $me), $rows);
    ok(['list' => $list, 'videos' => $list]);
}

case '/videos_of': {
    $me = auth();
    $uid = (int)($in['uid'] ?? qs('uid', '0'));
    $rows = all('SELECT * FROM videos WHERE deleted=0 AND uid=? ORDER BY id DESC LIMIT 60', [$uid]);
    $list = array_map(fn($r) => video_public($r, $me), $rows);
    ok(['list' => $list, 'videos' => $list]);
}

case '/vfav_list': {
    $u = need_auth();
    // 收藏页同时展示「收藏的帖子」和「收藏的视频」
    $prows = all('SELECT p.* FROM post_favs f JOIN posts p ON p.id=f.pid WHERE f.uid=? AND p.deleted=0 ORDER BY f.created_at DESC LIMIT 100', [(int)$u['id']]);
    $posts = array_map(fn($r) => post_public($r, $u), $prows);
    $vrows = all('SELECT v.* FROM vfavs f JOIN videos v ON v.id=f.vid WHERE f.uid=? AND v.deleted=0 ORDER BY f.created_at DESC LIMIT 100', [(int)$u['id']]);
    $videos = array_map(fn($r) => video_public($r, $u), $vrows);
    ok(['list' => array_merge($posts, $videos), 'posts' => $posts, 'videos' => $videos]);
}

case '/sticker_list':
case '/sticker_pack_list':
    ok(['list' => [], 'packs' => [], 'stickers' => []]);

case '/sticker_mine':
    need_auth();
    ok(['list' => [], 'stickers' => []]);

case '/font_list':
    ok(['list' => ['system', 'serif', 'mono'], 'fonts' => ['system', 'serif', 'mono']]);

case '/e2e_keys': {
    $u = need_auth();
    if ($method === 'POST' && !empty($in['pubkey'])) {
        run('INSERT OR REPLACE INTO e2e_keys(uid,pubkey,created_at) VALUES(?,?,?)', [(int)$u['id'], (string)$in['pubkey'], now()]);
    }
    $rows = all('SELECT uid,pubkey FROM e2e_keys WHERE uid<>? LIMIT 200', [(int)$u['id']]);
    ok(['keys' => array_map(fn($r) => ['uid' => (int)$r['uid'], 'pubkey' => $r['pubkey']], $rows), 'list' => []]);
}

case '/contributors': {
    $rows = all('SELECT id,name,avatar,coins FROM users ORDER BY coins DESC, id ASC LIMIT 20');
    $list = array_map(fn($r) => ['id' => (int)$r['id'], 'uid' => (int)$r['id'], 'name' => $r['name'],
        'avatar' => (string)$r['avatar'], 'coins' => (int)$r['coins']], $rows);
    ok(['list' => $list, 'users' => $list, 'contributors' => $list]);
}

default:
    fail('备用服务器暂不支持该接口：' . $path . '（可切回官方服务器使用）', 200, ['unsupported' => true, 'path' => $path]);
}
