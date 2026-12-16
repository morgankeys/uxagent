# Accordion

Written from shadcn/ui's `accordion` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Accordion` | `accordion` | `AccordionPrimitive.Root` |
| `AccordionItem` | `accordion-item` | `AccordionPrimitive.Item` |
| `AccordionTrigger` | `accordion-trigger` | `AccordionPrimitive.Trigger` |
| `AccordionContent` | `accordion-content` | `AccordionPrimitive.Content` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `accordion-trigger` | hover | `hover:underline` |
| `accordion-trigger` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |
| `accordion-trigger` | disabled | `disabled:pointer-events-none disabled:opacity-50` |
| `accordion-content` | closed | `data-[state=closed]:animate-accordion-up` |
| `accordion-content` | open | `data-[state=open]:animate-accordion-down` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `accordion` | none |
| `accordion-item` | none |
| `accordion-trigger` | radius `md`, type size `sm`, font weight `medium`, colour `ring`, colour `muted-foreground` |
| `accordion-content` | type size `sm` |

## Figma

`Accordion` in the starter's Figma file, where it has one.
