#!/usr/bin/env bash
# The diff gate: checks the commits between BASE and HEAD against the rules
# a machine can decide. .githooks/pre-push and CI run it through bin/ci.
# Settings live in .gate at the repository root; see the kit README.
#
# Usage: diff-gate.sh BASE HEAD
# Env:   GATE_SECRETS=0 skips the secret scan (for CI jobs that already scan
#        the whole history).
set -uo pipefail
export LC_ALL=C # sort and comm must agree on order

base=${1:?usage: diff-gate.sh BASE HEAD}
head=${2:?usage: diff-gate.sh BASE HEAD}
cd "$(git rev-parse --show-toplevel)" || exit 1
self=$(git ls-files --full-name -- "$0" 2>/dev/null)

status=0
fail() { printf '::error::%s\n' "$1"; [ -z "${2:-}" ] || printf '%s\n' "$2"; status=1; }
note() { printf '::warning::%s\n' "$1"; [ -z "${2:-}" ] || printf '%s\n' "$2"; }
indent() { sed 's/^/  /'; }
squeeze() { sed -E 's/[[:space:]]+/ /g; s/^ //; s/ $//'; }
GIT_OUT=''
g() { # git, or a failed gate: an error in the gate itself must never read as a pass
	GIT_OUT=$(git "$@" 2>&1) && return 0
	fail "git $1 failed, so the gate cannot judge this change" "$(indent <<<"$GIT_OUT")"
	return 1
}

for rev in "$base" "$head"; do
	git rev-parse --verify -q "$rev^{commit}" >/dev/null || {
		fail "$rev is not a commit the gate can read (run git fetch?)"
		exit 1
	}
done

# Defaults. .gate sets the ones that apply to this repository.
logic=()          # pathspecs whose change needs a changed test
tests=()          # pathspecs that count as tests, for the logic in their own directory
tests_anywhere=() # pathspecs of tests (e2e) that count for logic in any directory
logic_any=('*migrations/*.sql' '*go.mod' '*go.sum') # schema and dependencies run in production too
allowlists=(.gate .gitleaksignore)
suppressions='eslint-disable|nolint|#nosec|gitleaks:allow|@ts-ignore|@ts-expect-error|@ts-nocheck|lint:ignore|nosemgrep|biome-ignore'
route_files=()    # files that register routes in code: each must exist
route_scan=('*.go' ':!*_test.go' ':!vendor/*') # where else registrations are looked for
route_line='[.]Handle(Func)?[(]'
# shellcheck disable=SC2016 # a sed expression, not shell
route_pattern='s/^[^"`]*["`]([^"`]*)["`].*/\1/'
scope_wrappers='' # alternation of wrapper names that scope a route
endpoint_files=() # file-routed endpoints (route.ts): each must be listed
page_files=()     # file-routed pages: a new one needs a test naming it
routes_allowlist=routes-unscoped.txt
# Next.js files are found by name in these places, whatever the extension,
# on top of endpoint_files and page_files.
web_scan=('app/*' 'src/app/*' 'pages/api/*' 'src/pages/api/*')
# The settings of the pushed commit, run first on their own: a .gate that
# exits, fails or does not parse must not leave the gate on its defaults.
gate_file=$(mktemp)
trap 'rm -f "$gate_file"' EXIT
if git cat-file -e "$head:.gate" 2>/dev/null; then
	git show "$head:.gate" >"$gate_file"
	if [ "$(bash -c '. "$1" >/dev/null 2>&1 && printf ok' _ "$gate_file")" != ok ]; then
		fail ".gate does not run to the end (a syntax error, a failing command or an exit), so its settings cannot be read"
		exit 1
	fi
	# shellcheck source=/dev/null
	. "$gate_file"
fi

