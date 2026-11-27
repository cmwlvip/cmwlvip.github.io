//<script>
// F50 Tailscale 面板 v2.0.2 · UFI-TOOLS 4.1.5
(function () {
"use strict";
const serviceSource = "#!/system/bin/sh\n# ufi-f50-tailscale-panel v2.0.1\nset -eu\nset -o pipefail\numask 077\nBASE=/data/local/tmp/tailscale-test\nCROOT=/data/local/tmp/public-share\nCDIR=\"$CROOT/caddy\"\nCADDY=\"$CDIR/caddy\"\nCONFIG=\"$CDIR/Caddyfile\"\nDAEMON=\"$BASE/tailscale_1.104.5_arm64/tailscaled\"\nCLI=\"$BASE/tailscale_1.104.5_arm64/tailscale\"\nNODE_STATE=\"$BASE/tailscaled.state\"\nSOCKET=\"$BASE/tailscaled.sock\"\nMGR=\"$BASE/panel-v2\"\nSETTINGS=\"$MGR/settings.json\"\nHELPER=\"$BASE/ufi-f50-tailscale-start.sh\"\nBOOT=/sdcard/ufi_tools_boot.sh\nMARKER='# ufi-f50-tailscale-panel-v2'\nHOOK=\"nohup /system/bin/sh $HELPER boot </dev/null >$BASE/tailscaled-boot-hook.log 2>&1 & $MARKER\"\nOLD_HOOK=\"nohup /system/bin/sh $HELPER boot-start </dev/null >$BASE/tailscaled-boot-hook.log 2>&1 & # ufi-f50-tailscale-panel\"\nTARGET=http://127.0.0.1:18080\nACTION=\"$1\"\nPAYLOAD='{}'\nSOURCE=\nif [ \"$#\" -ge 2 ]; then PAYLOAD=\"$2\"; fi\nif [ \"$#\" -ge 3 ]; then SOURCE=\"$3\"; fi\nLOCK=\nTMP=\nTXN=\n\nfail() { printf '%s\\n' \"$*\" >&2; exit 1; }\nfind_tool() {\n  for tool in \"/data/data/com.minikano.f50_sms/files/$1\" \"$(command -v \"$1\" 2>/dev/null || true)\"; do\n    if [ -n \"$tool\" ] && [ -x \"$tool\" ]; then printf '%s\\n' \"$tool\"; return; fi\n  done\n  return 1\n}\nJQ=$(find_tool jq) || fail '找不到 jq，请检查 UFI-TOOLS 高级功能组件。'\nCURL=$(find_tool curl) || fail '找不到 curl，请检查 UFI-TOOLS 高级功能组件。'\njq() { \"$JQ\" \"$@\"; }\nstate() {\n  if [ -f \"$SETTINGS\" ]; then jq -e 'select(.version == 2)' \"$SETTINGS\"\n  else echo '{\"version\":2,\"managed\":false,\"tsAuto\":false,\"caddyAuto\":false,\"publicAuto\":false,\"publicWanted\":false}'\n  fi\n}\nrevision() {\n  for file in \"$SETTINGS\" \"$CONFIG\" \"$BOOT\"; do\n    if [ -f \"$file\" ]; then cksum \"$file\"; else printf 'missing %s\\n' \"$file\"; fi\n  done | cksum | awk '{print $1 \"-\" $2}'\n}\nhttp_code() { \"$CURL\" -sS --max-time 3 -o /dev/null -w '%{http_code}' \"$1\" 2>/dev/null || true; }\ngateway_ok() {\n  [ \"$(http_code \"$TARGET/\")\" = 404 ] &&\n    [ \"$(http_code \"$TARGET/api/admin/settings/list\")\" = 404 ] &&\n    [ \"$(http_code \"$TARGET/api/public/settings\")\" = 200 ]\n}\nts() { timeout 10 \"$CLI\" \"--socket=$SOCKET\" \"$@\"; }\nserve_json() { ts serve status --json 2>/dev/null || echo '{}'; }\nchecked_serve() {\n  [ -n \"$(owned_pid ts)\" ] || fail '受管 Tailscale 未运行，无法核对入口配置。'\n  output=$(ts serve status --json) || fail '无法读取 Tailscale 入口配置，请勿继续切换。'\n  printf '%s' \"$output\" | jq -e 'select(type==\"object\")' || fail 'Tailscale 返回了无效配置。'\n}\npublic_view() {\n  jq -c '[. , (.Foreground // {} | .[])] | [\n    .[] as $c | ($c.Web // {} | to_entries[]) | select(.key | endswith(\":8443\")) |\n    {endpoint:.key,target:(.value.Handlers[\"/\"].Proxy // \"\"),public:($c.AllowFunnel[.key] // false)}]'\n}\nprivate_view() {\n  jq -cS '[. , (.Foreground // {} | .[])] | [\n    .[] | {tcp:(.TCP[\"443\"] // null),web:(.Web // {} | with_entries(select(.key|endswith(\":443\"))))} |\n    select(.tcp != null or (.web|length)>0)]'\n}\ncheck_public_config() {\n  printf '%s' \"$1\" | jq -e '\n    [. , (.Foreground // {} | .[])] | all(.[];\n      . as $c | [.Web // {} | to_entries[] | select(.key|endswith(\":8443\"))] as $web |\n      if ($web|length)>0 then\n        ($web|length)==1 and $c.TCP[\"8443\"]=={\"HTTPS\":true} and\n        $web[0].value.Handlers=={\"/\":{\"Proxy\":\"http://127.0.0.1:18080\"}}\n      else $c.TCP[\"8443\"]==null and\n        ([$c.AllowFunnel // {} | keys[] | select(endswith(\":8443\"))]|length)==0\n      end)' >/dev/null || fail '8443 含未知目标、额外路径或非HTTPS转发，未作修改。'\n  if [ -z \"$(owned_pid funnel)\" ]; then\n    printf '%s' \"$1\" | jq -e '\n      [.Foreground // {} | .[] | .Web // {} | keys[] | select(endswith(\":8443\"))]|length==0\n    ' >/dev/null || fail '8443 由其他前台命令托管，请先按原方式停止该命令。'\n  fi\n}\nhas_arg() {\n  tr '\\000' '\\n' <\"/proc/$1/cmdline\" 2>/dev/null |\n    awk -v wanted=\"$2\" '$0 == wanted {found=1} END {exit !found}'\n}\nowns() {\n  pid=\"$1\"; kind=\"$2\"\n  case \"$pid\" in ''|*[!0-9]*) return 1;; esac\n  case \"$kind\" in\n    ts)\n      [ \"$(readlink \"/proc/$pid/exe\" 2>/dev/null)\" = \"$DAEMON\" ] || return 1\n      tr '\\000' '\\n' <\"/proc/$pid/cmdline\" 2>/dev/null |\n        awk -v sock=\"$SOCKET\" '$0==\"--socket=\"sock || (prev==\"--socket\" && $0==sock) {yes=1} {prev=$0} END{exit !yes}' ;;\n    caddy)\n      [ \"$(readlink \"/proc/$pid/exe\" 2>/dev/null)\" = \"$CADDY\" ] || return 1\n      tr '\\000' '\\n' <\"/proc/$pid/cmdline\" 2>/dev/null |\n        awk -v config=\"$CONFIG\" -v cwd=\"$(readlink \"/proc/$pid/cwd\" 2>/dev/null)\" -v dir=\"$CDIR\" '\n          prev==\"--config\" && ($0==config || (cwd==dir && ($0==\"Caddyfile\" || $0==\"./Caddyfile\"))) {yes=1}\n          $0==\"--config=\"config {yes=1} {prev=$0} END{exit !yes}' ;;\n    funnel)\n      [ \"$(readlink \"/proc/$pid/exe\" 2>/dev/null)\" = \"$CLI\" ] &&\n        has_arg \"$pid\" funnel && has_arg \"$pid\" --https=8443 && has_arg \"$pid\" \"$TARGET\" ;;\n  esac\n}\nowned_pid() {\n  case \"$1\" in\n    ts) candidates=$(pidof tailscaled 2>/dev/null || true);;\n    caddy) candidates=$(pidof caddy 2>/dev/null || true);;\n    funnel) candidates=$(cat \"$MGR/funnel.pid\" 2>/dev/null || true);;\n  esac\n  for item in $candidates; do\n    if owns \"$item\" \"$1\"; then printf '%s\\n' \"$item\"; return; fi\n  done\n}\nstop_owned() {\n  stop_pid=$(owned_pid \"$1\")\n  [ -n \"$stop_pid\" ] || return 0\n  owns \"$stop_pid\" \"$1\" || fail '进程已变化，请刷新后重试。'\n  kill -TERM \"$stop_pid\"\n  tries=0\n  while owns \"$stop_pid\" \"$1\"; do\n    [ \"$tries\" -lt 8 ] || fail '进程尚未退出，请查看日志。'\n    sleep 1; tries=$((tries + 1))\n  done\n}\npreflight() {\n  [ -x \"$DAEMON\" ] && [ -x \"$CLI\" ] && [ -s \"$NODE_STATE\" ] || fail '原 Tailscale 程序或节点状态文件缺失。'\n  [ -x \"$CADDY\" ] && [ -f \"$CONFIG\" ] || fail '找不到现有 Caddy 程序或 Caddyfile。'\n  [ ! -L \"$MGR\" ] && [ ! -L \"$HELPER\" ] && [ ! -L \"$SETTINGS\" ] && [ ! -L \"$CONFIG\" ] || fail '管理文件存在符号链接，请先核对。'\n  for tool in timeout nohup pidof awk mktemp cmp cksum readlink; do command -v \"$tool\" >/dev/null || fail \"设备缺少 $tool。\"; done\n}\nbackup_file() {\n  if [ -f \"$2\" ]; then cp \"$2\" \"$1\"; else : >\"$1.absent\"; fi\n}\nrestore_file() {\n  if [ -f \"$1.absent\" ]; then rm -f \"$2\"\n  elif [ -f \"$1\" ]; then cp \"$1\" \"$2\"\n  fi\n}\ncaddy_reload() {\n  HOME=\"$CROOT\" XDG_CONFIG_HOME=\"$CROOT/config\" XDG_DATA_HOME=\"$CROOT/data\" \\\n    \"$CADDY\" reload --config \"$CONFIG\" --adapter caddyfile --address 127.0.0.1:2019\n}\nrollback() {\n  dir=\"$MGR/pending\"\n  [ -d \"$dir\" ] || return 0\n  stop_owned funnel || return 1\n  restore_file \"$dir/config\" \"$CONFIG\"\n  restore_file \"$dir/settings\" \"$SETTINGS\"\n  restore_file \"$dir/boot\" \"$BOOT\"\n  restore_file \"$dir/helper\" \"$HELPER\"\n  if [ -n \"$(owned_pid caddy)\" ]; then caddy_reload >/dev/null 2>&1 || return 1; fi\n  if [ -f \"$dir/was-public\" ] && [ -n \"$(owned_pid ts)\" ]; then\n    if state|jq -e '.managed' >/dev/null; then start_public preserve || return 1\n    else ts funnel --bg --https=8443 \"$TARGET\" >/dev/null 2>&1 || return 1\n    fi\n  fi\n  mv \"$dir\" \"$MGR/rollback-$(date +%Y%m%d-%H%M%S)-$$\"\n}\ncleanup() {\n  rc=$?\n  trap - EXIT\n  if [ -n \"$TXN\" ] && [ -d \"$MGR/pending\" ]; then\n    if ! rollback; then printf '%s\\n' '自动恢复尚未完成，请点“恢复未完成操作”。' >&2; fi\n  fi\n  [ -z \"$TMP\" ] || rm -f \"$TMP\"\n  [ -z \"$LOCK\" ] || rmdir \"$LOCK\" 2>/dev/null || true\n  exit \"$rc\"\n}\nlock() {\n  [ -d \"$BASE\" ] && [ ! -L \"$BASE\" ] || fail '工作目录不存在或为符号链接。'\n  [ ! -L \"$MGR\" ] || fail '管理目录为符号链接，请先核对。'\n  boot_id=$(cat /proc/sys/kernel/random/boot_id)\n  case \"$boot_id\" in ''|*[!a-zA-Z0-9-]*) fail '无法读取开机标识。';; esac\n  LOCK=\"$BASE/.ufi-f50-tailscale-$boot_id.lock\"\n  if ! mkdir \"$LOCK\" 2>/dev/null; then\n    LOCK=\n    [ \"$ACTION\" != resume ] || return 1\n    fail '设备正在处理另一项操作，请稍后刷新。'\n  fi\n  trap cleanup EXIT\n  trap 'exit 1' HUP INT TERM\n  mkdir -p \"$MGR\"\n  chmod 700 \"$MGR\"\n  if [ \"$ACTION\" != recover ] && [ -d \"$MGR/pending\" ]; then fail '有未完成的配置变更，请先恢复。'; fi\n}\nbegin_transaction() {\n  mkdir \"$MGR/pending\"\n  TXN=1\n  backup_file \"$MGR/pending/config\" \"$CONFIG\"\n  backup_file \"$MGR/pending/settings\" \"$SETTINGS\"\n  backup_file \"$MGR/pending/boot\" \"$BOOT\"\n  backup_file \"$MGR/pending/helper\" \"$HELPER\"\n  serve_json >\"$MGR/pending/serve.json\"\n  if public_view <\"$MGR/pending/serve.json\" | jq -e 'any(.[];.public)' >/dev/null; then : >\"$MGR/pending/was-public\"; fi\n}\ncommit_transaction() {\n  mv \"$MGR/pending\" \"$MGR/backup-$(date +%Y%m%d-%H%M%S)-$$\"\n  TXN=\n}\nwrite_state() {\n  temp_state=$(mktemp \"$MGR/.settings.XXXXXX\")\n  printf '%s\\n' \"$1\" | jq -e '\n    select(.version==2 and .managed==true) |\n    select([.tsAuto,.caddyAuto,.publicAuto,.publicWanted]|all(type==\"boolean\")) |\n    select((.publicAuto|not) or (.tsAuto and .caddyAuto))\n  ' >\"$temp_state\" || { rm -f \"$temp_state\"; fail '公网自启需要同时启用 Tailscale 和 Caddy 自启。'; }\n  mv \"$temp_state\" \"$SETTINGS\"\n}\nrequire_revision() {\n  expected=$(printf '%s' \"$PAYLOAD\" | jq -r '.revision // empty')\n  [ -n \"$expected\" ] && [ \"$expected\" = \"$(revision)\" ] || fail '配置已变化，请刷新后重试。'\n}\nrequire_managed() { state | jq -e '.managed==true' >/dev/null || fail '服务尚未初始化，请刷新状态。'; }\n\nread_rules() {\n  adapted=$(\"$CADDY\" adapt --config \"$1\" --adapter caddyfile 2>/dev/null) || fail 'Caddyfile 无法解析。'\n  printf '%s' \"$adapted\" | jq -e '\n    def unwrap:\n      if (.handle|length)==1 and .handle[0].handler==\"subroute\" and\n         (.handle[0].routes|length)==1 and (.handle[0].routes[0].match // []|length)==0 and\n         ((.handle[0]|keys)-[\"handler\",\"routes\"]|length)==0 and\n         ((.handle[0].routes[0]|keys)-[\"handle\"]|length)==0\n      then .handle=.handle[0].routes[0].handle | unwrap else . end;\n    select((keys-[\"admin\",\"apps\"]|length)==0) |\n    select((.admin.listen // \"\")==\"127.0.0.1:2019\") |\n    select((.admin|keys)==[\"listen\"]) |\n    select((.apps|keys)==[\"http\"]) |\n    select((.apps.http|keys)==[\"servers\"]) |\n    select((.apps.http.servers|length)==1) |\n    select(all(.apps.http.servers[];.listen==[\"127.0.0.1:18080\"])) |\n    [.apps.http.servers[]] | .[0] |\n    select((keys-[\"listen\",\"routes\"]|length)==0) |\n    .routes | map(unwrap) |\n    select(length>0) |\n    select(all(.[]; (keys-[\"group\",\"match\",\"handle\"]|length)==0 and (.handle|length)==1)) |\n    select(.[-1].handle[0].handler==\"static_response\" and\n      (.[-1].handle[0].status_code|tostring)==\"404\" and (.[-1].match // []|length)==0 and\n      (.[-1].handle[0]|keys-[\"handler\",\"body\",\"status_code\"]|length)==0) |\n    .[0:-1] |\n    select(all(.[]; .handle[0].handler==\"reverse_proxy\" and\n      .handle[0].upstreams==[{\"dial\":\"127.0.0.1:5244\"}] and\n      (.handle[0]|keys-[\"handler\",\"upstreams\"]|length)==0 and\n      (.match|length)==1 and (.match[0]|keys|sort)==[\"method\",\"path\"])) |\n    [.[]|.match[]|\n      . as $m|.path[]|{path:.,methods:($m.method // []),enabled:true}]\n  ' || fail '现有 Caddyfile 含额外站点或自定义规则，请先核对。'\n}\nvalidate_rules() {\n  jq -e '\n    type==\"array\" and length>0 and length<=64 and\n    all(.[];\n      (.enabled|type)==\"boolean\" and (.path|type)==\"string\" and\n      (.path|test(\"^/(@s(/[-A-Za-z0-9_%./*]*)?|assets/[-A-Za-z0-9_%./*]+|sd/[-A-Za-z0-9_%./*]+|manifest\\\\.json|favicon\\\\.ico|logo\\\\.svg|api/(me|public/[A-Za-z0-9_-]+|fs/(list|get)))$\")) and\n      (.path|contains(\"..\")|not) and\n      (.methods|type)==\"array\" and (.methods|length)>0 and\n      (.methods|all(.==\"GET\" or .==\"HEAD\" or .==\"POST\" or .==\"OPTIONS\")) and\n      ((.methods|index(\"POST\"))==null or (.path==\"/api/fs/list\" or .path==\"/api/fs/get\"))) and\n    ([.[].path]|length)==([.[].path]|unique|length)\n  ' >/dev/null || fail '白名单无效，请使用分享页、资源、分享 API 或 /sd 路径及允许的方法。'\n}\nmake_caddyfile() {\n  rules=\"$1\"\n  printf '%s' \"$rules\" | validate_rules\n  {\n    printf '{\\n admin 127.0.0.1:2019\\n}\\nhttp://:18080 {\\n bind 127.0.0.1\\n'\n    printf '%s' \"$rules\" | jq -r '\n      to_entries[]|select(.value.enabled)|\" @ufi_share_\\(.key) {\\n  path \\(.value.path|@json)\\n  method \\(.value.methods|join(\" \"))\\n }\\n handle @ufi_share_\\(.key) {\\n  reverse_proxy 127.0.0.1:5244\\n }\"'\n    printf ' handle {\\n  respond \"Not Found\" 404\\n }\\n}\\n'\n  }\n}\nwrite_boot() {\n  [ ! -L \"$BOOT\" ] || fail '开机脚本是符号链接，请先核对。'\n  existing=/dev/null\n  [ ! -f \"$BOOT\" ] || existing=\"$BOOT\"\n  if awk -v old=\"$OLD_HOOK\" -v hook=\"$HOOK\" '\n    { normalized=$0; sub(/\\r$/,\"\",normalized) }\n    normalized==old || normalized==hook {next}\n    /^[[:space:]]*#/ {next}\n    /tailscaled|tailscale-test|public-share.*(caddy|start)|caddy.*(start|run)/ {bad=1}\n    END{exit !bad}' \"$existing\"; then\n    fail '现有开机脚本含其他 Tailscale/Caddy 启动项，请先核对。'\n  fi\n  TMP=$(mktemp \"$BOOT.ufi-ts.XXXXXX\")\n  need=$(state | jq '.tsAuto or .caddyAuto or .publicAuto')\n  awk -v old=\"$OLD_HOOK\" -v hook=\"$HOOK\" -v need=\"$need\" '\n    { normalized=$0; sub(/\\r$/,\"\",normalized) }\n    normalized==old || normalized==hook {next}\n    !inserted && /^#!/ {print; if(need==\"true\")print hook; inserted=1; next}\n    !inserted {if(need==\"true\")print hook; inserted=1}\n    {print}\n    END{if(!inserted && need==\"true\")print hook}' \"$existing\" >\"$TMP\"\n  /system/bin/sh -n \"$TMP\"\n  mv \"$TMP\" \"$BOOT\"; TMP=\n}\nstart_ts() {\n  [ -n \"$(owned_pid ts)\" ] && return 0\n  [ -z \"$(pidof tailscaled 2>/dev/null || true)\" ] || fail '发现其他 tailscaled 实例。'\n  nohup \"$DAEMON\" --tun=userspace-networking \"--statedir=$BASE\" \"--state=$NODE_STATE\" \"--socket=$SOCKET\" \\\n    </dev/null >\"$MGR/tailscaled.log\" 2>&1 &\n  attempt=0\n  until [ -n \"$(owned_pid ts)\" ] && [ -S \"$SOCKET\" ]; do\n    [ \"$attempt\" -lt 10 ] || fail 'Tailscale 启动超时，请查看日志。'\n    sleep 1; attempt=$((attempt+1))\n  done\n}\nstart_caddy() {\n  [ -n \"$(owned_pid caddy)\" ] && return 0\n  [ -z \"$(pidof caddy 2>/dev/null || true)\" ] || fail '发现其他 Caddy 实例。'\n  \"$CADDY\" validate --config \"$CONFIG\" --adapter caddyfile || fail '当前 Caddyfile 验证失败。'\n  mkdir -p \"$CROOT/config\" \"$CROOT/data\"\n  HOME=\"$CROOT\" XDG_CONFIG_HOME=\"$CROOT/config\" XDG_DATA_HOME=\"$CROOT/data\" \\\n    nohup \"$CADDY\" run --config \"$CONFIG\" --adapter caddyfile </dev/null >\"$MGR/caddy.log\" 2>&1 &\n  attempt=0\n  until [ -n \"$(owned_pid caddy)\" ] && gateway_ok; do\n    [ \"$attempt\" -lt 10 ] || fail 'Caddy 网关尚未通过检查，请查看日志。'\n    sleep 1; attempt=$((attempt+1))\n  done\n}\nstop_public() {\n  if [ -z \"$(owned_pid ts)\" ]; then\n    [ -z \"$(pidof tailscaled 2>/dev/null || true)\" ] || fail '发现其他 tailscaled，无法安全核对入口。'\n    stop_owned funnel\n    return\n  fi\n  current_config=$(checked_serve)\n  check_public_config \"$current_config\"\n  before=$(printf '%s' \"$current_config\" | private_view)\n  stop_owned funnel\n  if [ -n \"$(owned_pid ts)\" ]; then\n    attempt=0\n    until checked_serve | jq -e '\n      [.Foreground // {} | .[] | .Web // {} | keys[] | select(endswith(\":8443\"))]|length==0\n    ' >/dev/null; do\n      [ \"$attempt\" -lt 5 ] || fail '前台 Funnel 会话尚未释放，请稍后刷新。'\n      sleep 1; attempt=$((attempt+1))\n    done\n    current=$(checked_serve | jq 'del(.Foreground)' | public_view)\n    if printf '%s' \"$current\" | jq -e 'length>0' >/dev/null; then\n      printf '%s' \"$current\" | jq -e 'all(.[];.target==\"http://127.0.0.1:18080\")' >/dev/null ||\n        fail '8443 上有其他转发配置，请先核对。'\n      ts funnel --https=8443 off\n    fi\n    [ \"$(checked_serve | private_view)\" = \"$before\" ] || fail '私有443配置发生变化，请检查。'\n    checked_serve | public_view | jq -e 'length==0' >/dev/null || fail '公网入口尚未完全关闭。'\n  fi\n}\nstart_public() {\n  [ -n \"$(owned_pid ts)\" ] || fail '请先启动 Tailscale。'\n  ts status --json --peers=false | jq -e '.BackendState==\"Running\"' >/dev/null || fail 'Tailscale 节点尚未连接。'\n  preserve_current=false\n  if [ \"$#\" -ge 1 ] && [ \"$1\" = preserve ]; then preserve_current=true; fi\n  if [ \"$preserve_current\" = false ]; then\n    [ -n \"$(owned_pid caddy)\" ] || fail '请先启动 Caddy。'\n    gateway_ok || fail 'Caddy 网关检查未通过。'\n  fi\n  current=$(checked_serve)\n  check_public_config \"$current\"\n  if [ -n \"$(owned_pid funnel)\" ]; then\n    printf '%s' \"$current\" | public_view | jq -e 'any(.[];.public)' >/dev/null || fail 'Funnel 进程存在，但公网配置尚未生效。'\n    return 0\n  fi\n  printf '%s' \"$current\" | public_view | jq -e 'length==0' >/dev/null || fail '8443 已有配置，请先核对。'\n  before=$(printf '%s' \"$current\" | private_view)\n  nohup \"$CLI\" \"--socket=$SOCKET\" funnel --https=8443 \"$TARGET\" </dev/null >\"$MGR/funnel.log\" 2>&1 &\n  echo \"$!\" >\"$MGR/funnel.pid\"\n  attempt=0\n  until serve_json | public_view | jq -e 'any(.[];.public and .target==\"http://127.0.0.1:18080\")' >/dev/null; do\n    [ \"$attempt\" -lt 10 ] && [ -n \"$(owned_pid funnel)\" ] || { stop_owned funnel; fail 'Funnel 启动失败，请查看日志。'; }\n    sleep 1; attempt=$((attempt+1))\n  done\n  [ \"$(checked_serve | private_view)\" = \"$before\" ] || { stop_owned funnel; fail '私有443配置发生变化，请检查。'; }\n}\nrestore_public_later() {\n  nohup /system/bin/sh \"$HELPER\" resume </dev/null >\"$MGR/resume.log\" 2>&1 &\n}\nsave_caddy() {\n  rules=$(printf '%s' \"$PAYLOAD\" | jq -ce '.rules')\n  printf '%s' \"$rules\" | validate_rules\n  candidate=$(mktemp \"$CDIR/.ufi-candidate.XXXXXX\")\n  TMP=\"$candidate\"\n  make_caddyfile \"$rules\" >\"$candidate\"\n  \"$CADDY\" validate --config \"$candidate\" --adapter caddyfile\n  read_rules \"$candidate\" >/dev/null\n  begin_transaction\n  mv \"$candidate\" \"$CONFIG\"; TMP=\n  if [ -n \"$(owned_pid caddy)\" ]; then\n    caddy_reload\n    gateway_ok || fail '重载后网关检查失败，正在回退。'\n  fi\n  write_state \"$(state | jq --argjson rules \"$rules\" '.rules=$rules')\"\n  cp \"$MGR/pending/config\" \"$MGR/restore.Caddyfile\"\n  cp \"$MGR/pending/settings\" \"$MGR/restore.settings.json\"\n  commit_transaction\n}\nsnapshot() {\n  s=$(state)\n  node='{}'; serve='{}'\n  if [ -n \"$(owned_pid ts)\" ]; then\n    node=$(ts status --json --peers=false 2>/dev/null || echo '{}')\n    serve=$(serve_json)\n  fi\n  rules='[]'; config_error=\n  if [ -x \"$CADDY\" ] && [ -f \"$CONFIG\" ]; then\n    if ! rules=$(read_rules \"$CONFIG\" 2>/dev/null); then config_error='现有 Caddyfile 无法安全导入'; rules='[]'; fi\n  fi\n  old_auto=false\n  if [ -f \"$BOOT\" ] && grep -Fxq \"$OLD_HOOK\" \"$BOOT\"; then old_auto=true; fi\n  pending=false; [ ! -d \"$MGR/pending\" ] || pending=true\n  healthy=false; if gateway_ok; then healthy=true; fi\n  jq -n --argjson settings \"$s\" --arg revision \"$(revision)\" --arg tsPid \"$(owned_pid ts)\" \\\n    --arg caddyPid \"$(owned_pid caddy)\" --arg funnelPid \"$(owned_pid funnel)\" \\\n    --argjson node \"$node\" --argjson serve \"$serve\" --argjson rules \"$rules\" \\\n    --arg configError \"$config_error\" --arg openlistCode \"$(http_code http://127.0.0.1:5244/)\" \\\n    --argjson gatewayHealthy \"$healthy\" --argjson oldAuto \"$old_auto\" --argjson pending \"$pending\" \\\n    '{settings:$settings,revision:$revision,tsPid:$tsPid,caddyPid:$caddyPid,funnelPid:$funnelPid,\n      node:$node,serve:$serve,rules:$rules,configError:$configError,openlistCode:$openlistCode,\n      gatewayHealthy:$gatewayHealthy,oldAuto:$oldAuto,pending:$pending}'\n}\nresume_public() {\n  count=0\n  while [ \"$count\" -lt 24 ]; do\n    state | jq -e '.publicWanted' >/dev/null || return 0\n    if [ -n \"$(owned_pid ts)\" ] && [ -n \"$(owned_pid caddy)\" ] && gateway_ok &&\n       ts status --json --peers=false | jq -e '.BackendState==\"Running\"' >/dev/null; then\n      if lock; then\n        state | jq -e '.publicWanted' >/dev/null || return 0\n        start_public\n        return\n      fi\n    fi\n    sleep 5; count=$((count+1))\n  done\n  fail '等待依赖服务超时，公网入口未恢复。'\n}\n\n# Dispatch\ncase \"$ACTION\" in\n  status) snapshot; exit;;\n  resume) resume_public; exit;;\n  logs)\n    case \"$(printf '%s' \"$PAYLOAD\"|jq -r '.kind')\" in\n      ts) file=\"$MGR/tailscaled.log\";; caddy) file=\"$MGR/caddy.log\";; funnel) file=\"$MGR/funnel.log\";;\n      *) fail '未知日志类型。';;\n    esac\n    [ ! -f \"$file\" ] || tail -n 60 \"$file\"\n    exit;;\nesac\nlock\nif [ \"$ACTION\" = recover ]; then rollback; echo '未完成操作已恢复。'; exit; fi\npreflight\nif [ \"$ACTION\" = boot ]; then\n  require_managed\n  boot_ok=1\n  if state | jq -e '.caddyAuto' >/dev/null; then (trap - EXIT HUP INT TERM; start_caddy) || boot_ok=0; fi\n  if state | jq -e '.tsAuto' >/dev/null; then (trap - EXIT HUP INT TERM; start_ts) || boot_ok=0; fi\n  if state | jq -e '.publicAuto and .publicWanted' >/dev/null; then restore_public_later; fi\n  [ \"$boot_ok\" = 1 ] || fail '部分开机服务未通过检查，请查看日志。'\n  exit 0\nfi\nrequire_revision\nif [ \"$ACTION\" = initialize ]; then\n  [ -n \"$SOURCE\" ] || fail '缺少服务脚本。'\n  if state | jq -e '.managed' >/dev/null; then\n    TMP=$(mktemp \"$BASE/.ufi-v2-helper.XXXXXX\")\n    printf '%s\\n' \"$SOURCE\" >\"$TMP\"\n    /system/bin/sh -n \"$TMP\"\n    if [ -f \"$HELPER\" ] && cmp -s \"$TMP\" \"$HELPER\"; then\n      rm -f \"$TMP\"; TMP=\n    else\n      backup_file \"$MGR/helper-backup-$(date +%Y%m%d-%H%M%S)-$$.sh\" \"$HELPER\"\n      mv \"$TMP\" \"$HELPER\"; TMP=\n    fi\n    echo '服务已就绪。'\n    exit\n  fi\n  if printf '%s' \"$PAYLOAD\" | jq -e '.startTs==true' >/dev/null; then start_ts; fi\n  legacy_auto=false\n  if [ -f \"$BOOT\" ] && grep -Fxq \"$OLD_HOOK\" \"$BOOT\"; then legacy_auto=true; fi\n  PAYLOAD=$(printf '%s' \"$PAYLOAD\" | jq --argjson auto \"$legacy_auto\" '.tsAuto=$auto|.caddyAuto=false|.publicAuto=false')\n  ACTION=adopt\nfi\nif [ \"$ACTION\" = adopt ]; then\n  [ -n \"$SOURCE\" ] || fail '缺少设备端脚本。'\n  state | jq -e '.managed|not' >/dev/null || fail '服务配置已存在。'\n  [ -n \"$(owned_pid ts)\" ] || fail '请先启动 Tailscale。'\n  rules=$(read_rules \"$CONFIG\")\n  printf '%s' \"$rules\" | validate_rules\n  current_config=$(checked_serve)\n  check_public_config \"$current_config\"\n  current=$(printf '%s' \"$current_config\" | public_view)\n  printf '%s' \"$current\" | jq -e 'all(.[];.target==\"http://127.0.0.1:18080\")' >/dev/null || fail '现有8443配置与本机网关不一致。'\n  [ -z \"$(owned_pid funnel)\" ] || fail '公网服务已运行，请刷新状态。'\n  begin_transaction\n  cp \"$CONFIG\" \"$MGR/restore.Caddyfile\"\n  write_state \"$(printf '%s' \"$PAYLOAD\" | jq --argjson rules \"$rules\" --argjson public \"$current\" '\n    {version:2,managed:true,tsAuto:.tsAuto,caddyAuto:.caddyAuto,publicAuto:.publicAuto,\n     publicWanted:any($public[];.public),rules:$rules}')\"\n  TMP=$(mktemp \"$BASE/.ufi-v2-helper.XXXXXX\")\n  printf '%s\\n' \"$SOURCE\" >\"$TMP\"\n  /system/bin/sh -n \"$TMP\"\n  mv \"$TMP\" \"$HELPER\"; TMP=\n  write_boot\n  stop_public\n  if state | jq -e '.publicWanted' >/dev/null; then start_public preserve; fi\n  commit_transaction\n  echo '服务已就绪。'\n  exit\nfi\nrequire_managed\ncase \"$ACTION\" in\n  ts-start) start_ts; if state|jq -e '.publicWanted' >/dev/null; then restore_public_later; fi;;\n  ts-stop) stop_public; stop_owned ts;;\n  ts-restart) stop_public; stop_owned ts; start_ts; if state|jq -e '.publicWanted' >/dev/null; then restore_public_later; fi;;\n  caddy-start) start_caddy; if state|jq -e '.publicWanted' >/dev/null; then restore_public_later; fi;;\n  caddy-stop) stop_public; stop_owned caddy;;\n  caddy-reload)\n    rules=$(state | jq -ce '.rules')\n    PAYLOAD=$(printf '%s' \"$PAYLOAD\" | jq --argjson rules \"$rules\" '.rules=$rules')\n    save_caddy ;;\n  funnel-on) start_public; write_state \"$(state|jq '.publicWanted=true')\";;\n  funnel-off) write_state \"$(state|jq '.publicWanted=false')\"; stop_public;;\n  save-boot)\n    begin_transaction\n    write_state \"$(state | jq --argjson p \"$PAYLOAD\" '.tsAuto=$p.tsAuto | .caddyAuto=$p.caddyAuto | .publicAuto=$p.publicAuto')\"\n    write_boot\n    commit_transaction ;;\n  save-rules) save_caddy ;;\n  restore-caddy)\n    [ -f \"$MGR/restore.Caddyfile\" ] || fail '尚无可恢复的 Caddyfile。'\n    if [ -f \"$MGR/restore.settings.json\" ]; then rules=$(jq -ce '.rules' \"$MGR/restore.settings.json\")\n    else rules=$(read_rules \"$MGR/restore.Caddyfile\"); fi\n    PAYLOAD=$(printf '%s' \"$PAYLOAD\" | jq --argjson rules \"$rules\" '.rules=$rules')\n    save_caddy ;;\n  *) fail '未知操作。';;\nesac\necho '操作完成，请核对当前状态。'\n";
(function () {
  'use strict';
  const id = 'ufi-f50-tailscale-panel';
  const rootShell = typeof runShellWithRoot === 'function' ? runShellWithRoot : null;
  const quote = value => "'" + String(value).replace(/'/g, "'\\''") + "'";
  const allowed = new Set(['status', 'logs', 'initialize', 'recover', 'ts-start', 'ts-stop', 'ts-restart',
    'caddy-start', 'caddy-stop', 'caddy-reload', 'funnel-on', 'funnel-off', 'save-boot', 'save-rules', 'restore-caddy']);
  function clean(value) {
    return String(value || '').replace(/https:\/\/login\.tailscale\.com\/\S+/gi, '[登录链接]')
      .replace(/\btskey-[a-z0-9_-]+/gi, '[密钥]').trim();
  }
  async function device(action, payload = {}) {
    if (!allowed.has(action)) throw new Error('未知操作。');
    if (!rootShell) throw new Error('请登录 UFI-TOOLS，并开启高级功能和 RootShell。');
    const tag = 'UFI_TS2_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
    const command = "printf '\\n" + tag + "_BEGIN\\n'\n/system/bin/sh -c " + quote(serviceSource) +
      ' ufi-ts-v2 ' + quote(action) + ' ' + quote(JSON.stringify(payload)) +
      (action === 'initialize' ? ' ' + quote(serviceSource) : '') +
      " 2>&1\nrc=$?\nprintf '\\n" + tag + "_END=%s\\n' \"$rc\"\n";
    const response = await rootShell.call(globalThis, command, 60000);
    const pattern = new RegExp('(?:^|\\r?\\n)' + tag + '_BEGIN\\r?\\n([\\s\\S]*?)\\r?\\n' +
      tag + '_END=(\\d+)(?:\\s|$)');
    for (const output of [response?.content, response?.data?.content, response?.data?.result, response?.result, response]) {
      if (typeof output !== 'string') continue;
      const match = output.match(pattern);
      if (match) {
        if (match[2] !== '0') throw new Error(clean(match[1]) || '设备操作失败。');
        return match[1].trim();
      }
    }
    throw new Error('未收到完整执行结果。请刷新状态，核对本次操作是否已完成。');
  }
  function mount() {
    const previous = document.getElementById(id);
    if (previous?.dataset.version === '2.0.2') return;
    previous?.remove();
    const panel = document.createElement('section');
    panel.id = id;
    panel.dataset.version = '2.0.2';
    panel.setAttribute('aria-label', 'F50 Tailscale 管理');
    panel.innerHTML = `
      <style>
      #ufi-f50-tailscale-panel{margin:14px 0;color:#eef4fb;font:14px/1.6 system-ui,sans-serif;box-sizing:border-box}
      #ufi-f50-tailscale-panel .ts-heading{border-left:6px solid #087aa9;padding-left:12px;margin-bottom:10px}
      #ufi-f50-tailscale-panel [data-field=body]{padding:16px;border:1px solid #385268;border-radius:14px;background:#142336}
      #ufi-f50-tailscale-panel *{box-sizing:border-box}
      #ufi-f50-tailscale-panel .ts-top,#ufi-f50-tailscale-panel .ts-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
      #ufi-f50-tailscale-panel h2{font-size:18px;margin:0}
      #ufi-f50-tailscale-panel h3{font-size:16px;margin:0 0 12px;color:#eef4fb}
      #ufi-f50-tailscale-panel .ts-version{font-size:12px;color:#a4c9ea;border:1px solid #3d607e;border-radius:20px;padding:1px 9px}
      #ufi-f50-tailscale-panel .ts-compact{font-size:12px;color:#b7c8d8;margin-left:auto}
      #ufi-f50-tailscale-panel [hidden]{display:none!important}
      #ufi-f50-tailscale-panel .ts-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0}
      #ufi-f50-tailscale-panel .ts-card{min-width:0;background:#192d42;border:1px solid #355069;border-radius:10px;padding:14px}
      #ufi-f50-tailscale-panel dl{display:grid;grid-template-columns:76px minmax(0,1fr);gap:7px 8px;margin:0 0 14px}
      #ufi-f50-tailscale-panel dt{color:#aebfd0}
      #ufi-f50-tailscale-panel dd{margin:0;overflow-wrap:anywhere}
      #ufi-f50-tailscale-panel button{background:linear-gradient(#34465a,#223244);color:#edf7ff;border:1px solid #4b6177;border-radius:9px;padding:6px 11px;font:inherit;cursor:pointer;min-height:36px;box-shadow:inset 0 1px 0 #ffffff0d;transition:background .15s,border-color .15s,box-shadow .15s}
      #ufi-f50-tailscale-panel button:not(.ts-fold-switch):hover:not(:disabled){background:#36556e;border-color:#769ab6}
      #ufi-f50-tailscale-panel button:active:not(:disabled){box-shadow:inset 0 2px 4px #0004}
      #ufi-f50-tailscale-panel button:disabled{opacity:.45;cursor:default}
      #ufi-f50-tailscale-panel button.is-current,#ufi-f50-tailscale-panel button.is-primary{background:#116c99;border-color:#3289b4;box-shadow:inset 0 1px 0 #ffffff14}
      #ufi-f50-tailscale-panel button.is-current:hover:not(:disabled),#ufi-f50-tailscale-panel button.is-primary:hover:not(:disabled){background:#1680b2;border-color:#5aa2c8}
      #ufi-f50-tailscale-panel button.is-current:disabled{opacity:1}
      #ufi-f50-tailscale-panel button[data-loading=true]{opacity:1}
      #ufi-f50-tailscale-panel button[data-loading=true]::before{content:"";display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-1px;border:2px solid #ffffff40;border-top-color:#e9f7ff;border-radius:50%;animation:ufi-ts-spin .8s linear infinite}
      @keyframes ufi-ts-spin{to{transform:rotate(360deg)}}
      @media(prefers-reduced-motion:reduce){#ufi-f50-tailscale-panel button{transition:none}#ufi-f50-tailscale-panel button[data-loading=true]::before{animation:none}}
      #ufi-f50-tailscale-panel .ts-fold-switch{position:relative;width:62px;min-width:62px;height:30px;min-height:30px;padding:0;border:0;border-radius:18px;background:#263e4b;vertical-align:middle}
      #ufi-f50-tailscale-panel .ts-fold-switch::after{content:"";position:absolute;width:20px;height:20px;left:5px;top:5px;border-radius:50%;background:#b5cdd9;transition:transform .16s ease}
      #ufi-f50-tailscale-panel .ts-fold-switch[aria-checked=true]{background:#087da9}
      #ufi-f50-tailscale-panel .ts-fold-switch[aria-checked=true]::after{transform:translateX(32px)}
      #ufi-f50-tailscale-panel input{font:inherit;max-width:100%;accent-color:#56c8ba}
      #ufi-f50-tailscale-panel input[type=text]{background:#102134;color:#edf7ff;border:1px solid #527086;border-radius:5px;padding:6px;width:100%;min-width:0}
      #ufi-f50-tailscale-panel label{display:inline-flex;align-items:center;gap:5px}
      #ufi-f50-tailscale-panel .ts-auto{display:flex;width:fit-content;margin-top:12px;padding:5px 9px;border:1px solid #425b70;border-radius:8px;cursor:pointer}
      #ufi-f50-tailscale-panel .ts-auto.is-enabled{background:#116c99;border-color:#3289b4;color:#edf7ff}
      #ufi-f50-tailscale-panel p{margin:10px 0;color:#b7c8d8;overflow-wrap:anywhere}
      #ufi-f50-tailscale-panel .ts-rules{display:grid;gap:8px;margin:12px 0}
      #ufi-f50-tailscale-panel .ts-rule{display:grid;grid-template-columns:auto minmax(130px,1fr) auto auto;gap:10px;align-items:center;border-bottom:1px solid #355069;padding-bottom:8px}
      #ufi-f50-tailscale-panel .ts-methods{display:none;flex-wrap:wrap;gap:8px}
      #ufi-f50-tailscale-panel.ts-edit-methods .ts-methods{display:flex}
      #ufi-f50-tailscale-panel.ts-edit-methods .ts-method-summary{display:none}
      #ufi-f50-tailscale-panel .ts-method-summary{font-size:12px;color:#adccdc}
      #ufi-f50-tailscale-panel pre{background:#0c1928;color:#e2edf5;padding:12px;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:330px;overflow:auto;font:12px/1.6 monospace}
      #ufi-f50-tailscale-panel pre[data-error=true]{color:#ffb8a9}
      #ufi-f50-tailscale-panel a{color:#87d5ff;overflow-wrap:anywhere}
      #ufi-f50-tailscale-panel summary{cursor:pointer;color:#c2dfed}
      #ufi-f50-tailscale-panel button:focus-visible,#ufi-f50-tailscale-panel input:focus-visible{outline:2px solid #7fded0;outline-offset:2px}
      @media(max-width:900px){#ufi-f50-tailscale-panel .ts-grid{grid-template-columns:1fr}}
      @media(max-width:600px){#ufi-f50-tailscale-panel [data-field=body]{padding:12px}#ufi-f50-tailscale-panel .ts-rule{grid-template-columns:auto minmax(0,1fr) auto}#ufi-f50-tailscale-panel .ts-method-container{grid-column:2 / 4;grid-row:2}#ufi-f50-tailscale-panel .ts-compact{margin-left:0}}
      </style>
      <div class="ts-top ts-heading"><h2>Tailscale</h2><button type="button" class="ts-fold-switch" data-toggle role="switch" aria-label="展开 Tailscale 面板" aria-checked="false" aria-expanded="false" aria-controls="ufi-f50-tailscale-body"></button><span class="ts-version">v2.0.2</span><span class="ts-compact" data-field="compact" role="status">正在连接…</span></div>
      <div id="ufi-f50-tailscale-body" data-field="body" hidden>
      <p data-field="mode">正在读取服务配置…</p>
      <div class="ts-actions"><button type="button" data-action="status">刷新状态</button></div>
      <div class="ts-grid">
        <div class="ts-card"><h3>Tailscale 基础服务</h3>
          <dl><dt>进程</dt><dd data-field="ts-process">—</dd><dt>节点</dt><dd data-field="node">—</dd><dt>地址</dt><dd data-field="ip">—</dd><dt>私有 443</dt><dd data-field="private">—</dd></dl>
          <div class="ts-actions"><button type="button" data-action="ts-start">启动</button><button type="button" data-action="ts-stop">停止</button><button type="button" data-action="ts-restart">重启</button><button type="button" data-action="logs" data-kind="ts">日志</button></div>
          <label class="ts-auto"><input type="checkbox" data-auto="tsAuto">开机启动 Tailscale</label>
        </div>
        <div class="ts-card"><h3>Funnel 公网分享 · 8443</h3>
          <dl><dt>公网状态</dt><dd data-field="public-state">—</dd><dt>当前目标</dt><dd data-field="target">—</dd><dt>公网地址</dt><dd data-field="url">—</dd><dt>上次状态</dt><dd data-field="wanted">—</dd></dl>
          <div class="ts-actions"><button type="button" data-action="funnel-on">开启分享</button><button type="button" data-action="funnel-off">关闭分享</button><button type="button" data-action="logs" data-kind="funnel">日志</button></div>
          <label class="ts-auto"><input type="checkbox" data-auto="publicAuto">开机恢复上次分享状态</label>
        </div>
        <div class="ts-card"><h3>Caddy 网关</h3>
          <dl><dt>进程</dt><dd data-field="caddy-process">—</dd><dt>网关状态</dt><dd data-field="gateway">—</dd><dt>OpenList</dt><dd data-field="openlist">—</dd><dt>上游</dt><dd>127.0.0.1:5244</dd></dl>
          <div class="ts-actions"><button type="button" data-action="caddy-start">启动</button><button type="button" data-action="caddy-stop">停止</button><button type="button" data-action="caddy-reload">重载</button><button type="button" data-action="logs" data-kind="caddy">日志</button></div>
          <label class="ts-auto"><input type="checkbox" data-auto="caddyAuto">开机启动 Caddy</label>
        </div>
      </div>
      <div class="ts-actions"><button type="button" data-action="save-boot">保存自启设置</button><button type="button" data-action="recover" hidden>恢复未完成操作</button></div>
      <p data-field="boot-note">—</p>
      <details data-field="advanced"><summary>高级设置 · 公网访问规则</summary>
        <p>允许的路径与请求方法，其他请求返回 404。</p>
        <label><input type="checkbox" data-edit-methods>编辑请求方法（高级）</label>
        <p data-field="method-help" hidden>勾选表示该路径允许这种请求：GET 读取内容，HEAD 获取响应头，POST 提交请求，OPTIONS 跨域预检。未被任何规则放行的请求返回 404。</p>
        <p data-field="config-note"></p><div class="ts-rules" data-field="rules"></div>
        <div class="ts-actions"><button type="button" data-action="add-rule">添加规则</button><button type="button" data-action="save-rules">保存规则</button><button type="button" data-action="restore-caddy">恢复上一份配置</button></div>
      </details>
      <pre data-field="message" role="status" aria-live="polite" hidden></pre></div>`;
    const anchor = document.querySelector('.functions-container');
    if (anchor) anchor.insertAdjacentElement('afterend', panel);
    else (document.querySelector('main') || document.body).appendChild(panel);
    const field = name => panel.querySelector('[data-field="' + name + '"]');
    let snapshot = null, busy = false, dirty = false, pendingButton = null, serviceState = null;
    const stateActions = new Set(['ts-start', 'ts-stop', 'caddy-start', 'caddy-stop', 'funnel-on', 'funnel-off']);
    const busyLabels = {status:'刷新中…', 'ts-start':'启动中…', 'ts-stop':'停止中…', 'ts-restart':'重启中…',
      'caddy-start':'启动中…', 'caddy-stop':'停止中…', 'caddy-reload':'重载中…', 'funnel-on':'开启中…',
      'funnel-off':'关闭中…', 'save-boot':'保存中…', 'save-rules':'保存中…', 'restore-caddy':'恢复中…',
      recover:'恢复中…', logs:'读取中…'};
    const collapseKey = 'ufi-f50-tailscale-expanded';
    const toggle = panel.querySelector('[data-toggle]');
    function setExpanded(expanded) {
      field('body').hidden = !expanded;
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.setAttribute('aria-checked', String(expanded));
      toggle.setAttribute('aria-label', (expanded ? '收起' : '展开') + ' Tailscale 面板');
      try { localStorage.setItem(collapseKey, String(expanded)); } catch (_) { /* 存储不可用时仍可折叠。 */ }
    }
    let expanded = false;
    try { expanded = localStorage.getItem(collapseKey) === 'true'; } catch (_) { /* 默认折叠。 */ }
    setExpanded(expanded);
    toggle.addEventListener('click', () => setExpanded(field('body').hidden));
    panel.querySelector('[data-edit-methods]').addEventListener('change', event => {
      panel.classList.toggle('ts-edit-methods', event.target.checked);
      field('method-help').hidden = !event.target.checked;
    });
    const auto = () => Object.fromEntries([...panel.querySelectorAll('[data-auto]')].map(input => [input.dataset.auto, input.checked]));
    const bootChanged = () => !!snapshot?.settings.managed &&
      Object.entries(auto()).some(([key, value]) => value !== !!snapshot.settings[key]);
    function message(value, error = false) {
      field('message').textContent = clean(value);
      field('message').hidden = !value;
      field('message').dataset.error = String(error);
    }
    function controls() {
      const managed = snapshot?.settings?.managed && !snapshot?.pending;
      const unsavedBoot = bootChanged();
      const current = serviceState ? new Set([
        serviceState.ts ? 'ts-start' : 'ts-stop',
        serviceState.caddy ? 'caddy-start' : 'caddy-stop',
        serviceState.funnel ? 'funnel-on' : 'funnel-off'
      ]) : new Set();
      panel.setAttribute('aria-busy', String(busy));
      panel.querySelectorAll('button[data-action]').forEach(button => {
        const action = button.dataset.action;
        button.dataset.label ||= button.textContent;
        const selected = current.has(action);
        const loading = busy && pendingButton === button;
        const redundant = selected && (!action.startsWith('funnel-') ||
          !!snapshot?.settings.publicWanted === (action === 'funnel-on'));
        const requiresRunning = (action === 'ts-restart' && !serviceState?.ts) ||
          (action === 'caddy-reload' && !serviceState?.caddy);
        button.classList.toggle('is-current', selected);
        button.classList.toggle('is-primary', (action === 'save-boot' && unsavedBoot) ||
          (action === 'save-rules' && dirty));
        if (stateActions.has(action)) button.setAttribute('aria-pressed', String(selected));
        button.dataset.loading = String(loading);
        button.setAttribute('aria-busy', String(loading));
        button.textContent = loading ? busyLabels[action] || '处理中…' :
          action === 'save-boot' && unsavedBoot ? '保存自启设置 · 未保存' : button.dataset.label;
        button.disabled = busy || (!snapshot && action !== 'status') ||
          (!managed && !['status', 'logs', 'recover', 'ts-start'].includes(action)) ||
          (!!snapshot?.pending && !['status', 'logs', 'recover'].includes(action)) ||
          redundant || requiresRunning || (action === 'save-boot' && !unsavedBoot);
        button.title = redundant ? (['ts-start','caddy-start'].includes(action) ? '当前已启动' :
          action === 'funnel-on' ? '当前已开启' : action === 'funnel-off' ? '当前已关闭' : '当前已停止') :
          requiresRunning ? '请先启动服务' : loading ? button.textContent : '';
      });
      panel.querySelector('[data-action=recover]').hidden = !snapshot?.pending;
      panel.querySelectorAll('input').forEach(input => { input.disabled = busy || (!managed && !input.dataset.auto); });
      panel.querySelectorAll('[data-auto]').forEach(input => {
        input.closest('label').classList.toggle('is-enabled', input.checked);
      });
    }
    function addRule(rule = { path: '/@s/example', methods: ['GET', 'HEAD'], enabled: true }) {
      const row = document.createElement('div');
      row.className = 'ts-rule';
      row.innerHTML = '<label><input type="checkbox" data-rule-enabled aria-label="启用规则">启用</label>' +
        '<input type="text" data-rule-path aria-label="允许的路径" spellcheck="false">' +
        '<span class="ts-method-container"><span class="ts-method-summary"></span><span class="ts-methods"></span></span><button type="button" data-action="remove-rule">删除</button>';
      row.querySelector('[data-rule-enabled]').checked = rule.enabled;
      row.querySelector('[data-rule-path]').value = rule.path;
      const methodNames = { GET: '读取', HEAD: '响应头', POST: '提交', OPTIONS: '预检' };
      const updateSummary = () => {
        const selected = [...row.querySelectorAll('[data-method]:checked')].map(input => methodNames[input.dataset.method]);
        row.querySelector('.ts-method-summary').textContent = selected.join('、') || '未允许任何方法';
      };
      for (const method of Object.keys(methodNames)) {
        const label = document.createElement('label');
        const check = document.createElement('input');
        check.type = 'checkbox'; check.dataset.method = method; check.checked = rule.methods.includes(method);
        label.append(check, document.createTextNode(methodNames[method] + ' ' + method));
        row.querySelector('.ts-methods').append(label);
      }
      updateSummary();
      row.addEventListener('input', () => { dirty = true; updateSummary(); controls(); });
      row.querySelector('button').addEventListener('click', () => { row.remove(); dirty = true; controls(); });
      field('rules').append(row);
    }
    function readRules() {
      const rules = [...field('rules').children].map(row => ({
        path: row.querySelector('[data-rule-path]').value.trim(), enabled: row.querySelector('[data-rule-enabled]').checked,
        methods: [...row.querySelectorAll('[data-method]:checked')].map(input => input.dataset.method)
      }));
      const path = /^\/(@s(\/[-A-Za-z0-9_%./*]*)?|assets\/[-A-Za-z0-9_%./*]+|sd\/[-A-Za-z0-9_%./*]+|manifest\.json|favicon\.ico|logo\.svg|api\/(me|public\/[A-Za-z0-9_-]+|fs\/(list|get)))$/;
      if (!rules.length || rules.length > 64 || new Set(rules.map(rule => rule.path)).size !== rules.length ||
          rules.some(rule => !path.test(rule.path) || rule.path.includes('..') || !rule.methods.length ||
            (rule.methods.includes('POST') && !['/api/fs/list', '/api/fs/get'].includes(rule.path)))) {
        throw new Error('白名单无效：请检查路径、重复条目和方法；POST 仅允许 /api/fs/list 与 /api/fs/get。');
      }
      return rules;
    }
    function render(value, keep = {}) {
      const pendingAuto = keep.boot && bootChanged() ? auto() : null;
      snapshot = value;
      const settings = value.settings;
      const configs = [value.serve || {}, ...Object.values(value.serve?.Foreground || {})];
      const publicEntries = configs.flatMap(config => Object.entries(config.Web || {})
        .filter(([endpoint]) => endpoint.endsWith(':8443')).map(([endpoint, web]) => ({
          endpoint, target: web.Handlers?.['/']?.Proxy || '非代理配置', public: !!config.AllowFunnel?.[endpoint]
        })));
      const privateEntries = configs.flatMap(config => Object.entries(config.Web || {})
        .filter(([endpoint]) => endpoint.endsWith(':443')).map(([, web]) => web.Handlers?.['/']?.Proxy || '已配置'));
      serviceState = {ts:!!value.tsPid, caddy:!!value.caddyPid, funnel:publicEntries.some(entry => entry.public)};
      field('mode').textContent = value.pending ? '上次操作未完成，请点击恢复。' : settings.managed ?
        '' : value.tsPid ? '正在自动配置…' : 'Tailscale 未启动。';
      field('mode').hidden = !field('mode').textContent;
      field('compact').textContent = value.pending ? '需要恢复' :
        (value.tsPid ? 'Tailscale 运行中' : 'Tailscale 已停止') + ' · 公网' +
        (publicEntries.some(entry => entry.public) ? '已开启' : '已关闭');
      field('ts-process').textContent = value.tsPid ? '运行中 · PID ' + value.tsPid : '未运行或非受管实例';
      field('node').textContent = value.node?.BackendState === 'Running' ?
        (value.node?.Self?.Online === true ? '节点在线 · Running' :
          value.node?.Self?.Online === false ? '已启动，节点离线' : 'Running · 在线状态未确认') : (value.node?.BackendState || '尚未连接');
      field('ip').textContent = (value.node?.TailscaleIPs || []).join(' / ') || '—';
      field('private').textContent = privateEntries.join(' / ') || '未发现配置';
      field('public-state').textContent = publicEntries.some(entry => entry.public) ? '已开启' :
        publicEntries.length ? '存在转发，未启用公网' : '已关闭';
      field('target').textContent = publicEntries.map(entry => entry.target).join(' / ') || '未配置';
      field('wanted').textContent = settings.managed ? (settings.publicWanted ? '开启' : '关闭') : '沿用当前状态';
      field('url').replaceChildren();
      const endpoint = publicEntries[0]?.endpoint || (value.node?.Self?.DNSName || '').replace(/\.$/, '') + ':8443';
      if (/^[a-z0-9.-]+\.ts\.net:8443$/i.test(endpoint)) {
        const link = document.createElement('a');
        link.href = 'https://' + endpoint; link.textContent = link.href; link.target = '_blank'; link.rel = 'noopener noreferrer';
        field('url').append(link);
      } else field('url').textContent = '节点连接后显示';
      field('caddy-process').textContent = value.caddyPid ? '运行中 · PID ' + value.caddyPid : '未运行或非受管实例';
      field('gateway').textContent = value.gatewayHealthy ? '正常' : '异常';
      field('openlist').textContent = value.openlistCode && value.openlistCode !== '000' ?
        '可响应 · HTTP ' + value.openlistCode : '未响应';
      panel.querySelectorAll('[data-auto]').forEach(input => {
        input.checked = pendingAuto ? pendingAuto[input.dataset.auto] : settings.managed ?
          !!settings[input.dataset.auto] : (input.dataset.auto === 'tsAuto' && value.oldAuto);
      });
      field('boot-note').textContent = '公网开机恢复需要同时开启 Tailscale 和 Caddy 自启。';
      field('config-note').textContent = value.configError || '';
      field('config-note').hidden = !value.configError;
      if (!keep.rules || !dirty) {
        field('rules').replaceChildren();
        for (const rule of settings.rules || value.rules || []) addRule(rule);
        dirty = false;
      }
      controls();
    }
    async function refresh(initialize = false, keep = {}) {
      render(JSON.parse(await device('status')), keep);
      if (initialize && !snapshot.pending && (snapshot.settings.managed || snapshot.tsPid)) {
        message('正在自动配置…');
        await device('initialize', { revision: snapshot.revision });
        render(JSON.parse(await device('status')), keep);
      }
    }
    async function operate(action, button) {
      if (busy || button?.disabled) return;
      if (action === 'status' && (dirty || bootChanged()) && !confirm('刷新会放弃尚未保存的修改，继续吗？')) return;
      if (['ts-stop', 'ts-restart'].includes(action) && !confirm('此操作会中断 Tailscale 私有访问与公网分享，继续吗？')) return;
      if (action === 'caddy-stop' && !confirm('停止 Caddy 将中断公网分享，继续吗？')) return;
      pendingButton = button || panel.querySelector('[data-action="' + action + '"]');
      busy = true; controls();
      message('正在执行，请等待设备返回结果…');
      try {
        if (action === 'ts-start' && !snapshot?.settings.managed) {
          await device('initialize', { revision: snapshot.revision, startTs: true });
          await refresh();
        }
        const payload = { revision: snapshot?.revision };
        if (action === 'save-boot') {
          Object.assign(payload, auto());
          if (payload.publicAuto && (!payload.tsAuto || !payload.caddyAuto)) {
            throw new Error('请同时勾选“开机启动 Tailscale”和“开机启动 Caddy”，再保存公网自动恢复。');
          }
        }
        if (action === 'save-rules') payload.rules = readRules();
        if (action === 'logs') payload.kind = button.dataset.kind;
        if (action === 'status') { await refresh(true); message(''); }
        else {
          const result = await device(action, payload);
          if (action !== 'logs') await refresh(false, {
            boot:action !== 'save-boot', rules:!['save-rules','restore-caddy'].includes(action)
          });
          message(result || '操作完成。');
        }
      } catch (error) {
        message(error.message, true);
        if (!['save-rules', 'save-boot', 'logs'].includes(action)) {
          try { await refresh(false, {boot:true, rules:true}); } catch (_) { /* 保留原始失败原因。 */ }
        }
        field('compact').textContent = '操作未完成 · 展开查看';
      } finally { busy = false; pendingButton = null; controls(); }
    }
    panel.querySelectorAll('button[data-action]').forEach(button => {
      button.addEventListener('click', () => {
        if (button.dataset.action === 'add-rule') { addRule(); dirty = true; controls(); return; }
        void operate(button.dataset.action, button);
      });
    });
    panel.querySelectorAll('[data-auto]').forEach(input => input.addEventListener('change', controls));
    controls();
    void operate('status');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();

})();
//</script >
