# Sourced, not run, by the scripts that reach the server from a GitHub runner.
#
# runner_ip: " from <this machine's public IPv4>", or nothing when that can't be learned. For the
# error of a connection that was never made, so the hosting provider can be asked what became of that
# address's packets (MYVGC-872). Asked of RUNNER_IP_URL (empty: don't ask).
runner_ip() {
  local url=${RUNNER_IP_URL-https://checkip.amazonaws.com} ip
  [[ -n $url ]] || return 0
  ip=$(curl -s -4 --fail --max-time 5 "$url" 2>/dev/null) || return 0
  [[ $ip =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || return 0
  echo " from $ip"
}