changed() { # FILTER PATHSPEC...: files changed in the range; sets CHANGED
	local filter=$1
	shift
	CHANGED=()
	(($#)) || return 0
	g diff --name-only --diff-filter="$filter" "$base" "$head" -- "$@" || return 1
	[ -z "$GIT_OUT" ] || mapfile -t CHANGED <<<"$GIT_OUT"
}
test_additions() { # PATHSPEC...: sets ADDED_TEXT, a "file<TAB>line" per added non-blank line, renames ignored
	ADDED_TEXT=''
	(($#)) || return 0
	g diff -U0 -M --diff-filter=AMR --ignore-blank-lines --no-color --src-prefix=a/ --dst-prefix=b/ \
		"$base" "$head" -- "$@" || return 1
	ADDED_TEXT=$(awk '/^\+\+\+ b\//{f=substr($0,7); next} /^\+\+\+ /{f=""; next}
		/^\+/ && f != "" && $0 !~ /^\+[[:space:]]*$/ {print f "\t" substr($0,2)}' <<<"$GIT_OUT")
}
empty_tree=$(git hash-object -t tree /dev/null)
files_at() { # REV PATHSPEC...: files in REV that match (ls-tree takes no globs); sets FILES
	local rev=$1
	shift
	FILES=()
	(($#)) || return 0
	g diff --name-only --no-renames "$empty_tree" "$rev" -- "$@" || return 1
	[ -z "$GIT_OUT" ] || mapfile -t FILES <<<"$GIT_OUT"
}

[ "$(git rev-parse "$base")" = "$(git rev-parse "$head")" ] && exit 0

# 1. Secrets in the commits being pushed.
if [ "${GATE_SECRETS:-1}" != 0 ]; then
	if command -v gitleaks >/dev/null; then
		out=$(gitleaks git --log-opts="$base..$head" --redact --no-banner --exit-code 1 . 2>&1) ||
			fail "secret found in the commits being pushed (gitleaks)" "$(indent <<<"$out")"
	else
		fail "gitleaks is not installed, so the secret scan cannot run"
	fi
fi

# 2. Changed logic needs a changed test next to it, or a stated reason. A
#    test counts when it adds a line in the logic's own directory: touching a
#    blank line, renaming a file or changing a test elsewhere is not a test.
test_additions "${tests[@]}" "${tests_anywhere[@]}"
added_text=$ADDED_TEXT
added_files=$(cut -f1 <<<"$added_text" | sort -u | grep -v '^$')
test_additions "${tests_anywhere[@]}"
anywhere=$(cut -f1 <<<"$ADDED_TEXT" | sort -u | grep -v '^$')
changed AMR "${logic[@]}"
logic_changed=("${CHANGED[@]}")
test_dirs=$(while read -r t; do [ -n "$t" ] && dirname "$t"; done <<<"$added_files")
unmet=()
for f in "${logic_changed[@]}"; do
	[ -n "$anywhere" ] || grep -qxF -- "$(dirname "$f")" <<<"$test_dirs" || unmet+=("$f")
done
if ((${#tests[@]})); then
	changed AMR "${logic_any[@]}"
	[ -n "$added_files$anywhere" ] || unmet+=("${CHANGED[@]}")
fi
if ((${#unmet[@]})); then
	g log --format=%B "$base..$head"
	reason=$(grep -m1 -E '^No-test: [^[:space:]]+[[:space:]]+.{4,}' <<<"$GIT_OUT")
	if [ -n "$reason" ]; then
		note "logic changed with no test change; $reason"
	else
		fail "logic changed with no test change next to it: add a test line in the same directory, or a 'No-test: <reason>' line to a commit" \
			"$(printf '%s\n' "${unmet[@]}" | indent)"
	fi
fi

# 3. Loosened gates need the owner's yes: printed, never silent. The gate's
#    own files are always on the list, whatever .gate says.
allowlists+=(scripts/diff-gate.sh bin/ci '.githooks/*' '.github/workflows/*' .gitleaks.toml gitleaks.toml "$routes_allowlist")
changed AMRD "${allowlists[@]}"
((${#CHANGED[@]} == 0)) ||
	note "allowlist or gate settings changed: needs the owner's yes" "$(printf '%s\n' "${CHANGED[@]}" | indent)"
excludes=()
for f in "${allowlists[@]}" "$self"; do [ -n "$f" ] && excludes+=(":!$f"); done
if g diff -U0 "$base" "$head" -- . "${excludes[@]}"; then
	added=$(awk -v re="$suppressions" '/^\+\+\+ b\//{f=substr($0,7)} /^\+[^+]/ && $0 ~ re {print f": "substr($0,2)}' <<<"$GIT_OUT")
	[ -z "$added" ] || note "new suppression comments: needs the owner's yes" "$(indent <<<"$added")"
fi

# 4. Routes. Every endpoint is scoped or listed with a reason, and a new
#    route or page arrives with a test that names it.
file_route() { # path of a route.ts, page.tsx or pages/api file -> its URL path
	sed -E 's#^(src/)?(app|pages)##; s#/\([^/)]*\)##g; s#/(route|page)\.[jt]sx?$##; s#\.[jt]sx?$##; s#/index$##; s#^$#/#' <<<"$1"
}
endpoint_re='^(src/)?(app/(.*/)?route|pages/api/.+)\.[jt]sx?$'
page_re='^(src/)?app/(.*/)?page\.[jt]sx?$'
web_files() { # REV KIND-REGEX PATHSPEC...: the declared files and every file by that name; sets FILES
	local rev=$1 re=$2 f
	shift 2
	local declared=("$@") collected=()
	files_at "$rev" "${declared[@]}"
	collected=("${FILES[@]}")
	if ((${#endpoint_files[@]} + ${#page_files[@]})); then
		files_at "$rev" "${web_scan[@]}"
		for f in "${FILES[@]}"; do
			[[ $f =~ $re && ! $f =~ \.(test|spec)\. ]] && collected+=("$f")
		done
	fi
	FILES=()
	[ "${#collected[@]}" -eq 0 ] || mapfile -t FILES < <(printf '%s\n' "${collected[@]}" | sort -u)
}

# Reads one source file on stdin and prints a line per route registration:
#   LINE COUNT CODE HANDLER SCOPED COMPLETE LITERAL   (tab separated)
# It works on code only: comments are dropped, and the contents of string
# literals are masked before a scope wrapper is looked for.
# shellcheck disable=SC2016 # awk, not shell
route_awk='
function mask(line,   out, i, c, n, q) { # same length; string contents become "_"
	out = ""; n = length(line); i = 1
	while (i <= n) {
		c = substr(line, i, 1)
		if (c == "\"" || c == "`" || c == "\047") {
			q = c; out = out c; i++
			while (i <= n) {
				c = substr(line, i, 1)
				if (c == "\\" && q != "`") { out = out "__"; i += 2; continue }
				if (c == q) break
				out = out "_"; i++
			}
			out = out (i <= n ? q : ""); i++
		} else { out = out c; i++ }
	}
	return out
}
function strip(line,   out, i, c, d, n, q) { # comments out, strings kept
	out = ""; n = length(line); i = 1
	while (i <= n) {
		c = substr(line, i, 1); d = substr(line, i, 2)
		if (inblock) { if (d == "*/") { inblock = 0; i += 2 } else i++; continue }
		if (inraw) { if (c == "`") { inraw = 0; out = out c } i++; continue }
		if (d == "//") break
		if (d == "/*") { inblock = 1; i += 2; continue }
		if (c == "\"" || c == "`" || c == "\047") {
			q = c; out = out c; i++
			while (i <= n) {
				c = substr(line, i, 1); out = out c; i++
				if (c == "\\" && q != "`") { out = out substr(line, i, 1); i++ }
				else if (c == q) break
			}
			if (q == "`" && c != q) inraw = 1
			continue
		}
		out = out c; i++
	}
	return out
}
BEGIN { rl = ENVIRON["RLINE"]; wrap = ENVIRON["SCOPE"]; only = ENVIRON["LITERAL_ONLY"] }
{
	code = strip($0); gsub(/\t/, " ", code)
	m = mask(code)
	if (!match(m, rl)) next
	start = RSTART; mlen = RLENGTH
	count = 0; t = m
	while (match(t, rl)) { count++; t = substr(t, RSTART + RLENGTH) }
	head = substr(m, start, mlen); p = index(head, "(")
	after = substr(m, start + p)
	literal = (p > 0 && after ~ /^[ ]*["`]/) ? 1 : 0
	if (p == 0) literal = 1
	if (only == 1 && !literal) next # a call that is not a registration, in a file that is not a route file
	q1 = match(substr(m, start), /["`]/)
	rest = ""; scoped = 0
	if (q1 > 0) {
		qpos = start + q1 - 1; qc = substr(m, qpos, 1)
		e = index(substr(m, qpos + 1), qc)
		rest = substr(m, qpos + e + 1); raw = substr(code, qpos + e + 1)
		sub(/^[ ]*,[ ]*/, "", rest); sub(/^[ ]*,[ ]*/, "", raw)
		sub(/[ ;]*$/, "", rest); sub(/[ ;]*$/, "", raw)
		sub(/\)$/, "", rest); sub(/\)$/, "", raw)
		if (wrap != "" && ("(" rest) ~ ("[^[:alnum:]_](" wrap ")[(]")) scoped = 1
	}
	complete = (m ~ /\)[ ;]*$/) ? 1 : 0
	gsub(/[ ]+/, " ", raw)
	printf "%d\t%d\t%s\t%s\t%d\t%d\t%d\n", NR, count, code, raw, scoped, complete, literal
}'

# scan_routes REV: sets INVENTORY, one "PATTERN<TAB>KIND<TAB>SCOPED<TAB>HANDLER"
# line per route, and ROUTE_PROBLEMS, the registrations the gate cannot read.
scan_routes() {
	local rev=$1 f out ln count code handler scoped complete literal pattern only declared discovered
	INVENTORY='' ROUTE_PROBLEMS='' seen=''
	files_at "$rev" "${route_files[@]}"
	declared=("${FILES[@]}")
	discovered=()
	if ((${#route_files[@]})); then # a registration anywhere in the code counts
		out=$(git grep -l -E "$route_line" "$rev" -- "${route_scan[@]}" 2>&1)
		case $? in
		0) mapfile -t discovered <<<"${out//"$rev":/}" ;;
		1) ;;
		*) fail "git grep failed, so the routes cannot be read" "$(indent <<<"$out")" ;;
		esac
	fi
	for f in "${declared[@]}" "${discovered[@]}"; do
		[ -n "$f" ] || continue
		only=1
		[[ " ${declared[*]} " == *" $f "* ]] && only=0
		[[ " ${seen:-} " == *" $f "* ]] && continue
		seen+=" $f"
		out=$(git show "$rev:$f" | RLINE="$route_line" SCOPE="$scope_wrappers" LITERAL_ONLY="$only" awk "$route_awk") ||
			{ fail "could not read the routes in $f"; continue; }
		while IFS=$'\t' read -r ln count code handler scoped complete literal; do
			[ -n "$ln" ] || continue
			((count == 1)) || ROUTE_PROBLEMS+="$f:$ln: $count registrations on one line"$'\n'
			((complete)) || ROUTE_PROBLEMS+="$f:$ln: registration is not complete on this line"$'\n'
			((literal)) || ROUTE_PROBLEMS+="$f:$ln: the pattern is not a string literal"$'\n'
			pattern=$(sed -E "$route_pattern" <<<"$code")
			INVENTORY+="$pattern"$'\tcode\t'"$scoped"$'\t'"$handler"$'\n'
		done <<<"$out"
	done
	web_files "$rev" "$endpoint_re" "${endpoint_files[@]}"
	for f in "${FILES[@]}"; do INVENTORY+="$(file_route "$f")"$'\tendpoint\t0\t\n'; done
	web_files "$rev" "$page_re" "${page_files[@]}"
	for f in "${FILES[@]}"; do INVENTORY+="$(file_route "$f")"$'\tpage\t1\t\n'; done
}

if ((${#route_files[@]} + ${#endpoint_files[@]} + ${#page_files[@]})); then
	for spec in "${route_files[@]}"; do # a renamed router must not empty the inventory
		files_at "$head" "$spec"
		((${#FILES[@]})) || fail "route_files: '$spec' matches no file at $head, so no routes would be read"
	done
	scan_routes "$head"
	now=$(sort -u <<<"$INVENTORY")
	[ -z "$ROUTE_PROBLEMS" ] ||
		fail "keep each route registration on one line, one per line, with a literal pattern, so the gate can read it" "$(indent <<<"$ROUTE_PROBLEMS")"
	scan_routes "$base"
	before=$(sort -u <<<"$INVENTORY")

	listed=''
	declare -A recorded=() # pattern -> the handler its entry says it has
	if git cat-file -e "$head:$routes_allowlist" 2>/dev/null; then
		bad=$(git show "$head:$routes_allowlist" | grep -vE '^[[:space:]]*(#|$)' | grep -vE '^[^|]+\|[[:space:]]*[^[:space:]]')
		[ -z "$bad" ] || fail "$routes_allowlist: every line is 'PATTERN | reason'" "$(indent <<<"$bad")"
		listed=$(git show "$head:$routes_allowlist" | grep -vE '^[[:space:]]*(#|$)' |
			sed -E 's/[[:space:]]*\|.*$//; s/[[:space:]]*=>.*$//; s/^[[:space:]]+//' | sort -u)
		while IFS= read -r entry; do # "PATTERN => HANDLER | reason" records the handler
			key=${entry%%|*}
			[[ $key == *'=>'* ]] || continue
			recorded[$(squeeze <<<"${key%%=>*}")]=$(squeeze <<<"${key#*=>}")
		done < <(git show "$head:$routes_allowlist" | grep -vE '^[[:space:]]*(#|$)')
	fi
	unscoped=$(awk -F'\t' '$3 == 0 {print $1}' <<<"$now" | sort -u)
	missing=$(comm -23 <(printf '%s\n' "$unscoped" | grep -v '^$') <(printf '%s\n' "$listed" | grep -v '^$'))
	[ -z "$missing" ] ||
		fail "route without an owner scope: wrap it, or list it in $routes_allowlist with the reason it is safe" "$(indent <<<"$missing")"
	stale=$(comm -13 <(printf '%s\n' "$unscoped" | grep -v '^$') <(printf '%s\n' "$listed" | grep -v '^$'))
	[ -z "$stale" ] || fail "$routes_allowlist lists routes that are gone or now scoped: remove them" "$(indent <<<"$stale")"

	while IFS=$'\t' read -r pattern _ scoped handler; do # a trusted route keeps its handler
		[ -n "$pattern" ] || continue
		((scoped == 0)) || continue
		now_handler=$(squeeze <<<"$handler")
		if [ -n "${recorded[$pattern]:-}" ]; then
			[ "${recorded[$pattern]}" = "$now_handler" ] ||
				fail "$routes_allowlist trusts the handler ${recorded[$pattern]} for $pattern, but the route now calls $now_handler: review it, then update the entry"
		else
			was=$(awk -F'\t' -v p="$pattern" '$1 == p {print $4; exit}' <<<"$before" | squeeze)
			[ -z "$was" ] || [ "$was" = "$now_handler" ] ||
				note "handler of a listed route changed, so its reason may no longer hold: $pattern ($was -> $now_handler)"
		fi
	done <<<"$now"

	new=$(comm -13 <(cut -f1 <<<"$before" | sort -u) <(cut -f1 <<<"$now" | sort -u) | grep -v '^$')
	untested=''
	while IFS= read -r route; do
		[ -n "$route" ] || continue
		mapfile -t parts < <(sed -E 's/^[A-Z]+ //' <<<"$route" | tr '/' '\n' | grep -vE '^$|^\{.*\}$|^\[.*\]$')
		((${#parts[@]})) || continue
		found=0
		while IFS= read -r t; do # every segment in the lines one test file added
			[ -n "$t" ] || continue
			body=$(awk -F'\t' -v t="$t" '$1 == t {print $2}' <<<"$added_text")
			all=1
			for p in "${parts[@]}"; do grep -qF -- "$p" <<<"$body" || { all=0; break; }; done
			((all)) && { found=1; break; }
		done <<<"$(cut -f1 <<<"$added_text" | sort -u)"
		((found)) || untested+="$route"$'\n'
	done <<<"$new"
	[ -z "$untested" ] ||
		fail "new route or page with no changed test that names it (a route: a test with another tenant's id, and a positive control)" \
			"$(printf '%s' "$untested" | indent)"
fi

((status == 0)) || echo "diff-gate: failed for $base..$head" >&2
exit $status
