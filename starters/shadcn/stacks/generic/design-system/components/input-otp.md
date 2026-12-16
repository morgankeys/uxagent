# Input Otp

Written from shadcn/ui's `input-otp` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `InputOTP` | `input-otp` | `OTPInput` |
| `InputOTPGroup` | `input-otp-group` | `div` |
| `InputOTPSlot` | `input-otp-slot` | `div` |
| `InputOTPSeparator` | `input-otp-separator` | `div` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `input-otp` | disabled | `has-disabled:opacity-50 disabled:cursor-not-allowed` |
| `input-otp-slot` | invalid | `aria-invalid:border-destructive` |
| `input-otp-slot` | dark | `dark:bg-input/30 dark:data-[active=true]:aria-invalid:ring-destructive/40` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `input-otp` | none |
| `input-otp-group` | none |
| `input-otp-slot` | colour `input`, type size `sm`, shadow `xs`, radius `md`, colour `destructive`, colour `ring`, colour `foreground` |
| `input-otp-separator` | none |

## Figma

`Input Otp` in the starter's Figma file, where it has one.
