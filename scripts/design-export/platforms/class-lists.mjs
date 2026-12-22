// Class lists a component builds with a function instead of writing them in a `class`
// attribute: `cn("a b", open && "c")`, `cva("base", { variants: { … } })`. Most components
// styled with Tailwind are written this way, and a port has to keep those class names too.
//
// What is read, by the same rules as the validator's class checks:
//   - cn, clsx, classnames, cx, twMerge, twJoin: every string in the arguments, through `&&`,
//     `||`, `? :`, and arrays, and the keys of an object (`{ "is-open": open }`);
//   - cva, tv: the base, each variant's classes, and the `class` of a compound variant. Never
//     the name of a variant or of its values, and never `defaultVariants`.
// Not read: the arguments of any other call inside them, a string compared with `===`, and
// whatever is built when the code runs (a variable, a `${…}`).
//
// No parser: one pass over the text of each call, tolerant of what it does not know.

const CLASS_FUNCTIONS = ["cn", "clsx", "classnames", "cx", "twMerge", "twJoin"];
const VARIANT_FUNCTIONS = ["cva", "tv"];
const CALL = new RegExp(`(?<![\\w$.])(${[...CLASS_FUNCTIONS, ...VARIANT_FUNCTIONS].join("|")})\\s*\\(`, "g");
const CLOSER = { "(": ")", "[": "]", "{": "}" };
const COMPARISON = /^[!=]==?/;

// The string or comment that starts at `i`, as { end, value }: `end` is the index after it,
// and `value` is a string's text (a `${…}` in a template reads as `{}`), or null for a
// comment. null when neither starts there.
function stringOrComment(text, i) {
  if (text.startsWith("//", i)) {
    const end = text.indexOf("\n", i);
    return { end: end === -1 ? text.length : end, value: null };
  }
  if (text.startsWith("/*", i)) {
    const end = text.indexOf("*/", i + 2);
    return { end: end === -1 ? text.length : end + 2, value: null };
  }
  const quote = text[i];
  if (quote !== '"' && quote !== "'" && quote !== "`") return null;
  let value = "";
  let at = i + 1;
  while (at < text.length && text[at] !== quote) {
    if (text[at] === "\\") {
      value += text[at + 1] ?? "";
      at += 2;
    } else if (quote === "`" && text.startsWith("${", at)) {
      value += "{}";
      at = closing(text, at + 2);
    } else {
      value += text[at];
      at += 1;
    }
  }
  return { end: at + 1, value };
}

// The index after the bracket that closes the one opened just before `i`.
function closing(text, i) {
  let depth = 1;
  let at = i;
  while (at < text.length && depth) {
    const skipped = stringOrComment(text, at);
    if (skipped) {
      at = skipped.end;
      continue;
    }
    if (text[at] in CLOSER) depth += 1;
    else if (text[at] === ")" || text[at] === "]" || text[at] === "}") depth -= 1;
    at += 1;
  }
  return at;
}

// Reads the arguments of one call, from just after its `(`, and adds each class list to
// `lists`. `variants` is true for cva and tv, where an object's keys are names and its values
// are the classes; in the other functions it is the other way round.
function readCall(text, start, variants, lists) {
  // One frame per open bracket: `key` is the property the bracket is the value of, `current`
  // the property being read in an object.
  const stack = [{ close: ")", key: null, current: null }];
  let previous = "(";
  let at = start;
  while (at < text.length && stack.length) {
    const top = stack.at(-1);
    const char = text[at];
    const found = stringOrComment(text, at);
    if (found) {
      at = found.end;
      if (found.value === null) continue;
      const after = text.slice(at).trimStart();
      if (top.close === "}" && after[0] === ":" && (previous === "{" || previous === ",")) {
        top.current = found.value;
        if (!variants) lists.push(found.value);
      } else if (previous !== "compared" && !COMPARISON.test(after)) {
        const path = [...stack.map((frame) => frame.key), top.current];
        const kept = variants
          ? !path.includes("defaultVariants") && (!path.some((key) => key === "compoundVariants" || key === "compoundSlots") || top.current === "class" || top.current === "className")
          : !stack.some((frame) => frame.close === "}");
        if (kept) lists.push(found.value);
      }
      previous = "value";
    } else if (/\s/.test(char)) {
      at += 1;
    } else if (/[\w$]/.test(char)) {
      const word = /^[\w$]+/.exec(text.slice(at))[0];
      at += word.length;
      const after = text.slice(at).trimStart();
      if (after[0] === "(") {
        at = closing(text, text.indexOf("(", at) + 1);
      } else if (top.close === "}" && after[0] === ":" && (previous === "{" || previous === ",")) {
        top.current = word;
        if (!variants) lists.push(word);
      }
      previous = "value";
    } else if (char === "[" && previous === "value") {
      at = closing(text, at + 1); // `props["aria-label"]`: a lookup, not a list
    } else if (char in CLOSER) {
      stack.push({ close: CLOSER[char], key: top.current, current: null });
      previous = char;
      at += 1;
    } else if (char === top.close) {
      stack.pop();
      previous = "value";
      at += 1;
    } else {
      const comparison = COMPARISON.exec(text.slice(at, at + 3));
      if (char === ",") top.current = null;
      previous = comparison ? "compared" : char;
      at += comparison ? comparison[0].length : 1;
    }
  }
}

// Every class list that `text` hands to one of the functions above, as written.
export function classLists(text) {
  const lists = [];
  for (const call of text.matchAll(CALL)) readCall(text, call.index + call[0].length, VARIANT_FUNCTIONS.includes(call[1]), lists);
  return lists;
}
