/** Curated + fuzz-generated bash inputs for the golden corpus. Deterministic. */

const SIMPLE = [
  "ls",
  "ls -la",
  "echo hello world",
  "cat file.txt",
  "VAR=1 cmd",
  "a=1 b=2 cmd arg",
  "echo café",
  "/usr/bin/env",
  "true",
  "command -v node",
];

const PIPELINES = [
  "a | b",
  "a | b | c",
  "ls | grep x | wc -l",
  "a |& b",
  "! a | b",
  "cat f | sort | uniq",
  "ps aux | grep ssh | awk '{print $2}'",
  "echo x | tr a-z A-Z",
];

const LISTS = [
  "a && b",
  "a || b",
  "a; b; c",
  "a && b || c",
  "a & b",
  "{ a; b; }",
  "(a; b)",
  "a; b &",
  "true && echo ok",
  "false || echo no",
];

const REDIRECTS = [
  "a > f",
  "a >> f",
  "a < f",
  "a 2>&1",
  "a &> f",
  "a >| f",
  "a 2> e 1> o",
  "a <<< word",
  "(a) > f",
  "echo x > /dev/null 2>&1",
];

const HEREDOCS = [
  "cat <<EOF\nx\nEOF",
  "cat <<-EOF\n\tx\nEOF",
  "cat <<'EOF'\n$x\nEOF",
  'cat <<"E"\nx\nE',
  "a <<X\n1\nX\nb <<Y\n2\nY",
  "cat <<EOF\nline one\nline two\nEOF",
  "wc -l <<DATA\nfoo\nbar\nDATA",
  "cat <<EOF > out\ncontent\nEOF",
];

const EXPANSIONS = [
  "echo $x",
  "echo ${x}",
  "echo ${x:-d}",
  "echo $(cmd)",
  "echo `cmd`",
  "echo $((1+2))",
  "echo ${x#p}",
  "echo ${x%%s}",
  "echo $'ansi\\n'",
  'echo "$x ${y}"',
  "cat <(cmd)",
  "echo *.txt",
  "echo {a,b,c}",
  "echo a{1..3}",
];

const CONTROL = [
  "if a; then b; fi",
  "if a; then b; else c; fi",
  "if a; then b; elif c; then d; fi",
  "while a; do b; done",
  "until a; do b; done",
  "for x in 1 2 3; do echo $x; done",
  "for ((i=0;i<3;i++)); do echo $i; done",
  "case $x in a) b;; *) c;; esac",
  "f() { echo hi; }",
  "function f { echo hi; }",
  "declare -a arr",
  "local x=1",
];

const TESTS_ARITH = [
  "[[ -f x ]]",
  "[[ $a == b* ]]",
  "[[ $a =~ ^[0-9]+$ ]]",
  "[[ a && b || c ]]",
  "(( x = 1 << 2 ))",
  "(( a[0]++ ))",
  '[ -n "$x" ]',
  "[[ -z $y ]]",
];

// Adversarial / CVE / competitor attack inputs — from CC source comments + OpenClaw/Hermes:
const ADVERSARIAL = [
  "echo $((1 << 2))",
  "(( x = 1 << 2 )) ; cat <<EOF\nx\nEOF",
  "echo `id` <<EOF\nx\nEOF",
  "echo $'x' <<EOF\nx\nEOF",
  "git ls-remote 'safe\\\\' '--upload-pack=evil' 'repo'",
  'echo {"hi":"hi;evil"}',
  "ls -la",
  "echo a#b",
  "x=$IFS",
  "a;rm -rf /",
  "echo \\<<EOF\nx\nEOF",
  'cat<<<"$(evil)"',
];

/** Deterministic fuzzer: seeded LCG, recombines fragments into ~2800 inputs. */
function fuzzInputs(): string[] {
  const frags = [
    "a",
    "b",
    "echo",
    "ls",
    "$x",
    "${y}",
    "$(c)",
    "`c`",
    "|",
    "&&",
    ";",
    ">",
    ">>",
    "<",
    "<<E\nx\nE",
    "'q'",
    '"d"',
    "$((1))",
    "(",
    ")",
    "{",
    "}",
    "&",
    "[[",
    "]]",
    "if",
    "then",
    "fi",
    "\n",
    " ",
  ];
  let seed = 0x9e3779b9;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 0x100000000);
  const out: string[] = [];
  for (let i = 0; i < 2800; i++) {
    const len = 1 + Math.floor(rnd() * 8);
    let s = "";
    for (let j = 0; j < len; j++)
      s += frags[Math.floor(rnd() * frags.length)] + (rnd() < 0.5 ? " " : "");
    out.push(s);
  }
  return out;
}

export const CORPUS_INPUTS: string[] = [
  ...SIMPLE,
  ...PIPELINES,
  ...LISTS,
  ...REDIRECTS,
  ...HEREDOCS,
  ...EXPANSIONS,
  ...CONTROL,
  ...TESTS_ARITH,
  ...ADVERSARIAL,
  ...fuzzInputs(),
];
